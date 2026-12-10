# 020 – Plan

## 1 Archive retention (`F1-DataLayer`)

- Remove `expiration` from the `raw-sessions-archive` rule. The transition to Infrequent Access after 30 days and
  the 30-day clean-up of noncurrent versions stay: both exist already, IA has the same latency as Standard, and
  objects that have moved cannot be moved back by a rule.
- Test: no lifecycle rule whose prefix covers `raw/sessions/` (or the whole bucket) may carry an expiration of
  current objects.

## 2 Replay timeline (`F1-Realtime`, lambda code only)

- `buildTimeline(lines, sessionId)` replaces the `fetched_at` ordering:
  - `position`, `intervals`, `weather`: the row's `date`.
  - `laps`: the moment the lap was completed, `date_start + lap_duration`; without a duration the start of the
    driver's next lap, otherwise `date_start`. A missing `date_start` is derived from the neighbouring laps of the
    same driver. A lap that still cannot be placed is left out.
  - `stints` carry no time at all: placed where the driver starts lap `lap_start`; if that lap is unknown, where
    the first car starts that lap; a first stint goes to the start of the session. Anything else is left out. A
    stint or lap placed too early would block later ones in the client, which only moves forward.
  - Rows from before the first lap (grid, weather of the hour before) are sent at once, in order: the session
    starts when the cars do.
  - Rows are de-duplicated by identity (driver + time, driver + lap, driver + stint); the latest fetch wins. A
    re-driven ingest and the snapshot archives from before spec 009 therefore play once.
  - Lines and rows of another session are dropped instead of being relabelled.
  - Left-out rows are counted in `ReplayUnplacedRows`.
- Pacing: `due = origin.wall + (t − origin.t) / speed`. The origin is fixed when the replay starts and travels
  through the continuation chain, so a hand-over does not shift the clock. Waits are sliced (5 s) with an abort
  check per slice; a wait that crosses the wall budget hands over before sleeping.
- Loading: the chain lists the prefix once, passes the object key on, and keeps the lines of the last file in
  module scope for a warm container. No new storage service.
- Protocol unchanged (`delta`, `replay:end`, `info`). The client text "in Originalgeschwindigkeit" becomes true.

## 3 Consumer (`F1-Pipeline`, lambda code only)

- Group the parsed messages by `session_id`; one part object per session.
- `batchWriteAll(items, send, sleep)`: chunks of 25, resend `UnprocessedItems` with backoff (5 attempts), then
  throw. The existing catch reports every message of the batch as failed.

## 4 Alarms (`F1-Pipeline`, `F1-Inference`)

- Poller: `ingestIncompleteLog(summary)` returns a structured error line (`msg: "ingest.incomplete"`) when any
  endpoint is not `ok` and the session is not simply still live (that case already throws). A metric filter on the
  line feeds `F1/Pipeline IngestIncomplete`; alarm `F1-Ingest-Incomplete`. Same pattern as
  `F1-Archiver-NotifyFailures`. The lambda does not throw: a retry would re-send the endpoints that did succeed.
- Read API: `F1-Predictions-Api-ErrorRate` switches to `Url5xxCount / UrlRequestCount` of the function URL.
- Archiver: `F1-Archiver-Errors` on Lambda errors, like `F1-ScheduleSync-Failure`.

## 5 Cost ceilings (`F1-Realtime`, `F1-Inference`)

- Replay: reserved concurrency 3 (two replays plus room for start/stop). Asynchronous invokes get no retry and a
  one-minute event age, so a throttled start does not begin minutes later.
- Read API: reserved concurrency 5 (a page load makes two parallel requests; responses are cached for 60 s).
- WebSocket stage: 5 requests/s, burst 10, for all routes together. A client sends one message to subscribe and one
  to start a replay.
- Worst case with every slot busy all month: replay 3 × 512 MB ≈ 52 $, read API 5 × 256 MB ≈ 44 $ plus requests.
  Before: bounded only by the account limit.

## 6 IAM and docs (`F1-Pipeline`)

- Create/Update/Get/Delete on `schedule/default/f1-ingest-*` and `f1-infer-*`, Delete on the legacy
  `f1-poll-*`; `ListSchedules` keeps `*`.
- Counts from the code: 13 lambdas (4 pipeline, 6 WebSocket, 3 inference), 17 alarms (8 + 3 + 6). A test pins both.

## Cost

Steady state: two more alarms, 17 instead of 15. Ten are free, each further one costs 0.10 $, so +0.20 $ a
month; metric filters are free. A 1× replay now runs as long as the session it plays (about 0.05 $ of Lambda time
for a two-hour race) instead of a few minutes. The ceilings bound the worst case, they add no cost.

## Test strategy

- Unit (pure handlers, no AWS): timeline and pacing with a fake clock, the archive loader with a fake store, the
  consumer's grouping, the batch-write retry, the poller's error line. One timeline test runs on the OpenF1
  fixtures in `ml/fixtures/openf1/11291`.
- Stack assertions on the synthesized templates: lifecycle rules, alarms and metric filter, reserved concurrency,
  stage throttling, scheduler statements, lambda and alarm counts.
- Not covered locally: the behaviour of the deployed alarms, and replay against a real archive.

## Deploy

`F1-DataLayer`, `F1-Pipeline`, `F1-Realtime`, `F1-Inference`. No resource is replaced: every change is an
in-place update or an added resource. Check the account's concurrency limit first (see Risks in the spec).

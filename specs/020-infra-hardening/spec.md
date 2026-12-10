# 020 – Infrastructure hardening

## Why

A code review of the deployed stacks found six weaknesses. None of them shows up in a green CI run; each was
confirmed by reading the code.

- **The archive deletes itself.** The lifecycle rule on `raw/sessions/` expires objects after 180 days, although
  this bucket holds the only copy of the raw data. Archives written in August 2026 disappear from February 2027;
  replay, evaluation and training lose their source.
- **Replay does not play at original speed.** It paces by `fetched_at`. Since spec 009 one ingest stamps a whole
  session with a single `fetched_at`, so the wait is never positive: the session is sent as fast as possible, one
  endpoint after the other, and the 1×/2×/4× choice does nothing. Every continuation chunk also lists the whole
  archive prefix and downloads the file again.
- **Sessions can be mixed in the archive.** The consumer files a whole SQS batch under the session of its first
  message, and it ignores items DynamoDB reports back as unprocessed.
- **Failures stay silent.** An ingest with HTTP or schema failures returns `ok: false` and nothing else happens; the
  read API catches every error and answers 500 while its alarm watches Lambda errors; the archiver has no error
  alarm at all (Constitution VI, VIII).
- **No ceiling on cost.** Any visitor can start replay chains (512 MB, 15 minutes each) and call the public read
  API without limit (Constitution IV).
- **IAM and docs drift.** The schedule sync may create, update and delete any schedule in the account
  (Constitution VII). README, CLAUDE.md and the landing page disagree on the number of lambdas and alarms and on
  the state of phase 5 (Constitution XII).

## Acceptance criteria

1. No lifecycle rule expires current objects under `raw/sessions/`, and a test forbids one from coming back.
2. A replay sends each row at the moment it happened in the session, all endpoints interleaved, scaled by the
   chosen speed. Rows without a timestamp of their own are placed by a documented rule or left out and counted,
   never guessed. Rows of other sessions are not sent. One replay chain locates its archive file once.
3. One SQS batch with messages of several sessions produces one archive part per session, each containing only that
   session. Unprocessed DynamoDB items are retried a bounded number of times; if any remain, the batch fails and
   SQS delivers it again.
4. An incomplete ingest, a read API answering 5xx and a failing archiver each raise an alarm on the shared topic.
5. The replay lambda and the read API have a concurrency ceiling; the WebSocket stage throttles requests.
6. The schedule sync can only touch schedules it owns. The lambda and alarm counts in README, CLAUDE.md and the
   landing page match the code, and a test keeps the count honest.

## Out of scope

- Recovering archives that have already expired, and re-running an ingest that was incomplete.
- A full two-hour race at 1× in one sitting: API Gateway closes a WebSocket after two hours (as in spec 002).
- Resuming a replay after a reconnect; it starts again from the beginning.
- The e-mail address and account id in the repository.

## Risks

- Reserved concurrency is taken out of the account's pool. An account whose limit leaves fewer than 100 unreserved
  executions rejects the deployment; the limit must be checked before deploying.
- The timeline is derived from the row fields of the OpenF1 fixtures (`date`, `date_start`). Archives written
  before spec 009 hold repeated snapshots of the same rows; they are de-duplicated, but none could be inspected.
- If OpenF1 answers an endpoint without data with an HTTP error, the new ingest alarm fires for such sessions. The
  existing `ingest.run` log lines show whether that happens today.

## Done when

All infra tests, type check, lint and format are green and `tasks.md` lists what still needs a deployment.

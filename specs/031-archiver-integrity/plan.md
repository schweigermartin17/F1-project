# 031 – Plan

## Handler (`infra/lambda/archiver/handler.ts`)

- `parsePartBody` returns `{ valid, rejected }`. A rejected entry keeps the raw line and a reason
  (`unparseable` or `schema`).
- Per session folder (a folder only exists while it has parts):
  1. List parts; none → skip. Newest part still fresh → `skippedStillActive`.
  2. Read all parts. If the final file exists, read it too and treat its lines as already valid (`resumed`).
  3. No valid line at all → `emptySessions`, error log `archiver.empty_session`, keep parts, no final file, no
     announcement.
  4. Merge, drop exact duplicate lines, sort by `fetched_at`, then endpoint, then the line itself (total order, so
     a second run writes the same bytes).
  5. Rejected lines → `raw/sessions/<date>/<session_id>.rejected.jsonl`, one JSON object per line
     `{ part, reason, line }`, merged with an existing rejected file without duplicates. Written before the final.
  6. Write the final file, announce, then delete the parts. If the announcement fails the parts stay and the next
     run repeats steps 2–6 (the evaluation overwrites its items, so a repeated announcement is harmless).
- `ArchiverResult` gains `rejectedLines` per consolidated session, `resumed`, and `emptySessions`. `skippedExisting`
  goes away: a folder with parts is never skipped because of an existing final file.

## Layout (`packages/shared/src/s3-layout.ts`)

- `rawSessionRejected(date, sessionId)`. It lives under `raw/sessions/*`, which the archiver role may already write;
  no IAM change.

## Cost and operations

- No new resource. `archiver.empty_session` and rejected counts appear in the existing `archiver.tick` log line.
- A session that stays empty is retried on every tick for the three-day lookback, then left alone with its parts.

## Docs

- `CLAUDE.md`: phase 5 is deployed. README: one paragraph on the archive guarantees.

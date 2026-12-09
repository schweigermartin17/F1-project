# 015 – An ingest path that does not lose race weekends

## Why

The 2026 diagnosis (spec 014) found three weaknesses in the ingest path:

- The schedule sync runs once a day at 04:00 UTC and plans 48 hours ahead. It failed on 2–3 October and on
  20–22 November; both weekends had sessions around 04:00 UTC, when OpenF1 answers 401 for a live session. Two or
  three failed days in a row leave a race unplanned: rounds 16 and 21 were never ingested. The logs had expired
  after 14 days, so the cause could not be confirmed.
- On almost every race Sunday the poller failed three times with HTTP 413 from SQS: a whole-race payload does not
  fit into one message.
- The archiver lists every date folder ever written, every 15 minutes, all year. That is about 370,000 S3 list
  requests a month (0.53 $), growing with every session.

## Acceptance criteria

1. A single failed schedule sync, or a whole failed day, no longer costs a session: the sync runs four times a day
   and plans 96 hours ahead.
2. A payload of any size is delivered: the poller splits the rows of one endpoint over several messages, each well
   below the SQS limit.
3. The archiver only looks at the date folders of the last three days.
4. Lambda logs of the pipeline and inference stacks are kept for three months.
5. The monthly footprint goes down, not up.

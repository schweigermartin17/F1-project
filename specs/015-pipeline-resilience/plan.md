# 015 – Plan

- `schedule-sync`: `HORIZON_HOURS = 96`; the rule fires at 04:00, 10:00, 16:00 and 22:00 UTC. Schedules are keyed
  by session, so repeated runs overwrite instead of duplicating.
- `poller`: `chunkRows(rows, maxBytes)` packs rows greedily by serialized size (200 kB per message); one message
  per chunk with the same `fetched_at`. An empty payload still sends one message, as before.
- `archiver`: `recentDates(now, 3)` replaces the listing of all date folders. Parts older than three days that were
  never consolidated stay where they are (none exist today).
- Log retention `THREE_MONTHS` for all lambdas in both stacks. The logs are a few kilobytes per month.
- Cost: about 360,000 fewer S3 list requests a month (−0.50 $), 90 extra schedule-sync runs (free tier).
- Deploy: `F1-Pipeline` and `F1-Inference`.

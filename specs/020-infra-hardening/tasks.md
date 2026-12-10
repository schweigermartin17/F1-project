# 020 – Tasks

- [x] T1 Archive: no expiration on `raw/sessions/`
- [x] T2 Replay: timeline from row times, session filter, anchored pacing, one lookup per chain
- [x] T3 Consumer: one part per session, bounded retry of unprocessed items
- [x] T4 Alarms: incomplete ingest, read API 5xx, archiver errors
- [x] T5 Ceilings: reserved concurrency for replay and read API, stage throttling
- [x] T6 Scheduler IAM by name prefix; lambda and alarm counts in the docs
- [ ] T7 Check the account's Lambda concurrency limit, then deploy `F1-DataLayer`, `F1-Pipeline`, `F1-Realtime`
      and `F1-Inference`
- [ ] T8 After the deploy: look for delete markers under `raw/sessions/` (objects older than 180 days) and remove
      them within 30 days of their creation

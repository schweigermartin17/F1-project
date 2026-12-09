# 014 – Tasks

- [x] T1 `quali_was_wet` with tests
- [x] T2 Deploy F1-Inference
- [x] T3 Backfill rounds 16 and 18–23, evaluate them
- [x] T4 Mark backfilled predictions in the season review

## Outcome (2026-12-09)

- Rounds 16, 18, 19, 20, 21 and 23 are predicted and evaluated after the fact. Rounds 16, 19 and 21 were scored
  against OpenF1 positions because their race was never archived.
- Round 22 (Qatar) has no prediction: Jolpica holds no qualifying times for it.
- Backfilled predictions ran without practice features; those came from the same live-timing archive. Porting the
  practice and weather loaders to OpenF1 is open, and without it the 2027 predictions run on qualifying and form only.
- Open: schedule-sync failures on two weekends (logs expired after 14 days), poller 413 errors on race Sundays.

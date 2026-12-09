# 016 – Tasks

- [x] T1 `openf1.py` with tests
- [x] T2 Inference and race loader use it
- [x] T2b Team names mapped to the history's spelling
- [x] T3 Deploy F1-Inference, verify with a local end-to-end run
- [x] T3b Backfill rounds 16, 18–21 and 23 again, evaluate again
- [x] T4 Refresh history to 0.2.2, switch the active version

## Outcome (2026-12-09)

- Backfilled again: rounds 16, 18–21 and 23 now predict 20–22 drivers instead of 16–18, with practice features. The
  model's podium hits over the eleven evaluated races went from 18 to 19 of 33 (round 18: three of three).
- History 0.2.2 holds all 23 races of 2026. Round 22 has no qualifying gaps (Jolpica has no times), rounds 12 and 17
  are sprint weekends without pace features.
- `refresh_history.py` could not load twelve rounds in one process: every round spends about 55 FastF1 calls on the
  dead archive and FastF1 allows 500 an hour. Rounds 21–23 were loaded in a second process and appended.
- Open: `constructor_form` mixes in the team-mate's result of the same race in training and a placeholder zero at
  inference. Fix together with the retrain on 2026 data.

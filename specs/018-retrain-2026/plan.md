# 018 – Plan

## Team form

`build_features`: sum the team's points per race, divide by the number of its cars in that race, then take the mean
over the team's previous five races (`shift(1)`), and join that value onto every row of the team in the race. Same
scale as before (points per car), so older model versions stay usable.

## Retrain (`f1pred/retrain.py`, `scripts/retrain.py`)

Input: the history of a published version (S3) or a local CSV.

1. **Backtest.** The last season is cut in three: rounds ≤ 8 join the training data, rounds 9–12 are the early-
   stopping fold, rounds ≥ 13 are the test fold nobody trained on. Candidate and incumbent are scored on the test fold
   with features built the way they are served.
2. **Gate.** `evaluate.rollout_gate(candidate, incumbent)`.
3. **Final fit.** All rows, no early stopping, number of trees = the backtest's best iteration. The published model
   therefore has no untouched test fold of its own; the backtest of the same recipe is its evidence, and the card
   says so.
4. Write `artifacts/<version>/{model.json, model_card.md, history.csv}`; upload only with `--publish` and a passed
   gate.

## Measured before writing the code (history 0.2.2, test = 2026 rounds 13–21 and 23, ten races)

| model                      | log-loss | ROC-AUC | podium places |
| -------------------------- | -------- | ------- | ------------- |
| active 0.2.x               | 0.290    | 0.943   | 20 of 30      |
| retrained, fixed team form | 0.244    | 0.949   | 19 of 30      |
| grid baseline              |          |         | 17 of 30      |

The retrain gives better probabilities, not more podium places; one place in thirty is noise. Fixing the team form
changes nothing measurable; it is done for correctness.

## Cost

None. Training runs locally in seconds; one more ~0.5 MB bundle in S3.

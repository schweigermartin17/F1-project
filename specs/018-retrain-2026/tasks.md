# 018 – Tasks

- [x] T1 Team form per race, with a leakage test for team-mates
- [x] T2 `retrain.py` (backtest, gate, final fit) with tests
- [x] T3 Run it: the gate did not pass, 0.3.0 is not published (see outcome)
- [x] T4 Qualifying lap times from OpenF1 when Jolpica has none
- [x] T4b Explanations name the normalised probability
- [x] T5 Deploy F1-Inference, predict and evaluate round 22, rewrite the explanations of the backfilled rounds

## Outcome (2026-12-10)

Backtest on 2026 rounds 13–21 and 23 (ten races, 214 driver rows), features as served:

| model             | log-loss | ROC-AUC | podium places |
| ----------------- | -------- | ------- | ------------- |
| candidate (0.3.0) | 0.238    | 0.945   | 19 of 30      |
| incumbent (0.2.2) | 0.290    | 0.947   | 20 of 30      |
| grid baseline     |          |         | 17 of 30      |

The gate asks for a win on both log-loss and ROC-AUC. The candidate has clearly better probabilities but ranks the
field marginally worse (−0.002 AUC, one podium place in thirty, both within noise). It is **not published**; 0.2.2
stays active. The recipe was not tuned after seeing this result: choosing among variants on ten test races would be
fitting to the test fold.

What this says: with complete data and a current history the 2022–2025 model already handles 2026, because its
strongest features (grid, qualifying gap, form) carry over the rule change. A retrain is worth another run once the
first rounds of 2027 give it more recent data; `scripts/retrain.py` makes that one command.

The corrected team form is in use for the incumbent as well. On the backtest it scores the same with it.

Deployed and re-run on 2026-12-10: round 22 is predicted and evaluated (two of three). With the corrected team form the
backfilled rounds changed in three places (round 18: three to two, rounds 19 and 21: one to two). The season review
now covers twelve races: the model hit 22 of 36 podium places, the grid 20. The explanations of the seven backfilled
rounds name the normalised probability; rounds 12–15 and 17 keep their original wording.

# 018 – A model that has seen 2026

## Why

The active model was trained on 2022–2025. 2026 brought the largest rule change in the sport's history, and the model
has never seen a race under it. Two things stood in the way of a retrain and are now solved: the history holds all of
2026 (spec 016), and one feature was wrong.

`constructor_form` was a rolling mean over the team's last five _rows_. A team has two rows per race, so the second-
listed driver's value included the team-mate's points from the very race being predicted. In training that is leakage;
at inference the target race carries a placeholder of zero points, so the same feature meant something else there.

## What

- **US-1** As the maintainer I get a team form that looks at past races only and means the same in training and in
  serving.
- **US-2** As the maintainer I can retrain from the published history with one command, and the command tells me
  whether the new model is better than the active one before anything is published.
- **US-3** As a visitor I get predictions from a model that knows the 2026 cars, if and only if it is measurably
  better.

- **US-4** As a visitor I get a prediction for a race whose qualifying has no lap times at Jolpica.
  - Round 22 of 2026 (Qatar) has the classification there but no times, so it could not be predicted. OpenF1's
    `session_result` holds Q1–Q3 per driver; it fills the gap when Jolpica has none.

- **US-5** As a visitor I read an explanation that names the same percentage as the row it belongs to.
  - The explanation prompt received the raw model output (for example 90 %), while the site shows the value
    normalised to three podium places (59 %). The prompt now receives the normalised value. A manual re-run can
    rewrite cached explanations (`refresh_explanations`); the scheduled trigger never does.

## Acceptance

1. Changing a team-mate's result of a race does not change any feature of that race (test).
2. The retrain command runs a backtest on races the candidate has not seen and reports, for candidate and incumbent:
   log-loss, ROC-AUC, podium places hit, and the grid baseline's hits.
3. The existing roll-out gate decides (better on both log-loss and ROC-AUC); a candidate that fails is not published.
4. The model card states the backtest result and how the published model was fitted.

## Out of scope

New features, hyper-parameter search, learned calibration.

# 025 – Tasks

- [x] T1 `jolpica.py` with tests
- [x] T2 `data.py` and `inference.py` on Jolpica and OpenF1, FastF1 removed everywhere
- [x] T3 Compare with the deployed function for one race, refresh twelve rounds in one run (dry)
- [x] T4 Deploy F1-Inference, run one prediction

## Outcome (2026-12-10)

- Deployed. A prediction for round 23 ran in 32 seconds including the cold start; before, the dead archive alone
  cost about fifty requests per race.
- History 0.2.3 is active. It was built for rounds 12–23 in one process (five minutes, paced for OpenF1) and matches
  0.2.2 in every column except round 22's qualifying (now present) and two race names.
- The image shrank only from 604 to 594 MB: xgboost, shap, pandas and scikit-learn are the bulk, not FastF1.
- Left as it was: the cold start still exceeds Lambda's ten-second init phase (it continues in the invoke phase).

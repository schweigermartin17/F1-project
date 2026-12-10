# 025 – Plan

- `f1pred/jolpica.py`: a small client (standard library, throttled, retried on HTTP 429) with `qualifying`,
  `race_results` and `rounds_for_year`. Results come back as frames with the column names the existing helpers
  already use (`Abbreviation`, `TeamName`, `Q1`…`Q3` as timedeltas), so the feature logic does not change.
- `data.py`: `load_race` and `rounds_for_year` replace the FastF1 loaders; practice and rain come from OpenF1 only.
  The helpers that existed to survive FastF1's failures (`loaded`, cache set-up, lap normalisation) go.
- `inference.py`: `load_quali` replaces `fastf1_load_quali`; `quali_was_wet` asks OpenF1 only.
- Lambda adapter, Dockerfile, CDK environment, `pyproject.toml`, lock file: FastF1 removed.
- Scripts and the notebook use the new loader names.

## Cost

Fewer requests per prediction and a smaller image; nothing new.

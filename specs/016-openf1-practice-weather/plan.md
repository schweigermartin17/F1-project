# 016 – Plan

## New module `ml/src/f1pred/openf1.py`

Stdlib-only client, every function takes an injectable `fetch_json`.

- `weekend_sessions(race_date, fetch_json)` – sessions that started in the three days up to the race day, by name.
- `practice_laps(session_key, stint_offset, fetch_json)` – `/laps`, `/stints`, `/drivers` → `PRACTICE_LAP_COLUMNS`.
  A lap is accurate when it has a lap time and all three sector times, the sectors add up to the lap time, it is not a
  pit-out lap and not the last lap of its stint (the in-lap). That mirrors FastF1's `IsAccurate` closely: measured on
  2026 R11 and 2025 R24, best-lap gap and laps count are identical, long-run pace correlates at 0.96–0.99.
- `practice_features(race_date, fetch_json)` – pace from FP2+FP3, laps count from FP1–FP3, using the existing helpers
  in `data.py` (Constitution III). Sprint weekends have FP1 only: pace features stay empty, as before.
- `session_was_wet(race_date, session_name, fetch_json)` – moved here from `inference.py`, generalised to any session.
- Default `fetch_json` keeps at least 0.4 s between requests (OpenF1 allows 3/s) and retries once on HTTP 429.

## Callers

- `inference.fastf1_load_practice` → `load_practice`: OpenF1 first, FastF1 as fallback. The Lambda wires `load_practice`.
- `data._practice_features_by_driver(year, rnd, race_date)`: FastF1 first (cached seasons), OpenF1 when empty.
- `data.fastf1_load_race`: rain flag from OpenF1 `Race` weather when FastF1 has none.

## Team names

`data.canonical_constructor(name, year)` maps the Jolpica spelling to the history's. Used by `fastf1_load_race` and
`fastf1_load_quali`. `build_race_features` warns when a qualifying team is missing from the history.

## Backfill again

Rounds 16, 18–21 and 23 are predicted again with model 0.2.1 and its history (which ends at round 11, so no result of
the predicted race can leak into its own features), then evaluated again.

## History refresh

`refresh_history.py --version 0.2.1 --target-version 0.2.2 --year 2026 --rounds 12-23`, then `ACTIVE_MODEL_VERSION` and
`MODEL_PROVENANCE` to 0.2.2 and deploy `F1-Pipeline` and `F1-Inference`.

## Cost

Ten extra HTTP requests per prediction, no new AWS resources. One more ~0.2 MB object in S3.

## Risk

OpenF1 answers 401 while a session is live. The prediction runs 60 minutes before the race, when practice and
qualifying are historical; if OpenF1 locks earlier than the session start, the features fall back to neutral values and
a warning is logged.

# 014 – Plan

- `ml/src/f1pred/inference.py`: `quali_was_wet(quali, race_date, fetch_json)` replaces the inline weather read.
  Order: FastF1 weather, then OpenF1 (`/sessions` for the qualifying in the three days up to the race, then
  `/weather?session_key=`), then `False` with a warning. `fetch_json` is injected so the test needs no network.
- Deploy `F1-Inference` (Docker image rebuild). No new resources, no change in the monthly footprint.
- Backfill: invoke the inference lambda once per missing round with the same event the scheduler sends, then the
  evaluation lambda with the archived race session. Rounds whose race session was never archived (schedule sync
  failure) are evaluated against the Jolpica result instead; how is decided once the archive has been inspected.
- Marking backfilled predictions: derived from data already stored (`created_at` later than the race date), so no
  schema change is needed. The season review counts them separately.

# 025 – Without FastF1

## Why

FastF1 was the project's way to historical race data. Its live-timing archive stopped delivering in autumn 2026 and
took six predictions with it (spec 014). Since then the code only uses FastF1 as a wrapper around Jolpica for results
and qualifying, and pays for that wrapper:

- every race still triggers about fifty requests to the dead archive before FastF1 gives up, which makes a
  prediction slower and exhausts FastF1's own limit of 500 calls an hour after nine races of a history refresh;
- the prediction image carries FastF1 and its dependencies;
- team names, missing lap times and missing weather each needed a workaround for the way FastF1 fails.

## What

- **US-1** As a visitor I get the prediction from data sources that are known to work: Jolpica for classification
  and lap times of qualifying, OpenF1 for practice, weather and as the fallback for qualifying times.
- **US-2** As the maintainer I refresh a whole season's history in one run.
- **US-3** As the maintainer I have one less dependency to watch before the 2027 season.

## Acceptance

1. No module imports FastF1; it is gone from the package's dependencies and from the prediction image.
2. For 2026 round 23 the features built the new way equal the ones the deployed function produced (same drivers,
   same qualifying and practice values).
3. A history refresh of twelve rounds completes in one process.
4. Unit tests cover the Jolpica parsing and both loaders without network access.

## Out of scope

Retraining. The training notebook of the 0.1 and 0.2 models stays as a record of how they were built; it no longer runs, `scripts/retrain.py` has taken its place.

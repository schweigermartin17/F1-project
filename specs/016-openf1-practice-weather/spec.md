# 016 – Practice and weather from OpenF1

## Why

The practice features (best-lap gap, long-run pace, laps driven) and the rain flag came from FastF1's live-timing
archive. Since late October 2026 that archive returns nothing, for any season. Spec 014 kept the prediction alive, but
it now runs on qualifying and form alone, and the model history cannot be extended past round 11 of 2026 with complete
rows.

## What

- **US-1** As a visitor I get predictions that use the weekend's practice running again.
  - The inference function reads FP1–FP3 laps from OpenF1 and computes the same three features as before.
  - If OpenF1 has nothing, the prediction still runs with the neutral fill values (unchanged behaviour).
- **US-2** As the maintainer I can extend the model history with complete rows.
  - Loading a finished race fills practice features and the rain flag from OpenF1 when the archive has none.
  - The history is refreshed through the last race of 2026 and published as a new model version.

## Acceptance

- For a weekend where both sources existed (2026 round 11, 2025 round 24), best-lap gap and laps count from OpenF1
  equal the stored values; long-run pace correlates above 0.95.
- Unit tests cover the lap normalisation, the session lookup and both fallbacks without network access.
- A local end-to-end run for a 2026 race shows non-neutral practice features.

## Out of scope

Retraining the model; qualifying results (Jolpica via FastF1 still works).

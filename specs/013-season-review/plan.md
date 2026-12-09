# 013 – Plan

- `lib/season-review.ts`: `isSeasonOver`, `loadSeasonRounds` (podium and grid per round, read from the stored
  Jolpica snapshot: a finished season does not change, and 46 live requests per render would hit the rate limit),
  `buildSeasonReview` (pure: tallies, winners, rows). Hits are counted with the existing
  `diffPredictionVsActual`/`hitCount`/`gridTop3Codes`, so the review and the per-race baseline card agree.
- `race-result-api.ts` / `quali-api.ts`: export the parsers so the snapshot answers go through the same schema.
- `components/review/SeasonReview.tsx` plus `review.module.css`: server component, no client code.
- `page.tsx`: build the review in `liveData` when the season is over and no round is pinned. The review carries
  the page's `h1`; `WeekendHeader` gets `titleAs` and renders an `h2` below it.
- The snapshot must be refreshed after the final round (`pnpm snapshot`), otherwise later rounds are missing.

# 020 – The turn of the season

## Why

Both sites ask Jolpica for the "current" season. At some point in the winter that answer flips from 2026 to 2027.
From that moment the start pages would show a season without a single result: no podium, no standings, no charts,
no review, and the whole of 2026 would be unreachable, although it is everything the project has to show.

## What

- **US-1** As a visitor in the winter I keep seeing the finished season, with a line that says when the new one
  starts.
- **US-2** As a visitor ten days before the first race I see the new season's first weekend by default.
- **US-3** As a visitor during 2027 I can still open the 2026 review and every 2026 race, by a link that stays valid.

## Acceptance

1. Without a `season` parameter the sites show the current season, except while its first race is more than ten days
   away: then they show the previous one and name the start date and first race of the new one.
2. `?season=2026` pins a season on both sites; round, session and driver links keep it.
3. A season before the first one with predictions (2026) or after the current one falls back to the default.
4. During a running season the predictor links to the previous season's review.
5. No hard-coded season year remains in page titles or headings.

## Out of scope

A snapshot of the 2027 season (taken once it has results); merging the two apps.

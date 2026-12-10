# 020 – Plan

`@f1/shared/season.ts`, pure: `chooseSeason(param, currentSchedule, now)` returns the season to show, the default
season (what an empty parameter means today), the current season, and the upcoming season's first race while in
pre-season. `seasonParam(choice)` gives the value links must carry, or null when the shown season is the default.

Both apps: load the current schedule, choose, and load the chosen season's schedule and standings by explicit year
(`…/2026/…` instead of `…/current/…`) when it differs. Explicit years also hit the stored snapshot, so 2026 stays
available without Jolpica.

- Predictor: `getSeasonSchedule(season?)`, `getDriverStandings(season?)`; the round selector and the review's race
  links carry the season; a notice above the page names the upcoming season or links back to the current one and to
  last season's review.
- Dashboard: `getSchedule/getDriverStandings/getConstructorStandings(season?)`; the explorer bar already merges
  search parameters, the calendar links add the season; headings use the shown season.

## Cost

One extra cached Jolpica request per page render in pre-season.

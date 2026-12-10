# 021 – A season to show all year, and a link worth sharing

## Why

Every season screen asks Jolpica for the season `current`. Some day between the last race and the first race of
the next year Jolpica points `current` at the new season. From that day on both sites show a calendar without
results, empty standings and no season review, until the first race in March. That is the stretch in which the
project is shown to recruiters.

A shared link also looks unfinished: no preview image, no icon, English titles on a German page, and the framework's
default pages for errors and unknown addresses.

## User stories

- **US-1** As a visitor in January I see the finished season (review, final standings, race analyses) and a clear
  note on when the next one starts.
- **US-2** As a visitor I can switch to another season, and the link I copy shows the same season to whoever opens it.
- **US-3** As someone who receives a link I see a title, a description and an image that say what this is.
- **US-4** As a visitor who hits an error or a wrong address I am told what happened in German and get a way back.

## Acceptance criteria

1. Every season screen works with one explicit season. No screen depends on what `current` means upstream, beyond
   the one request that finds out which season is announced.
2. Without a season in the URL the newest season with results is shown:
   - mid-season and after the last race: the running season;
   - once the next season is announced but has no result: the finished season, plus a note naming the first race
     of the next one and its date;
   - once the first race of the new season has a result: the new season;
   - with the API unreachable: the newest season with results in the stored snapshot.
3. `?season=` selects a season; a control on the page sets it. Round, session and driver links keep it. A value
   that is not a selectable season falls back to the default instead of failing.
4. Where a season has no data of a kind, the page says so: no standings before the first race, no prediction for
   rounds the model did not run in, no stored review for a season outside the snapshot.
5. The snapshot fallback is not weaker than before, and refreshing it for one season keeps the others.
6. Both apps have a metadata base, German titles and descriptions per page, Open Graph and Twitter data, an icon
   and a preview image in the look of spec 017.
7. Both apps have an error page, a not-found page and, where a page waits for upstream data, a loading state, each
   in the look of spec 017 and with a way back.
8. The default-season rule is a pure, tested function. The start pages make no more upstream requests than before,
   except one for the announced calendar while the default season is the previous one.

## Out of scope

Seasons before 2023 on the dashboard (no practice data in OpenF1) and before 2026 on the predictor (no model, so no
prediction and no review). Lap-by-lap data in the snapshot. Deploying.

## Risks

- When Jolpica switches `current`, and what it answers for a season without races, is not documented. The rule
  therefore reads the calendar and asks for standings only in the days after the first race.
- Each stored season adds about 0.9 MB to the snapshot. It stays server-side.

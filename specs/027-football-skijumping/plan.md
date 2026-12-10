# 027 – Plan

## Common

- `SportEvent.allDay`: an event with a date only. `buildAgenda` keeps it until its day (Central European time)
  is over and sorts it at the start of that day.
- Registry: `football` becomes live, `wintersport` is replaced by `skispringen`.
- `HUB_URL` → `https://sport.schweiger.business`. `ops/waechter.py` gets the hub as a third site.

## Football

- `sports/football/espn.ts`: `site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard` (optionally
  `?seasontype=2&week=N&dates=<year>`) and `/apis/v2/sports/football/nfl/standings?level=3`. Zod-validated,
  5 minutes revalidation, failure → `null`.
- `sports/football/nfl.ts` (pure): week choice (1–18), record text, game state.

## Ski jumping

- `sports/skispringen/wikipedia.ts`: one request for the wikitext of
  `<year>–<yy> FIS Ski Jumping World Cup` through the MediaWiki API, 30 minutes revalidation.
- `sports/skispringen/parse.ts` (pure, tested against excerpts of the real article): cut a section by its
  headings; read calendar rows (number, date, place carried across row spans, hill size, podium) and standings
  rows (rank, athlete or nation, points, "after x of y events").
- Nation codes are printed as text (AUT, NOR); no flag images.

## Cost

None.

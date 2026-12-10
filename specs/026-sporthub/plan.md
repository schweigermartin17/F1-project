# 026 – Plan

## Shape

- New workspace `apps/hub` (`@f1/hub`, Next.js 16, same setup as the other apps, own Vercel project).
- `src/sports/registry.ts` lists the sports: slug, name, status (`live` or `planned`), and for live sports a
  `loadSummary()` that returns the same small shape for every sport:
  `{ headline, lines[], events[] }` – what the overview tile and the common agenda need. Everything else of a
  sport stays inside `src/sports/<slug>/` and its page under `src/app/<slug>/`.
- `agenda.ts` (pure): merge the events of all summaries, drop the past, sort by time, keep the first N.

## Formula 1

- The Jolpica season loaders move from `apps/dashboard/src/lib/f1-api.ts` to `@f1/shared/f1-season`
  (server-only export, like `@f1/shared/jolpica`); the dashboard file re-exports them. One new loader:
  `getRaceWinners(season)` from `/{season}/results/1/`.
- The hub uses `chooseSeason` (spec 020), so the winter shows the finished season and announces the next one.
- `HUB_URL` in `site-nav.ts`; both Formula 1 headers link to it once the address exists.

## Football

- Source: OpenLigaDB (`api.openligadb.de`, no key, data under ODbL → credited in the footer).
  `getbltable/bl1/{season}`, `getmatchdata/bl1/{season}/{matchday}`, `getcurrentgroup/bl1`,
  `getgoalgetters/bl1/{season}`. Zod-validated, 5 minutes revalidation, failure → `null`.
- `season.ts` (pure): the Bundesliga season of a date (July onwards → that year), zone of a table position,
  final score of a match (result type 2), matchday clamp.
- Page `/fussball?spieltag=N`: table, matchday with previous/next links, scorers.

## Look

Tokens, base CSS and `@f1/ui` as they are. The hub adds one CSS module. Sport tiles are white panels with a
dark screen strip for the figures; planned sports are quiet outlined tiles.

## Cost

A third Vercel project on the free plan. No AWS change.

## Risks

- OpenLigaDB is run by volunteers; entries can lag. The page shows what the source has and when a match kicks
  off, nothing derived.
- Jolpica rate limits: the hub adds three requests per hour and falls back to the stored snapshot like the
  other apps; race winners are not in the snapshot and show a note when Jolpica is down.

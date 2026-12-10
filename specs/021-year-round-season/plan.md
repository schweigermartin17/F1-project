# 021 – Plan

## Part A: the season

```
?season= ─┐
          ├─ loadSeasonContext (per app, React cache) ─→ { season, schedule, isDefault, options, upcoming }
current/ ─┘        │ resolveDefaultSeason (pure, @f1/shared)
                   └ probe <season>/driverstandings only while the calendar leaves it open
```

- `packages/shared/src/season.ts` (pure, no data import):
  - `resultsEvidence(races, now)`: `none` (no race on or before today), `certain` (two races before today), `open`
    (a race today, or exactly one before today).
  - `resolveDefaultSeason({ current, currentHasResults, fallbackSeason, now })` → `{ season, basis, upcoming }`.
    `none` → previous season, `upcoming` carries the opener. `certain` → current. `open` → the probe decides; without
    an answer a race from yesterday or earlier counts, a race today does not. No `current` → `fallbackSeason`.
  - `parseSeasonParam(value, { earliest, latest })`, `seasonOptions(earliest, latest)`, `seasonQuery(...)` for links.
- Each app keeps its own Jolpica client (as before, Constitution III shares rules, not fetch code). Its accessors
  take a season: `getSchedule(season)`, `getDriverStandings(season)`, `getConstructorStandings(season)`. A new
  `getCurrentSeason()` is the only caller of `current/`. `lib/season.ts` in each app holds `loadSeasonContext`.
  The probe requests the same URL with the same options as the standings accessor, so the fetch cache serves both.
- Selectable seasons: dashboard 2023 to the announced season, predictor 2026 (first season of the model) to the
  announced season. With a single option the predictor shows no control.
- Dashboard: season select in `ExplorerBar` (changing it drops `round` and `driver`), `CalendarRail` links carry
  the season, headings and titles use the selected season, `SeasonStatus` replaces the bare `NextRaceHero`: next
  race, or the opener of the next season, or "season finished, next calendar not published", or "you are looking
  at an older season". Standings cards get a note for a season without a race.
- Predictor: `SeasonNotice` above the review, season select next to the round select, `RoundSelector` and the
  review's race links keep the season, `StandingsMini` and the review say what a season lacks.
- `/live` already falls back to the previous year's sessions (spec 009) and does not use `current`; unchanged.

### Snapshot

`jolpica-fetch.ts` reads `seasons: { "<year>": { lastRound, takenAt } }` and derives it from the old top-level
fields when absent, so the stored file needs no rewrite. `current` maps to the newest stored season, `<season>/last`
to that season's last round. `scripts/snapshot-jolpica.mjs` merges: it replaces the entries of the season it
fetched and keeps the rest; top-level `season` stays the newest season with a result. Its default season is no
longer the calendar year but the newest season with results (a run in January must not replace 2026 by an empty
2027). `loadSeasonRounds` reads any stored season; a finished season with no podium at all gets a sentence instead of an
empty review table.

### Requests per start page (Jolpica)

|                                   | dashboard before | after | predictor before | after |
| --------------------------------- | ---------------- | ----- | ---------------- | ----- |
| mid-season, or before the switch  | 4 + laps         | same  | 4–5              | same  |
| after the switch, before race one | 4 (all empty)    | 5     | 4 (all empty)    | 5–6   |

All through the existing fetch cache (1 h, results 24 h, laps 30 d).

## Part B: sharing and failure

- `metadataBase` from `DASHBOARD_URL` / `PREDICTOR_URL` in `@f1/shared` (the same hosts as the CORS allow-list in
  `infra/bin/app.ts`), overridable with `NEXT_PUBLIC_SITE_URL` for previews.
- `siteMetadata()` (layout) and `pageMetadata()` (pages) in `@f1/shared` build titles, descriptions, Open Graph and
  Twitter data once for both. Page titles are absolute (`<Seite> · F1 Race Intelligence`): a layout's title template
  does not reach pages of its own segment, which is where both start pages live.
- `app/icon.tsx` and `app/opengraph-image.tsx` use `ImageResponse` from `next/og` (part of Next 16, no new
  dependency), colours from `DESIGN_TOKENS`. The shared drawing lives in `@f1/shared/og`. Type is the Geist face
  that ships with `next/og`: Archivo is only available as a variable web font, which the renderer cannot read.
- `app/error.tsx` (client, retry + home), `app/not-found.tsx`, `app/loading.tsx` (and `live/loading.tsx`), styled
  by a few classes in `base.css` (`statusPage`, `skeleton`).

## Cost

None.

## Tests

Unit tests for the season rule (the five cases and the probe window), the snapshot key mapping with several
seasons, `loadSeasonRounds` across seasons, link building, metadata. Component tests for the notices. The Playwright
smokes are brought in line with the current pages; they run only where browsers are installed.

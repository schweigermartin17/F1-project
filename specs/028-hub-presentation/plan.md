# 028 – Plan

- `sports/week.ts` (pure, tested) replaces `agenda.ts`: `buildWeek` groups events by Central European day and
  sport, `nextEvent` picks a sport's next one.
- `StandingLine.share` (0–1) feeds the tile bars; each summary computes it against its leader.
- Sport identity: `[data-sport]` sets `--sport` (fill) and `--sport-ink` (text on the light page) in the hub's
  global CSS; `SportIcon` holds four own line drawings.
- `components/Stats.tsx`: the strip of figures, numbers counted up by `@f1/ui`.
- Pure additions with tests: `winnerStats().tally`, Bundesliga `tableFigures`, NFL `seeding` and `nflFigures`,
  ski jumping `winTally`.
- No new dependency, no new request, no cost.

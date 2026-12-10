# 029 – Plan

- `components/Stage.tsx`: the dark block with two blurred colour fields (`--glow-a`, `--glow-b`), drifting
  slowly by CSS animation. `PageHead` renders into it and takes the figures; `Stats` loses its own background.
- `components/NextUp.tsx` (client): server renders day and time; after mount it shows the remaining time and
  updates every 30 seconds.
- `SiteHeader`: own classes (`hubBar`) instead of the shared `siteHeader`, so the Formula 1 sites keep theirs.
- Hub-only overrides for `.panel` and `.screen` in the hub's `globals.css`.
- No new dependency, no data change.

# 011 – Season data that survives an unreachable API

## Why

Since autumn 2026 both sites show "Daten gerade nicht verfügbar" everywhere. Jolpica sits behind a bot filter
that answers the default Node user agent with HTTP 403 (a challenge page). Every server-side fetch failed, and
every screen fell back to its empty state. A portfolio piece that shows nothing is worse than none.

## User stories

- As a visitor I see the season (calendar, results, qualifying, standings, track winners) even when Jolpica
  is unreachable, rate-limited or blocks the server.
- As the owner I can refresh the stored season with one command after a race weekend.

## Acceptance criteria

1. Requests to Jolpica identify the project with an honest user agent.
2. If a request fails (network, non-200, timeout) the answer comes from a stored snapshot of the season; the
   schemas that validate live answers validate the snapshot too.
3. Screens whose data is in neither place keep their existing empty state.
4. `pnpm snapshot` rewrites the snapshot; it is plain data, reviewed like code.

## Out of scope

Lap-by-lap data (race progression) is not stored; it is too large and stays live-only.

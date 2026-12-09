# 011 – Plan

- `scripts/snapshot-jolpica.mjs` fetches schedule, both standings, results and qualifying of every driven
  round and the winners of every circuit, drops the Wikipedia links, and writes
  `packages/shared/src/data/jolpica-snapshot.json` (`{season, lastRound, takenAt, entries}`; key = path without
  query, e.g. `2026/5/results`).
- `packages/shared/src/jolpica-fetch.ts` exports `jolpicaFetch(url, init)`: live request with the project
  user agent and a 6 s timeout; on any failure a `Response` built from the snapshot. `current` maps to the
  snapshot season, `current/last` to its last driven round, a `limit` query trims the result lists.
  Exported as `@f1/shared/jolpica` so the 0.9 MB of data never reaches a client bundle.
- Every Jolpica call site in both apps swaps `fetch` for `jolpicaFetch`; nothing else changes there.

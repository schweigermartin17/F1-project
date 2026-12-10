// Pure part of the snapshot script (spec 021): folds one freshly fetched season into the stored snapshot
// without losing the other seasons. Tested in packages/shared/__tests__/snapshot-merge.test.ts.

/** The per-season index of a snapshot; derived from the top-level fields of a snapshot written before spec 021. */
export function seasonIndex(snapshot) {
  if (!snapshot) return {};
  if (snapshot.seasons) return { ...snapshot.seasons };
  return {
    [String(snapshot.season)]: { lastRound: snapshot.lastRound, takenAt: snapshot.takenAt },
  };
}

/**
 * @param previous the stored snapshot, or null
 * @param update `{ season, lastRound, takenAt, entries }` of the season just fetched
 */
export function mergeSnapshot(previous, update) {
  const prefix = `${update.season}/`;
  const kept = Object.fromEntries(
    Object.entries(previous?.entries ?? {}).filter(
      ([key]) => key !== String(update.season) && !key.startsWith(prefix),
    ),
  );
  const seasons = {
    ...seasonIndex(previous),
    [String(update.season)]: { lastRound: update.lastRound, takenAt: update.takenAt },
  };
  // The top-level fields name the newest season with a result: what the pages fall back to.
  const withResults = Object.keys(seasons)
    .map(Number)
    .filter((s) => (seasons[String(s)]?.lastRound ?? 0) > 0)
    .sort((a, b) => b - a);
  const season = withResults[0] ?? update.season;
  const meta = seasons[String(season)];
  return {
    season,
    lastRound: meta.lastRound,
    takenAt: meta.takenAt,
    seasons,
    entries: { ...kept, ...update.entries },
  };
}

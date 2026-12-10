/**
 * Which season a page shows when the URL names none (spec 021).
 *
 * Jolpica's `current` moves to the new season at an unannounced point between the last race and the first race
 * of the next year. A page that follows it shows an empty calendar for weeks. The rule here reads the announced
 * calendar instead: a season counts once it has a result. Pure, no data import; both apps feed it from their own
 * Jolpica client.
 */

export interface SeasonRaceRef {
  round: number;
  /** Race day, `YYYY-MM-DD` (UTC). */
  date: string;
  name: string;
}

/** The season Jolpica calls `current`, with its calendar (possibly empty). */
export interface AnnouncedSeason {
  season: number;
  races: ReadonlyArray<SeasonRaceRef>;
}

/** A season that is announced but has no result yet. `opener` is null while its calendar is unpublished. */
export interface UpcomingSeason {
  season: number;
  opener: SeasonRaceRef | null;
}

export interface DefaultSeason {
  season: number;
  /** `current`: the announced season has results. `previous`: it has none yet. `fallback`: nothing was known. */
  basis: "current" | "previous" | "fallback";
  upcoming: UpcomingSeason | null;
}

/**
 * What the calendar alone says about results in a season.
 * `none`: no race on or before today. `certain`: two races lie before today. `open`: in between, the days around
 * the first race, when only a look at the data can tell.
 */
export type ResultsEvidence = "none" | "open" | "certain";

function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function resultsEvidence(races: ReadonlyArray<SeasonRaceRef>, now: Date): ResultsEvidence {
  const today = utcDay(now);
  const before = races.filter((r) => r.date < today).length;
  if (before >= 2) return "certain";
  return before === 1 || races.some((r) => r.date === today) ? "open" : "none";
}

export interface DefaultSeasonInput {
  /** `null` when neither the API nor the stored snapshot answered. */
  current: AnnouncedSeason | null;
  /** Answer of the results probe; only consulted while the evidence is `open`. `null` = no answer. */
  currentHasResults: boolean | null;
  /** The newest season with results in the stored snapshot. */
  fallbackSeason: number;
  now: Date;
}

export function resolveDefaultSeason(input: DefaultSeasonInput): DefaultSeason {
  const { current, currentHasResults, fallbackSeason, now } = input;
  if (!current) return { season: fallbackSeason, basis: "fallback", upcoming: null };

  const evidence = resultsEvidence(current.races, now);
  const today = utcDay(now);
  const hasResults =
    evidence === "certain" ||
    (evidence === "open" && (currentHasResults ?? current.races.some((r) => r.date < today)));
  if (hasResults) return { season: current.season, basis: "current", upcoming: null };

  const opener = [...current.races].sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  return {
    season: current.season - 1,
    basis: "previous",
    upcoming: { season: current.season, opener },
  };
}

/** A `?season=` value as a selectable season, or null. Strict: four digits inside the range. */
export function parseSeasonParam(
  value: string | undefined,
  range: { earliest: number; latest: number },
): number | null {
  if (value === undefined || !/^\d{4}$/.test(value)) return null;
  const season = Number(value);
  return season >= range.earliest && season <= range.latest ? season : null;
}

/** Selectable seasons, newest first. */
export function seasonOptions(earliest: number, latest: number): number[] {
  const out: number[] = [];
  for (let season = latest; season >= earliest; season--) out.push(season);
  return out;
}

/**
 * The query string of a link inside a season: `?season=2025&round=3`. `season` is null while the default season
 * is shown, so default links stay short and keep meaning "the newest season". Empty values are left out.
 */
export function seasonQuery(
  season: number | null,
  extra: Record<string, string | number | null | undefined> = {},
): string {
  const params = new URLSearchParams();
  if (season !== null) params.set("season", String(season));
  for (const [key, value] of Object.entries(extra)) {
    if (value !== null && value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

// ─── The season a page works with ────────────────────────────────────────────

export interface SeasonContext<R extends SeasonRaceRef = SeasonRaceRef> {
  season: number;
  /** The explicit `?season=` to carry in links; null while the default season is shown. */
  seasonParam: number | null;
  defaultSeason: number;
  /** Selectable seasons, newest first. */
  options: number[];
  /** Set while the default is the previous season: the announced one and its first race. */
  upcoming: { season: number; opener: R | null } | null;
  /** The calendar of `season`; null when it could not be loaded. */
  schedule: R[] | null;
  /** The shown season is announced but has no result yet. */
  notStarted: boolean;
}

/** What an app's Jolpica client contributes. Each app passes its own accessors and race shape. */
export interface SeasonDeps<R extends SeasonRaceRef = SeasonRaceRef> {
  /** The season upstream calls `current`, with its calendar: the one request that may say `current`. */
  getCurrentSeason: () => Promise<{ season: number; races: R[] } | null>;
  getSchedule: (season: number) => Promise<R[] | null>;
  /** true / false, or null without an answer. */
  hasSeasonResults: (season: number) => Promise<boolean | null>;
  fallbackSeason: number;
  /** The oldest season this app can show something for. */
  earliestSeason: number;
}

/**
 * Resolves `?season=` against what is announced upstream. Requests: the announced calendar, always; the
 * results probe only while `resultsEvidence` is `open`; one more calendar only when the season shown is not the
 * announced one.
 */
export async function loadSeasonContext<R extends SeasonRaceRef>(
  param: string | undefined,
  now: Date,
  deps: SeasonDeps<R>,
): Promise<SeasonContext<R>> {
  const current = await deps.getCurrentSeason().catch(() => null);
  const currentHasResults =
    current && resultsEvidence(current.races, now) === "open"
      ? await deps.hasSeasonResults(current.season).catch(() => null)
      : null;
  const def = resolveDefaultSeason({
    current,
    currentHasResults,
    fallbackSeason: deps.fallbackSeason,
    now,
  });

  // An announced season without a calendar has nothing to show, so it is not offered.
  const latest = current && current.races.length > 0 ? current.season : def.season;
  const earliest = Math.min(deps.earliestSeason, def.season);
  const seasonParam = parseSeasonParam(param, { earliest, latest });
  const season = seasonParam ?? def.season;
  const schedule =
    current && season === current.season
      ? current.races
      : await deps.getSchedule(season).catch(() => null);

  const openerRound = def.upcoming?.opener?.round;
  const opener = current?.races.find((r) => r.round === openerRound) ?? null;

  return {
    season,
    seasonParam,
    defaultSeason: def.season,
    options: seasonOptions(earliest, latest),
    upcoming: def.upcoming ? { season: def.upcoming.season, opener } : null,
    schedule,
    notStarted: def.upcoming?.season === season,
  };
}

/**
 * Which season a page shows (spec 020). Both sites ask Jolpica for the "current" season, and that
 * answer flips to the new year some time in the winter. Until shortly before its first race a new
 * season has nothing to show, so the finished one stays the default.
 */

/** The first season with predictions; nothing earlier can be pinned. */
export const FIRST_SEASON = 2026;
/** From this many days before its first race on, the new season is the default. */
export const PRESEASON_DAYS = 10;

export interface SeasonRace {
  round: number;
  /** YYYY-MM-DD */
  date: string;
  name: string;
}

export interface SeasonChoice {
  /** The season to show. */
  season: number;
  /** What an empty `season` parameter resolves to today. */
  defaultSeason: number;
  /** The season Jolpica calls current. */
  currentSeason: number;
  /** The new season's first race while it is still more than `PRESEASON_DAYS` away. */
  upcoming: { season: number; date: string; name: string } | null;
}

function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(toISO) - Date.parse(fromISO)) / 86_400_000);
}

/** Pure. `current` is the schedule Jolpica returns for "current"; null when it is empty. */
export function chooseSeason(
  param: string | undefined,
  current: readonly SeasonRace[],
  now: Date,
): SeasonChoice | null {
  const first = [...current].sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!first) return null;
  const currentSeason = Number(first.date.slice(0, 4));
  const today = now.toISOString().slice(0, 10);

  const preseason =
    daysBetween(today, first.date) > PRESEASON_DAYS && currentSeason - 1 >= FIRST_SEASON;
  const defaultSeason = preseason ? currentSeason - 1 : currentSeason;

  const requested = param !== undefined && /^\d{4}$/.test(param) ? Number(param) : NaN;
  const season =
    Number.isInteger(requested) && requested >= FIRST_SEASON && requested <= currentSeason
      ? requested
      : defaultSeason;

  return {
    season,
    defaultSeason,
    currentSeason,
    upcoming: preseason ? { season: currentSeason, date: first.date, name: first.name } : null,
  };
}

/** The `season` value links must carry to stay on the shown season; null when it is the default. */
export function seasonParam(choice: Pick<SeasonChoice, "season" | "defaultSeason">): string | null {
  return choice.season === choice.defaultSeason ? null : String(choice.season);
}

const MONTHS_DE = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

function longDateDe(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d}. ${MONTHS_DE[m - 1] ?? ""} ${y}`;
}

export interface SeasonNoticeContent {
  /** A sentence to show, or null when only the link matters. */
  text: string | null;
  /** A link to another season; `season: null` means the default one (no parameter). */
  link: { label: string; season: number | null } | null;
}

/**
 * One line about where the visitor is in time: the next season's start during the winter, the way
 * back from an older season, or the way to last season while one runs. Null when there is nothing
 * to say. Pure; both sites render it.
 */
export function seasonNotice(choice: SeasonChoice): SeasonNoticeContent | null {
  const { season, defaultSeason, currentSeason, upcoming } = choice;
  if (season !== defaultSeason) {
    return {
      text: `Du siehst die Saison ${season}.`,
      link: { label: `Zur Saison ${defaultSeason}`, season: null },
    };
  }
  if (upcoming) {
    return {
      text: `Die Saison ${upcoming.season} beginnt am ${longDateDe(upcoming.date)} mit dem ${upcoming.name}. Bis kurz davor steht hier die Saison ${season}.`,
      link: null,
    };
  }
  if (season === currentSeason && season - 1 >= FIRST_SEASON) {
    return { text: null, link: { label: `Zur Saison ${season - 1}`, season: season - 1 } };
  }
  return null;
}

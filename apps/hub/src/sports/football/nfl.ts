/** Pure helpers for the NFL pages (spec 027). */

export const REGULAR_WEEKS = 18;
/** ESPN's season type of the regular season (1 is the preseason, 3 the playoffs). */
export const REGULAR_SEASON = 2;

/** The week a `woche` parameter asks for; anything unusable falls back to the current one. */
export function chooseWeek(param: string | undefined, current: number): number {
  const asked = param !== undefined && /^\d{1,2}$/.test(param) ? Number(param) : NaN;
  if (Number.isInteger(asked) && asked >= 1 && asked <= REGULAR_WEEKS) return asked;
  return Math.min(REGULAR_WEEKS, Math.max(1, current));
}

/** "9-3", with ties only when there are any: "9-3-1". */
export function recordText(wins: number, losses: number, ties: number): string {
  return ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

export interface Ranked {
  wins: number;
  losses: number;
  ties: number;
}

/** Share of games won, a tie counting half, as the league computes it. 0 before the first game. */
export function winShare(t: Ranked): number {
  const games = t.wins + t.losses + t.ties;
  return games === 0 ? 0 : (t.wins + t.ties / 2) / games;
}

/** Best record first; more wins break a tie. */
export function byRecord<T extends Ranked>(teams: readonly T[]): T[] {
  return [...teams].sort((a, b) => winShare(b) - winShare(a) || b.wins - a.wins);
}

export interface Seeded extends Ranked {
  name: string;
  shortName: string;
  seed: number | null;
  pointDiff: number;
  streak: string | null;
}

/** Seeds up to this one reach the playoffs in each conference. */
export const PLAYOFF_SEEDS = 7;

/** A conference in seeding order; teams without a seed go last. */
export function seeding<T extends Seeded>(
  divisions: ReadonlyArray<{ conference: string; teams: readonly T[] }>,
  conference: string,
): T[] {
  return divisions
    .filter((d) => d.conference === conference)
    .flatMap((d) => d.teams)
    .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
}

/** What a seed means if the season ended today. */
export function seedRole(seed: number | null): string {
  if (seed === null || seed > PLAYOFF_SEEDS) return "draußen";
  if (seed === 1) return "Freilos";
  return seed <= 4 ? "Divisionssieger" : "Wildcard";
}

export interface NflFigures {
  bestRecord: { team: string; record: string };
  bestDiff: { team: string; diff: number };
  /** Longest winning streak still running, from ESPN's "W5"; null when nobody is on one. */
  streak: { team: string; games: number } | null;
}

export function nflFigures(teams: readonly Seeded[]): NflFigures | null {
  const best = byRecord(teams)[0];
  if (!best) return null;
  let diff = best;
  let streak: NflFigures["streak"] = null;
  for (const t of teams) {
    if (t.pointDiff > diff.pointDiff) diff = t;
    const won = /^W(\d+)$/.exec(t.streak ?? "");
    if (won && Number(won[1]) > (streak?.games ?? 0)) {
      streak = { team: t.shortName, games: Number(won[1]) };
    }
  }
  return {
    bestRecord: { team: best.shortName, record: recordText(best.wins, best.losses, best.ties) },
    bestDiff: { team: diff.shortName, diff: diff.pointDiff },
    streak,
  };
}

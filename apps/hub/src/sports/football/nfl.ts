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

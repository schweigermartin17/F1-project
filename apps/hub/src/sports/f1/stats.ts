/** Figures the Formula 1 page derives from the list of race winners (spec 026). Pure. */

export interface WinnerLike {
  driver: string;
  constructor: string;
}

export interface WinnerStats {
  races: number;
  drivers: number;
  teams: number;
  /** The driver with the most wins; the earlier winner leads a tie. Null without races. */
  top: { driver: string; wins: number } | null;
}

export function winnerStats(winners: readonly WinnerLike[]): WinnerStats {
  const wins = new Map<string, number>();
  for (const w of winners) wins.set(w.driver, (wins.get(w.driver) ?? 0) + 1);
  let top: WinnerStats["top"] = null;
  for (const [driver, n] of wins) if (!top || n > top.wins) top = { driver, wins: n };
  return {
    races: winners.length,
    drivers: wins.size,
    teams: new Set(winners.map((w) => w.constructor)).size,
    top,
  };
}

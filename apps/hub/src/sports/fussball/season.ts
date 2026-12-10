/** Pure helpers for the Bundesliga pages (spec 026). */

export const MATCHDAYS = 34;

/** The season a date belongs to, named by its first year: July 2026 to June 2027 is 2026. */
export function bundesligaSeason(now: Date): number {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

/** 2026 → "2026/27" */
export function seasonLabel(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, "0")}`;
}

export type Zone = "cl" | "el" | "ecl" | "relegation" | "down";

export const ZONE_LABELS: Record<Zone, string> = {
  cl: "Champions League",
  el: "Europa League",
  ecl: "Conference League (Qualifikation)",
  relegation: "Relegation",
  down: "Abstieg",
};

/**
 * What a table position means at the end of the season. The European places below fourth can
 * shift with the cup winner; this is the regular allocation.
 */
export function zoneOf(position: number): Zone | null {
  if (position >= 1 && position <= 4) return "cl";
  if (position === 5) return "el";
  if (position === 6) return "ecl";
  if (position === 16) return "relegation";
  if (position === 17 || position === 18) return "down";
  return null;
}

/** The matchday a `spieltag` parameter asks for; anything unusable falls back to the current one. */
export function chooseMatchday(param: string | undefined, current: number): number {
  const asked = param !== undefined && /^\d{1,2}$/.test(param) ? Number(param) : NaN;
  if (Number.isInteger(asked) && asked >= 1 && asked <= MATCHDAYS) return asked;
  return Math.min(MATCHDAYS, Math.max(1, current));
}

export interface MatchLike {
  kickoff: string;
  finished: boolean;
  /** Final score, present once the match is finished. */
  score: readonly [number, number] | null;
}

export type MatchState = "finished" | "running" | "upcoming";

/** A match past its kick-off without a final result counts as running; the hub shows no live score. */
export function matchState(match: MatchLike, now: Date): MatchState {
  if (match.finished && match.score) return "finished";
  return Date.parse(match.kickoff) <= now.getTime() ? "running" : "upcoming";
}

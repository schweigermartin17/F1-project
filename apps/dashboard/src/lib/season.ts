/**
 * The season a dashboard page works with (spec 021): `?season=` if it names a selectable one, otherwise the
 * newest season with results. Rule and request budget live in @f1/shared (`loadSeasonContext`); this file
 * plugs in the dashboard's Jolpica client and says what the status block shows.
 */

import {
  loadSeasonContext as resolveSeasonContext,
  type SeasonContext as SharedSeasonContext,
  type SeasonDeps as SharedSeasonDeps,
} from "@f1/shared";
import { snapshotInfo } from "@f1/shared/jolpica";
import { cache } from "react";

import {
  getCurrentSeason,
  getSchedule,
  hasSeasonResults,
  pickNextRace,
  type RaceMeta,
} from "./f1-api";

/** OpenF1 starts in 2023; before that the practice views would be empty. */
export const EARLIEST_SEASON = 2023;

export type SeasonContext = SharedSeasonContext<RaceMeta>;
export type SeasonDeps = Omit<SharedSeasonDeps<RaceMeta>, "earliestSeason">;

const LIVE: SeasonDeps = {
  getCurrentSeason,
  getSchedule,
  hasSeasonResults,
  fallbackSeason: snapshotInfo.season,
};

export function loadSeasonContext(
  param: string | undefined,
  now: Date = new Date(),
  deps: SeasonDeps = LIVE,
): Promise<SeasonContext> {
  return resolveSeasonContext(param, now, { ...deps, earliestSeason: EARLIEST_SEASON });
}

/** One resolution per request: `generateMetadata` and the page share it. */
export const seasonContext = cache((param: string | undefined) => loadSeasonContext(param));

/** What the block under the selector bar says about where the season stands. */
export type SeasonStatus =
  | { kind: "next-race"; race: RaceMeta }
  | { kind: "next-season"; season: number; opener: RaceMeta | null; showing: number }
  | { kind: "finished"; season: number }
  | { kind: "archive"; season: number; defaultSeason: number };

export function seasonStatus(ctx: SeasonContext, now: Date): SeasonStatus | null {
  if (!ctx.schedule) return null;
  const next = pickNextRace(ctx.schedule, now);
  if (next) return { kind: "next-race", race: next };
  if (ctx.season !== ctx.defaultSeason) {
    return { kind: "archive", season: ctx.season, defaultSeason: ctx.defaultSeason };
  }
  if (ctx.upcoming) {
    return {
      kind: "next-season",
      season: ctx.upcoming.season,
      opener: ctx.upcoming.opener,
      showing: ctx.season,
    };
  }
  return { kind: "finished", season: ctx.season };
}

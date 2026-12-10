/**
 * The season the predictor works with (spec 021): `?season=` if it names a selectable one, otherwise the newest
 * season with results. Rule and request budget live in @f1/shared (`loadSeasonContext`); this file plugs in the
 * predictor's Jolpica clients and words the notice at the top of the page.
 */

import {
  loadSeasonContext as resolveSeasonContext,
  type SeasonContext as SharedSeasonContext,
  type SeasonDeps as SharedSeasonDeps,
  seasonQuery,
} from "@f1/shared";
import { snapshotInfo } from "@f1/shared/jolpica";
import { cache } from "react";

import { getCurrentSeason, getSeasonSchedule, type ScheduledRace } from "./schedule";
import { isSeasonOver } from "./season-review";
import { hasSeasonResults } from "./standings-api";

/** The first season the model predicted in. Before it there is neither a prediction nor a review to show. */
export const FIRST_MODEL_SEASON = 2026;

export type SeasonContext = SharedSeasonContext<ScheduledRace>;
export type SeasonDeps = Omit<SharedSeasonDeps<ScheduledRace>, "earliestSeason">;

const LIVE: SeasonDeps = {
  getCurrentSeason,
  getSchedule: getSeasonSchedule,
  hasSeasonResults,
  fallbackSeason: snapshotInfo.season,
};

export function loadSeasonContext(
  param: string | undefined,
  now: Date = new Date(),
  deps: SeasonDeps = LIVE,
): Promise<SeasonContext> {
  return resolveSeasonContext(param, now, { ...deps, earliestSeason: FIRST_MODEL_SEASON });
}

/** One resolution per request: `generateMetadata` and the page share it. */
export const seasonContext = cache((param: string | undefined) => loadSeasonContext(param));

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

/** `2027-03-07` → `7. März 2027`. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d}. ${MONTHS_DE[m - 1] ?? ""} ${y}`;
}

export interface SeasonNotice {
  text: string;
  link?: { href: string; label: string };
}

/**
 * The sentence at the top of the page about where the season stands, or null while races are outstanding in
 * the season on screen. Pure.
 */
export function seasonNotice(ctx: SeasonContext, now: Date): SeasonNotice | null {
  const { season, defaultSeason, upcoming } = ctx;

  if (ctx.notStarted) {
    const opener = upcoming?.opener;
    return {
      text: `Die Saison ${season} hat noch nicht begonnen${
        opener ? `; das erste Rennen ist der ${opener.name} am ${longDate(opener.date)}` : ""
      }. Die Vorhersage erscheint rund eine Stunde vor dem Start, WM-Stand und Saison-Performance füllen sich danach.`,
      link: { href: "/", label: `Zum Rückblick auf ${defaultSeason}` },
    };
  }

  if (season !== defaultSeason) {
    return {
      text: `Du siehst die abgeschlossene Saison ${season}.`,
      link: { href: "/", label: `Zur Saison ${defaultSeason}` },
    };
  }

  if (upcoming) {
    if (!upcoming.opener) {
      return {
        text: `Die Saison ${upcoming.season} ist angekündigt, ihr Kalender steht noch aus. Bis zum ersten Rennen steht hier der Rückblick auf ${season}.`,
      };
    }
    return {
      text: `Die Saison ${upcoming.season} beginnt am ${longDate(upcoming.opener.date)} mit dem ${upcoming.opener.name}. Bis dahin steht hier der Rückblick auf ${season}.`,
      link: {
        href: `/${seasonQuery(upcoming.season)}`,
        label: `Zum ersten Rennwochenende ${upcoming.season}`,
      },
    };
  }

  if (ctx.schedule && isSeasonOver(ctx.schedule, now)) {
    return {
      text: `Die Saison ${season} ist beendet. Der Kalender für ${season + 1} ist noch nicht veröffentlicht; die nächste Vorhersage erscheint rund eine Stunde vor dem ersten Rennen.`,
    };
  }

  return null;
}

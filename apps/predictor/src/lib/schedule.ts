/**
 * Resolves *which* race the landing page shows: the next race at-or-after today
 * (or, once the season is over, the most recent one). Read from the free
 * Jolpica/Ergast schedule — `round` there is the official championship round,
 * which matches the round our inference λ stamps onto each prediction.
 *
 * Server-side only and Zod-validated; any failure resolves to `null` so the
 * page shows an empty state rather than crashing. (Light overlap with the
 * dashboard's Jolpica client is intentional — the two apps stay independent;
 * only cross-cutting schema/keys live in @f1/shared, Constitution III.)
 */

import { jolpicaFetch } from "@f1/shared/jolpica";
import { z } from "zod";

const BASE = "https://api.jolpi.ca/ergast/f1";
const REVALIDATE_SECONDS = 3600;

const scheduleEnvelope = z.object({
  MRData: z.object({
    RaceTable: z.object({
      season: z.string().optional(),
      Races: z.array(
        z.object({
          round: z.string(),
          date: z.string(),
          time: z.string().optional(),
          raceName: z.string(),
          Circuit: z
            .object({
              circuitId: z.string(),
              circuitName: z.string(),
              Location: z.object({
                lat: z.string().optional(),
                long: z.string().optional(),
                locality: z.string().optional(),
                country: z.string().optional(),
              }),
            })
            .optional(),
        }),
      ),
    }),
  }),
});

export interface ScheduledRace {
  round: number;
  date: string; // YYYY-MM-DD
  name: string;
  /** ISO datetime if Jolpica gives the race start time, else null. */
  startsAt?: string | null;
  /** Circuit metadata (for the weekend hub: map, weather, history). */
  circuitId?: string;
  circuit?: string;
  locality?: string;
  country?: string;
  lat?: number;
  lon?: number;
}

type ScheduleRow = z.infer<typeof scheduleEnvelope>["MRData"]["RaceTable"]["Races"][number];

function toScheduledRace(r: ScheduleRow): ScheduledRace {
  const loc = r.Circuit?.Location;
  const lat = loc?.lat ? Number(loc.lat) : undefined;
  const lon = loc?.long ? Number(loc.long) : undefined;
  return {
    round: Number(r.round),
    date: r.date,
    name: r.raceName,
    startsAt: r.time ? `${r.date}T${r.time}` : null,
    ...(r.Circuit ? { circuitId: r.Circuit.circuitId, circuit: r.Circuit.circuitName } : {}),
    ...(loc?.locality ? { locality: loc.locality } : {}),
    ...(loc?.country ? { country: loc.country } : {}),
    ...(lat !== undefined && !Number.isNaN(lat) ? { lat } : {}),
    ...(lon !== undefined && !Number.isNaN(lon) ? { lon } : {}),
  };
}

async function fetchSchedule(
  season: number | "current",
): Promise<{ season: number; races: ScheduledRace[] } | null> {
  try {
    const res = await jolpicaFetch(`${BASE}/${season}/?format=json`, {
      next: { revalidate: REVALIDATE_SECONDS },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json: unknown = await res.json();
    const parsed = scheduleEnvelope.safeParse(json);
    if (!parsed.success) return null;
    const table = parsed.data.MRData.RaceTable;
    const year = Number(table.season ?? table.Races[0]?.date.slice(0, 4) ?? season);
    if (!Number.isInteger(year)) return null;
    return { season: year, races: table.Races.map(toScheduledRace) };
  } catch {
    return null;
  }
}

/** The calendar of one season (spec 021: every caller names its season). */
export async function getSeasonSchedule(season: number): Promise<ScheduledRace[] | null> {
  return (await fetchSchedule(season))?.races ?? null;
}

/**
 * The season Jolpica calls `current`, with its calendar: the only request that says `current`. Its answer
 * decides which season is announced; the year comes from the answer, never from the clock.
 */
export function getCurrentSeason(): Promise<{ season: number; races: ScheduledRace[] } | null> {
  return fetchSchedule("current");
}

/** Next race at-or-after `now`; once the season ends, the last race. Pure. */
export function pickTargetRace(races: ScheduledRace[], now: Date): ScheduledRace | null {
  const today = now.toISOString().slice(0, 10); // YYYY-MM-DD, UTC
  const upcoming = races
    .filter((r) => r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  return upcoming[0] ?? races[races.length - 1] ?? null;
}

/**
 * Resolve `?round=N` against the season schedule (T9/AC-4): a valid,
 * in-schedule round pins that race; anything missing, non-numeric or unknown
 * falls back to `pickTargetRace` (next-or-last). Mirrors the dashboard
 * explorer's `resolveSelection` (apps/dashboard/src/lib/explorer.ts) so a
 * hand-edited or stale `?round=` link never crashes the page — it just
 * degrades to the default race (AC-11). Pure.
 */
export function resolveRound(
  roundParam: string | undefined,
  races: ScheduledRace[],
  now: Date,
): ScheduledRace | null {
  const requested = roundParam ? Number(roundParam) : NaN;
  const requestedRace = Number.isInteger(requested)
    ? races.find((r) => r.round === requested)
    : undefined;
  return requestedRace ?? pickTargetRace(races, now);
}

/**
 * Whether the race on `dateISO` has already been run, as of `now` (T11/AC-4) —
 * gates the "fetch the real Jolpica result" call so it's only made for races
 * that can possibly have one. Same UTC-date, day-level granularity as
 * `pickTargetRace`: a race is "happened" once its date is strictly before
 * today (a same-day race is treated as not-yet-happened, consistent with how
 * `pickTargetRace` still counts it as the target race). Pure.
 */
export function raceHasHappened(dateISO: string, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  return dateISO < today;
}

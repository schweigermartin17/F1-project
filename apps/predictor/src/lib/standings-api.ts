/**
 * Championship standings for the predictor hub — needed both as context (a
 * mini standings panel) and as the driver→constructor map that drives team
 * colours (`driverTeamColor`, @f1/shared). Free Jolpica API, server-side only
 * (no CORS header), Zod-validated, ISR-cached. Any failure → `null` so the
 * panel degrades instead of crashing the route.
 *
 * App-local fetch logic intentionally mirrors the dashboard's `f1-api.ts`
 * rather than sharing it (Constitution III scopes sharing to schemas/keys/
 * cross-cutting data like team colours — the two apps stay independent).
 */

import { jolpicaFetch } from "@f1/shared/jolpica";
import { z } from "zod";

const BASE = "https://api.jolpi.ca/ergast/f1";
const REVALIDATE_SECONDS = 3600;

const driverStandingsEnvelope = z.object({
  MRData: z.object({
    StandingsTable: z.object({
      StandingsLists: z
        .array(
          z.object({
            DriverStandings: z.array(
              z.object({
                position: z.string(),
                points: z.string(),
                wins: z.string(),
                Driver: z.object({
                  givenName: z.string(),
                  familyName: z.string(),
                  code: z.string().optional(),
                  nationality: z.string().optional(),
                }),
                Constructors: z.array(z.object({ name: z.string() })),
              }),
            ),
          }),
        )
        .min(1),
    }),
  }),
});

export interface DriverStanding {
  position: number;
  points: string;
  wins: string;
  name: string;
  code: string;
  constructor: string;
  nationality?: string;
}

// Deliberately loose: the probe only asks whether a season has any standings at all (spec 021).
const probeEnvelope = z.object({
  MRData: z.object({ StandingsTable: z.object({ StandingsLists: z.array(z.unknown()) }) }),
});

/** One request shape for the standings and for the probe, so the fetch cache answers both. */
function fetchStandings(season: number): Promise<Response> {
  return jolpicaFetch(`${BASE}/${season}/driverstandings/?format=json`, {
    next: { revalidate: REVALIDATE_SECONDS },
    headers: { Accept: "application/json" },
  });
}

/** Whether a season has a classified race: true, false, or null when the source gave no answer. */
export async function hasSeasonResults(season: number): Promise<boolean | null> {
  try {
    const res = await fetchStandings(season);
    if (!res.ok) return null;
    const parsed = probeEnvelope.safeParse(await res.json());
    return parsed.success ? parsed.data.MRData.StandingsTable.StandingsLists.length > 0 : null;
  } catch {
    return null;
  }
}

export async function getDriverStandings(season: number): Promise<DriverStanding[] | null> {
  try {
    const res = await fetchStandings(season);
    if (!res.ok) return null;
    const json: unknown = await res.json();
    const parsed = driverStandingsEnvelope.safeParse(json);
    if (!parsed.success) return null;
    const list = parsed.data.MRData.StandingsTable.StandingsLists[0]?.DriverStandings;
    if (!list) return null;
    return list.map((s) => ({
      position: Number(s.position),
      points: s.points,
      wins: s.wins,
      name: `${s.Driver.givenName} ${s.Driver.familyName}`,
      code: s.Driver.code ?? s.Driver.familyName.slice(0, 3).toUpperCase(),
      constructor: s.Constructors[s.Constructors.length - 1]?.name ?? "—",
      ...(s.Driver.nationality ? { nationality: s.Driver.nationality } : {}),
    }));
  } catch {
    return null;
  }
}

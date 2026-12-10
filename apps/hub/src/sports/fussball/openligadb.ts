/**
 * Bundesliga data from OpenLigaDB (spec 026): free, no key, maintained by volunteers, data under
 * the ODbL (credited in the footer). Fetched server-side and Zod-validated; any failure resolves
 * to `null` so a section degrades to a note instead of breaking the page.
 */
import { z } from "zod";

const BASE = "https://api.openligadb.de";
const LEAGUE = "bl1";
/** Scores change during a matchday; five minutes keeps the page current and the source unbothered. */
const REVALIDATE_SECONDS = 300;

async function fetchLiga<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}/${path}`, {
      next: { revalidate: REVALIDATE_SECONDS },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const parsed = schema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// ─── Raw shapes (only the fields the hub reads) ──────────────────────────────

const TeamSchema = z.object({
  teamId: z.number(),
  teamName: z.string(),
  shortName: z.string().nullish(),
});

const tableSchema = z
  .array(
    z.object({
      teamInfoId: z.number(),
      teamName: z.string(),
      shortName: z.string().nullish(),
      points: z.number(),
      goals: z.number(),
      opponentGoals: z.number(),
      matches: z.number(),
      won: z.number(),
      draw: z.number(),
      lost: z.number(),
      goalDiff: z.number(),
    }),
  )
  .min(1);

const matchesSchema = z.array(
  z.object({
    matchID: z.number(),
    matchDateTimeUTC: z.string(),
    matchIsFinished: z.boolean(),
    team1: TeamSchema,
    team2: TeamSchema,
    matchResults: z.array(
      z.object({
        resultTypeID: z.number(),
        pointsTeam1: z.number().nullable(),
        pointsTeam2: z.number().nullable(),
      }),
    ),
    location: z
      .object({ locationCity: z.string().nullish(), locationStadium: z.string().nullish() })
      .nullish(),
  }),
);

const currentGroupSchema = z.object({ groupOrderID: z.number() });

const scorersSchema = z.array(z.object({ goalGetterName: z.string(), goalCount: z.number() }));

// ─── Clean shapes ────────────────────────────────────────────────────────────

export interface TableRow {
  position: number;
  teamId: number;
  name: string;
  shortName: string;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface Match {
  id: number;
  /** ISO datetime, UTC. */
  kickoff: string;
  finished: boolean;
  home: { id: number; name: string; shortName: string };
  away: { id: number; name: string; shortName: string };
  /** Final score, null until the match is finished. */
  score: readonly [number, number] | null;
  stadium: string | null;
}

export interface Scorer {
  name: string;
  goals: number;
}

/** OpenLigaDB's result type for the final score (1 is half-time). */
const FINAL_RESULT = 2;

function toTeam(t: z.infer<typeof TeamSchema>) {
  return { id: t.teamId, name: t.teamName, shortName: t.shortName || t.teamName };
}

// ─── Loaders ─────────────────────────────────────────────────────────────────

/** The table in the order the source ranks it (points, goal difference, goals). */
export async function getTable(season: number): Promise<TableRow[] | null> {
  const rows = await fetchLiga(`getbltable/${LEAGUE}/${season}`, tableSchema);
  if (!rows) return null;
  return rows.map((r, i) => ({
    position: i + 1,
    teamId: r.teamInfoId,
    name: r.teamName,
    shortName: r.shortName || r.teamName,
    played: r.matches,
    won: r.won,
    draw: r.draw,
    lost: r.lost,
    goalsFor: r.goals,
    goalsAgainst: r.opponentGoals,
    goalDiff: r.goalDiff,
    points: r.points,
  }));
}

/** The matches of one matchday by kick-off. Null when the source fails or has none. */
export async function getMatchday(season: number, matchday: number): Promise<Match[] | null> {
  const rows = await fetchLiga(`getmatchdata/${LEAGUE}/${season}/${matchday}`, matchesSchema);
  if (!rows || rows.length === 0) return null;
  return rows
    .map((m) => {
      const final = m.matchResults.find((r) => r.resultTypeID === FINAL_RESULT);
      const score =
        m.matchIsFinished && final && final.pointsTeam1 !== null && final.pointsTeam2 !== null
          ? ([final.pointsTeam1, final.pointsTeam2] as const)
          : null;
      return {
        id: m.matchID,
        kickoff: m.matchDateTimeUTC,
        finished: m.matchIsFinished,
        home: toTeam(m.team1),
        away: toTeam(m.team2),
        score,
        stadium: m.location?.locationStadium || null,
      };
    })
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.id - b.id);
}

/** The matchday the league is on, as the source sees it (it moves on between two matchdays). */
export async function getCurrentMatchday(): Promise<number | null> {
  const group = await fetchLiga(`getcurrentgroup/${LEAGUE}`, currentGroupSchema);
  return group?.groupOrderID ?? null;
}

export async function getScorers(season: number): Promise<Scorer[] | null> {
  const rows = await fetchLiga(`getgoalgetters/${LEAGUE}/${season}`, scorersSchema);
  if (!rows || rows.length === 0) return null;
  return rows
    .map((r) => ({ name: r.goalGetterName, goals: r.goalCount }))
    .sort((a, b) => b.goals - a.goals);
}

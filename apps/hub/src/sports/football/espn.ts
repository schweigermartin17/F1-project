/**
 * NFL data from ESPN's site interface (spec 027). It is undocumented and not released for others:
 * it can change or vanish without notice, so every answer is Zod-validated and any failure
 * resolves to `null`; the page then shows a note. Martin accepted that on 2026-12-10.
 */
import { z } from "zod";

import { REGULAR_SEASON } from "./nfl";

const SITE = "https://site.api.espn.com/apis";
const REVALIDATE_SECONDS = 300;

async function fetchEspn<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const res = await fetch(`${SITE}/${path}`, {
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

// ─── Raw shapes ──────────────────────────────────────────────────────────────

const TeamSchema = z.object({
  displayName: z.string(),
  shortDisplayName: z.string().optional(),
  abbreviation: z.string().optional(),
});

const scoreboardSchema = z.object({
  season: z.object({ type: z.number(), year: z.number() }),
  week: z.object({ number: z.number() }),
  events: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      status: z.object({ type: z.object({ state: z.string(), completed: z.boolean() }) }),
      competitions: z
        .array(
          z.object({
            competitors: z.array(
              z.object({
                homeAway: z.enum(["home", "away"]),
                score: z.string().optional(),
                winner: z.boolean().optional(),
                team: TeamSchema,
              }),
            ),
          }),
        )
        .min(1),
    }),
  ),
});

const standingsSchema = z.object({
  children: z.array(
    z.object({
      name: z.string(),
      abbreviation: z.string().optional(),
      children: z.array(
        z.object({
          name: z.string(),
          standings: z.object({
            entries: z.array(
              z.object({
                team: TeamSchema,
                stats: z.array(
                  z.object({
                    name: z.string().optional(),
                    value: z.number().optional(),
                    displayValue: z.string().optional(),
                  }),
                ),
              }),
            ),
          }),
        }),
      ),
    }),
  ),
});

// ─── Clean shapes ────────────────────────────────────────────────────────────

export interface Side {
  name: string;
  shortName: string;
  score: number | null;
  winner: boolean;
}

export interface Game {
  id: string;
  /** ISO datetime, UTC. */
  kickoff: string;
  state: "upcoming" | "running" | "finished";
  home: Side;
  away: Side;
}

export interface Scoreboard {
  season: number;
  /** False in the preseason and the playoffs, where the week navigation does not apply. */
  regular: boolean;
  week: number;
  games: Game[];
}

export interface TeamStanding {
  name: string;
  shortName: string;
  wins: number;
  losses: number;
  ties: number;
  pointDiff: number;
  /** Place in the conference's playoff seeding as it stands; 1–7 would qualify. */
  seed: number | null;
  /** e.g. "W3": three wins in a row. */
  streak: string | null;
}

export interface Division {
  conference: string;
  name: string;
  teams: TeamStanding[];
}

function toSide(
  c: z.infer<
    typeof scoreboardSchema
  >["events"][number]["competitions"][number]["competitors"][number],
  finished: boolean,
): Side {
  const score = c.score !== undefined && c.score !== "" ? Number(c.score) : NaN;
  return {
    name: c.team.displayName,
    shortName: c.team.shortDisplayName ?? c.team.displayName,
    score: finished && Number.isFinite(score) ? score : null,
    winner: finished && c.winner === true,
  };
}

// ─── Loaders ─────────────────────────────────────────────────────────────────

/** The games of a regular-season week, or of whatever ESPN calls current when `week` is omitted. */
export async function getScoreboard(pick?: {
  season: number;
  week: number;
}): Promise<Scoreboard | null> {
  const query = pick ? `?seasontype=${REGULAR_SEASON}&week=${pick.week}&dates=${pick.season}` : "";
  const data = await fetchEspn(`site/v2/sports/football/nfl/scoreboard${query}`, scoreboardSchema);
  if (!data) return null;
  const games = data.events.flatMap((e): Game[] => {
    const sides = e.competitions[0]?.competitors ?? [];
    const home = sides.find((s) => s.homeAway === "home");
    const away = sides.find((s) => s.homeAway === "away");
    if (!home || !away) return [];
    const finished = e.status.type.completed;
    const state = finished ? "finished" : e.status.type.state === "in" ? "running" : "upcoming";
    return [
      {
        id: e.id,
        kickoff: e.date,
        state,
        home: toSide(home, finished),
        away: toSide(away, finished),
      },
    ];
  });
  games.sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.id.localeCompare(b.id));
  return {
    season: data.season.year,
    regular: data.season.type === REGULAR_SEASON,
    week: data.week.number,
    games,
  };
}

/** All eight divisions, each ordered by ESPN's playoff seeding. */
export async function getStandings(): Promise<Division[] | null> {
  const data = await fetchEspn("v2/sports/football/nfl/standings?level=3", standingsSchema);
  if (!data) return null;
  const divisions = data.children.flatMap((conf) =>
    conf.children.map((div) => ({
      conference: conf.abbreviation ?? conf.name,
      name: div.name,
      teams: div.standings.entries
        .map((entry): TeamStanding => {
          const stat = (name: string) => entry.stats.find((s) => s.name === name);
          const seed = stat("playoffSeed")?.value;
          return {
            name: entry.team.displayName,
            shortName: entry.team.shortDisplayName ?? entry.team.displayName,
            wins: stat("wins")?.value ?? 0,
            losses: stat("losses")?.value ?? 0,
            ties: stat("ties")?.value ?? 0,
            pointDiff: stat("pointDifferential")?.value ?? 0,
            seed: seed !== undefined && seed > 0 ? seed : null,
            streak: stat("streak")?.displayValue ?? null,
          };
        })
        .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99)),
    })),
  );
  return divisions.length > 0 ? divisions : null;
}

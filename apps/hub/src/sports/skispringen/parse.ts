/**
 * Reads the season article of the English Wikipedia (spec 027): the FIS has no free data
 * interface, the article is updated by volunteers after every competition. Pure functions over
 * wikitext; whatever does not match is skipped, so a changed layout yields fewer rows, not a crash.
 */

export interface Athlete {
  name: string;
  /** IOC code as the article gives it, e.g. "AUT". */
  country: string;
}

export type HillKind = "N" | "L" | "F";

export interface Competition {
  /** Number within the season. */
  no: number;
  /** YYYY-MM-DD */
  date: string;
  place: string;
  country: string | null;
  hillSize: number | null;
  kind: HillKind | null;
  /** Winner, second, third; empty until the competition is held. */
  podium: Athlete[];
}

export interface StandingRow {
  rank: number;
  /** Athlete name, or the nation's code in the Nations Cup. */
  name: string;
  country: string;
  points: number;
}

export interface Standing {
  /** Competitions counted and planned, from "after 6 of 27 events". */
  after: { held: number; planned: number } | null;
  rows: StandingRow[];
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The text of `=== h3 ===` inside `== h2 ==`, up to the next heading. Null when either is missing. */
export function section(wikitext: string, h2: string, h3: string): string | null {
  const top = new RegExp(`^==\\s*${escapeRegExp(h2)}\\s*==\\s*$`, "m").exec(wikitext);
  if (!top) return null;
  const rest = wikitext.slice(top.index + top[0].length);
  const end = /^==[^=]/m.exec(rest);
  const body = end ? rest.slice(0, end.index) : rest;
  const sub = new RegExp(`^===\\s*${escapeRegExp(h3)}\\s*===\\s*$`, "m").exec(body);
  if (!sub) return null;
  const after = body.slice(sub.index + sub[0].length);
  const next = /^===/m.exec(after);
  return next ? after.slice(0, next.index) : after;
}

const LINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;
const ATHLETE = /\{\{flagicon\|(\w{2,3})\}\}\s*(?:&nbsp;)?\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;

/** "Name (ski jumper)" → "Name" */
function plainName(target: string, display: string | undefined): string {
  return (display ?? target).replace(/\s*\([^)]*\)\s*$/, "").trim();
}

/** A place is linked as [[Kuusamo|Ruka]] (use "Ruka") or [[Garmisch-Partenkirchen|Garmisch-Pa]] (use the target). */
function placeName(target: string, display: string | undefined): string {
  if (!display) return target.trim();
  const abbreviated = target.toLowerCase().startsWith(display.slice(0, 5).toLowerCase());
  return (abbreviated ? target : display).trim();
}

function isoDate(day: string, month: string, year: string): string | null {
  const m = MONTHS.indexOf(month.toLowerCase());
  if (m < 0) return null;
  return `${year}-${String(m + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/**
 * The individual competitions of a calendar table. Qualifying and team rows carry no season
 * number and are skipped; a place spanning several rows is carried forward.
 */
export function parseCalendar(text: string): Competition[] {
  const out: Competition[] = [];
  let place: Pick<Competition, "place" | "country" | "hillSize"> | null = null;

  for (const row of text.split(/\n\|-[^\n]*/)) {
    const lines = row.split("\n").filter((l) => l.startsWith("|") && !/^\|[+}]/.test(l));

    // The reference cell names the hill size too ("HS140: Lillehammer") and links the FIS.
    const placeLine = lines.find((l) => /HS\s?\d+/.test(l) && LINK.test(l) && !l.includes("<ref"));
    if (placeLine) {
      const link = LINK.exec(placeLine);
      const hs = /HS\s?(\d+)/.exec(placeLine);
      if (link?.[1]) {
        place = {
          place: placeName(link[1], link[2]),
          country: /\{\{flagicon\|(\w{2,3})\}\}/.exec(placeLine)?.[1] ?? null,
          hillSize: hs?.[1] ? Number(hs[1]) : null,
        };
      }
    }

    const numbers = lines
      .map((l) => /^\|\s*align="?center"?\s*\|\s*(\d+)\s*$/.exec(l)?.[1])
      .filter((n): n is string => n !== undefined);
    const dateMatch = /(\d{1,2}) ([A-Za-z]+) (\d{4})/.exec(lines.join("\n"));
    const date = dateMatch ? isoDate(dateMatch[1]!, dateMatch[2]!, dateMatch[3]!) : null;
    if (numbers.length < 2 || !date || !place) continue;

    const kind = lines.map((l) => /\|\s*(?:\{\{Abbr\|)?([NLF]) <sub>/.exec(l)?.[1]).find(Boolean);
    const podium = lines
      .filter((l) => !/FFFFCC|HS\s?\d+|<ref/i.test(l))
      .map((l) => ATHLETE.exec(l))
      .filter((m): m is RegExpExecArray => m !== null)
      .slice(0, 3)
      .map((m) => ({ name: plainName(m[2]!, m[3]), country: m[1]! }));

    out.push({
      no: Number(numbers[1]),
      date,
      ...place,
      kind: (kind as HillKind | undefined) ?? null,
      podium: podium.length === 3 ? podium : [],
    });
  }
  return out;
}

/** An overall or Nations Cup table: `| align=center| 1 || {{flagicon|AUT}} [[Name]] || align=center|490`. */
export function parseStanding(text: string): Standing {
  const after = /after (\d+) of (\d+) events/.exec(text);
  const rows: StandingRow[] = [];
  const line = /\|\s*align=center\|\s*(\d+)\s*\|\|\s*(.+?)\s*\|\|\s*align=center\|\s*(\d+)/g;
  for (const m of text.matchAll(line)) {
    const cell = m[2]!;
    const athlete = ATHLETE.exec(cell);
    const nation = /^\{\{(\w{3})\}\}$/.exec(cell.trim());
    if (athlete) {
      rows.push({
        rank: Number(m[1]),
        name: plainName(athlete[2]!, athlete[3]),
        country: athlete[1]!,
        points: Number(m[3]),
      });
    } else if (nation) {
      rows.push({
        rank: Number(m[1]),
        name: nation[1]!,
        country: nation[1]!,
        points: Number(m[3]),
      });
    }
  }
  return {
    after: after ? { held: Number(after[1]), planned: Number(after[2]) } : null,
    rows,
  };
}

/** The season a date belongs to, named by its first year: the winter 2026/27 is 2026 from October on. */
export function skiSeason(now: Date): number {
  return now.getUTCMonth() >= 9 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

/** "2026–27 FIS Ski Jumping World Cup" */
export function articleTitle(season: number): string {
  return `${season}–${String((season + 1) % 100).padStart(2, "0")} FIS Ski Jumping World Cup`;
}

const NATIONS: Record<string, string> = {
  AUT: "Österreich",
  BUL: "Bulgarien",
  CAN: "Kanada",
  CHN: "China",
  CZE: "Tschechien",
  EST: "Estland",
  FIN: "Finnland",
  FRA: "Frankreich",
  GER: "Deutschland",
  ITA: "Italien",
  JPN: "Japan",
  KAZ: "Kasachstan",
  NOR: "Norwegen",
  POL: "Polen",
  ROU: "Rumänien",
  SLO: "Slowenien",
  SUI: "Schweiz",
  SWE: "Schweden",
  TUR: "Türkei",
  UKR: "Ukraine",
  USA: "USA",
};

/** The German name of a nation code; the code itself when it is not in the list. */
export function nationName(code: string): string {
  return NATIONS[code] ?? code;
}

export const HILL_LABELS: Record<HillKind, string> = {
  N: "Normalschanze",
  L: "Großschanze",
  F: "Skifliegen",
};

/** Wins per athlete over the competitions held, most first; the earlier winner leads a tie (spec 028). */
export function winTally(calendar: readonly Competition[]): { athlete: Athlete; wins: number }[] {
  const tally = new Map<string, { athlete: Athlete; wins: number }>();
  for (const c of calendar) {
    const winner = c.podium[0];
    if (!winner) continue;
    const entry = tally.get(winner.name) ?? { athlete: winner, wins: 0 };
    entry.wins += 1;
    tally.set(winner.name, entry);
  }
  return [...tally.values()].sort((a, b) => b.wins - a.wins);
}

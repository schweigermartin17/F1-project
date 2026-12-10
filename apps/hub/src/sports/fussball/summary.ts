import type { SportSummary } from "../types";
import { getCurrentMatchday, getMatchday, getTable, type Match } from "./openligadb";
import { bundesligaSeason, MATCHDAYS, seasonLabel } from "./season";

function toEvents(matches: Match[] | null, matchday: number) {
  return (matches ?? [])
    .filter((m) => !m.finished)
    .map((m) => ({
      startsAt: m.kickoff,
      title: `${m.home.shortName} – ${m.away.shortName}`,
      detail: `Bundesliga · ${matchday}. Spieltag`,
    }));
}

export async function loadFussballSummary(now: Date): Promise<SportSummary | null> {
  const season = bundesligaSeason(now);
  const [table, current] = await Promise.all([getTable(season), getCurrentMatchday()]);
  if (!table) return null;

  let events: SportSummary["events"] = [];
  if (current !== null) {
    events = toEvents(await getMatchday(season, current), current);
    const ahead = events.filter((e) => Date.parse(e.startsAt) >= now.getTime());
    // A matchday that is all but over says little about what comes next.
    if (ahead.length < 3 && current < MATCHDAYS) {
      events = [...events, ...toEvents(await getMatchday(season, current + 1), current + 1)];
    }
  }
  const leader = table[0];
  const anyAhead = events.some((e) => Date.parse(e.startsAt) >= now.getTime());
  return {
    standingTitle: `Bundesliga ${seasonLabel(season)}`,
    standing: table.slice(0, 3).map((r) => ({
      position: r.position,
      name: r.name,
      value: `${r.points} Pkt`,
      share: r.points / Math.max(1, table[0]?.points ?? 0),
    })),
    last: leader
      ? {
          label: `Tabellenführer nach ${leader.played} Spielen`,
          text: `${leader.shortName}: ${leader.won} Siege, ${leader.draw} Remis, ${leader.lost} ${
            leader.lost === 1 ? "Niederlage" : "Niederlagen"
          }`,
        }
      : null,
    events,
    idleNote: anyAhead ? null : "Zurzeit sind keine Spiele angesetzt.",
  };
}

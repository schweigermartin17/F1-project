import type { SportEvent } from "./types";

export interface AgendaEntry extends SportEvent {
  sport: string;
  sportName: string;
}

const BERLIN_DAY = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" });

/** Where an event sorts: its start, or the start of its day when the time is unknown. */
function sortKey(e: SportEvent): number {
  return Date.parse(e.allDay ? `${e.startsAt.slice(0, 10)}T00:00:00Z` : e.startsAt);
}

/** An all-day event stays until its day (Central European time) is over (spec 027). */
function isAhead(e: SportEvent, now: Date): boolean {
  if (e.allDay) return e.startsAt.slice(0, 10) >= BERLIN_DAY.format(now);
  return Date.parse(e.startsAt) >= now.getTime();
}

/**
 * The next events of all sports in one list (spec 026). Pure. A sport with many fixtures on one
 * day (nine Bundesliga matches) must not push the others out, hence the cap per sport.
 */
export function buildAgenda(
  bySport: ReadonlyArray<{ sport: string; sportName: string; events: readonly SportEvent[] }>,
  now: Date,
  { total = 10, perSport = 4 }: { total?: number; perSport?: number } = {},
): AgendaEntry[] {
  return bySport
    .flatMap(({ sport, sportName, events }) =>
      events
        .filter((e) => Number.isFinite(sortKey(e)) && isAhead(e, now))
        .sort((a, b) => sortKey(a) - sortKey(b))
        .slice(0, perSport)
        .map((e) => ({ ...e, sport, sportName })),
    )
    .sort((a, b) => sortKey(a) - sortKey(b))
    .slice(0, total);
}

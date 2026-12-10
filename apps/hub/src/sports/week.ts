import type { SportEvent } from "./types";

const BERLIN_DAY = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" });

/** The Central European calendar day an event belongs to: "2026-12-12". */
export function eventDay(e: SportEvent): string {
  return e.allDay ? e.startsAt.slice(0, 10) : BERLIN_DAY.format(new Date(e.startsAt));
}

/** Where an event sorts: its start, or the start of its day when the time is unknown. */
function sortKey(e: SportEvent): number {
  return Date.parse(e.allDay ? `${e.startsAt.slice(0, 10)}T00:00:00Z` : e.startsAt);
}

/** An all-day event stays until its day is over; a timed one until it starts. */
export function isAhead(e: SportEvent, now: Date): boolean {
  if (!Number.isFinite(sortKey(e))) return false;
  if (e.allDay) return eventDay(e) >= BERLIN_DAY.format(now);
  return Date.parse(e.startsAt) >= now.getTime();
}

/** A sport's next event, or null. */
export function nextEvent(events: readonly SportEvent[], now: Date): SportEvent | null {
  return (
    [...events].filter((e) => isAhead(e, now)).sort((a, b) => sortKey(a) - sortKey(b))[0] ?? null
  );
}

export interface WeekGroup {
  sport: string;
  sportName: string;
  /** The first events of the day, in time order. */
  events: SportEvent[];
  /** How many more the sport has that day. */
  more: number;
}

export interface WeekDay {
  /** "2026-12-12" */
  day: string;
  isToday: boolean;
  groups: WeekGroup[];
}

/**
 * The days ahead as a schedule board (spec 028): for each day the events grouped by sport, a long
 * group cut to `perGroup` with the rest counted. Pure. Sports keep the order they are given in.
 */
export function buildWeek(
  bySport: ReadonlyArray<{ sport: string; sportName: string; events: readonly SportEvent[] }>,
  now: Date,
  { days = 7, perGroup = 3 }: { days?: number; perGroup?: number } = {},
): WeekDay[] {
  const today = BERLIN_DAY.format(now);
  const start = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    const groups = bySport.flatMap(({ sport, sportName, events }): WeekGroup[] => {
      const ofDay = events
        .filter((e) => isAhead(e, now) && eventDay(e) === day)
        .sort((a, b) => sortKey(a) - sortKey(b));
      if (ofDay.length === 0) return [];
      return [
        {
          sport,
          sportName,
          events: ofDay.slice(0, perGroup),
          more: Math.max(0, ofDay.length - perGroup),
        },
      ];
    });
    return { day, isToday: day === today, groups };
  });
}

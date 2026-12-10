import type { SportEvent } from "./types";

export interface AgendaEntry extends SportEvent {
  sport: string;
  sportName: string;
}

/**
 * The next events of all sports in one list (spec 026). Pure. A sport with many fixtures on one
 * day (nine Bundesliga matches) must not push the others out, hence the cap per sport.
 */
export function buildAgenda(
  bySport: ReadonlyArray<{ sport: string; sportName: string; events: readonly SportEvent[] }>,
  now: Date,
  { total = 8, perSport = 5 }: { total?: number; perSport?: number } = {},
): AgendaEntry[] {
  const from = now.getTime();
  return bySport
    .flatMap(({ sport, sportName, events }) =>
      events
        .filter((e) => Number.isFinite(Date.parse(e.startsAt)) && Date.parse(e.startsAt) >= from)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
        .slice(0, perSport)
        .map((e) => ({ ...e, sport, sportName })),
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, total);
}

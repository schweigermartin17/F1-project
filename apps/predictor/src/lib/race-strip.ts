import type { RaceStripItem } from "@f1/ui";

import { raceHasHappened, type ScheduledRace } from "./schedule";

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return m && d ? `${d}. ${MONTHS[m - 1] ?? ""}` : iso;
}

/**
 * The season as items of the race strip (spec 023). The first race that has not happened yet is
 * the "next" one. `season` is the value links must carry, null for the default season. Pure.
 */
export function raceStripItems(
  schedule: ReadonlyArray<ScheduledRace>,
  selectedRound: number,
  now: Date,
  season: string | null,
): Omit<RaceStripItem, "flag">[] {
  const sorted = [...schedule].sort((a, b) => a.round - b.round);
  const next = sorted.find((r) => !raceHasHappened(r.date, now))?.round ?? null;
  return sorted.map((r) => ({
    round: r.round,
    name: r.name.replace(" Grand Prix", ""),
    date: shortDate(r.date),
    href: `/?${season ? `season=${season}&` : ""}round=${r.round}`,
    state: r.round === next ? "next" : raceHasHappened(r.date, now) ? "past" : "upcoming",
    selected: r.round === selectedRound,
  }));
}

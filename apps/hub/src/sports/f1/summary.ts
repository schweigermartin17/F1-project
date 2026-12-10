import { chooseSeason } from "@f1/shared";
import { getDriverStandings, getRaceWinners, getSchedule } from "@f1/shared/f1-season";

import type { SportSummary } from "../types";

/** The season the hub shows today (spec 020: the finished one stays until shortly before the next). */
export async function loadF1Season(now: Date) {
  const schedule = await getSchedule();
  const choice = schedule ? chooseSeason(undefined, schedule, now) : null;
  return { schedule, choice };
}

export async function loadF1Summary(now: Date): Promise<SportSummary | null> {
  const { schedule, choice } = await loadF1Season(now);
  if (!schedule || !choice) return null;
  const [standings, winners] = await Promise.all([
    getDriverStandings(choice.season),
    getRaceWinners(choice.season),
  ]);
  const lastWinner = winners?.[winners.length - 1];
  // "current" is the new season once Jolpica has it, so its races are the upcoming ones either way.
  const events = schedule.map((race) => ({
    startsAt: race.startsAt ?? `${race.date}T12:00:00Z`,
    title: race.name,
    detail: `Formel 1 · Runde ${race.round}`,
  }));
  const anyAhead = events.some((e) => Date.parse(e.startsAt) >= now.getTime());
  return {
    standingTitle: `Fahrerwertung ${choice.season}`,
    standing: (standings ?? []).slice(0, 3).map((s) => ({
      position: s.position,
      name: s.name,
      value: `${s.points} Pkt`,
      share: Number(s.points) / Math.max(1, Number(standings?.[0]?.points ?? 0)),
    })),
    last: lastWinner
      ? { label: lastWinner.race, text: `Sieger: ${lastWinner.driver} (${lastWinner.constructor})` }
      : null,
    events,
    idleNote: anyAhead
      ? null
      : `Saison ${choice.season} beendet. Die Termine für ${choice.season + 1} liegen noch nicht vor.`,
  };
}

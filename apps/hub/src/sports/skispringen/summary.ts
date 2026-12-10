import { longDate } from "../../lib/dates";
import type { SportSummary } from "../types";
import { HILL_LABELS, skiSeason } from "./parse";
import { getWorldCup, type Klasse } from "./wikipedia";

const KLASSE_LABEL: Record<Klasse, string> = { maenner: "Männer", frauen: "Frauen" };

export async function loadSkispringenSummary(now: Date): Promise<SportSummary | null> {
  const season = skiSeason(now);
  const cup = await getWorldCup(season);
  if (!cup || cup.overall.maenner.rows.length === 0) return null;

  const held = cup.calendar.maenner.filter((c) => c.podium.length > 0);
  const last = held[held.length - 1];
  const winner = last?.podium[0];
  const today = now.toISOString().slice(0, 10);
  const events = (["maenner", "frauen"] as const).flatMap((klasse) =>
    cup.calendar[klasse]
      .filter((c) => c.podium.length === 0)
      .map((c) => ({
        startsAt: `${c.date}T12:00:00Z`,
        allDay: true,
        title: `${c.place}, ${KLASSE_LABEL[klasse]}`,
        detail: `Weltcup${c.kind ? ` · ${HILL_LABELS[c.kind]}` : ""}`,
      })),
  );
  return {
    standingTitle: `Gesamtweltcup ${season}/${String((season + 1) % 100).padStart(2, "0")} · Männer`,
    standing: cup.overall.maenner.rows.slice(0, 3).map((r) => ({
      position: r.rank,
      name: r.name,
      value: `${r.points} Pkt`,
      share: r.points / Math.max(1, cup.overall.maenner.rows[0]?.points ?? 0),
    })),
    last:
      last && winner
        ? {
            label: `${last.place}, ${longDate(last.date)}`,
            text: `Sieger: ${winner.name} (${winner.country})`,
          }
        : null,
    events,
    idleNote: events.some((e) => e.startsAt.slice(0, 10) >= today)
      ? null
      : "Zurzeit sind keine Springen angesetzt.",
  };
}

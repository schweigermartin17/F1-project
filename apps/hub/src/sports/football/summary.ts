import type { SportSummary } from "../types";
import { getScoreboard, getStandings } from "./espn";
import { byRecord, recordText, REGULAR_WEEKS, winShare } from "./nfl";

export async function loadFootballSummary(now: Date): Promise<SportSummary | null> {
  const [board, divisions] = await Promise.all([getScoreboard(), getStandings()]);
  if (!divisions) return null;
  const best = byRecord(divisions.flatMap((d) => d.teams)).slice(0, 3);
  const events = (board?.games ?? [])
    .filter((g) => g.state !== "finished")
    .map((g) => ({
      startsAt: g.kickoff,
      title: `${g.away.shortName} @ ${g.home.shortName}`,
      detail: board?.regular ? `NFL · Woche ${board.week}` : "NFL · Playoffs",
    }));
  const anyAhead = events.some((e) => Date.parse(e.startsAt) >= now.getTime());
  return {
    standingTitle: board ? `NFL ${board.season} · beste Bilanzen` : "NFL · beste Bilanzen",
    standing: best.map((t, i) => ({
      position: i + 1,
      name: t.name,
      value: recordText(t.wins, t.losses, t.ties),
      share: winShare(t),
    })),
    last: board
      ? {
          label: "Stand der Saison",
          text: board.regular
            ? `Woche ${board.week} von ${REGULAR_WEEKS} der Hauptrunde`
            : "Die Playoffs laufen",
        }
      : null,
    events,
    idleNote: anyAhead ? null : "Zurzeit sind keine Spiele angesetzt.",
  };
}

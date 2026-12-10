/**
 * What every sport gives the overview (spec 026). A sport's own pages may show anything; this is
 * the one shape they all share, so the overview never needs to know which sport it is drawing.
 */

export interface SportEvent {
  /** ISO datetime with offset or `Z`. For an all-day event only its date part counts. */
  startsAt: string;
  /** The source knows the day but not the start time (spec 027). */
  allDay?: boolean;
  title: string;
  /** Competition and round, e.g. "Bundesliga · 14. Spieltag". */
  detail: string;
}

export interface StandingLine {
  position: number;
  name: string;
  /** Already formatted, e.g. "423 Pkt". */
  value: string;
  /** The value against the leader's, 0 to 1, for the bar on the overview (spec 028). */
  share: number;
}

export interface SportSummary {
  /** What the standing is, e.g. "Fahrerwertung 2026". */
  standingTitle: string;
  /** The top of the table, at most three lines. */
  standing: StandingLine[];
  /** The most recent result in one line, or null. */
  last: { label: string; text: string } | null;
  /** Upcoming events, any order; the agenda sorts and trims. */
  events: SportEvent[];
  /** Said instead of a next event when there is none, e.g. "Saison beendet". */
  idleNote: string | null;
}

export interface Sport {
  slug: string;
  name: string;
  /** One line under the name. */
  tagline: string;
  status: "live" | "planned";
  /** Only for live sports. Resolves to null when the source does not answer. */
  loadSummary?: (now: Date) => Promise<SportSummary | null>;
}

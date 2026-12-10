import type { Session } from "@f1/shared";
import type { ReactNode } from "react";

import { countryToCode } from "../../lib/flags";
import type { ScheduledRace } from "../../lib/schedule";
import { Flag } from "../Flag";
import styles from "../hub.module.css";
import { Countdown } from "./Countdown";
import { RoundSelector } from "./RoundSelector";
import { SeasonSelector } from "./SeasonSelector";

const MONTHS_DE = [
  "Jan.",
  "Feb.",
  "März",
  "Apr.",
  "Mai",
  "Juni",
  "Juli",
  "Aug.",
  "Sep.",
  "Okt.",
  "Nov.",
  "Dez.",
];

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d}. ${MONTHS_DE[m - 1] ?? ""} ${y}`;
}

const SESSION_LABELS: Record<string, string> = {
  Race: "Rennen",
  Qualifying: "Qualifying",
  Sprint: "Sprint",
  "Sprint Qualifying": "Sprint-Quali",
  "Sprint Shootout": "Sprint-Shootout",
};

export interface WeekendHeaderProps {
  race: ScheduledRace;
  /** Next/live session to count down to (null off-weekend → countdown to race). */
  nextSession: Session | null;
  /** Full season schedule, for the round selector (T10/AC-4). Empty hides it. */
  schedule: ScheduledRace[];
  /** `h2` when something above already carries the page title (season review, spec 013). */
  titleAs?: "h1" | "h2";
  /** Season on screen and the selectable ones (spec 021). Without them no season control is shown. */
  season?: number;
  seasons?: number[];
  /** The explicit `?season=` the round links keep; null on the default season. */
  seasonParam?: number | null;
}

export function WeekendHeader({
  race,
  nextSession,
  schedule,
  titleAs: Title = "h1",
  season,
  seasons = [],
  seasonParam = null,
}: WeekendHeaderProps): ReactNode {
  const where = [race.locality, race.country].filter(Boolean).join(", ");
  // Count down to the next session if known, else to the race start time.
  const target = nextSession?.date_start ?? race.startsAt ?? null;
  const targetLabel = nextSession
    ? (SESSION_LABELS[nextSession.session_name] ?? nextSession.session_name)
    : "Rennstart";

  return (
    <section className={`card ${styles.header}`}>
      <div className={styles.headerLeft}>
        <span className={styles.kicker}>
          Runde {race.round} von {schedule.length || "?"}
        </span>
        <Title className={styles.raceName}>
          <Flag code={countryToCode(race.country)} title={race.country} />
          {race.name}
        </Title>
        <div className={styles.raceMeta}>
          {[race.circuit, where, fmtDate(race.date)].filter(Boolean).join(", ")}
        </div>
      </div>
      <div className={styles.headerRight}>
        <div className={styles.selectors}>
          {season !== undefined ? <SeasonSelector season={season} seasons={seasons} /> : null}
          <RoundSelector races={schedule} round={race.round} season={seasonParam} />
        </div>
        {target ? <Countdown targetIso={target} label={targetLabel} /> : null}
      </div>
    </section>
  );
}

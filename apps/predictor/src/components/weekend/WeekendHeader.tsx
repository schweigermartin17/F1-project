import type { Session } from "@f1/shared";
import { RaceStrip, StartLights } from "@f1/ui";
import type { ReactNode } from "react";

import { countryToCode } from "../../lib/flags";
import { raceStripItems } from "../../lib/race-strip";
import type { ScheduledRace } from "../../lib/schedule";
import { Flag } from "../Flag";
import styles from "../hub.module.css";
import { StripLink, StripPending } from "../StripLink";
import { Countdown } from "./Countdown";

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
  /** Season value links must carry, null for the default season (spec 020). */
  season?: string | null;
  /** The clock, for marking past and next races in the strip. */
  now?: Date;
}

export function WeekendHeader({
  race,
  nextSession,
  schedule,
  titleAs: Title = "h1",
  season = null,
  now = new Date(),
}: WeekendHeaderProps): ReactNode {
  const where = [race.locality, race.country].filter(Boolean).join(", ");
  // Count down to the next session if known, else to the race start time.
  const target = nextSession?.date_start ?? race.startsAt ?? null;
  const targetLabel = nextSession
    ? (SESSION_LABELS[nextSession.session_name] ?? nextSession.session_name)
    : "Rennstart";

  return (
    <section id="rennen" className={`card ${styles.header}`}>
      <div className={styles.headerLeft}>
        {Title === "h1" ? <StartLights className={styles.lights} /> : null}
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
        {target ? <Countdown targetIso={target} label={targetLabel} /> : null}
      </div>
      {schedule.length > 0 ? (
        <div className={styles.headerStrip}>
          <RaceStrip
            label={`Rennen der Saison ${race.date.slice(0, 4)}`}
            Link={StripLink}
            pending={<StripPending />}
            items={raceStripItems(schedule, race.round, now, season).map((item) => ({
              ...item,
              flag: (
                <Flag
                  code={countryToCode(schedule.find((r) => r.round === item.round)?.country)}
                  small
                />
              ),
            }))}
          />
        </div>
      ) : null}
    </section>
  );
}

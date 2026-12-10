import { GrowBar, Stagger, StaggerItem } from "@f1/ui";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../components/hub.module.css";
import { NextUp } from "../components/NextUp";
import { SiteHeader } from "../components/SiteHeader";
import { SportIcon } from "../components/SportIcon";
import { Stage } from "../components/Stage";
import { dayLabel, timeLabel } from "../lib/dates";
import { SPORTS } from "../sports/registry";
import type { Sport, SportEvent, SportSummary } from "../sports/types";
import { buildWeek, nextEvent, type WeekDay } from "../sports/week";

// The page is prerendered and refreshed every five minutes; the sources are cached the same way.
export const revalidate = 300;

const WEEKDAY = new Intl.DateTimeFormat("de-DE", { weekday: "long", timeZone: "UTC" });
const DAY_MONTH = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function when(e: SportEvent): string {
  const day = dayLabel(e.startsAt);
  return e.allDay ? day : `${day}, ${timeLabel(e.startsAt)} Uhr`;
}

function Day({ day }: { day: WeekDay }): ReactNode {
  const noon = new Date(`${day.day}T12:00:00Z`);
  return (
    <div className={day.isToday ? `${styles.day} ${styles.dayToday}` : styles.day}>
      <h3 className={styles.dayHead}>
        <b>{day.isToday ? "Heute" : WEEKDAY.format(noon)}</b>
        <span>{DAY_MONTH.format(noon)}</span>
      </h3>
      <div className={styles.dayBody}>
        {day.groups.length === 0 ? (
          <p className={styles.dayEmpty}>Nichts angesetzt</p>
        ) : (
          day.groups.map((g) => (
            <div key={g.sport} className={styles.dayGroup} data-sport={g.sport}>
              <Link className={styles.dayGroupName} href={`/${g.sport}`}>
                <SportIcon sport={g.sport} size={15} />
                {g.sportName}
              </Link>
              <ul>
                {g.events.map((e) => (
                  <li key={`${e.startsAt}-${e.title}`}>
                    <span className={styles.dayTime}>
                      {e.allDay ? "offen" : timeLabel(e.startsAt)}
                    </span>
                    <span className={styles.dayTitle}>{e.title}</span>
                  </li>
                ))}
              </ul>
              {g.more > 0 ? (
                <Link className={styles.dayMore} href={`/${g.sport}`}>
                  und {g.more} weitere
                </Link>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Tile({
  sport,
  summary,
  now,
}: {
  sport: Sport;
  summary: SportSummary | null;
  now: Date;
}): ReactNode {
  const next = summary ? nextEvent(summary.events, now) : null;
  return (
    <section
      className={styles.tile}
      data-sport={sport.slug}
      aria-labelledby={`sport-${sport.slug}`}
    >
      <header className={styles.tileHead}>
        <span className={styles.mark}>
          <SportIcon sport={sport.slug} />
        </span>
        <div>
          <h2 id={`sport-${sport.slug}`} className={styles.tileName}>
            {sport.name}
          </h2>
          <p className={styles.tileTagline}>{summary?.standingTitle ?? sport.tagline}</p>
        </div>
      </header>
      {summary ? (
        <>
          <ol className={styles.rank}>
            {summary.standing.map((line, i) => (
              <li key={line.position}>
                <span className={styles.rankPos}>{line.position}</span>
                <span className={styles.rankName}>{line.name}</span>
                <span className={styles.rankValue}>{line.value}</span>
                <span className={styles.rankTrack}>
                  <GrowBar
                    className={styles.rankBar}
                    style={{ width: `${Math.max(2, Math.min(1, line.share) * 100)}%` }}
                    delay={i * 0.08}
                  />
                </span>
              </li>
            ))}
          </ol>
          <dl className={styles.tileFacts}>
            {summary.last ? (
              <div>
                <dt>{summary.last.label}</dt>
                <dd>{summary.last.text}</dd>
              </div>
            ) : null}
            <div>
              <dt>Als Nächstes</dt>
              <dd>
                {next ? (
                  <>
                    {next.title}
                    <span>{when(next)}</span>
                  </>
                ) : (
                  (summary.idleNote ?? "Kein Termin bekannt.")
                )}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className={styles.tileNote}>
          Die Daten sind gerade nicht erreichbar. Die Seite der Sportart versucht es erneut.
        </p>
      )}
      <Link className={styles.tileLink} href={`/${sport.slug}`}>
        {sport.name} öffnen
      </Link>
    </section>
  );
}

export default async function OverviewPage(): Promise<ReactNode> {
  const now = new Date();
  const live = SPORTS.filter((s) => s.status === "live");
  const planned = SPORTS.filter((s) => s.status === "planned");
  const summaries = await Promise.all(
    live.map((s) => (s.loadSummary ? s.loadSummary(now).catch(() => null) : null)),
  );
  const week = buildWeek(
    live.map((s, i) => ({ sport: s.slug, sportName: s.name, events: summaries[i]?.events ?? [] })),
    now,
  );

  // The earliest timed event of any sport; an event without a time only when nothing else is ahead.
  const candidates = live.flatMap((sport, i) => {
    const events = summaries[i]?.events ?? [];
    const event =
      nextEvent(
        events.filter((e) => !e.allDay),
        now,
      ) ?? nextEvent(events, now);
    return event ? [{ sport, event }] : [];
  });
  const timed = candidates.filter((c) => !c.event.allDay);
  const upNext =
    (timed.length > 0 ? timed : candidates).sort(
      (a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt),
    )[0] ?? null;

  return (
    <>
      <SiteHeader current="overview" />
      <main id="inhalt">
        <Stage>
          <div className={styles.stageTop}>
            <div>
              <h1 className={styles.title}>Die Sportwoche</h1>
              <p className={styles.lead}>
                Was in den nächsten sieben Tagen ansteht und wie es in Formel 1, Bundesliga, NFL und
                im Skisprung-Weltcup steht.
              </p>
            </div>
            {upNext ? (
              <NextUp
                startsAt={upNext.event.startsAt}
                allDay={upNext.event.allDay ?? false}
                title={upNext.event.title}
                sport={upNext.sport.slug}
                sportName={upNext.sport.name}
                when={when(upNext.event)}
              />
            ) : null}
          </div>
          <section aria-labelledby="woche">
            <h2 id="woche" className="srOnly">
              Die nächsten sieben Tage
            </h2>
            <Stagger className={styles.weekGrid} step={0.05}>
              {week.map((day) => (
                <StaggerItem key={day.day} from="below" className={styles.weekCell}>
                  <Day day={day} />
                </StaggerItem>
              ))}
            </Stagger>
            <p className={styles.weekNote}>
              Zeiten in deutscher Zeit. Beim Skispringen nennt die Quelle nur den Tag.
            </p>
          </section>
        </Stage>

        <h2 className={styles.sectionTitle}>So steht es</h2>
        <div className={styles.tiles}>
          {live.map((s, i) => (
            <Tile key={s.slug} sport={s} summary={summaries[i] ?? null} now={now} />
          ))}
        </div>

        {planned.length > 0 ? (
          <section className={styles.planned} aria-labelledby="geplant">
            <h2 id="geplant" className={styles.plannedTitle}>
              In Vorbereitung
            </h2>
            <ul className={styles.plannedList}>
              {planned.map((s) => (
                <li key={s.slug} className={styles.plannedTile}>
                  <b>{s.name}</b>
                  <span>{s.tagline}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </>
  );
}

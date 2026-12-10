import { Stagger, StaggerItem } from "@f1/ui";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../components/hub.module.css";
import { SiteHeader } from "../components/SiteHeader";
import { dayLabel, timeLabel } from "../lib/dates";
import { buildAgenda } from "../sports/agenda";
import { SPORTS } from "../sports/registry";
import type { Sport, SportSummary } from "../sports/types";

// The page is prerendered and refreshed every five minutes; the sources are cached the same way.
export const revalidate = 300;

function Tile({ sport, summary }: { sport: Sport; summary: SportSummary | null }): ReactNode {
  return (
    <section className={styles.tile} aria-labelledby={`sport-${sport.slug}`}>
      <div>
        <h2 id={`sport-${sport.slug}`} className={styles.tileName}>
          {sport.name}
        </h2>
        <p className={styles.tileTagline}>{sport.tagline}</p>
      </div>
      {summary ? (
        <>
          <div className={`screen ${styles.board}`}>
            <div className={styles.boardTitle}>{summary.standingTitle}</div>
            <ol className={styles.boardList}>
              {summary.standing.map((line) => (
                <li key={line.position} className={styles.boardRow}>
                  <span className={styles.boardPos}>{line.position}</span>
                  <span className={styles.boardName}>{line.name}</span>
                  <span className={styles.boardValue}>{line.value}</span>
                </li>
              ))}
            </ol>
          </div>
          {summary.last ? (
            <p className={styles.tileFact}>
              <span className={styles.tileFactLabel}>{summary.last.label}</span>
              {summary.last.text}
            </p>
          ) : null}
          {summary.idleNote ? <p className={styles.tileNote}>{summary.idleNote}</p> : null}
        </>
      ) : (
        <p className={styles.tileNote}>
          Die Daten sind gerade nicht erreichbar. Die Seite der Sportart versucht es erneut.
        </p>
      )}
      <Link className={styles.tileLink} href={`/${sport.slug}`}>
        Zur Seite {sport.name}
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
  const agenda = buildAgenda(
    live.map((s, i) => ({ sport: s.slug, sportName: s.name, events: summaries[i]?.events ?? [] })),
    now,
  );

  return (
    <>
      <SiteHeader current="overview" />
      <main id="inhalt">
        <div className={styles.banner}>
          <h1 className={styles.title}>Sporthub</h1>
          <p className={styles.lead}>
            Ergebnisse, Tabellen und Termine an einem Ort: Formel 1, Bundesliga, NFL und der
            Skisprung-Weltcup.
          </p>
        </div>

        <section className={`screen ${styles.agenda}`} aria-labelledby="agenda">
          <h2 id="agenda" className={styles.agendaTitle}>
            Als Nächstes
          </h2>
          {agenda.length === 0 ? (
            <p className={styles.agendaEmpty}>In den nächsten Tagen steht nichts an.</p>
          ) : (
            <Stagger className={styles.agendaList}>
              {agenda.map((e) => (
                <StaggerItem
                  key={`${e.sport}-${e.startsAt}-${e.title}`}
                  className={styles.agendaRow}
                >
                  <span className={styles.agendaWhen}>
                    <b>{dayLabel(e.startsAt)}</b>
                    <span>{e.allDay ? "Uhrzeit offen" : `${timeLabel(e.startsAt)} Uhr`}</span>
                  </span>
                  <span className={styles.agendaWhat}>
                    <b>{e.title}</b>
                    <span>{e.detail}</span>
                  </span>
                  <Link className={styles.agendaSport} href={`/${e.sport}`}>
                    {e.sportName}
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </section>

        <div className={styles.tiles}>
          {live.map((s, i) => (
            <Tile key={s.slug} sport={s} summary={summaries[i] ?? null} />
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

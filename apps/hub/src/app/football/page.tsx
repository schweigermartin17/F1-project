import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { SiteHeader } from "../../components/SiteHeader";
import { dayKey, dayLabel, timeLabel } from "../../lib/dates";
import { type Division, type Game, getScoreboard, getStandings } from "../../sports/football/espn";
import { chooseWeek, recordText, REGULAR_WEEKS } from "../../sports/football/nfl";

export const metadata: Metadata = { title: "NFL" };

/** Seeds up to this one reach the playoffs in each conference. */
const PLAYOFF_SEEDS = 7;

function Unavailable(): ReactNode {
  return (
    <p className={styles.note}>Die Daten sind gerade nicht erreichbar. Bitte später neu laden.</p>
  );
}

function GameRow({ game }: { game: Game }): ReactNode {
  return (
    <li className={styles.match}>
      <span
        className={game.away.winner ? styles.matchHome : `${styles.matchHome} ${styles.matchLoser}`}
      >
        {game.away.shortName}
      </span>
      {game.state === "finished" && game.away.score !== null && game.home.score !== null ? (
        <span className={styles.matchScore}>
          {game.away.score}
          <i>:</i>
          {game.home.score}
        </span>
      ) : game.state === "running" ? (
        <span className={styles.matchRunning}>läuft</span>
      ) : (
        <span className={styles.matchTime}>{timeLabel(game.kickoff)}</span>
      )}
      <span
        className={game.home.winner ? styles.matchAway : `${styles.matchAway} ${styles.matchLoser}`}
      >
        {game.home.shortName}
      </span>
    </li>
  );
}

function DivisionTable({ division }: { division: Division }): ReactNode {
  return (
    <table className={`${styles.table} ${styles.divTable}`}>
      <thead>
        <tr>
          <th>{division.name}</th>
          <th className={styles.num}>
            <abbr title="Siege, Niederlagen, Unentschieden">Bilanz</abbr>
          </th>
          <th className={styles.num}>
            <abbr title="Punktedifferenz">Diff</abbr>
          </th>
          <th className={`${styles.num} ${styles.hideSm}`}>Serie</th>
        </tr>
      </thead>
      <tbody>
        {division.teams.map((t) => {
          const inPlayoffs = t.seed !== null && t.seed <= PLAYOFF_SEEDS;
          return (
            <tr key={t.name}>
              <td>
                <span className={styles.withDot}>
                  <span
                    className={inPlayoffs ? `${styles.seed} ${styles.seedIn}` : styles.seed}
                    title={t.seed !== null ? `Platz ${t.seed} der Setzliste` : undefined}
                  >
                    {t.seed ?? "–"}
                  </span>
                  <b title={t.name}>{t.shortName}</b>
                </span>
              </td>
              <td className={styles.pts}>{recordText(t.wins, t.losses, t.ties)}</td>
              <td className={styles.num}>{t.pointDiff > 0 ? `+${t.pointDiff}` : t.pointDiff}</td>
              <td className={`${styles.num} ${styles.sub} ${styles.hideSm}`}>
                {t.streak?.replace(/^W/, "S").replace(/^L/, "N").replace(/^T/, "U") ?? "–"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default async function FootballPage({
  searchParams,
}: {
  searchParams: Promise<{ woche?: string | string[] }>;
}): Promise<ReactNode> {
  const params = await searchParams;
  const asked = Array.isArray(params.woche) ? params.woche[0] : params.woche;

  const [current, divisions] = await Promise.all([getScoreboard(), getStandings()]);
  const regular = current?.regular ?? false;
  const week = current && regular ? chooseWeek(asked, current.week) : null;
  const board =
    current && week !== null && week !== current.week
      ? await getScoreboard({ season: current.season, week })
      : current;

  const days = new Map<string, Game[]>();
  for (const g of board?.games ?? []) {
    const key = dayKey(g.kickoff);
    days.set(key, [...(days.get(key) ?? []), g]);
  }
  const conferences = [...new Set((divisions ?? []).map((d) => d.conference))];

  return (
    <>
      <SiteHeader current="football" />
      <main id="inhalt">
        <div className={styles.pageHead}>
          <p className="kicker">{current ? `Saison ${current.season}` : "American Football"}</p>
          <h1 className={styles.pageTitle}>NFL</h1>
          {current ? (
            <p className={styles.pageLead}>
              {regular
                ? `Die Hauptrunde steht in Woche ${current.week} von ${REGULAR_WEEKS}.`
                : "Die Hauptrunde ist vorbei; unten stehen die Spiele der laufenden Runde."}
            </p>
          ) : null}
        </div>

        <div className={styles.colsWide}>
          <div className={styles.side}>
            {!divisions ? (
              <section className="panel">
                <h2 className={styles.panelTitle}>Tabellen</h2>
                <Unavailable />
              </section>
            ) : (
              conferences.map((conf) => (
                <section key={conf} className="panel" aria-labelledby={`conf-${conf}`}>
                  <h2 id={`conf-${conf}`} className={styles.panelTitle}>
                    {conf}
                  </h2>
                  <div className={styles.divisions}>
                    {divisions
                      .filter((d) => d.conference === conf)
                      .map((d) => (
                        <DivisionTable key={d.name} division={d} />
                      ))}
                  </div>
                </section>
              ))
            )}
            {divisions ? (
              <p className={styles.footnote}>
                Die Zahl vor dem Team ist sein Platz in der Setzliste seiner Conference nach
                heutigem Stand. Die Plätze 1 bis {PLAYOFF_SEEDS} (hervorgehoben) erreichen die
                Playoffs.
              </p>
            ) : null}
          </div>

          <section className={`screen ${styles.matchday}`} aria-labelledby="woche">
            <div className={styles.mdNav}>
              {week !== null && week > 1 ? (
                <Link
                  href={`/football?woche=${week - 1}#woche`}
                  aria-label={`Zu Woche ${week - 1}`}
                  scroll={false}
                >
                  ‹
                </Link>
              ) : (
                <span aria-hidden />
              )}
              <h2 id="woche" className={styles.mdTitle}>
                {week !== null ? `Woche ${week}` : "Aktuelle Spiele"}
              </h2>
              {week !== null && week < REGULAR_WEEKS ? (
                <Link
                  href={`/football?woche=${week + 1}#woche`}
                  aria-label={`Zu Woche ${week + 1}`}
                  scroll={false}
                >
                  ›
                </Link>
              ) : (
                <span aria-hidden />
              )}
            </div>
            <p className={styles.mdHint}>Gast links, Heimteam rechts. Zeiten in deutscher Zeit.</p>
            {!board ? (
              <Unavailable />
            ) : board.games.length === 0 ? (
              <p className={styles.note}>Für diese Woche sind keine Spiele eingetragen.</p>
            ) : (
              [...days.entries()].map(([key, list]) => (
                <div key={key} className={styles.mdDay}>
                  <h3>{dayLabel(list[0]!.kickoff)}</h3>
                  <ul>
                    {list.map((g) => (
                      <GameRow key={g.id} game={g} />
                    ))}
                  </ul>
                </div>
              ))
            )}
            {current && week !== null && week !== current.week ? (
              <Link className={styles.mdBack} href="/football#woche" scroll={false}>
                Zur aktuellen Woche
              </Link>
            ) : null}
          </section>
        </div>
      </main>
    </>
  );
}

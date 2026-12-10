import { PanelTabs } from "@f1/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { PageHead } from "../../components/PageHead";
import { SiteHeader } from "../../components/SiteHeader";
import { type Figure, Stats } from "../../components/Stats";
import { dayKey, dayLabel, timeLabel } from "../../lib/dates";
import { type Division, type Game, getScoreboard, getStandings } from "../../sports/football/espn";
import {
  chooseWeek,
  nflFigures,
  PLAYOFF_SEEDS,
  recordText,
  REGULAR_WEEKS,
  seeding,
  seedRole,
  winShare,
} from "../../sports/football/nfl";

export const metadata: Metadata = { title: "NFL" };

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

function PlayoffPicture({
  divisions,
  conference,
}: {
  divisions: Division[];
  conference: string;
}): ReactNode {
  const teams = seeding(divisions, conference);
  return (
    <div>
      <h3 className={styles.confName}>{conference}</h3>
      <ol className={styles.seeds}>
        {teams.map((t, i) => {
          const inPlayoffs = t.seed !== null && t.seed <= PLAYOFF_SEEDS;
          const firstOut = !inPlayoffs && (i === 0 || (teams[i - 1]?.seed ?? 99) <= PLAYOFF_SEEDS);
          return (
            <li
              key={t.name}
              className={[
                styles.seedRow,
                inPlayoffs ? "" : styles.seedOut,
                firstOut ? styles.seedCut : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className={inPlayoffs ? `${styles.seed} ${styles.seedIn}` : styles.seed}>
                {t.seed ?? "–"}
              </span>
              <span className={styles.seedTeam}>
                <b title={t.name}>{t.shortName}</b>
                {inPlayoffs ? <span>{seedRole(t.seed)}</span> : null}
              </span>
              <span className={styles.seedTrack} aria-hidden>
                <span className={styles.barFill} style={{ width: `${winShare(t) * 100}%` }} />
              </span>
              <b className={styles.seedRecord}>{recordText(t.wins, t.losses, t.ties)}</b>
            </li>
          );
        })}
      </ol>
    </div>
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
  const nf = divisions ? nflFigures(divisions.flatMap((d) => d.teams)) : null;
  const figures: Figure[] = nf
    ? [
        { label: "Beste Bilanz", value: nf.bestRecord.record, sub: nf.bestRecord.team },
        {
          label: "Beste Punktedifferenz",
          value: nf.bestDiff.diff > 0 ? `+${nf.bestDiff.diff}` : String(nf.bestDiff.diff),
          sub: nf.bestDiff.team,
        },
        ...(nf.streak
          ? [{ label: "Längste Siegesserie", value: nf.streak.games, sub: nf.streak.team }]
          : []),
        ...(current && regular
          ? [{ label: "Woche der Hauptrunde", value: `${current.week}/${REGULAR_WEEKS}` }]
          : []),
      ]
    : [];

  return (
    <>
      <SiteHeader current="football" />
      <main id="inhalt">
        <PageHead
          sport="football"
          kicker={current ? `Saison ${current.season}` : "American Football"}
          title="NFL"
        >
          {current ? (
            <p className={styles.pageLead}>
              {regular
                ? `Die Hauptrunde steht in Woche ${current.week} von ${REGULAR_WEEKS}. Je Conference erreichen sieben Teams die Playoffs.`
                : "Die Hauptrunde ist vorbei; rechts stehen die Spiele der laufenden Runde."}
            </p>
          ) : null}
        </PageHead>

        <Stats figures={figures} />

        <div className={styles.colsWide}>
          <section className="panel" data-sport="football" aria-labelledby="tabellen">
            <h2 id="tabellen" className="srOnly">
              Tabellen
            </h2>
            {!divisions ? (
              <Unavailable />
            ) : (
              <PanelTabs
                label="Ansicht der Tabellen"
                panels={[
                  {
                    key: "playoffs",
                    label: "Playoff-Bild",
                    content: (
                      <>
                        <div className={styles.divisions}>
                          {conferences.map((conf) => (
                            <PlayoffPicture key={conf} divisions={divisions} conference={conf} />
                          ))}
                        </div>
                        <p className={styles.footnote}>
                          Die Setzliste nach heutigem Stand. Platz 1 hat in der ersten Runde ein
                          Freilos, die Plätze 1 bis 4 gehen an die Divisionssieger, 5 bis 7 an die
                          besten übrigen Teams. Der Balken zeigt den Anteil gewonnener Spiele.
                        </p>
                      </>
                    ),
                  },
                  {
                    key: "divisionen",
                    label: "Divisionen",
                    content: (
                      <>
                        <div className={styles.divisions}>
                          {divisions.map((d) => (
                            <DivisionTable key={d.name} division={d} />
                          ))}
                        </div>
                        <p className={styles.footnote}>
                          Die Zahl vor dem Team ist sein Platz in der Setzliste seiner Conference;
                          hervorgehoben sind die Plätze, die heute für die Playoffs reichen.
                        </p>
                      </>
                    ),
                  },
                ]}
              />
            )}
          </section>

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

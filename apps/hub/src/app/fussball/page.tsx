import { GrowBar } from "@f1/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { PageHead } from "../../components/PageHead";
import { SiteHeader } from "../../components/SiteHeader";
import type { Figure } from "../../components/Stats";
import { dayKey, dayLabel, timeLabel } from "../../lib/dates";
import {
  getCurrentMatchday,
  getMatchday,
  getScorers,
  getTable,
  type Match,
} from "../../sports/fussball/openligadb";
import {
  bundesligaSeason,
  chooseMatchday,
  MATCHDAYS,
  matchState,
  seasonLabel,
  tableFigures,
  type Zone,
  ZONE_LABELS,
  zoneOf,
} from "../../sports/fussball/season";

export const metadata: Metadata = { title: "Bundesliga" };

const SCORERS_SHOWN = 10;

function Unavailable(): ReactNode {
  return (
    <p className={styles.note}>Die Daten sind gerade nicht erreichbar. Bitte später neu laden.</p>
  );
}

function MatchRow({ match, now }: { match: Match; now: Date }): ReactNode {
  const state = matchState(match, now);
  return (
    <li className={styles.match}>
      <span className={styles.matchHome}>{match.home.shortName}</span>
      {state === "finished" && match.score ? (
        <span className={styles.matchScore}>
          {match.score[0]}
          <i>:</i>
          {match.score[1]}
        </span>
      ) : state === "running" ? (
        <span className={styles.matchRunning}>läuft</span>
      ) : (
        <span className={styles.matchTime}>{timeLabel(match.kickoff)}</span>
      )}
      <span className={styles.matchAway}>{match.away.shortName}</span>
    </li>
  );
}

export default async function FussballPage({
  searchParams,
}: {
  searchParams: Promise<{ spieltag?: string | string[] }>;
}): Promise<ReactNode> {
  const now = new Date();
  const season = bundesligaSeason(now);
  const params = await searchParams;
  const asked = Array.isArray(params.spieltag) ? params.spieltag[0] : params.spieltag;

  const [table, current, scorers] = await Promise.all([
    getTable(season),
    getCurrentMatchday(),
    getScorers(season),
  ]);
  const matchday = chooseMatchday(asked, current ?? 1);
  const matches = await getMatchday(season, matchday);

  const days = new Map<string, Match[]>();
  for (const m of matches ?? []) {
    const key = dayKey(m.kickoff);
    days.set(key, [...(days.get(key) ?? []), m]);
  }
  const zones = [...new Set((table ?? []).map((r) => zoneOf(r.position)))].filter(
    (z): z is Zone => z !== null,
  );
  const topGoals = scorers?.[0]?.goals ?? 0;
  const leader = table?.[0];
  const tf = table ? tableFigures(table) : null;
  const figures: Figure[] =
    leader && tf
      ? [
          { label: "Punkte des Tabellenführers", value: leader.points, sub: leader.shortName },
          { label: "Vorsprung auf Platz 2", value: tf.lead, sub: table?.[1]?.shortName },
          {
            label: "Bester Angriff",
            value: tf.bestAttack.goals,
            sub: `Tore, ${tf.bestAttack.team}`,
          },
          {
            label: "Beste Abwehr",
            value: tf.bestDefence.goals,
            sub: `Gegentore, ${tf.bestDefence.team}`,
          },
          {
            label: "Tore pro Spiel",
            value: tf.goalsPerMatch,
            decimals: 1,
            sub: "in der ganzen Liga",
          },
        ]
      : [];

  return (
    <>
      <SiteHeader current="fussball" />
      <main id="inhalt">
        <PageHead
          sport="fussball"
          kicker={`Saison ${seasonLabel(season)}`}
          title="Bundesliga"
          figures={figures}
        >
          {current !== null ? (
            <p className={styles.pageLead}>
              Die Liga steht am {current}. von {MATCHDAYS} Spieltagen.
            </p>
          ) : null}
        </PageHead>

        <div className={styles.colsWide}>
          <section className="panel" data-sport="fussball" aria-labelledby="tabelle">
            <h2 id="tabelle" className={styles.panelTitle}>
              Tabelle
            </h2>
            {!table ? (
              <Unavailable />
            ) : (
              <>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Verein</th>
                      <th className={styles.num}>
                        <abbr title="Spiele">Sp</abbr>
                      </th>
                      <th className={`${styles.num} ${styles.hideSm}`}>
                        <abbr title="Siege, Unentschieden, Niederlagen">S-U-N</abbr>
                      </th>
                      <th className={`${styles.num} ${styles.hideSm}`}>Tore</th>
                      <th className={styles.num}>
                        <abbr title="Tordifferenz">Diff</abbr>
                      </th>
                      <th className={styles.num}>
                        <abbr title="Punkte">Pkt</abbr>
                      </th>
                      <th className={`${styles.barCol} ${styles.hideSm}`} aria-hidden />
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((r) => {
                      const zone = zoneOf(r.position);
                      return (
                        <tr key={r.teamId}>
                          <td className={styles.pos} data-zone={zone ?? undefined}>
                            {r.position}
                            {zone ? <span className="srOnly"> ({ZONE_LABELS[zone]})</span> : null}
                          </td>
                          <td>
                            <b className={styles.hideSm}>{r.name}</b>
                            <b className={styles.onlySm}>{r.shortName}</b>
                          </td>
                          <td className={styles.num}>{r.played}</td>
                          <td className={`${styles.num} ${styles.sub} ${styles.hideSm}`}>
                            {r.won}-{r.draw}-{r.lost}
                          </td>
                          <td className={`${styles.num} ${styles.sub} ${styles.hideSm}`}>
                            {r.goalsFor}:{r.goalsAgainst}
                          </td>
                          <td className={styles.num}>
                            {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                          </td>
                          <td className={styles.pts}>{r.points}</td>
                          <td className={`${styles.barCol} ${styles.hideSm}`} aria-hidden>
                            <span className={styles.barTrack}>
                              <span
                                className={styles.barFill}
                                style={{
                                  width: `${(r.points / Math.max(1, leader?.points ?? 1)) * 100}%`,
                                }}
                              />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <ul className={styles.legend} aria-hidden>
                  {zones.map((z) => (
                    <li key={z} data-zone={z}>
                      {ZONE_LABELS[z]}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <div className={styles.side}>
            <section className={`screen ${styles.matchday}`} aria-labelledby="spieltag">
              <div className={styles.mdNav}>
                {matchday > 1 ? (
                  <Link
                    href={`/fussball?spieltag=${matchday - 1}#spieltag`}
                    aria-label={`Zum ${matchday - 1}. Spieltag`}
                    scroll={false}
                  >
                    ‹
                  </Link>
                ) : (
                  <span aria-hidden />
                )}
                <h2 id="spieltag" className={styles.mdTitle}>
                  {matchday}. Spieltag
                </h2>
                {matchday < MATCHDAYS ? (
                  <Link
                    href={`/fussball?spieltag=${matchday + 1}#spieltag`}
                    aria-label={`Zum ${matchday + 1}. Spieltag`}
                    scroll={false}
                  >
                    ›
                  </Link>
                ) : (
                  <span aria-hidden />
                )}
              </div>
              {!matches ? (
                <Unavailable />
              ) : (
                [...days.entries()].map(([key, list]) => (
                  <div key={key} className={styles.mdDay}>
                    <h3>{dayLabel(list[0]!.kickoff)}</h3>
                    <ul>
                      {list.map((m) => (
                        <MatchRow key={m.id} match={m} now={now} />
                      ))}
                    </ul>
                  </div>
                ))
              )}
              {current !== null && matchday !== current ? (
                <Link className={styles.mdBack} href="/fussball#spieltag" scroll={false}>
                  Zum aktuellen Spieltag
                </Link>
              ) : null}
            </section>

            <section className="panel" aria-labelledby="tore">
              <h2 id="tore" className={styles.panelTitle}>
                Torjäger
              </h2>
              {!scorers ? (
                <Unavailable />
              ) : (
                <ol className={styles.scorers}>
                  {scorers.slice(0, SCORERS_SHOWN).map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                      <span className={styles.scorerName}>{s.name}</span>
                      <span className={styles.scorerTrack}>
                        <GrowBar
                          className={styles.scorerBar}
                          style={{ width: `${(s.goals / Math.max(1, topGoals)) * 100}%` }}
                          delay={i * 0.04}
                        />
                      </span>
                      <b className={styles.scorerGoals}>{s.goals}</b>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}

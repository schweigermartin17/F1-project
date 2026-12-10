import { DASHBOARD_URL, PREDICTOR_URL, seasonNotice, teamColor } from "@f1/shared";
import {
  getConstructorStandings,
  getDriverStandings,
  getRaceWinners,
  pickNextRace,
} from "@f1/shared/f1-season";
import { GrowBar, ShowMore } from "@f1/ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { PageHead } from "../../components/PageHead";
import { SiteHeader } from "../../components/SiteHeader";
import { type Figure, Stats } from "../../components/Stats";
import { dayLabel, longDate, timeLabel } from "../../lib/dates";
import { winnerStats } from "../../sports/f1/stats";
import { loadF1Season } from "../../sports/f1/summary";

export const revalidate = 300;
export const metadata: Metadata = { title: "Formel 1" };

function Unavailable(): ReactNode {
  return (
    <p className={styles.note}>Die Daten sind gerade nicht erreichbar. Bitte später neu laden.</p>
  );
}

function TeamDot({ team }: { team: string }): ReactNode {
  return (
    <span aria-hidden className={styles.dot} style={{ background: teamColor(team).primary }} />
  );
}

const ELSEWHERE = [
  {
    href: PREDICTOR_URL,
    title: "Vorhersage",
    text: "Wer aufs Podium fährt, vor jedem Rennen berechnet und danach nachgeprüft.",
  },
  {
    href: DASHBOARD_URL,
    title: "Saison im Detail",
    text: "Jedes Rennen mit Ergebnis, Positionsverlauf, Tempo und Strategie.",
  },
  {
    href: `${DASHBOARD_URL}/live`,
    title: "Live",
    text: "Zeitenmonitor während einer Sitzung, sonst die Wiederholung eines Rennens.",
  },
];

export default async function F1Page(): Promise<ReactNode> {
  const now = new Date();
  const { schedule, choice } = await loadF1Season(now);
  if (!schedule || !choice) {
    return (
      <>
        <SiteHeader current="f1" />
        <main id="inhalt">
          <PageHead sport="f1" kicker="Formel 1" title="Formel 1" />
          <Unavailable />
        </main>
      </>
    );
  }
  const { season } = choice;
  const [drivers, teams, winners] = await Promise.all([
    getDriverStandings(season),
    getConstructorStandings(season),
    getRaceWinners(season),
  ]);
  const next = pickNextRace(schedule, now);
  const notice = seasonNotice(choice)?.text ?? null;
  const stats = winners ? winnerStats(winners) : null;
  const leader = drivers?.[0];
  const second = drivers?.[1];
  const leaderPoints = Number(leader?.points ?? 0);
  const figures: Figure[] = [];
  if (leader) {
    figures.push({
      label: next ? "Punkte des WM-Führenden" : "Punkte des Weltmeisters",
      value: leaderPoints,
      sub: leader.name,
    });
    if (second) {
      figures.push({
        label: "Vorsprung auf Platz 2",
        value: leaderPoints - Number(second.points),
        sub: second.name,
      });
    }
  }
  if (stats?.top) {
    figures.push(
      { label: "Meiste Siege", value: stats.top.wins, sub: stats.top.driver },
      { label: "Verschiedene Sieger", value: stats.drivers, sub: `aus ${stats.teams} Teams` },
      { label: "Rennen gefahren", value: stats.races },
    );
  }

  return (
    <>
      <SiteHeader current="f1" />
      <main id="inhalt">
        <PageHead sport="f1" kicker={`Saison ${season}`} title="Formel 1">
          {next ? (
            <p className={styles.pageLead}>
              Nächstes Rennen: <b>{next.name}</b>
              {next.startsAt
                ? `, ${dayLabel(next.startsAt)}, ${timeLabel(next.startsAt)} Uhr`
                : `, ${longDate(next.date)}`}
              .
            </p>
          ) : (
            <p className={styles.pageLead}>
              {notice ??
                `Die Saison ${season} ist beendet. Die Termine für ${season + 1} liegen noch nicht vor.`}
            </p>
          )}
        </PageHead>

        <Stats figures={figures} />

        <div className={styles.cols}>
          <section className="panel" aria-labelledby="fahrer">
            <h2 id="fahrer" className={styles.panelTitle}>
              Fahrerwertung
            </h2>
            {!drivers ? (
              <Unavailable />
            ) : (
              <ShowMore total={drivers.length} limit={10} noun="Fahrer">
                <table className={`${styles.table} ${styles.collapsible}`}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Fahrer</th>
                      <th className={styles.hideSm}>Team</th>
                      <th className={styles.num}>Siege</th>
                      <th className={styles.num}>Punkte</th>
                      <th className={styles.barCol} aria-hidden />
                    </tr>
                  </thead>
                  <tbody>
                    {drivers.map((d) => (
                      <tr key={`${d.code}-${d.position}`}>
                        <td className={styles.pos}>{d.position}</td>
                        <td>
                          <span className={styles.withDot}>
                            <TeamDot team={d.constructor} />
                            <b>{d.name}</b>
                          </span>
                        </td>
                        <td className={`${styles.sub} ${styles.hideSm}`}>{d.constructor}</td>
                        <td className={styles.num}>{d.wins}</td>
                        <td className={styles.pts}>{d.points}</td>
                        <td className={styles.barCol} aria-hidden>
                          <span className={styles.barTrack}>
                            <span
                              className={styles.barFill}
                              style={{
                                width: `${(Number(d.points) / Math.max(1, leaderPoints)) * 100}%`,
                                background: teamColor(d.constructor).primary,
                              }}
                            />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ShowMore>
            )}
          </section>

          <section className="panel" aria-labelledby="teams">
            <h2 id="teams" className={styles.panelTitle}>
              Konstrukteure
            </h2>
            {!teams ? (
              <Unavailable />
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Team</th>
                    <th className={styles.num}>Siege</th>
                    <th className={styles.num}>Punkte</th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((t) => (
                    <tr key={t.name}>
                      <td className={styles.pos}>{t.position}</td>
                      <td>
                        <span className={styles.withDot}>
                          <TeamDot team={t.name} />
                          <b>{t.name}</b>
                        </span>
                      </td>
                      <td className={styles.num}>{t.wins}</td>
                      <td className={styles.pts}>{t.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>

        <div className={`${styles.cols} ${styles.block}`}>
          <section className="panel" aria-labelledby="sieger">
            <h2 id="sieger" className={styles.panelTitle}>
              Die Rennsieger {season}
            </h2>
            {!winners ? (
              <Unavailable />
            ) : winners.length === 0 ? (
              <p className={styles.note}>Noch kein Rennen gefahren.</p>
            ) : (
              <ShowMore total={winners.length} limit={8} noun="Rennen">
                <table className={`${styles.table} ${styles.collapsible8}`}>
                  <thead>
                    <tr>
                      <th>Runde</th>
                      <th>Rennen</th>
                      <th>Sieger</th>
                      <th className={styles.hideSm}>Team</th>
                      <th className={`${styles.num} ${styles.hideSm}`}>Datum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...winners].reverse().map((w) => (
                      <tr key={w.round}>
                        <td className={styles.pos}>{w.round}</td>
                        <td>{w.race.replace(" Grand Prix", "")}</td>
                        <td>
                          <span className={styles.withDot}>
                            <TeamDot team={w.constructor} />
                            <b>{w.driver}</b>
                          </span>
                        </td>
                        <td className={`${styles.sub} ${styles.hideSm}`}>{w.constructor}</td>
                        <td className={`${styles.num} ${styles.sub} ${styles.hideSm}`}>
                          {longDate(w.date)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ShowMore>
            )}
          </section>

          <section className="panel" aria-labelledby="siege">
            <h2 id="siege" className={styles.panelTitle}>
              Siege je Fahrer
            </h2>
            {!stats || stats.tally.length === 0 ? (
              <p className={styles.note}>Noch kein Rennen gefahren.</p>
            ) : (
              <ol className={styles.scorers}>
                {stats.tally.map((t, i) => (
                  <li key={t.driver}>
                    <span className={styles.scorerName}>{t.driver}</span>
                    <span className={styles.scorerTrack}>
                      <GrowBar
                        className={styles.scorerBar}
                        style={{
                          width: `${(t.wins / Math.max(1, stats.tally[0]?.wins ?? 1)) * 100}%`,
                          background: teamColor(t.constructor).primary,
                        }}
                        delay={i * 0.05}
                      />
                    </span>
                    <b className={styles.scorerGoals}>{t.wins}</b>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section className={styles.block} aria-labelledby="mehr">
          <h2 id="mehr" className={styles.sectionTitle}>
            Mehr zur Formel 1
          </h2>
          <ul className={styles.elsewhere}>
            {ELSEWHERE.map((e) => (
              <li key={e.href}>
                <a className={styles.elsewhereLink} href={e.href}>
                  <b>{e.title}</b>
                  <span>{e.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

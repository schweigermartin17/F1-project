import { GrowBar, ShowMore, Tabs } from "@f1/ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { PageHead } from "../../components/PageHead";
import { SiteHeader } from "../../components/SiteHeader";
import { type Figure, Stats } from "../../components/Stats";
import { TabLink } from "../../components/TabLink";
import { dayLabel } from "../../lib/dates";
import {
  type Competition,
  HILL_LABELS,
  nationName,
  skiSeason,
  type Standing,
  winTally,
} from "../../sports/skispringen/parse";
import { getWorldCup, type Klasse } from "../../sports/skispringen/wikipedia";

export const metadata: Metadata = { title: "Skispringen" };

const UPCOMING_SHOWN = 6;
const MEDALS = ["gold", "silver", "bronze"] as const;

function Unavailable(): ReactNode {
  return (
    <p className={styles.note}>Die Daten sind gerade nicht erreichbar. Bitte später neu laden.</p>
  );
}

function Progress({ standing }: { standing: Standing }): ReactNode {
  if (!standing.after) return null;
  return (
    <p className={styles.panelMeta}>
      nach {standing.after.held} von {standing.after.planned} Wettbewerben
    </p>
  );
}

function Where({ c }: { c: Competition }): ReactNode {
  return (
    <span className={styles.jumpPlace}>
      <b>{c.place}</b>
      <span>
        {[c.kind ? HILL_LABELS[c.kind] : null, c.hillSize ? `HS ${c.hillSize}` : null]
          .filter(Boolean)
          .join(", ")}
      </span>
    </span>
  );
}

export default async function SkispringenPage({
  searchParams,
}: {
  searchParams: Promise<{ klasse?: string | string[] }>;
}): Promise<ReactNode> {
  const params = await searchParams;
  const asked = Array.isArray(params.klasse) ? params.klasse[0] : params.klasse;
  const klasse: Klasse = asked === "frauen" ? "frauen" : "maenner";

  const season = skiSeason(new Date());
  const cup = await getWorldCup(season);
  const calendar = cup?.calendar[klasse] ?? [];
  const overall = cup?.overall[klasse] ?? { after: null, rows: [] };
  const nations = cup?.nations[klasse] ?? { after: null, rows: [] };
  const held = calendar.filter((c) => c.podium.length > 0).reverse();
  const upcoming = calendar.filter((c) => c.podium.length === 0);
  const tally = winTally(calendar);
  const leader = overall.rows[0];
  const second = overall.rows[1];
  const topNation = nations.rows[0]?.points ?? 0;

  const figures: Figure[] = [];
  if (leader) {
    figures.push({ label: "Punkte des Führenden", value: leader.points, sub: leader.name });
    if (second) {
      figures.push({
        label: "Vorsprung auf Platz 2",
        value: leader.points - second.points,
        sub: second.name,
      });
    }
  }
  if (tally[0]) {
    figures.push({ label: "Meiste Saisonsiege", value: tally[0].wins, sub: tally[0].athlete.name });
  }
  if (calendar.length > 0) {
    figures.push({
      label: "Einzelspringen absolviert",
      value: `${held.length}/${calendar.length}`,
      sub: upcoming[0] ? `weiter in ${upcoming[0].place}` : undefined,
    });
  }

  return (
    <>
      <SiteHeader current="skispringen" />
      <main id="inhalt">
        <PageHead
          sport="skispringen"
          kicker={`Weltcup ${season}/${String((season + 1) % 100).padStart(2, "0")}`}
          title="Skispringen"
        >
          <div className={styles.pageTabs}>
            <Tabs
              label="Klasse"
              current={klasse}
              Link={TabLink}
              tabs={[
                { key: "maenner", label: "Männer", href: "/skispringen" },
                { key: "frauen", label: "Frauen", href: "/skispringen?klasse=frauen" },
              ]}
            />
          </div>
        </PageHead>

        {!cup ? (
          <section className="panel">
            <Unavailable />
          </section>
        ) : (
          <>
            <Stats figures={figures} />
            <div className={styles.colsWide} data-sport="skispringen">
              <div className={styles.side}>
                <section className="panel" aria-labelledby="kommend">
                  <h2 id="kommend" className={styles.panelTitle}>
                    Die nächsten Springen
                  </h2>
                  {upcoming.length === 0 ? (
                    <p className={styles.note}>Die Saison ist beendet.</p>
                  ) : (
                    <ShowMore total={upcoming.length} limit={UPCOMING_SHOWN} noun="Springen">
                      <ol className={styles.jumps}>
                        {upcoming.map((c, i) => (
                          <li
                            key={c.no}
                            className={i === 0 ? `${styles.jump} ${styles.jumpNext}` : styles.jump}
                          >
                            <span className={styles.jumpDate}>
                              {dayLabel(`${c.date}T12:00:00Z`)}
                            </span>
                            <Where c={c} />
                            <span className={styles.jumpNation}>
                              {c.country ? nationName(c.country) : ""}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </ShowMore>
                  )}
                </section>

                <section className="panel" aria-labelledby="ergebnisse">
                  <h2 id="ergebnisse" className={styles.panelTitle}>
                    Ergebnisse
                  </h2>
                  {held.length === 0 ? (
                    <p className={styles.note}>Noch kein Springen absolviert.</p>
                  ) : (
                    <ol className={styles.results}>
                      {held.map((c) => (
                        <li key={c.no} className={styles.result}>
                          <div className={styles.resultHead}>
                            <Where c={c} />
                            <span className={styles.jumpDate}>
                              {dayLabel(`${c.date}T12:00:00Z`)}
                            </span>
                          </div>
                          <ol className={styles.podium}>
                            {c.podium.map((a, i) => (
                              <li key={a.name} data-medal={MEDALS[i]}>
                                <span className={styles.medal}>{i + 1}</span>
                                <span className={styles.podiumName}>
                                  <b>{a.name}</b>
                                  <span>{nationName(a.country)}</span>
                                </span>
                              </li>
                            ))}
                          </ol>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className={styles.footnote}>
                    Die Quelle nennt keine Startzeiten; Team- und Mixed-Springen fehlen hier. Alle
                    Tabellen stehen im <a href={cup.articleUrl}>Wikipedia-Artikel zur Saison</a>.
                  </p>
                </section>
              </div>

              <div className={styles.side}>
                <section className={`screen ${styles.matchday}`} aria-labelledby="gesamt">
                  <h2 id="gesamt" className={styles.panelTitle}>
                    Gesamtweltcup
                  </h2>
                  <Progress standing={overall} />
                  {overall.rows.length === 0 ? (
                    <Unavailable />
                  ) : (
                    <ol className={styles.boardList}>
                      {overall.rows.map((r) => (
                        <li key={r.rank} className={styles.boardRow}>
                          <span className={styles.boardPos}>{r.rank}</span>
                          <span className={styles.boardName}>
                            {r.name} <i className={styles.nation}>{r.country}</i>
                          </span>
                          <span className={styles.boardValue}>{r.points}</span>
                          <span className={styles.boardTrack} aria-hidden>
                            <span
                              className={styles.barFill}
                              style={{
                                width: `${(r.points / Math.max(1, leader?.points ?? 1)) * 100}%`,
                              }}
                            />
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                {tally.length > 0 ? (
                  <section className="panel" aria-labelledby="siege">
                    <h2 id="siege" className={styles.panelTitle}>
                      Saisonsiege
                    </h2>
                    <ol className={styles.scorers}>
                      {tally.map((t, i) => (
                        <li key={t.athlete.name}>
                          <span className={styles.scorerName}>{t.athlete.name}</span>
                          <span className={styles.scorerTrack}>
                            <GrowBar
                              className={`${styles.scorerBar} ${styles.sportBar}`}
                              style={{
                                width: `${(t.wins / Math.max(1, tally[0]?.wins ?? 1)) * 100}%`,
                              }}
                              delay={i * 0.05}
                            />
                          </span>
                          <b className={styles.scorerGoals}>{t.wins}</b>
                        </li>
                      ))}
                    </ol>
                  </section>
                ) : null}

                <section className="panel" aria-labelledby="nationen">
                  <h2 id="nationen" className={styles.panelTitle}>
                    Nationenwertung
                  </h2>
                  <Progress standing={nations} />
                  {nations.rows.length === 0 ? (
                    <Unavailable />
                  ) : (
                    <ol className={styles.scorers}>
                      {nations.rows.map((r, i) => (
                        <li key={r.rank}>
                          <span className={styles.scorerName}>{nationName(r.country)}</span>
                          <span className={styles.scorerTrack}>
                            <GrowBar
                              className={`${styles.scorerBar} ${styles.sportBar}`}
                              style={{ width: `${(r.points / Math.max(1, topNation)) * 100}%` }}
                              delay={i * 0.04}
                            />
                          </span>
                          <b className={styles.scorerGoals}>{r.points}</b>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}

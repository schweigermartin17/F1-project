import { Tabs } from "@f1/ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import styles from "../../components/hub.module.css";
import { SiteHeader } from "../../components/SiteHeader";
import { TabLink } from "../../components/TabLink";
import { dayLabel } from "../../lib/dates";
import {
  type Competition,
  HILL_LABELS,
  nationName,
  skiSeason,
  type Standing,
} from "../../sports/skispringen/parse";
import { getWorldCup, type Klasse } from "../../sports/skispringen/wikipedia";

export const metadata: Metadata = { title: "Skispringen" };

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

function CalendarRow({ c, isNext }: { c: Competition; isNext: boolean }): ReactNode {
  const winner = c.podium[0];
  return (
    <li className={isNext ? `${styles.jump} ${styles.jumpNext}` : styles.jump}>
      <span className={styles.jumpDate}>{dayLabel(`${c.date}T12:00:00Z`)}</span>
      <span className={styles.jumpPlace}>
        <b>{c.place}</b>
        <span>
          {[c.kind ? HILL_LABELS[c.kind] : null, c.hillSize ? `HS ${c.hillSize}` : null, c.country]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className={styles.jumpResult}>
        {winner ? (
          <>
            <b>
              {winner.name} <i>{winner.country}</i>
            </b>
            <span>
              {c.podium
                .slice(1)
                .map((a, i) => `${i + 2}. ${a.name}`)
                .join(" · ")}
            </span>
          </>
        ) : isNext ? (
          <span className={styles.jumpTag}>als Nächstes</span>
        ) : null}
      </span>
    </li>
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

  const now = new Date();
  const season = skiSeason(now);
  const cup = await getWorldCup(season);
  const calendar = cup?.calendar[klasse] ?? [];
  const overall = cup?.overall[klasse] ?? { after: null, rows: [] };
  const nations = cup?.nations[klasse] ?? { after: null, rows: [] };
  const nextNo = calendar.find((c) => c.podium.length === 0)?.no ?? null;
  const topPoints = nations.rows[0]?.points ?? 0;

  return (
    <>
      <SiteHeader current="skispringen" />
      <main id="inhalt">
        <div className={styles.pageHead}>
          <p className="kicker">
            Weltcup {season}/{String((season + 1) % 100).padStart(2, "0")}
          </p>
          <h1 className={styles.pageTitle}>Skispringen</h1>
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
        </div>

        {!cup ? (
          <section className="panel">
            <Unavailable />
          </section>
        ) : (
          <div className={styles.colsWide}>
            <section className="panel" aria-labelledby="kalender">
              <h2 id="kalender" className={styles.panelTitle}>
                Einzelspringen der Saison
              </h2>
              {calendar.length === 0 ? (
                <Unavailable />
              ) : (
                <ol className={styles.jumps}>
                  {calendar.map((c) => (
                    <CalendarRow key={c.no} c={c} isNext={c.no === nextNo} />
                  ))}
                </ol>
              )}
              <p className={styles.footnote}>
                Die Quelle nennt den Tag, aber keine Startzeit. Team- und Mixed-Springen fehlen
                hier. Alle Tabellen stehen im{" "}
                <a href={cup.articleUrl}>Wikipedia-Artikel zur Saison</a>.
              </p>
            </section>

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
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="panel" aria-labelledby="nationen">
                <h2 id="nationen" className={styles.panelTitle}>
                  Nationenwertung
                </h2>
                <Progress standing={nations} />
                {nations.rows.length === 0 ? (
                  <Unavailable />
                ) : (
                  <ol className={styles.scorers}>
                    {nations.rows.map((r) => (
                      <li key={r.rank}>
                        <span className={styles.scorerName}>{nationName(r.country)}</span>
                        <span className={styles.scorerTrack}>
                          <span
                            className={styles.scorerBar}
                            style={{ width: `${(r.points / Math.max(1, topPoints)) * 100}%` }}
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
        )}
      </main>
    </>
  );
}

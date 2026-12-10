import { pageMetadata, PREDICTOR_URL, seasonQuery } from "@f1/shared";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { CalendarRail } from "../components/explorer/CalendarRail";
import { DriverFocusCard } from "../components/explorer/DriverFocusCard";
import explorer from "../components/explorer/explorer.module.css";
import { ExplorerBar } from "../components/explorer/ExplorerBar";
import { type PodiumEntry, PodiumStrip } from "../components/explorer/PodiumStrip";
import { ResultBoard } from "../components/explorer/ResultBoard";
import { RaceProgressionPanel } from "../components/progression/RaceProgressionPanel";
import seasonStyles from "../components/season/season.module.css";
import { SeasonStatusBlock } from "../components/season/SeasonStatus";
import {
  Card,
  ConstructorStandingsCard,
  DriverStandingsCard,
} from "../components/season/SeasonWidgets";
import { SiteHeader } from "../components/SiteHeader";
import { buildDriverFocus, resolveSelection, SESSION_OPTIONS, sessionLabel } from "../lib/explorer";
import {
  getConstructorStandings,
  getDriverStandings,
  getQualifyingResults,
  getRaceResults,
  pickNextRace,
  type QualiRow,
  type RaceResultRow,
} from "../lib/f1-api";
import { type FastLapRow, getMeetingSessions, getPracticeFastestLaps } from "../lib/openf1";
import type { PitStopRecord } from "../lib/race-analysis";
import { getLapChart, getPitStops, type LapChart } from "../lib/race-progression";
import { seasonContext, seasonStatus } from "../lib/season";

// ISR: classifications are static once a session is done — revalidate hourly.
export const revalidate = 3600;

type Params = Record<string, string | string[] | undefined>;
function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function settled<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === "fulfilled" ? r.value : fallback;
}

/** The title names the season on screen, so a shared `?season=` link previews as what it opens (spec 021). */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Params>;
}): Promise<Metadata> {
  const { season, seasonParam } = await seasonContext(one((await searchParams)["season"]));
  return pageMetadata({
    title: `Saison ${season}`,
    description: `Formel-1-Saison ${season}: jedes Rennen mit Ergebnis, Qualifying und Training, Positionsverlauf und Pace-Vergleich, dazu der WM-Stand.`,
    path: `/${seasonQuery(seasonParam)}`,
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}): Promise<ReactNode> {
  const sp = await searchParams;
  const now = new Date();

  // Which season, and its calendar (spec 021). Everything below names that season explicitly.
  const ctx = await seasonContext(one(sp["season"]));
  const { season, schedule } = ctx;

  const [driversR, constructorsR] = await Promise.allSettled([
    getDriverStandings(season),
    getConstructorStandings(season),
  ]);
  const drivers = settled(driversR, null);
  const constructors = settled(constructorsR, null);

  const sel = resolveSelection(
    { round: one(sp["round"]), session: one(sp["session"]), driver: one(sp["driver"]) },
    schedule,
    now,
  );
  const nextRace = schedule ? pickNextRace(schedule, now) : null;
  const status = seasonStatus(ctx, now);
  // A season without a race has no standings; say that instead of "try again later".
  const standingsNote = ctx.notStarted
    ? `Die Saison ${season} hat noch nicht begonnen. Den WM-Stand gibt es nach dem ersten Rennen.`
    : undefined;

  // Race results power the podium (race view), the driver-focus card and the
  // default view — fetch them for the selected round regardless of session.
  const raceRows: RaceResultRow[] | null = sel.race
    ? await getRaceResults(season, sel.round).catch(() => null)
    : null;

  // Session-specific classification.
  let quali: QualiRow[] | null = null;
  let practice: FastLapRow[] | null = null;
  if (sel.race && sel.session === "qualifying") {
    quali = await getQualifyingResults(season, sel.round).catch(() => null);
  } else if (sel.race && sel.session.startsWith("fp")) {
    const want = SESSION_OPTIONS.find((o) => o.key === sel.session)?.openF1Name;
    const sessions = await getMeetingSessions({
      date: sel.race.date,
      ...(sel.race.country ? { country: sel.race.country } : {}),
    });
    const match = want ? sessions.find((s) => s.session_name === want) : undefined;
    practice = match ? await getPracticeFastestLaps(match.session_key).catch(() => null) : null;
  }

  // Race analysis (Phase 9, AC-5/AC-6). Only for the race view, and only once
  // the race has been run — a future round would cost two requests to learn
  // what the calendar already tells us.
  const showProgression =
    sel.session === "race" && sel.race !== null && sel.race.date <= now.toISOString().slice(0, 10);
  let lapChart: LapChart | null = null;
  let pitStops: PitStopRecord[] | null = null;
  if (showProgression) {
    const [chartR, stopsR] = await Promise.allSettled([
      getLapChart(season, sel.round),
      getPitStops(season, sel.round),
    ]);
    lapChart = settled(chartR, null);
    pitStops = settled(stopsR, null);
  }

  const podium = buildPodium(sel.session, raceRows, quali, practice);
  const focus = sel.driver ? buildDriverFocus(sel.driver, drivers, raceRows) : null;

  return (
    <>
      <SiteHeader current="season" />
      <main className={seasonStyles.page}>
        <header className={seasonStyles.banner}>
          <div>
            <h1 className={seasonStyles.title}>F1 Race Intelligence</h1>
            <p className={seasonStyles.lead}>
              Zwei Systeme auf einer gemeinsamen AWS-Pipeline. Das eine sammelt nach jeder Session
              die Renndaten ein und wertet sie aus. Das andere sagt vor dem Start das Podium vorher,
              begründet seine Prognose und vergleicht sie nach dem Rennen mit dem Ergebnis.
            </p>
            <ul className={seasonStyles.facts}>
              <li>
                <b>2</b> Systeme, eine Pipeline
              </li>
              <li>
                <b>13</b> Lambdas, alles als Code
              </li>
              <li>
                <b>über 500</b> automatische Tests
              </li>
              <li>
                <b>rund 1 €</b> Betrieb im Monat
              </li>
            </ul>
            <nav className={seasonStyles.entries} aria-label="Bereiche">
              <a href="#saison" className={seasonStyles.entry}>
                <b>Saison {season}</b>
                <span>Jedes Rennen mit Ergebnis, Positionsverlauf und Pace-Vergleich.</span>
              </a>
              <a href={PREDICTOR_URL} className={seasonStyles.entry}>
                <b>Podium-Vorhersage</b>
                <span>Was das Modell vor dem Start erwartet hat und wie oft es richtig lag.</span>
              </a>
              <Link href="/live" className={seasonStyles.entry}>
                <b>Live-Dashboard</b>
                <span>Abstände und Positionen einer Session, mit Wiedergabe aus dem Archiv.</span>
              </Link>
              <Link href="/architecture" className={seasonStyles.entry}>
                <b>Architektur</b>
                <span>
                  Wie die Daten vom Feed bis in den Browser fließen und was das Modell lernt.
                </span>
              </Link>
            </nav>
          </div>
        </header>

        <h2 id="saison" className={seasonStyles.sectionTitle}>
          Saison {season}
        </h2>
        <ExplorerBar
          season={season}
          seasons={ctx.options}
          races={schedule ?? []}
          drivers={drivers ?? []}
          round={sel.round}
          session={sel.session}
          driver={sel.driver}
        />

        <SeasonStatusBlock status={status} />

        <DriverFocusCard focus={focus} raceName={sel.race?.name ?? "Rennen"} />

        <Card
          title={
            sel.race ? `${sel.race.name}, ${sessionLabel(sel.session)}` : sessionLabel(sel.session)
          }
          meta={sel.race ? `Runde ${sel.round}` : undefined}
        >
          <PodiumStrip entries={podium} />
          <ResultBoard
            session={sel.session}
            race={raceRows}
            quali={quali}
            practice={practice}
            focusDriver={sel.driver}
          />
        </Card>

        {showProgression ? (
          <RaceProgressionPanel
            chart={lapChart}
            pitStops={pitStops}
            results={raceRows}
            focusCode={sel.driver}
            raceName={sel.race?.name ?? "dieses Rennen"}
          />
        ) : null}

        <div className={seasonStyles.grid}>
          <DriverStandingsCard rows={drivers} focusDriver={sel.driver} emptyNote={standingsNote} />
          <ConstructorStandingsCard rows={constructors} emptyNote={standingsNote} />
        </div>

        <div>
          <Card
            title="Saisonkalender"
            meta={schedule ? `${schedule.length} Rennen` : undefined}
            wide
          >
            {schedule ? (
              <CalendarRail
                races={schedule}
                season={ctx.seasonParam}
                selectedRound={sel.round}
                nextRound={nextRace?.round ?? null}
                session={sel.session}
                driver={sel.driver}
              />
            ) : (
              <p className={explorer.empty}>Kalender nicht verfügbar.</p>
            )}
          </Card>
        </div>

        <footer className={seasonStyles.footer}>
          Daten:{" "}
          <a href="https://jolpi.ca/" target="_blank" rel="noreferrer">
            Jolpica-F1
          </a>{" "}
          +{" "}
          <a href="https://openf1.org/" target="_blank" rel="noreferrer">
            OpenF1
          </a>{" "}
          (frei), serverseitig zwischengespeichert.
        </footer>
      </main>
    </>
  );
}

/** Top-3 of the active session, normalized for the podium strip. */
function buildPodium(
  session: string,
  race: RaceResultRow[] | null,
  quali: QualiRow[] | null,
  practice: FastLapRow[] | null,
): PodiumEntry[] {
  if (session === "race" && race) {
    return race.slice(0, 3).map((r) => ({
      position: r.position,
      code: r.code,
      name: r.driver,
      team: r.constructor,
      meta: `${r.points} Pkt`,
    }));
  }
  if (session === "qualifying" && quali) {
    return quali.slice(0, 3).map((r) => ({
      position: r.position,
      code: r.code,
      name: r.driver,
      team: r.constructor,
      meta: r.best,
    }));
  }
  if (session.startsWith("fp") && practice) {
    return practice.slice(0, 3).map((r) => ({
      position: r.position,
      code: r.code,
      name: r.code,
      team: r.constructor,
      meta: r.time,
    }));
  }
  return [];
}

import { chooseSeason, seasonParam } from "@f1/shared";
import { RaceStrip, StartLights } from "@f1/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { DriverFocusCard } from "../components/explorer/DriverFocusCard";
import { ExplorerBar } from "../components/explorer/ExplorerBar";
import { type PodiumEntry, PodiumStrip } from "../components/explorer/PodiumStrip";
import { ResultBoard } from "../components/explorer/ResultBoard";
import { Flag } from "../components/Flag";
import { RaceProgressionPanel } from "../components/progression/RaceProgressionPanel";
import seasonStyles from "../components/season/season.module.css";
import { SeasonNotice } from "../components/season/SeasonNotice";
import {
  Card,
  ConstructorStandingsCard,
  DriverStandingsCard,
  NextRaceHero,
} from "../components/season/SeasonWidgets";
import { SiteHeader } from "../components/SiteHeader";
import { StripLink, StripPending } from "../components/StripLink";
import { buildDriverFocus, resolveSelection, SESSION_OPTIONS, sessionLabel } from "../lib/explorer";
import {
  getConstructorStandings,
  getDriverStandings,
  getQualifyingResults,
  getRaceResults,
  getSchedule,
  pickNextRace,
  type QualiRow,
  type RaceResultRow,
} from "../lib/f1-api";
import { countryToCode } from "../lib/flags";
import { type FastLapRow, getMeetingSessions, getPracticeFastestLaps } from "../lib/openf1";
import type { PitStopRecord } from "../lib/race-analysis";
import { getLapChart, getPitStops, type LapChart } from "../lib/race-progression";

export const metadata: Metadata = {
  title: "F1 Race Intelligence",
  description:
    "Interaktiver F1-Saison-Explorer: jedes Rennen, jede Session (FP/Quali/Race) und Fahrer-Fokus — Ergebnisse, Podium und WM-Stand.",
};

// ISR: classifications are static once a session is done — revalidate hourly.
export const revalidate = 3600;

type Params = Record<string, string | string[] | undefined>;
function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return m && d ? `${d}. ${MONTHS[m - 1] ?? ""}` : iso;
}

function settled<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === "fulfilled" ? r.value : fallback;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}): Promise<ReactNode> {
  const sp = await searchParams;
  const now = new Date();

  // Which season to show (spec 020): the current one, or the finished one during the winter.
  const current = await getSchedule().catch(() => null);
  const choice = chooseSeason(one(sp["season"]), current ?? [], now);
  const shown = choice?.season;
  const [scheduleR, driversR, constructorsR] = await Promise.allSettled([
    choice && shown !== choice.currentSeason ? getSchedule(shown) : Promise.resolve(current),
    getDriverStandings(shown),
    getConstructorStandings(shown),
  ]);
  const schedule = settled(scheduleR, null);
  const drivers = settled(driversR, null);
  const constructors = settled(constructorsR, null);

  const sel = resolveSelection(
    { round: one(sp["round"]), session: one(sp["session"]), driver: one(sp["driver"]) },
    schedule,
    now,
  );
  const season = shown ?? (sel.race ? Number(sel.race.date.slice(0, 4)) : now.getUTCFullYear());
  const seasonLink = choice ? seasonParam(choice) : null;
  const nextRace = schedule ? pickNextRace(schedule, now) : null;
  const today = now.toISOString().slice(0, 10);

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
      <main id="inhalt" className={seasonStyles.page}>
        <header className={seasonStyles.banner}>
          <div>
            <StartLights className={seasonStyles.lights} />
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
                <b>10</b> Lambdas, alles als Code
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
              <a href="https://f1-predictor-rho.vercel.app" className={seasonStyles.entry}>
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
        {schedule && schedule.length > 0 ? (
          <div className={seasonStyles.strip}>
            <RaceStrip
              label={`Rennen der Saison ${season}`}
              Link={StripLink}
              pending={<StripPending />}
              items={schedule.map((r) => {
                const params = new URLSearchParams();
                if (seasonLink) params.set("season", seasonLink);
                params.set("round", String(r.round));
                if (sel.session !== "race") params.set("session", sel.session);
                if (sel.driver) params.set("driver", sel.driver);
                return {
                  round: r.round,
                  name: r.name.replace(" Grand Prix", ""),
                  date: shortDate(r.date),
                  href: `/?${params.toString()}`,
                  state:
                    r.round === nextRace?.round ? "next" : r.date < today ? "past" : "upcoming",
                  selected: r.round === sel.round,
                  flag: <Flag code={countryToCode(r.country)} size={18} decorative />,
                };
              })}
            />
          </div>
        ) : null}
        <ExplorerBar drivers={drivers ?? []} session={sel.session} driver={sel.driver} />

        {choice ? <SeasonNotice choice={choice} /> : null}

        <NextRaceHero race={nextRace} />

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
          <DriverStandingsCard rows={drivers} focusDriver={sel.driver} />
          <ConstructorStandingsCard rows={constructors} />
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

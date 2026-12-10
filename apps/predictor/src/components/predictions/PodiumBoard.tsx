"use client";

import {
  driverTeamColor,
  effectivePodiumProbability,
  modelProvenance,
  type PredictionApiResponse,
} from "@f1/shared";
import { Collapse, CountUp, Stagger, StaggerItem } from "@f1/ui";
import { type ReactNode, useState } from "react";

import type { GridPosition } from "../../lib/live-diff";
import { sortByPodium } from "../../lib/predictions-api";
import type { DriverStanding } from "../../lib/standings-api";
import styles from "../hub.module.css";
import { ShapWaterfall } from "./ShapWaterfall";

/** Drivers shown before "Alle Fahrer zeigen" (spec 023): the ones with a real chance. */
const VISIBLE = 8;

export interface PodiumBoardProps {
  response: PredictionApiResponse | null;
  raceName: string | null;
  raceDate: string | null;
  standings: DriverStanding[] | null;
  /** Starting grid, to show each driver's start position in the row. */
  grid?: GridPosition[] | null;
}

export function PodiumBoard({
  response,
  raceName,
  raceDate,
  standings,
  grid = null,
}: PodiumBoardProps): ReactNode {
  // T13/AC-9: the top-1 driver's explanation starts open — the model's
  // headline claim shouldn't be hidden behind a click. Lazy initializer so it
  // only runs once per mount; `page.tsx` keys this component on the round so
  // switching races remounts it and re-derives the new top-1 (rather than
  // carrying over a stale `expanded` driver number across navigations).
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(() =>
    response && response.drivers.length > 0
      ? (sortByPodium(response.drivers)[0]?.driver_number ?? null)
      : null,
  );

  if (!response || response.drivers.length === 0) {
    return (
      <section className={`card ${styles.col8}`}>
        <div className={styles.panelHead}>
          <h2 className={styles.panelTitle}>{raceName ?? "Podiums-Vorhersage"}</h2>
        </div>
        <p className={styles.empty}>
          {raceDate && raceDate < new Date().toISOString().slice(0, 10)
            ? "Für dieses Rennen ist keine Vorhersage gespeichert. Wie gut das Modell bei den vorhergesagten Rennen lag, zeigt die Saison-Performance weiter unten."
            : `Die Podiums-Vorhersage erscheint rund eine Stunde vor dem Rennstart${raceDate ? ` (${raceDate})` : ""}. Schau dann wieder vorbei.`}
        </p>
      </section>
    );
  }

  const drivers = sortByPodium(response.drivers);
  const provenance = modelProvenance(response.model_version);
  // Only claim normalization when the API actually supplied it (AC-5 fallback).
  const isNormalized = drivers.some((d) => d.podium_probability_normalized !== undefined);
  // Whether the form features saw the season this race belongs to. Archived
  // races keep the version that produced them (0.2.0 = history through 2025),
  // so the same card must be able to say either thing truthfully.
  const raceSeason = Number(response.race_date.slice(0, 4));
  const formIsCurrent = provenance !== null && Number(provenance.historyThrough) >= raceSeason;

  const startOf = new Map((grid ?? []).map((g) => [g.code, g.grid]));
  const renderRow = (d: (typeof drivers)[number], i: number, staggered = true): ReactNode => {
    const isOpen = expanded === d.driver_number;
    const team = driverTeamColor(d.driver_code, standings);
    const probability = effectivePodiumProbability(d);
    // Rows that open later are plain blocks: the collapse reveals them, they are not staggered.
    const Row = staggered ? StaggerItem : "div";
    return (
      <Row
        key={d.driver_number}
        className={i < 3 ? styles.driver : `${styles.driver} ${styles.driverRest}`}
      >
        <button
          type="button"
          className={styles.driverBtn}
          aria-expanded={isOpen}
          onClick={() => setExpanded(isOpen ? null : d.driver_number)}
        >
          <span className={styles.teamBar} style={{ background: team.primary }} aria-hidden />
          <span
            className={styles.driverFill}
            style={{ width: `${Math.round(probability * 100)}%`, background: team.primary }}
            aria-hidden
          />
          <span className={i < 3 ? `${styles.rank} ${styles.rankTop}` : styles.rank}>{i + 1}</span>
          <span className={styles.driverName}>
            <span className={styles.driverCode}>{d.driver_code}</span>{" "}
            <span className={styles.driverTeam}>
              {standings?.find((s) => s.code === d.driver_code)?.constructor ?? ""}
            </span>
            {startOf.has(d.driver_code) ? (
              <span className={styles.driverStart}>Start P{startOf.get(d.driver_code)}</span>
            ) : null}
          </span>
          <span className={`${styles.prob} tnum`} data-testid="podium-prob">
            <CountUp value={Math.round(probability * 100)} duration={0.7} /> %
          </span>
          <span className={styles.chevron} aria-hidden />
        </button>

        <Collapse open={isOpen}>
          <div className={styles.detail}>
            {d.explanation ? (
              <p className={styles.reason}>{d.explanation.bedrock_text}</p>
            ) : (
              <p className={`${styles.reason} ${styles.reasonPending}`}>Begründung folgt.</p>
            )}
            <ShapWaterfall contributions={d.shap_top} />
          </div>
        </Collapse>
      </Row>
    );
  };

  return (
    <section className={`card screen ${styles.col8} ${styles.tower}`}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Podiums-Vorhersage</h2>
        <span className={styles.panelMeta}>Modell {response.model_version}</span>
      </div>
      <Stagger className={styles.podium}>
        {drivers.slice(0, VISIBLE).map((d, i) => renderRow(d, i))}
      </Stagger>
      {drivers.length > VISIBLE ? (
        <>
          <Collapse open={showAll}>
            <div className={styles.podium}>
              {drivers.slice(VISIBLE).map((d, i) => renderRow(d, i + VISIBLE, false))}
            </div>
          </Collapse>
          <button
            type="button"
            className={styles.showAll}
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? "Weniger zeigen"
              : `Alle ${drivers.length} Fahrer zeigen (${drivers.length - VISIBLE} weitere)`}
          </button>
        </>
      ) : null}

      {/* AC-6: what the number means and what the model has seen, without a click. */}
      <div className={styles.provenance}>
        {isNormalized ? (
          <p>
            Die Prozentwerte sind auf die drei Podiumsplätze normiert — sie summieren sich über alle
            Fahrer zu 300 %.
          </p>
        ) : null}
        {provenance ? (
          <p>
            Trainiert auf den Saisons {provenance.trainedSeasons}. Die Formkurven-Merkmale (Fahrer-
            und Teamform, Streckenhistorie) stammen aus Daten bis einschließlich{" "}
            {provenance.historyThrough}
            {formIsCurrent
              ? ", also aus der laufenden Saison — das Modell selbst ist aber weiterhin auf den älteren Saisons trainiert."
              : " und wurden für dieses Rennen nicht fortgeschrieben — für die Regeländerungen 2026 ist das eine bekannte Schwäche."}
          </p>
        ) : null}
      </div>
    </section>
  );
}

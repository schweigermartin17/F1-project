import {
  driverTeamColor,
  effectivePodiumProbability,
  type PredictionApiResponse,
} from "@f1/shared";
import type { ReactNode } from "react";

import { sortByPodium } from "../../lib/predictions-api";
import type { GridSlot } from "../../lib/quali-api";
import type { DriverStanding } from "../../lib/standings-api";
import styles from "../hub.module.css";

export interface GridVsPredictionProps {
  response: PredictionApiResponse | null;
  grid: GridSlot[] | null;
  standings: DriverStanding[] | null;
}

/**
 * Starting grid vs. predicted podium probability (AC-6). Hidden entirely when
 * either qualifying data or predictions are missing.
 */
export function GridVsPrediction({ response, grid, standings }: GridVsPredictionProps): ReactNode {
  if (!response || response.drivers.length === 0 || !grid || grid.length === 0) return null;
  const gridByCode = new Map(grid.map((g) => [g.code, g.grid]));
  const top = sortByPodium(response.drivers).slice(0, 6);

  return (
    <section className="card">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Startplatz und Vorhersage</h2>
        <span className={styles.panelMeta}>die sechs wahrscheinlichsten</span>
      </div>
      <div className={styles.gvp}>
        {top.map((d) => {
          const start = gridByCode.get(d.driver_code);
          const team = driverTeamColor(d.driver_code, standings);
          return (
            <div key={d.driver_number} className={styles.gvpRow}>
              <span className={`${styles.gvpGrid} tnum`}>{start ? `P${start}` : "—"}</span>
              <span className={styles.swatch} style={{ background: team.primary }} aria-hidden />
              <span className={styles.gvpCode}>{d.driver_code}</span>
              <span className={styles.gvpProb}>
                {Math.round(effectivePodiumProbability(d) * 100)} %
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { type ReactNode, useEffect, useState } from "react";

import {
  type ActualSlot,
  diffPredictionVsActual,
  type GridPosition,
  gridTop3Codes,
  hitCount,
} from "../../lib/live-diff";
import { getLivePositions } from "../../lib/openf1-weekend";
import styles from "../hub.module.css";

const POLL_MS = 15_000; // Constitution IV: modest interval, only while live.

export interface LiveResultPanelProps {
  predictedTop3: string[]; // driver codes
  /** Map OpenF1 driver_number → code (from the predictions). */
  numberToCode: Record<number, string>;
  /** Final result top-3 (Jolpica) when there is no live session. */
  finalTop3: ActualSlot[] | null;
  /** OpenF1 session_key of the currently-active race session, else null. */
  liveSessionKey: number | null;
  /** Starting grid; when given, the panel also says what the first three on the grid achieved. */
  grid?: GridPosition[] | null;
}

/**
 * Live positions (OpenF1, polled only while a race session is active) or the
 * final result, each diffed against the predicted podium (AC-8). Top-3 hits are
 * green, misses red.
 */
export function LiveResultPanel({
  predictedTop3,
  numberToCode,
  finalTop3,
  liveSessionKey,
  grid = null,
}: LiveResultPanelProps): ReactNode {
  const [liveTop3, setLiveTop3] = useState<ActualSlot[] | null>(null);

  useEffect(() => {
    if (liveSessionKey === null) return;
    let active = true;
    const poll = async (): Promise<void> => {
      const positions = await getLivePositions(liveSessionKey);
      if (!active || positions.length === 0) return;
      setLiveTop3(
        positions.slice(0, 3).map((p) => ({
          position: p.position,
          code: numberToCode[p.driver_number] ?? null,
          driverNumber: p.driver_number,
        })),
      );
    };
    void poll();
    const id = setInterval(() => void poll(), POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [liveSessionKey, numberToCode]);

  const isLive = liveSessionKey !== null && liveTop3 !== null;
  const actual = isLive ? liveTop3 : finalTop3;
  if (!actual || actual.length === 0 || predictedTop3.length === 0) return null;

  const rows = diffPredictionVsActual(predictedTop3, actual);
  const hits = hitCount(rows);
  // The grid as the simplest tipster: whoever starts in the first three (spec 010, AC-8).
  const gridTop3 = gridTop3Codes(grid);
  const gridRows = gridTop3.length > 0 ? diffPredictionVsActual(gridTop3, actual) : null;
  const gridHits = gridRows ? hitCount(gridRows) : null;

  return (
    <section className="card">
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>Ergebnis</h2>
        {isLive ? <span className={styles.liveBadge}>live</span> : null}
      </div>
      <table className={styles.resultTable}>
        <thead>
          <tr>
            <th scope="col">Platz</th>
            <th scope="col">Fahrer</th>
            <th scope="col" className={styles.resultMark}>
              Modell
            </th>
            {gridRows ? (
              <th scope="col" className={styles.resultMark}>
                Startplatz
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.position}>
              <td className={styles.resultPos}>{r.position}</td>
              <th scope="row" className={styles.resultCode}>
                {r.code ?? `#${r.driverNumber ?? "?"}`}
              </th>
              <td className={styles.resultMark}>
                <Mark hit={r.hit} model />
              </td>
              {gridRows ? (
                <td className={styles.resultMark}>
                  <Mark hit={gridRows[i]?.hit ?? false} />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td />
            <th scope="row">Treffer</th>
            <td className={`${styles.resultMark} ${styles.resultTotal}`}>{hits} von 3</td>
            {gridHits !== null ? (
              <td className={`${styles.resultMark} ${styles.resultTotal}`}>{gridHits} von 3</td>
            ) : null}
          </tr>
        </tfoot>
      </table>
      <p className={styles.baselineNote}>
        Getroffen heißt: Der Fahrer war unter den drei Tipps. Das Modell tippt seine drei
        wahrscheinlichsten Fahrer{gridRows ? ", die Startaufstellung die ersten drei." : "."}
      </p>
    </section>
  );
}

/** A filled dot for a hit, an empty ring for a miss; the words are there for screen readers. */
function Mark({ hit, model = false }: { hit: boolean; model?: boolean }): ReactNode {
  return (
    <>
      <span
        className={hit ? (model ? styles.markModel : styles.markOn) : styles.markOff}
        aria-hidden
      />
      <span className="srOnly">{hit ? "getippt" : "nicht getippt"}</span>
    </>
  );
}

import { teamColor } from "@f1/shared";
import type { ReactNode } from "react";

import type { DriverStanding } from "../lib/standings-api";
import styles from "./hub.module.css";

/** Compact championship context — top drivers, team-colour dotted. */
export function StandingsMini({
  rows,
  emptyNote,
}: {
  rows: DriverStanding[] | null;
  /** Replaces the generic line where the reason is known, e.g. a season without a race (spec 021). */
  emptyNote?: string | undefined;
}): ReactNode {
  return (
    <section className={`card ${styles.col4}`}>
      <div className={styles.panelHead}>
        <h2 className={styles.panelTitle}>WM-Stand</h2>
        <span className={styles.panelMeta}>Fahrer</span>
      </div>
      {!rows || rows.length === 0 ? (
        <p className={styles.empty}>{emptyNote ?? "WM-Stand nicht verfügbar."}</p>
      ) : (
        <table className={styles.standTable}>
          <tbody>
            {rows.slice(0, 8).map((r) => (
              <tr key={r.code}>
                <td className={`${styles.standPos} tnum`}>{r.position}</td>
                <td>
                  <span
                    className={styles.swatch}
                    style={{ background: teamColor(r.constructor).primary }}
                    aria-hidden
                  />
                  <span className={styles.standCode}>{r.code}</span>
                </td>
                <td className={`${styles.standPts} tnum`}>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

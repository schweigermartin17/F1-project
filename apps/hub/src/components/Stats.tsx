import { CountUp } from "@f1/ui";
import type { ReactNode } from "react";

import styles from "./hub.module.css";

export interface Figure {
  label: string;
  /** A number is counted up; a string (a record like "11-1") is printed as it is. */
  value: number | string;
  decimals?: number;
  /** Who or what the figure belongs to. */
  sub?: string | undefined;
}

/** The figures a sport page opens with (spec 028); they sit on the page's stage (spec 029). */
export function Stats({ figures }: { figures: Figure[] }): ReactNode {
  if (figures.length === 0) return null;
  return (
    <dl className={styles.stats}>
      {figures.map((f) => (
        <div key={f.label} className={styles.stat}>
          <dt>{f.label}</dt>
          <dd>
            {typeof f.value === "number" ? (
              <CountUp value={f.value} decimals={f.decimals ?? 0} />
            ) : (
              f.value
            )}
            {f.sub ? <span className={styles.statSub}>{f.sub}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

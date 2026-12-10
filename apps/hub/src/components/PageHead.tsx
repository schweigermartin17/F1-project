import type { ReactNode } from "react";

import styles from "./hub.module.css";
import { SportIcon } from "./SportIcon";

/** The top of a sport page: its mark in its colour, the season, the title, one sentence. */
export function PageHead({
  sport,
  kicker,
  title,
  children,
}: {
  sport: string;
  kicker: string;
  title: string;
  children?: ReactNode;
}): ReactNode {
  return (
    <div className={styles.pageHead} data-sport={sport}>
      <p className={styles.pageKicker}>
        <span className={styles.mark}>
          <SportIcon sport={sport} size={20} />
        </span>
        {kicker}
      </p>
      <h1 className={styles.pageTitle}>{title}</h1>
      {children}
    </div>
  );
}

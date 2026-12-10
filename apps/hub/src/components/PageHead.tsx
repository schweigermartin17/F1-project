import type { ReactNode } from "react";

import styles from "./hub.module.css";
import { SportIcon } from "./SportIcon";
import { Stage } from "./Stage";
import { type Figure, Stats } from "./Stats";

/** The top of a sport page: a stage with the sport's mark, the season, the title and its figures. */
export function PageHead({
  sport,
  kicker,
  title,
  figures,
  children,
}: {
  sport: string;
  kicker: string;
  title: string;
  figures?: Figure[] | undefined;
  children?: ReactNode;
}): ReactNode {
  return (
    <Stage sport={sport}>
      <p className={styles.pageKicker}>
        <span className={styles.mark}>
          <SportIcon sport={sport} size={20} />
        </span>
        {kicker}
      </p>
      <h1 className={styles.pageTitle}>{title}</h1>
      {children}
      {figures && figures.length > 0 ? <Stats figures={figures} /> : null}
    </Stage>
  );
}

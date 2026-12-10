import type { ReactNode } from "react";

import styles from "./hub.module.css";

/**
 * The dark block a page opens with (spec 029): two blurred fields of colour drift behind the
 * content, in the sport's colour or, without a sport, in the hub's red and indigo.
 */
export function Stage({
  sport,
  children,
}: {
  sport?: string | undefined;
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`screen ${styles.stage}`} data-sport={sport ?? "all"}>
      <span className={styles.glowA} aria-hidden />
      <span className={styles.glowB} aria-hidden />
      {children}
    </div>
  );
}

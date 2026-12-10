import type { ReactNode } from "react";

import type { SeasonNotice as Notice } from "../lib/season";
import styles from "./hub.module.css";

/** Where the season stands, as one sentence and at most one link (spec 021). */
export function SeasonNotice({ notice }: { notice: Notice | null }): ReactNode {
  if (!notice) return null;
  return (
    <p className={styles.seasonNotice}>
      {notice.text}
      {notice.link ? (
        <>
          {" "}
          <a href={notice.link.href}>{notice.link.label}</a>
        </>
      ) : null}
    </p>
  );
}

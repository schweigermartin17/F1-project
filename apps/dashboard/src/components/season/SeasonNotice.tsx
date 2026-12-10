import { type SeasonChoice, seasonNotice } from "@f1/shared";
import type { ReactNode } from "react";

import styles from "./season.module.css";

/** Renders the shared season notice (spec 020); nothing when there is nothing to say. */
export function SeasonNotice({ choice }: { choice: SeasonChoice }): ReactNode {
  const notice = seasonNotice(choice);
  if (!notice) return null;
  return (
    <p className={styles.seasonNotice}>
      {notice.text}
      {notice.text && notice.link ? " " : null}
      {notice.link ? (
        <a href={notice.link.season === null ? "/" : `/?season=${notice.link.season}`}>
          {notice.link.label}
        </a>
      ) : null}
    </p>
  );
}

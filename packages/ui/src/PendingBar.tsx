import type { ReactNode } from "react";

import styles from "./ui.module.css";

/** The line a link shows while its page loads. The app decides when (Next's `useLinkStatus`). */
export function PendingBar({ active }: { active: boolean }): ReactNode {
  return active ? <span className={styles.pendingBar} role="status" aria-label="lädt" /> : null;
}

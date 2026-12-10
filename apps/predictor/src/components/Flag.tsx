import type { ReactNode } from "react";

import styles from "./hub.module.css";

/** Country flag from flagcdn.com (free, no key). Renders nothing when null. */
export function Flag({
  code,
  title,
  small = false,
}: {
  code: string | null;
  title?: string | undefined;
  /** A small decorative flag beside a name that already says the country. */
  small?: boolean;
}): ReactNode {
  if (!code) return null;
  return (
    <img
      className={small ? styles.flagSmall : styles.flag}
      src={`https://flagcdn.com/w80/${code}.png`}
      alt={small ? "" : title ? `Flagge ${title}` : code}
      loading="lazy"
    />
  );
}

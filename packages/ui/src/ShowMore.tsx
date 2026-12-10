"use client";

import { type ReactNode, useState } from "react";

import styles from "./ui.module.css";

/**
 * A table or list that shows its first rows until asked (spec 024). The wrapper only sets
 * `data-collapsed`; the caller's CSS hides the rows beyond the limit, so every row stays in the
 * markup for readers without scripts and for search engines.
 */
export function ShowMore({
  total,
  limit,
  noun,
  children,
}: {
  /** Number of rows in the content. */
  total: number;
  /** Rows visible while collapsed; the caller's CSS must hide the rest. */
  limit: number;
  /** What the rows are, plural, e.g. "Fahrer". */
  noun: string;
  children: ReactNode;
}): ReactNode {
  const [open, setOpen] = useState(false);
  if (total <= limit) return <>{children}</>;
  return (
    <div data-collapsed={open ? undefined : ""}>
      {children}
      <button
        type="button"
        className={styles.showMore}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Weniger zeigen" : `Alle ${total} ${noun} zeigen`}
      </button>
    </div>
  );
}

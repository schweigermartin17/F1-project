import Link from "next/link";
import type { ReactNode } from "react";

import { SPORTS } from "../sports/registry";
import styles from "./hub.module.css";
import { SportIcon } from "./SportIcon";

/** The hub's navigation (spec 029): a floating bar with the overview and every sport that has a page. */
export function SiteHeader({ current }: { current: string }): ReactNode {
  const sports = SPORTS.filter((s) => s.status === "live");
  return (
    <header className={styles.bar}>
      <a className="skipLink" href="#inhalt">
        Zum Inhalt springen
      </a>
      <Link className={`wordmark hubMark ${styles.barMark}`} href="/">
        Sporthub
      </Link>
      <nav className={styles.barNav} aria-label="Hauptnavigation">
        <Link
          className={styles.barLink}
          href="/"
          aria-current={current === "overview" ? "page" : undefined}
        >
          Woche
        </Link>
        {sports.map((s) => (
          <Link
            key={s.slug}
            className={styles.barLink}
            href={`/${s.slug}`}
            data-sport={s.slug}
            aria-current={s.slug === current ? "page" : undefined}
          >
            <SportIcon sport={s.slug} size={16} />
            {s.name}
          </Link>
        ))}
      </nav>
    </header>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";

import { SPORTS } from "../sports/registry";

/** The hub's navigation: the overview and every sport that has a page. */
export function SiteHeader({ current }: { current: string }): ReactNode {
  const links = [
    { key: "overview", label: "Übersicht", href: "/" },
    ...SPORTS.filter((s) => s.status === "live").map((s) => ({
      key: s.slug,
      label: s.name,
      href: `/${s.slug}`,
    })),
  ];
  return (
    <header className="siteHeader">
      <a className="skipLink" href="#inhalt">
        Zum Inhalt springen
      </a>
      <div className="siteHeaderInner">
        <Link className="wordmark hubMark" href="/">
          Sporthub
        </Link>
        <nav className="siteNav" aria-label="Hauptnavigation">
          {links.map((link) => (
            <Link
              key={link.key}
              href={link.href}
              aria-current={link.key === current ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

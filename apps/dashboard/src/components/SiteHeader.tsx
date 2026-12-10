import { HUB_F1_URL, SITE_LINKS, siteHref, type SiteLink } from "@f1/shared";
import type { ReactNode } from "react";

/** The navigation both sites share (spec 017). `current` marks the page being shown. */
export function SiteHeader({ current }: { current?: SiteLink["key"] | undefined }): ReactNode {
  return (
    <header className="siteHeader">
      <a className="skipLink" href="#inhalt">
        Zum Inhalt springen
      </a>
      <div className="siteHeaderInner">
        <a className="wordmark" href="/">
          F1 Race Intelligence
        </a>
        <nav className="siteNav" aria-label="Hauptnavigation">
          <a className="hubBack" href={HUB_F1_URL}>
            Sporthub
          </a>
          {SITE_LINKS.map((link) => (
            <a
              key={link.key}
              href={siteHref(link, "dashboard")}
              aria-current={link.key === current ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

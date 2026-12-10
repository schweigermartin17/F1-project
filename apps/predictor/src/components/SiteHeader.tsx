import { HUB_F1_URL, SITE_LINKS, siteHref } from "@f1/shared";
import type { ReactNode } from "react";

/** The navigation both sites share (spec 017). On the predictor only "Vorhersage" is local. */
export function SiteHeader(): ReactNode {
  return (
    <header className="siteHeader">
      <a className="skipLink" href="#inhalt">
        Zum Inhalt springen
      </a>
      <div className="siteHeaderInner">
        <a className="wordmark" href={siteHref(SITE_LINKS[0]!, "predictor")}>
          F1 Race Intelligence
        </a>
        <nav className="siteNav" aria-label="Hauptnavigation">
          <a className="hubBack" href={HUB_F1_URL}>
            Sporthub
          </a>
          {SITE_LINKS.map((link) => (
            <a
              key={link.key}
              href={siteHref(link, "predictor")}
              aria-current={link.app === "predictor" ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

import type { ReactNode } from "react";

import { SiteHeader } from "../components/SiteHeader";

/** While the season page waits for calendar, standings and results (spec 021): its outline, not a blank. */
export default function Loading(): ReactNode {
  return (
    <>
      <SiteHeader current="season" />
      <main className="loadingPage" aria-busy="true">
        <p className="kicker" role="status">
          Saison wird geladen …
        </p>
        <div className="skeleton skeletonTitle" />
        <div className="skeleton skeletonLine" />
        <div className="skeletonGrid" aria-hidden>
          <div className="skeleton skeletonPanel" />
          <div className="skeleton skeletonPanel" />
        </div>
      </main>
    </>
  );
}

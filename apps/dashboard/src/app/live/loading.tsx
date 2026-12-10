import type { ReactNode } from "react";

import { SiteHeader } from "../../components/SiteHeader";

/** While /live waits for the list of past sessions (spec 021). */
export default function Loading(): ReactNode {
  return (
    <>
      <SiteHeader current="live" />
      <main className="loadingPage" aria-busy="true">
        <p className="kicker" role="status">
          Live-Dashboard wird geladen …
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

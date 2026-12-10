import type { ReactNode } from "react";

/** While the hub waits for calendar, standings and prediction (spec 021): the page's outline, not a blank. */
export default function Loading(): ReactNode {
  return (
    <main className="loadingPage" aria-busy="true">
      <p className="kicker" role="status">
        Rennwochenende wird geladen …
      </p>
      <div className="skeleton skeletonTitle" />
      <div className="skeleton skeletonLine" />
      <div className="skeletonGrid" aria-hidden>
        <div className="skeleton skeletonPanel" />
        <div className="skeleton skeletonPanel" />
      </div>
    </main>
  );
}

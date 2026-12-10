"use client";

import Link from "next/link";
import { type ReactNode, useEffect } from "react";

import { SiteHeader } from "../components/SiteHeader";

/**
 * Shown when rendering a page throws (spec 021). The data clients already turn upstream failures into empty
 * states, so this is the last line: it names what happened, offers a retry, and a way back.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): ReactNode {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <SiteHeader />
      <main className="statusPage">
        <p className="kicker">Fehler</p>
        <h1>Diese Seite konnte nicht geladen werden</h1>
        <p className="statusText" role="alert">
          Beim Aufbau der Seite ist ein Fehler aufgetreten. Meist antwortet eine Datenquelle gerade
          nicht; ein zweiter Versuch hilft dann oft.
        </p>
        <div className="statusActions">
          <button type="button" className="button" onClick={reset}>
            Erneut versuchen
          </button>
          <Link href="/">Zur Saison</Link>
        </div>
        {error.digest ? <p className="statusMeta">Fehlerkennung: {error.digest}</p> : null}
      </main>
    </>
  );
}

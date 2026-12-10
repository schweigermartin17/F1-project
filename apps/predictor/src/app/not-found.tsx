import { pageTitle } from "@f1/shared";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: pageTitle("Seite nicht gefunden") };

/** Unknown address (spec 021): say so, and offer the way back. The header above comes from the layout. */
export default function NotFound(): ReactNode {
  return (
    <main className="statusPage">
      <p className="kicker">Fehler 404</p>
      <h1>Seite nicht gefunden</h1>
      <p className="statusText">
        Unter dieser Adresse liegt nichts. Der Link ist vermutlich veraltet oder enthält einen
        Tippfehler.
      </p>
      <div className="statusActions">
        <a className="button" href="/">
          Zur Vorhersage
        </a>
      </div>
    </main>
  );
}

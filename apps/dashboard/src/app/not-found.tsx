import { pageTitle } from "@f1/shared";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { SiteHeader } from "../components/SiteHeader";

export const metadata: Metadata = { title: pageTitle("Seite nicht gefunden") };

/** Unknown address (spec 021): say so, and offer the ways back. */
export default function NotFound(): ReactNode {
  return (
    <>
      <SiteHeader />
      <main className="statusPage">
        <p className="kicker">Fehler 404</p>
        <h1>Seite nicht gefunden</h1>
        <p className="statusText">
          Unter dieser Adresse liegt nichts. Der Link ist vermutlich veraltet oder enthält einen
          Tippfehler.
        </p>
        <div className="statusActions">
          <Link className="button" href="/">
            Zur Saison
          </Link>
          <Link href="/live">Zum Live-Dashboard</Link>
        </div>
      </main>
    </>
  );
}

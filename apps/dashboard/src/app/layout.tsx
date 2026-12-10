import "@f1/shared/base.css";
import "./globals.css";

import { siteMetadata, tokensToCssVars } from "@f1/shared";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";

// One variable family for everything; headings use its wide cut (`font-stretch`, spec 017).
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

// Base URL, title scheme, Open Graph and Twitter data (spec 021); icon and preview image sit next to this file.
export const metadata: Metadata = siteMetadata("dashboard", {
  title: "F1 Race Intelligence",
  description:
    "Die Formel-1-Saison zum Nachschlagen: jedes Rennen mit Ergebnis, Positionsverlauf und Pace-Vergleich, ein Live-Dashboard mit Wiedergabe aus dem Archiv und die Architektur dahinter.",
});

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="de" className={archivo.variable}>
      {/* Shared design tokens (@f1/shared) — same source as the predictor so
          both apps share one visual vocabulary (Phase 7, Constitution III). */}
      <head>
        <style dangerouslySetInnerHTML={{ __html: `:root{${tokensToCssVars()}}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

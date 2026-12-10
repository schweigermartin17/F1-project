import "@f1/shared/base.css";
import "./globals.css";

import { siteMetadata, tokensToCssVars } from "@f1/shared";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";

import { SiteHeader } from "../components/SiteHeader";

// One variable family for everything; headings use its wide cut (`font-stretch`, spec 017).
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

// Base URL, title scheme, Open Graph and Twitter data (spec 021); icon and preview image sit next to this file.
export const metadata: Metadata = siteMetadata("predictor", {
  title: "Podium-Vorhersage",
  description:
    "Wer steht am Sonntag auf dem Podium? Die Vorhersage eines XGBoost-Modells für jedes Formel-1-Rennen, mit Begründung, dem tatsächlichen Ergebnis daneben und der Trefferquote über die Saison.",
});

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="de" className={archivo.variable}>
      {/* Single source of truth for the design tokens (@f1/shared) — injected
          once so every var(--…) across both apps resolves to the same value. */}
      <head>
        <style dangerouslySetInnerHTML={{ __html: `:root{${tokensToCssVars()}}` }} />
      </head>
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}

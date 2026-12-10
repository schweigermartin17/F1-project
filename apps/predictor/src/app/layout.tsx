import "@f1/shared/base.css";
import "./globals.css";

import { tokensToCssVars } from "@f1/shared";
import { MotionRoot, NOSCRIPT_MOTION_CSS, ScrollProgress } from "@f1/ui";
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

export const metadata: Metadata = {
  title: "F1 Race Weekend Hub — Podium Predictor",
  description:
    "Rennwochenende auf einen Blick: Sessions, Strecke, Wetter und KI-Podiumsvorhersage (XGBoost + Claude/Bedrock) — plus Saison-Performance des Modells.",
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="de" className={archivo.variable}>
      {/* Single source of truth for the design tokens (@f1/shared) — injected
          once so every var(--…) across both apps resolves to the same value. */}
      <head>
        <style dangerouslySetInnerHTML={{ __html: `:root{${tokensToCssVars()}}` }} />
        {/* Without scripts nothing would reveal the elements that animate in (spec 021). */}
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: NOSCRIPT_MOTION_CSS }} />
        </noscript>
      </head>
      <body>
        <MotionRoot>
          <ScrollProgress />
          <SiteHeader />
          {children}
        </MotionRoot>
      </body>
    </html>
  );
}

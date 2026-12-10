import "@f1/shared/base.css";
import "./globals.css";

import { tokensToCssVars } from "@f1/shared";
import { MotionRoot, NOSCRIPT_MOTION_CSS, ScrollProgress } from "@f1/ui";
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

export const metadata: Metadata = {
  title: "F1 Race Intelligence",
  description: "F1-Portfolio: Live-Telemetrie, ML-Podium-Predictor und Saison-Übersicht.",
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="de" className={archivo.variable}>
      {/* Shared design tokens (@f1/shared) — same source as the predictor so
          both apps share one visual vocabulary (Phase 7, Constitution III). */}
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
          {children}
        </MotionRoot>
      </body>
    </html>
  );
}

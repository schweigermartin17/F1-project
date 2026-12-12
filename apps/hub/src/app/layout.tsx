import "@f1/shared/base.css";
import "./globals.css";

import { tokensToCssVars } from "@f1/shared";
import { MotionRoot, NOSCRIPT_MOTION_CSS, ScrollProgress } from "@f1/ui";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";

import { SiteFooter } from "../components/SiteFooter";

// One variable family for everything; headings use its wide cut (`font-stretch`, spec 017).
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

const DESCRIPTION =
  "Ergebnisse, Tabellen und Termine: Formel 1, Bundesliga, NFL und Skispringen an einem Ort.";

export const metadata: Metadata = {
  // The address the hub is served from: it makes the preview image's address absolute (spec 030).
  metadataBase: new URL("https://sport.schweiger.business"),
  title: { default: "Sporthub", template: "%s · Sporthub" },
  description: DESCRIPTION,
  openGraph: { siteName: "Sporthub", locale: "de_DE", type: "website", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  return (
    <html lang="de" className={archivo.variable}>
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
          <SiteFooter />
        </MotionRoot>
      </body>
    </html>
  );
}

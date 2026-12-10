import { DASHBOARD_URL, SITE_NAME } from "@f1/shared";
import { OG_SIZE, ogCardMarkup } from "@f1/shared/og";
import { ImageResponse } from "next/og";
import type { ReactElement } from "react";

// Preview image for shared links (spec 021), rendered by Next at build time. The drawing is shared with the
// predictor; only the words differ.
export const alt = `Saison, Rennanalyse und Live-Dashboard · ${SITE_NAME}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage(): ImageResponse {
  const card = ogCardMarkup({
    headline: "Saison, Rennanalyse, Live-Dashboard",
    line: "Jedes Formel-1-Rennen mit Ergebnis, Positionsverlauf und Pace-Vergleich.",
    host: new URL(DASHBOARD_URL).host,
  });
  // The renderer takes plain `{ type, props }` trees; the cast only satisfies the React-typed signature.
  return new ImageResponse(card as unknown as ReactElement, size);
}

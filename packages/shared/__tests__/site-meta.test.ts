import { describe, expect, it } from "vitest";

import { DESIGN_TOKENS } from "../src/design-tokens.js";
import { iconMarkup, OG_SIZE, ogCardMarkup, type OgNode } from "../src/og.js";
import { pageMetadata, SITE_NAME, siteBaseUrl, siteMetadata } from "../src/site-meta.js";
import { DASHBOARD_URL, PREDICTOR_URL } from "../src/site-nav.js";

describe("siteBaseUrl", () => {
  it("defaults to the production host of each app", () => {
    expect(siteBaseUrl("dashboard", undefined).href).toBe(`${DASHBOARD_URL}/`);
    expect(siteBaseUrl("predictor", undefined).href).toBe(`${PREDICTOR_URL}/`);
  });

  it("takes an override, and ignores one that is not a URL", () => {
    expect(siteBaseUrl("dashboard", "https://preview.example.com").href).toBe(
      "https://preview.example.com/",
    );
    expect(siteBaseUrl("dashboard", "not a url").href).toBe(`${DASHBOARD_URL}/`);
    expect(siteBaseUrl("dashboard", "").href).toBe(`${DASHBOARD_URL}/`);
  });
});

describe("siteMetadata", () => {
  const meta = siteMetadata("predictor", {
    title: "Podium-Vorhersage",
    description: "Beschreibung",
  });

  it("sets the base, a title template and German Open Graph data", () => {
    expect(meta.metadataBase.href).toBe(`${PREDICTOR_URL}/`);
    expect(meta.title).toEqual({
      default: `Podium-Vorhersage · ${SITE_NAME}`,
      template: `%s · ${SITE_NAME}`,
    });
    expect(meta.openGraph).toMatchObject({
      type: "website",
      locale: "de_DE",
      siteName: SITE_NAME,
      title: `Podium-Vorhersage · ${SITE_NAME}`,
      description: "Beschreibung",
    });
    expect(meta.twitter.card).toBe("summary_large_image");
  });
});

describe("pageMetadata", () => {
  it("repeats title and description for Open Graph and Twitter, with the page's own address", () => {
    const meta = pageMetadata({
      title: "Architektur",
      description: "Wie es gebaut ist.",
      path: "/architecture",
    });
    expect(meta.title).toEqual({ absolute: `Architektur · ${SITE_NAME}` });
    expect(meta.openGraph).toMatchObject({
      title: `Architektur · ${SITE_NAME}`,
      description: "Wie es gebaut ist.",
      url: "/architecture",
      locale: "de_DE",
      siteName: SITE_NAME,
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      description: "Wie es gebaut ist.",
    });
  });
});

/** Every colour used anywhere in a markup tree. */
function colours(node: OgNode | string, found = new Set<string>()): Set<string> {
  if (typeof node === "string") return found;
  for (const [key, value] of Object.entries(node.props.style ?? {})) {
    if (/color|background|border/i.test(key) && typeof value === "string") {
      for (const hex of value.match(/#[0-9a-f]{3,8}/gi) ?? []) found.add(hex.toLowerCase());
    }
  }
  const children = node.props.children;
  for (const child of Array.isArray(children) ? children : children ? [children] : []) {
    colours(child, found);
  }
  return found;
}

describe("preview image and icon", () => {
  const palette = new Set<string>(Object.values(DESIGN_TOKENS.color));

  it("draws with token colours only", () => {
    const card = ogCardMarkup({ headline: "Podium-Vorhersage", line: "Text", host: "example.com" });
    const used = [...colours(card), ...colours(iconMarkup(32))];
    expect(used.length).toBeGreaterThan(3);
    for (const hex of used) expect(palette.has(hex), hex).toBe(true);
  });

  it("carries the headline, the line and the host", () => {
    const text = JSON.stringify(
      ogCardMarkup({ headline: "Saison und Rennanalyse", line: "Zeile", host: "example.com" }),
    );
    for (const part of ["Saison und Rennanalyse", "Zeile", "example.com", SITE_NAME]) {
      expect(text).toContain(part);
    }
    expect(OG_SIZE).toEqual({ width: 1200, height: 630 });
  });
});

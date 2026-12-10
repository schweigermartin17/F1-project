/**
 * What a shared link shows (spec 021): one place for the base URL, the title scheme and the Open Graph and
 * Twitter data of both apps. Returns plain objects in the shape of Next's `Metadata`, so this package needs no
 * dependency on Next.
 */

import { DASHBOARD_URL, PREDICTOR_URL, type SiteApp } from "./site-nav.js";

export const SITE_NAME = "F1 Race Intelligence";
const LOCALE = "de_DE";

/**
 * The origin that relative metadata URLs (preview image, canonical address) resolve against. Defaults to the
 * app's production host; `NEXT_PUBLIC_SITE_URL` overrides it, e.g. for a preview deployment or a custom domain.
 */
export function siteBaseUrl(
  app: SiteApp,
  override: string | undefined = process.env["NEXT_PUBLIC_SITE_URL"],
): URL {
  const fallback = new URL(app === "dashboard" ? DASHBOARD_URL : PREDICTOR_URL);
  if (!override) return fallback;
  try {
    return new URL(override);
  } catch {
    return fallback;
  }
}

function fullTitle(title: string): string {
  return title === SITE_NAME ? title : `${title} · ${SITE_NAME}`;
}

interface Texts {
  title: string;
  description: string;
}

/** The root layout's metadata: base, title template, and the defaults every page inherits. */
export function siteMetadata(app: SiteApp, { title, description }: Texts) {
  return {
    metadataBase: siteBaseUrl(app),
    title: { default: fullTitle(title), template: `%s · ${SITE_NAME}` },
    description,
    applicationName: SITE_NAME,
    openGraph: {
      type: "website" as const,
      locale: LOCALE,
      siteName: SITE_NAME,
      title: fullTitle(title),
      description,
      url: "/",
    },
    twitter: { card: "summary_large_image" as const, title: fullTitle(title), description },
  };
}

/** `Architektur` → `{ absolute: "Architektur · F1 Race Intelligence" }`. */
export function pageTitle(title: string) {
  return { absolute: fullTitle(title) };
}

/**
 * A page's metadata. Next replaces `openGraph` and `twitter` of the layout as a whole when a page sets them,
 * so the page repeats the shared fields here instead of losing them. The title is absolute: a layout's
 * template does not reach pages of its own segment, which is where the start pages live.
 */
export function pageMetadata({ title, description, path }: Texts & { path: string }) {
  return {
    title: pageTitle(title),
    description,
    openGraph: {
      type: "website" as const,
      locale: LOCALE,
      siteName: SITE_NAME,
      title: fullTitle(title),
      description,
      url: path,
    },
    twitter: { card: "summary_large_image" as const, title: fullTitle(title), description },
  };
}

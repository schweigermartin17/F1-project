/**
 * The one navigation both sites show (spec 017). The predictor and the dashboard are separate
 * deployments, so links across them are absolute; each app marks its own entries as local.
 */

export const DASHBOARD_URL = "https://f1-project-zeta.vercel.app";
export const PREDICTOR_URL = "https://f1-predictor-rho.vercel.app";
/** The sports hub (spec 026); the Formula 1 sites link back to its Formula 1 page. */
export const HUB_URL = "https://sport.schweiger.business";
export const HUB_F1_URL = `${HUB_URL}/f1`;

export type SiteApp = "dashboard" | "predictor";

export interface SiteLink {
  key: "season" | "prediction" | "live" | "architecture";
  label: string;
  app: SiteApp;
  /** Path inside its app. */
  path: string;
}

export const SITE_LINKS: readonly SiteLink[] = [
  { key: "season", label: "Saison", app: "dashboard", path: "/" },
  { key: "prediction", label: "Vorhersage", app: "predictor", path: "/" },
  { key: "live", label: "Live", app: "dashboard", path: "/live" },
  { key: "architecture", label: "Architektur", app: "dashboard", path: "/architecture" },
];

/** The href of a link as seen from `from`: a path inside the same app, an absolute URL otherwise. */
export function siteHref(link: SiteLink, from: SiteApp): string {
  if (link.app === from) return link.path;
  const base = link.app === "dashboard" ? DASHBOARD_URL : PREDICTOR_URL;
  return `${base}${link.path === "/" ? "" : link.path}`;
}

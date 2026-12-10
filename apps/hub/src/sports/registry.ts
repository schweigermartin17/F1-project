import { loadF1Summary } from "./f1/summary";
import { loadFussballSummary } from "./fussball/summary";
import type { Sport } from "./types";

/**
 * Every sport of the hub, in the order the overview shows them (spec 026). A new sport is one
 * entry here plus its folder under `sports/` and its page under `app/<slug>/`.
 */
export const SPORTS: readonly Sport[] = [
  {
    slug: "f1",
    name: "Formel 1",
    tagline: "Weltmeisterschaft, Rennsieger und die Podiums-Vorhersage",
    status: "live",
    loadSummary: loadF1Summary,
  },
  {
    slug: "fussball",
    name: "Fußball",
    tagline: "Bundesliga: Tabelle, Spieltag und Torjäger",
    status: "live",
    loadSummary: loadFussballSummary,
  },
  {
    slug: "football",
    name: "American Football",
    tagline: "NFL: Spielplan, Ergebnisse und Tabellen",
    status: "planned",
  },
  {
    slug: "wintersport",
    name: "Wintersport",
    tagline: "Die Weltcups im Schnee und auf dem Eis",
    status: "planned",
  },
];

/**
 * The ski jumping World Cup from the English Wikipedia's season article (spec 027), through the
 * MediaWiki API. One request for the whole article; text under CC BY-SA, credited in the footer.
 */
import { z } from "zod";

import {
  articleTitle,
  type Competition,
  parseCalendar,
  parseStanding,
  section,
  type Standing,
} from "./parse";

const API = "https://en.wikipedia.org/w/api.php";
/** Volunteers update the article within hours of a competition; half an hour is fresh enough. */
const REVALIDATE_SECONDS = 1800;

const schema = z.object({ parse: z.object({ wikitext: z.string().min(1) }) });

export type Klasse = "maenner" | "frauen";

const CHAPTER: Record<Klasse, string> = {
  maenner: "Men's Individual",
  frauen: "Women's Individual",
};

export interface WorldCup {
  season: number;
  /** Address of the article, for the credit and for readers who want the full tables. */
  articleUrl: string;
  calendar: Record<Klasse, Competition[]>;
  overall: Record<Klasse, Standing>;
  nations: Record<Klasse, Standing>;
}

const EMPTY: Standing = { after: null, rows: [] };

/** Null when the article cannot be fetched. Sections that do not parse come back empty. */
export async function getWorldCup(season: number): Promise<WorldCup | null> {
  const title = articleTitle(season);
  const query = new URLSearchParams({
    action: "parse",
    page: title,
    prop: "wikitext",
    redirects: "1",
    format: "json",
    formatversion: "2",
  });
  let wikitext: string;
  try {
    const res = await fetch(`${API}?${query.toString()}`, {
      next: { revalidate: REVALIDATE_SECONDS },
      headers: { Accept: "application/json", "User-Agent": "sporthub/1.0 (sports results page)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const parsed = schema.safeParse(await res.json());
    if (!parsed.success) return null;
    wikitext = parsed.data.parse.wikitext;
  } catch {
    return null;
  }

  const read = (klasse: Klasse) => {
    const part = (h3: string) => section(wikitext, CHAPTER[klasse], h3);
    const calendar = part("Calendar");
    const overall = part("Overall");
    const nations = part("Nations Cup");
    return {
      calendar: calendar ? parseCalendar(calendar) : [],
      overall: overall ? parseStanding(overall) : EMPTY,
      nations: nations ? parseStanding(nations) : EMPTY,
    };
  };
  const men = read("maenner");
  const women = read("frauen");
  return {
    season,
    articleUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
    calendar: { maenner: men.calendar, frauen: women.calendar },
    overall: { maenner: men.overall, frauen: women.overall },
    nations: { maenner: men.nations, frauen: women.nations },
  };
}

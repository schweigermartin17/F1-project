/**
 * Fetch from Jolpica with a fallback to a stored snapshot of the season (spec 011).
 *
 * Jolpica is free and sits behind a bot filter: the default Node user agent gets a 403 challenge, and shared
 * hosting IPs run into rate limits. A page must not go blank because of that, so every failure is answered
 * from `data/jolpica-snapshot.json`. Server-side only: import from "@f1/shared/jolpica", never from the
 * package root, or the snapshot ends up in a client bundle.
 */
import snapshot from "./data/jolpica-snapshot.json" with { type: "json" };

export const JOLPICA_BASE = "https://api.jolpi.ca/ergast/f1";
export const JOLPICA_USER_AGENT =
  "f1-portfolio/1.0 (+https://github.com/schweigermartin17/F1-project)";
const TIMEOUT_MS = 6000;

interface Snapshot {
  season: number;
  lastRound: number;
  takenAt: string;
  entries: Record<string, unknown>;
}
const stored = snapshot as unknown as Snapshot;

export const snapshotInfo = {
  season: stored.season,
  lastRound: stored.lastRound,
  takenAt: stored.takenAt,
};

/** `…/f1/current/last/results/?format=json&limit=3` → `{ key: "2026/23/results", limit: 3 }` */
export function snapshotKey(url: string, season = stored.season, lastRound = stored.lastRound) {
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/^.*\/ergast\/f1\/?/, "").replace(/\.json$/, "");
  const parts = path
    .split("/")
    .filter(Boolean)
    .map((p) => p.toLowerCase());
  if (parts[0] === "current") parts[0] = String(season);
  if (parts[1] === "last") parts[1] = String(lastRound);
  const limit = Number(parsed.searchParams.get("limit"));
  return { key: parts.join("/"), limit: Number.isInteger(limit) && limit > 0 ? limit : null };
}

/** The stored answer for a URL, with a `limit` applied to the result lists, or null. */
export function fromSnapshot(
  url: string,
  entries: Record<string, unknown> = stored.entries,
): unknown {
  const { key, limit } = snapshotKey(url);
  const hit = entries[key];
  if (hit === undefined || limit === null) return hit ?? null;
  const copy = structuredClone(hit) as {
    MRData?: { RaceTable?: { Races?: Record<string, unknown>[] } };
  };
  const races = copy.MRData?.RaceTable?.Races ?? [];
  if (races.length === 1) {
    for (const list of ["Results", "QualifyingResults"]) {
      const rows = races[0]?.[list];
      if (Array.isArray(rows)) races[0]![list] = rows.slice(0, limit);
    }
  } else if (races.length > limit) {
    copy.MRData!.RaceTable!.Races = races.slice(0, limit);
  }
  return copy;
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** Drop-in for `fetch` on Jolpica URLs. Never throws; a failed request without a stored answer stays failed. */
export async function jolpicaFetch(
  url: string,
  init: RequestInit = {},
  fetcher: Fetcher = fetch,
): Promise<Response> {
  let live: Response | null = null;
  try {
    live = await fetcher(url, {
      ...init,
      headers: { Accept: "application/json", ...init.headers, "User-Agent": JOLPICA_USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A challenge page can arrive with status 200; anything that says HTML is not an answer.
    if (live.ok && !(live.headers?.get("content-type") ?? "").includes("html")) return live;
  } catch {
    live = null;
  }
  const fallback = fromSnapshot(url);
  if (fallback !== null) {
    return new Response(JSON.stringify(fallback), {
      status: 200,
      headers: { "content-type": "application/json", "x-f1-source": "snapshot" },
    });
  }
  return live && !live.ok ? live : new Response(null, { status: 503 });
}

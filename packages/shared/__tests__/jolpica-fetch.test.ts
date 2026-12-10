import { describe, expect, it } from "vitest";

import {
  fromSnapshot,
  JOLPICA_BASE,
  JOLPICA_USER_AGENT,
  jolpicaFetch,
  snapshotInfo,
  snapshotKey,
  snapshotLastRound,
  snapshotSeasons,
} from "../src/jolpica-fetch.js";

const url = (path: string) => `${JOLPICA_BASE}/${path}`;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("snapshotKey", () => {
  const one = { "2026": { lastRound: 23 } };

  it("maps current and last to the stored season and round", () => {
    expect(snapshotKey(url("current/?format=json"), one)).toEqual({ key: "2026", limit: null });
    expect(snapshotKey(url("current/driverStandings/?format=json"), one).key).toBe(
      "2026/driverstandings",
    );
    expect(snapshotKey(url("current/last/results/?format=json&limit=3"), one)).toEqual({
      key: "2026/23/results",
      limit: 3,
    });
    expect(snapshotKey(url("2026/5/qualifying.json"), one).key).toBe("2026/5/qualifying");
  });

  it("with several seasons: current is the newest, last belongs to the season named", () => {
    const two = { "2026": { lastRound: 23 }, "2027": { lastRound: 0 } };
    expect(snapshotKey(url("current/?format=json"), two).key).toBe("2027");
    expect(snapshotKey(url("2026/?format=json"), two).key).toBe("2026");
    expect(snapshotKey(url("2026/driverstandings/"), two).key).toBe("2026/driverstandings");
    expect(snapshotKey(url("2026/last/results/"), two).key).toBe("2026/23/results");
    // A season without a driven round has no last race; the key matches nothing.
    expect(snapshotKey(url("current/last/results/"), two).key).toBe("2027/last/results");
    expect(snapshotKey(url("2025/last/results/"), two).key).toBe("2025/last/results");
  });
});

describe("stored seasons", () => {
  it("lists the season of a snapshot written before spec 021", () => {
    expect(snapshotSeasons[String(snapshotInfo.season)]?.lastRound).toBe(snapshotInfo.lastRound);
    expect(snapshotLastRound(snapshotInfo.season)).toBe(snapshotInfo.lastRound);
    expect(snapshotLastRound(1950)).toBeNull();
  });

  it("answers an explicit season exactly like current", () => {
    for (const path of ["", "driverstandings/", "constructorstandings/", "last/results/"]) {
      expect(fromSnapshot(url(`${snapshotInfo.season}/${path}`)), path).toEqual(
        fromSnapshot(url(`current/${path}`)),
      );
      expect(fromSnapshot(url(`${snapshotInfo.season}/${path}`)), path).not.toBeNull();
    }
  });
});

describe("fromSnapshot", () => {
  it("holds the whole season", () => {
    const schedule = fromSnapshot(url("current/?format=json")) as {
      MRData: { RaceTable: { Races: unknown[] } };
    };
    expect(schedule.MRData.RaceTable.Races.length).toBeGreaterThanOrEqual(snapshotInfo.lastRound);
    for (let round = 1; round <= snapshotInfo.lastRound; round++) {
      expect(
        fromSnapshot(url(`${snapshotInfo.season}/${round}/results/`)),
        `round ${round}`,
      ).not.toBeNull();
    }
    expect(fromSnapshot(url("current/constructorstandings/"))).not.toBeNull();
  });

  it("applies a limit without touching the stored data", () => {
    type Results = { MRData: { RaceTable: { Races: { Results: unknown[] }[] } } };
    const top3 = fromSnapshot(url("current/last/results/?limit=3")) as Results;
    expect(top3.MRData.RaceTable.Races[0]?.Results).toHaveLength(3);
    const all = fromSnapshot(url("current/last/results/")) as Results;
    expect(all.MRData.RaceTable.Races[0]?.Results.length).toBeGreaterThan(3);
  });

  it("knows nothing about what was never stored", () => {
    expect(fromSnapshot(url("1950/1/laps/"))).toBeNull();
  });
});

describe("jolpicaFetch", () => {
  it("passes a good live answer through and says who is asking", async () => {
    let seen: RequestInit | undefined;
    const res = await jolpicaFetch(url("current/"), {}, async (_u, init) => {
      seen = init;
      return json({ live: true });
    });
    expect(await res.json()).toEqual({ live: true });
    expect((seen?.headers as Record<string, string>)["User-Agent"]).toBe(JOLPICA_USER_AGENT);
  });

  it("answers from the snapshot when the API blocks, breaks or sends a challenge page", async () => {
    const failures = [
      async () => new Response("<html>Just a moment...</html>", { status: 403 }),
      async () =>
        new Response("<html>ok</html>", { status: 200, headers: { "content-type": "text/html" } }),
      async () => json({}, 429),
      async () => {
        throw new Error("network");
      },
    ];
    for (const fail of failures) {
      const res = await jolpicaFetch(url("current/driverstandings/?format=json"), {}, fail);
      expect(res.headers.get("x-f1-source")).toBe("snapshot");
      const body = (await res.json()) as {
        MRData: { StandingsTable: { StandingsLists: unknown[] } };
      };
      expect(body.MRData.StandingsTable.StandingsLists.length).toBeGreaterThan(0);
    }
  });

  it("stays failed when nothing is stored", async () => {
    const res = await jolpicaFetch(url("1950/1/laps/"), {}, async () => json({}, 429));
    expect(res.ok).toBe(false);
    const down = await jolpicaFetch(url("1950/1/laps/"), {}, async () => {
      throw new Error("network");
    });
    expect(down.status).toBe(503);
  });
});

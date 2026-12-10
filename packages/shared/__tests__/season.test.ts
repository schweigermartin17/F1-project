import { describe, expect, it } from "vitest";

import {
  type AnnouncedSeason,
  parseSeasonParam,
  resolveDefaultSeason,
  resultsEvidence,
  seasonOptions,
  seasonQuery,
} from "../src/season.js";

const race = (round: number, date: string) => ({ round, date, name: `Race ${round}` });

const S2026: AnnouncedSeason = {
  season: 2026,
  races: [
    race(1, "2026-03-08"),
    race(2, "2026-03-22"),
    race(12, "2026-08-23"),
    race(23, "2026-12-06"),
  ],
};
const S2027: AnnouncedSeason = {
  season: 2027,
  races: [race(2, "2027-03-21"), race(1, "2027-03-07"), race(3, "2027-04-04")],
};
const at = (iso: string) => new Date(iso);

function resolve(
  current: AnnouncedSeason | null,
  now: string,
  currentHasResults: boolean | null = null,
) {
  return resolveDefaultSeason({ current, currentHasResults, fallbackSeason: 2026, now: at(now) });
}

describe("resultsEvidence", () => {
  it("is none before the first race day", () => {
    expect(resultsEvidence(S2027.races, at("2027-03-06T23:00:00Z"))).toBe("none");
    expect(resultsEvidence([], at("2027-03-06T23:00:00Z"))).toBe("none");
  });

  it("is open on the first race day and until the second race is a day old", () => {
    expect(resultsEvidence(S2027.races, at("2027-03-07T03:00:00Z"))).toBe("open");
    expect(resultsEvidence(S2027.races, at("2027-03-15T12:00:00Z"))).toBe("open");
    expect(resultsEvidence(S2027.races, at("2027-03-21T20:00:00Z"))).toBe("open");
  });

  it("is certain once two races lie before today", () => {
    expect(resultsEvidence(S2027.races, at("2027-03-22T00:00:00Z"))).toBe("certain");
  });
});

describe("resolveDefaultSeason", () => {
  it("mid-season: the running season, nothing upcoming", () => {
    expect(resolve(S2026, "2026-08-25T10:00:00Z")).toEqual({
      season: 2026,
      basis: "current",
      upcoming: null,
    });
  });

  it("after the last race, before Jolpica switches: still the finished season", () => {
    expect(resolve(S2026, "2026-12-09T10:00:00Z")).toEqual({
      season: 2026,
      basis: "current",
      upcoming: null,
    });
    // Also across New Year, for as long as `current` has not moved.
    expect(resolve(S2026, "2027-01-15T10:00:00Z").season).toBe(2026);
  });

  it("after the switch, before the first race: the previous season, with the opener", () => {
    expect(resolve(S2027, "2027-01-15T10:00:00Z")).toEqual({
      season: 2026,
      basis: "previous",
      upcoming: { season: 2027, opener: race(1, "2027-03-07") },
    });
  });

  it("after the switch without a published calendar: the previous season, no opener", () => {
    expect(resolve({ season: 2027, races: [] }, "2026-12-20T10:00:00Z")).toEqual({
      season: 2026,
      basis: "previous",
      upcoming: { season: 2027, opener: null },
    });
  });

  it("after the first race of the new season has a result: the new season", () => {
    expect(resolve(S2027, "2027-03-08T10:00:00Z", true)).toEqual({
      season: 2027,
      basis: "current",
      upcoming: null,
    });
    // From the second race on no probe is needed.
    expect(resolve(S2027, "2027-03-25T10:00:00Z").season).toBe(2027);
  });

  it("on the first race day without a result yet: still the previous season", () => {
    expect(resolve(S2027, "2027-03-07T16:00:00Z", false)).toEqual({
      season: 2026,
      basis: "previous",
      upcoming: { season: 2027, opener: race(1, "2027-03-07") },
    });
    // The day after, a missing result is still believed.
    expect(resolve(S2027, "2027-03-08T10:00:00Z", false).season).toBe(2026);
  });

  it("when the probe gave no answer: a race from yesterday counts, a race today does not", () => {
    expect(resolve(S2027, "2027-03-07T16:00:00Z", null).season).toBe(2026);
    expect(resolve(S2027, "2027-03-08T10:00:00Z", null).season).toBe(2027);
  });

  it("API unreachable and nothing stored for `current`: the fallback season", () => {
    expect(resolve(null, "2027-02-01T10:00:00Z")).toEqual({
      season: 2026,
      basis: "fallback",
      upcoming: null,
    });
  });
});

describe("parseSeasonParam", () => {
  const range = { earliest: 2023, latest: 2027 };

  it("accepts a season inside the range", () => {
    expect(parseSeasonParam("2025", range)).toBe(2025);
    expect(parseSeasonParam("2027", range)).toBe(2027);
  });

  it("rejects everything else", () => {
    for (const value of [undefined, "", "current", "20a5", "2025.5", "2022", "2028", " 2025"]) {
      expect(parseSeasonParam(value, range), String(value)).toBeNull();
    }
  });
});

describe("seasonOptions", () => {
  it("lists newest first", () => {
    expect(seasonOptions(2024, 2026)).toEqual([2026, 2025, 2024]);
    expect(seasonOptions(2026, 2026)).toEqual([2026]);
    expect(seasonOptions(2027, 2026)).toEqual([]);
  });
});

describe("seasonQuery", () => {
  it("puts the season first and skips empty values", () => {
    expect(seasonQuery(2025, { round: 3, session: "qualifying" })).toBe(
      "?season=2025&round=3&session=qualifying",
    );
    expect(seasonQuery(null, { round: 3, driver: null, session: undefined })).toBe("?round=3");
    expect(seasonQuery(null)).toBe("");
  });
});

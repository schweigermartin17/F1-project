import { describe, expect, it } from "vitest";

import { chooseSeason, seasonParam } from "../src/season.js";

const S2026 = [
  { round: 1, date: "2026-03-08", name: "Australian Grand Prix" },
  { round: 23, date: "2026-12-06", name: "Abu Dhabi Grand Prix" },
];
const S2027 = [
  { round: 2, date: "2027-03-14", name: "Chinese Grand Prix" },
  { round: 1, date: "2027-03-07", name: "Australian Grand Prix" },
];

describe("chooseSeason", () => {
  it("shows the current season while it runs and after it ended", () => {
    for (const day of ["2026-06-01", "2026-12-20"]) {
      const c = chooseSeason(undefined, S2026, new Date(`${day}T12:00:00Z`));
      expect(c).toMatchObject({ season: 2026, defaultSeason: 2026, upcoming: null });
    }
  });

  it("keeps the finished season as default until ten days before the new one starts", () => {
    const winter = chooseSeason(undefined, S2027, new Date("2027-01-15T12:00:00Z"));
    expect(winter).toEqual({
      season: 2026,
      defaultSeason: 2026,
      currentSeason: 2027,
      upcoming: { season: 2027, date: "2027-03-07", name: "Australian Grand Prix" },
    });
    // Eleven days before: still the old season. Ten days before: the new one.
    expect(chooseSeason(undefined, S2027, new Date("2027-02-24T12:00:00Z"))?.season).toBe(2026);
    const close = chooseSeason(undefined, S2027, new Date("2027-02-25T12:00:00Z"));
    expect(close).toMatchObject({ season: 2027, defaultSeason: 2027, upcoming: null });
  });

  it("does not fall back before the first season with predictions", () => {
    // In the winter before 2026 there is no 2025 to show.
    const c = chooseSeason(undefined, S2026, new Date("2026-01-10T12:00:00Z"));
    expect(c).toMatchObject({ season: 2026, upcoming: null });
  });

  it("pins a requested season within the known range", () => {
    const now = new Date("2027-06-01T12:00:00Z");
    expect(chooseSeason("2026", S2027, now)?.season).toBe(2026);
    expect(chooseSeason("2027", S2027, new Date("2027-01-15T12:00:00Z"))?.season).toBe(2027);
    for (const bad of ["2025", "2028", "abc", "", "20260"]) {
      expect(chooseSeason(bad, S2027, now)?.season).toBe(2027);
    }
  });

  it("returns null without a schedule", () => {
    expect(chooseSeason(undefined, [], new Date())).toBeNull();
  });
});

describe("seasonParam", () => {
  it("is null for the default season and the year otherwise", () => {
    expect(seasonParam({ season: 2026, defaultSeason: 2026 })).toBeNull();
    expect(seasonParam({ season: 2026, defaultSeason: 2027 })).toBe("2026");
  });
});

describe("seasonNotice", () => {
  it("names the start of the next season during the winter", async () => {
    const { seasonNotice } = await import("../src/season.js");
    const notice = seasonNotice({
      season: 2026,
      defaultSeason: 2026,
      currentSeason: 2027,
      upcoming: { season: 2027, date: "2027-03-07", name: "Australian Grand Prix" },
    });
    expect(notice?.text).toBe(
      "Die Saison 2027 beginnt am 7. März 2027 mit dem Australian Grand Prix. Bis kurz davor steht hier die Saison 2026.",
    );
    expect(notice?.link).toBeNull();
  });

  it("links back from an older season, and to the last one while a season runs", async () => {
    const { seasonNotice } = await import("../src/season.js");
    expect(
      seasonNotice({ season: 2026, defaultSeason: 2027, currentSeason: 2027, upcoming: null }),
    ).toEqual({
      text: "Du siehst die Saison 2026.",
      link: { label: "Zur Saison 2027", season: null },
    });
    expect(
      seasonNotice({ season: 2027, defaultSeason: 2027, currentSeason: 2027, upcoming: null }),
    ).toEqual({ text: null, link: { label: "Zur Saison 2026", season: 2026 } });
  });

  it("says nothing in the first season", async () => {
    const { seasonNotice } = await import("../src/season.js");
    expect(
      seasonNotice({ season: 2026, defaultSeason: 2026, currentSeason: 2026, upcoming: null }),
    ).toBeNull();
  });
});

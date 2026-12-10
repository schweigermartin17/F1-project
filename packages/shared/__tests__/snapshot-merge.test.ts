import { describe, expect, it } from "vitest";

import { mergeSnapshot, seasonIndex } from "../../../scripts/snapshot-merge.mjs";

const OLD = {
  season: 2026,
  lastRound: 23,
  takenAt: "2026-12-09T12:00:00.000Z",
  entries: {
    "2026": "calendar 2026",
    "2026/driverstandings": "standings 2026",
    "2026/23/results": "abu dhabi",
    "circuits/albert_park/results/1": "winners, old",
  },
};

describe("seasonIndex", () => {
  it("derives the index of a snapshot written before spec 021", () => {
    expect(seasonIndex(OLD)).toEqual({ "2026": { lastRound: 23, takenAt: OLD.takenAt } });
    expect(seasonIndex(null)).toEqual({});
  });
});

describe("mergeSnapshot", () => {
  it("keeps the finished season when an announced season without a race is stored", () => {
    const merged = mergeSnapshot(OLD, {
      season: 2027,
      lastRound: 0,
      takenAt: "2027-01-10T08:00:00.000Z",
      entries: { "2027": "calendar 2027", "circuits/albert_park/results/1": "winners, new" },
    });
    expect(merged.season).toBe(2026);
    expect(merged.lastRound).toBe(23);
    expect(merged.seasons).toEqual({
      "2026": { lastRound: 23, takenAt: OLD.takenAt },
      "2027": { lastRound: 0, takenAt: "2027-01-10T08:00:00.000Z" },
    });
    expect(merged.entries["2026/23/results"]).toBe("abu dhabi");
    expect(merged.entries["2027"]).toBe("calendar 2027");
    expect(merged.entries["circuits/albert_park/results/1"]).toBe("winners, new");
  });

  it("moves the top-level season once the new season has a result", () => {
    const merged = mergeSnapshot(OLD, {
      season: 2027,
      lastRound: 1,
      takenAt: "2027-03-08T08:00:00.000Z",
      entries: { "2027": "calendar 2027", "2027/1/results": "melbourne" },
    });
    expect(merged.season).toBe(2027);
    expect(merged.lastRound).toBe(1);
    expect(merged.entries["2026/driverstandings"]).toBe("standings 2026");
  });

  it("replaces every entry of the season it refreshes", () => {
    const merged = mergeSnapshot(OLD, {
      season: 2026,
      lastRound: 22,
      takenAt: "2026-12-01T08:00:00.000Z",
      entries: { "2026": "calendar 2026, again" },
    });
    expect(Object.keys(merged.entries).sort()).toEqual(["2026", "circuits/albert_park/results/1"]);
    expect(merged.lastRound).toBe(22);
  });

  it("starts from nothing", () => {
    const merged = mergeSnapshot(null, {
      season: 2027,
      lastRound: 0,
      takenAt: "t",
      entries: { "2027": "calendar" },
    });
    expect(merged.season).toBe(2027);
    expect(merged.seasons).toEqual({ "2027": { lastRound: 0, takenAt: "t" } });
  });
});

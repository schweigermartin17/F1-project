import { describe, expect, it } from "vitest";

import {
  bundesligaSeason,
  chooseMatchday,
  matchState,
  seasonLabel,
  tableFigures,
  zoneOf,
} from "./season";

describe("bundesligaSeason", () => {
  it("names a season by its first year", () => {
    expect(bundesligaSeason(new Date("2026-12-10T00:00:00Z"))).toBe(2026);
    expect(bundesligaSeason(new Date("2027-05-20T00:00:00Z"))).toBe(2026);
    expect(bundesligaSeason(new Date("2027-07-01T00:00:00Z"))).toBe(2027);
  });

  it("labels it the way the league does", () => {
    expect(seasonLabel(2026)).toBe("2026/27");
    expect(seasonLabel(2099)).toBe("2099/00");
  });
});

describe("zoneOf", () => {
  it("marks Europe at the top and the drop at the bottom", () => {
    expect([1, 4, 5, 6, 7, 15, 16, 17, 18].map(zoneOf)).toEqual([
      "cl",
      "cl",
      "el",
      "ecl",
      null,
      null,
      "relegation",
      "down",
      "down",
    ]);
  });
});

describe("chooseMatchday", () => {
  it("takes a valid parameter and falls back to the current matchday otherwise", () => {
    expect(chooseMatchday("7", 13)).toBe(7);
    expect(chooseMatchday(undefined, 13)).toBe(13);
    expect(chooseMatchday("35", 13)).toBe(13);
    expect(chooseMatchday("0", 13)).toBe(13);
    expect(chooseMatchday("1e1", 13)).toBe(13);
    expect(chooseMatchday(undefined, 0)).toBe(1);
  });
});

describe("matchState", () => {
  const now = new Date("2026-12-12T15:00:00Z");
  it("tells finished, running and upcoming apart", () => {
    expect(
      matchState({ kickoff: "2026-12-11T19:30:00Z", finished: true, score: [2, 1] }, now),
    ).toBe("finished");
    expect(matchState({ kickoff: "2026-12-12T14:30:00Z", finished: false, score: null }, now)).toBe(
      "running",
    );
    expect(matchState({ kickoff: "2026-12-13T14:30:00Z", finished: false, score: null }, now)).toBe(
      "upcoming",
    );
  });

  it("does not call a match finished without a final score", () => {
    expect(matchState({ kickoff: "2026-12-11T19:30:00Z", finished: true, score: null }, now)).toBe(
      "running",
    );
  });
});

describe("tableFigures", () => {
  const row = (shortName: string, points: number, goalsFor: number, goalsAgainst: number) => ({
    shortName,
    played: 2,
    points,
    goalsFor,
    goalsAgainst,
  });

  it("names the lead, the best attack, the best defence and the goals per match", () => {
    const figures = tableFigures([row("A", 6, 4, 1), row("B", 3, 5, 4), row("C", 0, 1, 5)]);
    expect(figures).toEqual({
      lead: 3,
      bestAttack: { team: "B", goals: 5 },
      bestDefence: { team: "A", goals: 1 },
      goalsPerMatch: 3.3,
    });
  });

  it("has nothing to say about an empty table", () => {
    expect(tableFigures([])).toBeNull();
  });
});

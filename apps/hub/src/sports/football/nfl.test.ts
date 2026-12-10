import { describe, expect, it } from "vitest";

import { byRecord, chooseWeek, nflFigures, recordText, seeding, seedRole, winShare } from "./nfl";

describe("chooseWeek", () => {
  it("takes a week of the regular season and falls back to the current one otherwise", () => {
    expect(chooseWeek("3", 14)).toBe(3);
    expect(chooseWeek(undefined, 14)).toBe(14);
    expect(chooseWeek("19", 14)).toBe(14);
    expect(chooseWeek("x", 14)).toBe(14);
    expect(chooseWeek(undefined, 22)).toBe(18);
  });
});

describe("records", () => {
  it("prints ties only when there are any", () => {
    expect(recordText(9, 3, 0)).toBe("9-3");
    expect(recordText(9, 3, 1)).toBe("9-3-1");
  });

  it("counts a tie as half a win", () => {
    expect(winShare({ wins: 1, losses: 0, ties: 1 })).toBe(0.75);
    expect(winShare({ wins: 0, losses: 0, ties: 0 })).toBe(0);
  });

  it("ranks by share of wins, then by wins", () => {
    const teams = [
      { name: "a", wins: 8, losses: 4, ties: 0 },
      { name: "b", wins: 10, losses: 2, ties: 0 },
      { name: "c", wins: 5, losses: 1, ties: 0 },
    ];
    expect(byRecord(teams).map((t) => t.name)).toEqual(["b", "c", "a"]);
  });
});

describe("playoff picture", () => {
  const team = (
    shortName: string,
    seed: number | null,
    wins: number,
    pointDiff: number,
    streak: string,
  ) => ({
    name: shortName,
    shortName,
    seed,
    wins,
    losses: 12 - wins,
    ties: 0,
    pointDiff,
    streak,
  });
  const divisions = [
    { conference: "AFC", teams: [team("Bills", 1, 10, 106, "L1"), team("Jets", 11, 4, -46, "W2")] },
    {
      conference: "AFC",
      teams: [team("Chiefs", 5, 9, 112, "W1"), team("Broncos", 2, 9, 35, "W1")],
    },
    {
      conference: "NFC",
      teams: [team("Bears", 2, 10, 87, "W7"), team("Lions", null, 9, 72, "W1")],
    },
  ];

  it("orders a conference by seed across its divisions", () => {
    expect(seeding(divisions, "AFC").map((t) => t.shortName)).toEqual([
      "Bills",
      "Broncos",
      "Chiefs",
      "Jets",
    ]);
    expect(seeding(divisions, "NFC").map((t) => t.shortName)).toEqual(["Bears", "Lions"]);
  });

  it("says what a seed is worth", () => {
    expect([1, 2, 4, 5, 7, 8, null].map(seedRole)).toEqual([
      "Freilos",
      "Divisionssieger",
      "Divisionssieger",
      "Wildcard",
      "Wildcard",
      "draußen",
      "draußen",
    ]);
  });

  it("finds the best record, the best point difference and the longest winning streak", () => {
    const all = divisions.flatMap((d) => d.teams);
    expect(nflFigures(all)).toEqual({
      bestRecord: { team: "Bills", record: "10-2" },
      bestDiff: { team: "Chiefs", diff: 112 },
      streak: { team: "Bears", games: 7 },
    });
    expect(nflFigures([])).toBeNull();
  });
});

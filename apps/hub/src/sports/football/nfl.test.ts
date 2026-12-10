import { describe, expect, it } from "vitest";

import { byRecord, chooseWeek, recordText, winShare } from "./nfl";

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

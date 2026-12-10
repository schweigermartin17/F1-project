import { describe, expect, it } from "vitest";

import { winnerStats } from "./stats";

const w = (driver: string, constructor: string) => ({ driver, constructor });

describe("winnerStats", () => {
  it("counts races, distinct winners and teams, and names the most successful driver", () => {
    const stats = winnerStats([w("A", "X"), w("B", "X"), w("B", "Y"), w("A", "X"), w("B", "Y")]);
    expect(stats).toMatchObject({ races: 5, drivers: 2, teams: 2, top: { driver: "B", wins: 3 } });
    expect(stats.tally).toEqual([
      { driver: "B", constructor: "Y", wins: 3 },
      { driver: "A", constructor: "X", wins: 2 },
    ]);
  });

  it("lets the earlier winner lead a tie", () => {
    expect(winnerStats([w("A", "X"), w("B", "Y")]).top).toEqual({ driver: "A", wins: 1 });
  });

  it("has no leader before the first race", () => {
    expect(winnerStats([])).toEqual({ races: 0, drivers: 0, teams: 0, top: null, tally: [] });
  });
});

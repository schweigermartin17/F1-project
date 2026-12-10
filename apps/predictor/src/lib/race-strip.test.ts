import { describe, expect, it } from "vitest";

import { raceStripItems } from "./race-strip";

const schedule = [
  { round: 2, date: "2026-03-15", name: "Chinese Grand Prix" },
  { round: 1, date: "2026-03-08", name: "Australian Grand Prix" },
  { round: 3, date: "2026-03-29", name: "Japanese Grand Prix" },
];

describe("raceStripItems", () => {
  it("orders by round, shortens names and marks past, next and upcoming", () => {
    const items = raceStripItems(schedule, 2, new Date("2026-03-10T12:00:00Z"), null);
    expect(items.map((i) => [i.round, i.name, i.date, i.state, i.selected])).toEqual([
      [1, "Australian", "8. Mär", "past", false],
      [2, "Chinese", "15. Mär", "next", true],
      [3, "Japanese", "29. Mär", "upcoming", false],
    ]);
    expect(items[0]?.href).toBe("/?round=1");
  });

  it("has no next race once the season is over, and keeps a pinned season in the links", () => {
    const items = raceStripItems(schedule, 3, new Date("2026-12-01T12:00:00Z"), "2026");
    expect(items.every((i) => i.state === "past")).toBe(true);
    expect(items[2]?.href).toBe("/?season=2026&round=3");
  });
});

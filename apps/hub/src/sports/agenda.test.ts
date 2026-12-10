import { describe, expect, it } from "vitest";

import { buildAgenda } from "./agenda";

const NOW = new Date("2026-12-10T12:00:00Z");
const event = (startsAt: string, title = startsAt) => ({ startsAt, title, detail: "" });

describe("buildAgenda", () => {
  it("merges the sports in time order and drops what has started", () => {
    const agenda = buildAgenda(
      [
        {
          sport: "a",
          sportName: "A",
          events: [event("2026-12-12T10:00:00Z"), event("2026-12-09T10:00:00Z")],
        },
        { sport: "b", sportName: "B", events: [event("2026-12-11T10:00:00Z")] },
      ],
      NOW,
    );
    expect(agenda.map((e) => e.sport)).toEqual(["b", "a"]);
  });

  it("caps one sport so it cannot crowd out the others", () => {
    const many = Array.from({ length: 9 }, (_, i) => event(`2026-12-11T1${i}:00:00Z`));
    const agenda = buildAgenda(
      [
        { sport: "a", sportName: "A", events: many },
        { sport: "b", sportName: "B", events: [event("2026-12-20T10:00:00Z")] },
      ],
      NOW,
      { total: 4, perSport: 3 },
    );
    expect(agenda.map((e) => e.sport)).toEqual(["a", "a", "a", "b"]);
  });

  it("ignores an unreadable date", () => {
    expect(buildAgenda([{ sport: "a", sportName: "A", events: [event("bald")] }], NOW)).toEqual([]);
  });

  it("keeps an all-day event for its whole day and sorts it first on that day", () => {
    const agenda = buildAgenda(
      [
        { sport: "a", sportName: "A", events: [event("2026-12-10T20:00:00Z", "abends")] },
        {
          sport: "b",
          sportName: "B",
          events: [
            { startsAt: "2026-12-10T12:00:00Z", title: "heute", detail: "", allDay: true },
            { startsAt: "2026-12-09T12:00:00Z", title: "gestern", detail: "", allDay: true },
          ],
        },
      ],
      NOW,
    );
    expect(agenda.map((e) => e.title)).toEqual(["heute", "abends"]);
  });
});

import { describe, expect, it } from "vitest";

import { buildWeek, eventDay, nextEvent } from "./week";

// 13:00 in Berlin on Thursday, 10 December.
const NOW = new Date("2026-12-10T12:00:00Z");
const timed = (startsAt: string, title = startsAt) => ({ startsAt, title, detail: "" });
const allDay = (day: string, title = day) => ({
  startsAt: `${day}T12:00:00Z`,
  title,
  detail: "",
  allDay: true,
});

describe("eventDay", () => {
  it("uses the Central European day, not the UTC one", () => {
    // 02:15 on Friday in Berlin is still Thursday in UTC.
    expect(eventDay(timed("2026-12-11T01:15:00Z"))).toBe("2026-12-11");
    expect(eventDay(timed("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
    expect(eventDay(allDay("2026-12-12"))).toBe("2026-12-12");
  });
});

describe("buildWeek", () => {
  it("lists today and the following days, empty ones included", () => {
    const week = buildWeek([], NOW, { days: 3 });
    expect(week.map((d) => d.day)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(week.map((d) => d.isToday)).toEqual([true, false, false]);
    expect(week.every((d) => d.groups.length === 0)).toBe(true);
  });

  it("groups a day's events by sport and counts what it folds", () => {
    const games = Array.from({ length: 5 }, (_, i) => timed(`2026-12-12T1${i}:30:00Z`, `g${i}`));
    const week = buildWeek(
      [
        { sport: "a", sportName: "A", events: games },
        { sport: "b", sportName: "B", events: [allDay("2026-12-12", "jump")] },
      ],
      NOW,
      { days: 3, perGroup: 3 },
    );
    const saturday = week[2]!;
    expect(saturday.groups.map((g) => g.sport)).toEqual(["a", "b"]);
    expect(saturday.groups[0]!.events.map((e) => e.title)).toEqual(["g0", "g1", "g2"]);
    expect(saturday.groups[0]!.more).toBe(2);
    expect(saturday.groups[1]!.more).toBe(0);
  });

  it("drops what has started but keeps today's all-day events", () => {
    const week = buildWeek(
      [
        {
          sport: "a",
          sportName: "A",
          events: [timed("2026-12-10T09:00:00Z", "morning"), allDay("2026-12-10", "today")],
        },
      ],
      NOW,
      { days: 1 },
    );
    expect(week[0]!.groups[0]!.events.map((e) => e.title)).toEqual(["today"]);
  });
});

describe("nextEvent", () => {
  it("picks the earliest event still ahead", () => {
    const events = [
      timed("2026-12-13T10:00:00Z", "later"),
      timed("2026-12-09T10:00:00Z", "past"),
      allDay("2026-12-12", "jump"),
    ];
    expect(nextEvent(events, NOW)?.title).toBe("jump");
    expect(nextEvent([timed("bald")], NOW)).toBeNull();
  });
});

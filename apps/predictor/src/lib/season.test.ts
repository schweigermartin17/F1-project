import { describe, expect, it, vi } from "vitest";

import type { ScheduledRace } from "./schedule";
import { loadSeasonContext, type SeasonContext, type SeasonDeps, seasonNotice } from "./season";

const R2026: ScheduledRace[] = [
  { round: 1, date: "2026-03-08", name: "Australian Grand Prix" },
  { round: 23, date: "2026-12-06", name: "Abu Dhabi Grand Prix" },
];
const R2027: ScheduledRace[] = [
  { round: 1, date: "2027-03-07", name: "Australian Grand Prix" },
  { round: 2, date: "2027-03-21", name: "Chinese Grand Prix" },
];

function deps(current: { season: number; races: ScheduledRace[] } | null): SeasonDeps {
  return {
    getCurrentSeason: vi.fn(async () => current),
    getSchedule: vi.fn(async (season: number) => (season === 2026 ? R2026 : null)),
    hasSeasonResults: vi.fn(async () => null),
    fallbackSeason: 2026,
  };
}

describe("loadSeasonContext (predictor)", () => {
  it("offers only seasons the model existed in", async () => {
    const before = await loadSeasonContext(
      "2025",
      new Date("2026-12-09T10:00:00Z"),
      deps({ season: 2026, races: R2026 }),
    );
    expect(before).toMatchObject({ season: 2026, seasonParam: null, options: [2026] });

    const after = await loadSeasonContext(
      undefined,
      new Date("2027-01-15T10:00:00Z"),
      deps({ season: 2027, races: R2027 }),
    );
    expect(after).toMatchObject({ season: 2026, options: [2027, 2026] });
    expect(after.upcoming?.opener?.name).toBe("Australian Grand Prix");
  });
});

describe("seasonNotice", () => {
  const base: SeasonContext = {
    season: 2026,
    seasonParam: null,
    defaultSeason: 2026,
    options: [2026],
    upcoming: null,
    schedule: R2026,
    notStarted: false,
  };

  it("is silent while races are outstanding", () => {
    expect(seasonNotice(base, new Date("2026-08-25T10:00:00Z"))).toBeNull();
  });

  it("after the last race, next season not announced: says so", () => {
    const notice = seasonNotice(base, new Date("2026-12-09T10:00:00Z"));
    expect(notice?.text).toContain("Die Saison 2026 ist beendet");
    expect(notice?.text).toContain("2027 ist noch nicht veröffentlicht");
    expect(notice?.link).toBeUndefined();
  });

  it("next season announced: names its first race and date, links to it", () => {
    const ctx = { ...base, options: [2027, 2026], upcoming: { season: 2027, opener: R2027[0]! } };
    const notice = seasonNotice(ctx, new Date("2027-01-15T10:00:00Z"));
    expect(notice?.text).toBe(
      "Die Saison 2027 beginnt am 7. März 2027 mit dem Australian Grand Prix. Bis dahin steht hier der Rückblick auf 2026.",
    );
    expect(notice?.link).toEqual({
      href: "/?season=2027",
      label: "Zum ersten Rennwochenende 2027",
    });
  });

  it("next season announced without a calendar", () => {
    const ctx = { ...base, upcoming: { season: 2027, opener: null } };
    const notice = seasonNotice(ctx, new Date("2026-12-20T10:00:00Z"));
    expect(notice?.text).toContain("ihr Kalender steht noch aus");
    expect(notice?.link).toBeUndefined();
  });

  it("looking at the announced season: says what is still missing, links back", () => {
    const ctx: SeasonContext = {
      ...base,
      season: 2027,
      seasonParam: 2027,
      schedule: R2027,
      notStarted: true,
      upcoming: { season: 2027, opener: R2027[0]! },
    };
    const notice = seasonNotice(ctx, new Date("2027-01-15T10:00:00Z"));
    expect(notice?.text).toContain("Die Saison 2027 hat noch nicht begonnen");
    expect(notice?.text).toContain("7. März 2027");
    expect(notice?.link).toEqual({ href: "/", label: "Zum Rückblick auf 2026" });
  });

  it("looking at an older season: links to the newest", () => {
    const ctx: SeasonContext = { ...base, seasonParam: 2026, defaultSeason: 2027 };
    const notice = seasonNotice(ctx, new Date("2027-06-01T10:00:00Z"));
    expect(notice?.text).toBe("Du siehst die abgeschlossene Saison 2026.");
    expect(notice?.link).toEqual({ href: "/", label: "Zur Saison 2027" });
  });
});

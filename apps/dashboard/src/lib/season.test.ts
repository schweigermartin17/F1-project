import { describe, expect, it, vi } from "vitest";

import type { CurrentSeason, RaceMeta } from "./f1-api";
import { loadSeasonContext, type SeasonDeps, seasonStatus } from "./season";

function race(round: number, date: string): RaceMeta {
  return { round, name: `R${round}`, circuit: "C", date, startsAt: `${date}T13:00:00Z` };
}

const S2026: CurrentSeason = {
  season: 2026,
  races: [race(1, "2026-03-08"), race(2, "2026-03-22"), race(23, "2026-12-06")],
};
const S2027: CurrentSeason = {
  season: 2027,
  races: [race(1, "2027-03-07"), race(2, "2027-03-21")],
};

function deps(current: CurrentSeason | null, hasResults: boolean | null = null) {
  const d = {
    getCurrentSeason: vi.fn(async () => current),
    getSchedule: vi.fn(async (season: number) => (season === 2026 ? S2026.races : null)),
    hasSeasonResults: vi.fn(async () => hasResults),
    fallbackSeason: 2026,
  } satisfies SeasonDeps;
  return d;
}

describe("loadSeasonContext", () => {
  it("mid-season: the running season from the one calendar request", async () => {
    const d = deps(S2026);
    const ctx = await loadSeasonContext(undefined, new Date("2026-08-25T10:00:00Z"), d);
    expect(ctx).toMatchObject({
      season: 2026,
      seasonParam: null,
      defaultSeason: 2026,
      upcoming: null,
      notStarted: false,
      options: [2026, 2025, 2024, 2023],
    });
    expect(ctx.schedule).toBe(S2026.races);
    expect(d.getSchedule).not.toHaveBeenCalled();
    expect(d.hasSeasonResults).not.toHaveBeenCalled();
  });

  it("after the switch: the finished season, the opener of the next, one more request", async () => {
    const d = deps(S2027);
    const ctx = await loadSeasonContext(undefined, new Date("2027-01-15T10:00:00Z"), d);
    expect(ctx.season).toBe(2026);
    expect(ctx.schedule).toBe(S2026.races);
    expect(ctx.upcoming).toEqual({ season: 2027, opener: S2027.races[0] });
    expect(ctx.options[0]).toBe(2027);
    expect(d.getSchedule).toHaveBeenCalledExactlyOnceWith(2026);
    expect(d.hasSeasonResults).not.toHaveBeenCalled();
  });

  it("asks for results only in the days around the first race", async () => {
    const yes = deps(S2027, true);
    const started = await loadSeasonContext(undefined, new Date("2027-03-09T10:00:00Z"), yes);
    expect(started.season).toBe(2027);
    expect(started.upcoming).toBeNull();
    expect(yes.hasSeasonResults).toHaveBeenCalledExactlyOnceWith(2027);

    const no = deps(S2027, false);
    const raceDay = await loadSeasonContext(undefined, new Date("2027-03-07T15:00:00Z"), no);
    expect(raceDay.season).toBe(2026);

    const later = deps(S2027);
    await loadSeasonContext(undefined, new Date("2027-03-25T10:00:00Z"), later);
    expect(later.hasSeasonResults).not.toHaveBeenCalled();
  });

  it("an explicit season wins and is carried in links", async () => {
    const d = deps(S2027);
    const now = new Date("2027-01-15T10:00:00Z");
    const next = await loadSeasonContext("2027", now, d);
    expect(next).toMatchObject({ season: 2027, seasonParam: 2027, notStarted: true });
    expect(next.schedule).toBe(S2027.races);
    expect(next.defaultSeason).toBe(2026);

    const same = await loadSeasonContext("2026", now, d);
    expect(same).toMatchObject({ season: 2026, seasonParam: 2026, notStarted: false });
  });

  it("ignores a season that cannot be selected", async () => {
    const d = deps(S2026);
    for (const bad of ["1999", "2030", "abc", ""]) {
      const ctx = await loadSeasonContext(bad, new Date("2026-08-25T10:00:00Z"), d);
      expect(ctx, bad).toMatchObject({ season: 2026, seasonParam: null });
    }
  });

  it("does not offer an announced season without a calendar", async () => {
    const d = deps({ season: 2027, races: [] });
    const ctx = await loadSeasonContext("2027", new Date("2026-12-20T10:00:00Z"), d);
    expect(ctx.season).toBe(2026);
    expect(ctx.options[0]).toBe(2026);
    expect(ctx.upcoming).toEqual({ season: 2027, opener: null });
  });

  it("API unreachable and nothing stored: the fallback season, calendar unknown", async () => {
    const d = deps(null);
    d.getSchedule.mockResolvedValue(null);
    const ctx = await loadSeasonContext(undefined, new Date("2027-02-01T10:00:00Z"), d);
    expect(ctx).toMatchObject({ season: 2026, schedule: null, upcoming: null });
  });
});

describe("seasonStatus", () => {
  const base = {
    season: 2026,
    seasonParam: null,
    defaultSeason: 2026,
    options: [2026],
    upcoming: null,
    schedule: S2026.races,
    notStarted: false,
  };

  it("names the next race while one is outstanding", () => {
    expect(seasonStatus(base, new Date("2026-03-10T00:00:00Z"))).toEqual({
      kind: "next-race",
      race: S2026.races[1],
    });
  });

  it("says the season is finished when the next one is not announced", () => {
    expect(seasonStatus(base, new Date("2026-12-09T00:00:00Z"))).toEqual({
      kind: "finished",
      season: 2026,
    });
  });

  it("points to the opener once the next season is announced", () => {
    const upcoming = { season: 2027, opener: S2027.races[0]! };
    expect(seasonStatus({ ...base, upcoming }, new Date("2027-01-15T00:00:00Z"))).toEqual({
      kind: "next-season",
      season: 2027,
      opener: S2027.races[0],
      showing: 2026,
    });
  });

  it("marks an older season as an archive view", () => {
    const ctx = { ...base, season: 2024, seasonParam: 2024, schedule: [race(1, "2024-03-02")] };
    expect(seasonStatus(ctx, new Date("2026-08-01T00:00:00Z"))).toEqual({
      kind: "archive",
      season: 2024,
      defaultSeason: 2026,
    });
  });

  it("has nothing to say without a calendar", () => {
    expect(seasonStatus({ ...base, schedule: null }, new Date("2026-08-01T00:00:00Z"))).toBeNull();
  });
});

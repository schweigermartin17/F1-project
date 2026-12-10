import type { SeasonEvaluationResponse } from "@f1/shared";
import { describe, expect, it } from "vitest";

import type { ScheduledRace } from "./schedule";
import {
  buildSeasonReview,
  formatRounds,
  hasReviewData,
  isSeasonOver,
  loadSeasonRounds,
  type RoundData,
} from "./season-review";

const schedule: ScheduledRace[] = [
  { round: 1, date: "2026-03-08", name: "Australian Grand Prix" },
  { round: 2, date: "2026-03-15", name: "Chinese Grand Prix" },
  { round: 3, date: "2026-03-29", name: "Japanese Grand Prix" },
];

function podium(...codes: string[]) {
  return codes.map((code, i) => ({ position: i + 1, code }));
}
function grid(...codes: string[]) {
  return codes.map((code, i) => ({ code, grid: i + 1 }));
}

const rounds: RoundData[] = [
  { round: 1, podium: podium("NOR", "VER", "RUS"), grid: grid("NOR", "PIA", "VER", "RUS") },
  { round: 2, podium: podium("VER", "NOR", "LEC"), grid: grid("HAM", "ANT", "ALB", "VER") },
  { round: 3, podium: null, grid: null },
];

function evaluation(round: number, predicted: string[], actual: string[]) {
  return {
    race_date: schedule[round - 1]!.date,
    round,
    season: 2026,
    model_version: "0.2.1",
    n_drivers: 22,
    top3_hit_rate: 0,
    brier_score: 0.1,
    predicted_top3: predicted.map((driver_code, i) => ({
      driver_number: i + 1,
      driver_code,
      podium_probability: 0.5,
    })),
    actual_top3: actual.map((driver_code, i) => ({
      driver_number: i + 1,
      driver_code,
      position: i + 1,
    })),
    evaluated_at: "2026-03-16T10:00:00+00:00",
  };
}

const evaluations: SeasonEvaluationResponse = {
  schema_version: 1,
  season: 2026,
  races: [evaluation(2, ["VER", "NOR", "HAM"], ["VER", "NOR", "LEC"])],
};

describe("isSeasonOver", () => {
  it("is true only after the last race day", () => {
    expect(isSeasonOver(schedule, new Date("2026-03-29T18:00:00Z"))).toBe(false);
    expect(isSeasonOver(schedule, new Date("2026-03-30T00:00:00Z"))).toBe(true);
    expect(isSeasonOver([], new Date("2026-12-01T00:00:00Z"))).toBe(false);
  });
});

describe("buildSeasonReview", () => {
  const review = buildSeasonReview(2026, schedule, rounds, evaluations);

  it("counts the baseline over every race with a result and a grid", () => {
    expect(review.grid).toEqual({ hits: 2, slots: 6, races: 2 });
  });

  it("counts the model only where it was evaluated, and the baseline over the same races", () => {
    expect(review.model).toEqual({ hits: 2, slots: 3, races: 1 });
    expect(review.gridOnModelRaces).toEqual({ hits: 0, slots: 3, races: 1 });
    expect(review.modelRounds).toEqual([2]);
  });

  it("lists every round, with empty cells where data is missing", () => {
    expect(review.races.map((r) => r.round)).toEqual([1, 2, 3]);
    expect(review.races[0]).toMatchObject({ gridHits: 2, modelTop3: null, modelHits: null });
    expect(review.races[1]).toMatchObject({ gridHits: 0, modelHits: 2 });
    expect(review.races[2]).toMatchObject({ podium: [], gridHits: null, modelHits: null });
  });

  it("ranks the race winners", () => {
    expect(review.winners).toEqual([
      { code: "NOR", wins: 1 },
      { code: "VER", wins: 1 },
    ]);
  });

  it("falls back to the evaluation's podium when the snapshot has no result", () => {
    const withEval: SeasonEvaluationResponse = {
      ...evaluations,
      races: [evaluation(3, ["NOR", "PIA", "VER"], ["PIA", "NOR", "RUS"])],
    };
    const r = buildSeasonReview(2026, schedule, rounds, withEval);
    expect(r.races[2]).toMatchObject({
      podium: ["PIA", "NOR", "RUS"],
      modelHits: 2,
      gridHits: null,
    });
  });

  it("marks a prediction that was computed after the race", () => {
    const late = { ...evaluation(2, ["VER", "NOR", "HAM"], ["VER", "NOR", "LEC"]) };
    const r = buildSeasonReview(2026, schedule, rounds, {
      ...evaluations,
      races: [{ ...late, predicted_at: "2026-12-09T18:00:00+00:00" }],
    });
    expect(r.backfilledRounds).toEqual([2]);
    expect(r.races[1]?.backfilled).toBe(true);

    const onTime = buildSeasonReview(2026, schedule, rounds, {
      ...evaluations,
      races: [{ ...late, predicted_at: "2026-03-15T06:00:00+00:00" }],
    });
    expect(onTime.backfilledRounds).toEqual([]);
    expect(review.backfilledRounds).toEqual([]);
  });

  it("works without any evaluation", () => {
    const r = buildSeasonReview(2026, schedule, rounds, null);
    expect(r.model.races).toBe(0);
    expect(r.grid.races).toBe(2);
  });
});

describe("loadSeasonRounds", () => {
  it("reads podium and grid of the stored season", () => {
    const loaded = loadSeasonRounds(2026, [{ round: 1, date: "2026-03-08", name: "x" }]);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.podium).toHaveLength(3);
    expect(loaded[0]?.grid?.length).toBeGreaterThan(3);
  });

  it("returns nothing for a season that is not stored", () => {
    expect(loadSeasonRounds(2019, schedule)).toEqual([]);
  });
});

describe("hasReviewData", () => {
  it("is true with at least one podium, false for a season nothing is known about", () => {
    expect(hasReviewData(buildSeasonReview(2026, schedule, rounds, null))).toBe(true);
    expect(hasReviewData(buildSeasonReview(2019, schedule, [], null))).toBe(false);
    // The evaluations carry podiums too.
    expect(hasReviewData(buildSeasonReview(2026, schedule, [], evaluations))).toBe(true);
  });
});

describe("formatRounds", () => {
  it("joins runs and single rounds", () => {
    expect(formatRounds([12, 13, 14, 15, 16, 17])).toBe("12–17");
    expect(formatRounds([17, 12, 13, 14])).toBe("12–14 und 17");
    expect(formatRounds([3, 5, 7])).toBe("3, 5 und 7");
    expect(formatRounds([4])).toBe("4");
    expect(formatRounds([])).toBe("");
  });
});

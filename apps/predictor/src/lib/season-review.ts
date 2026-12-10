/**
 * Season review (spec 013): what the page leads with once the last race is over.
 *
 * `buildSeasonReview` is pure. Hits are counted with the same helpers as the per-race baseline card
 * (`diffPredictionVsActual`, `hitCount`, `gridTop3Codes`), so both views give the same number for a race.
 *
 * Podiums and grids come from the stored Jolpica snapshot rather than from 46 live requests per render: a
 * finished season does not change, and that many requests would run into the rate limit anyway.
 */

import type { SeasonEvaluationResponse } from "@f1/shared";
import { fromSnapshot, JOLPICA_BASE, snapshotLastRound } from "@f1/shared/jolpica";

import {
  type ActualSlot,
  diffPredictionVsActual,
  type GridPosition,
  gridTop3Codes,
  hitCount,
} from "./live-diff";
import { parseQualifyingGrid } from "./quali-api";
import { parseRaceResult } from "./race-result-api";
import { raceHasHappened, type ScheduledRace } from "./schedule";

/** Podium and grid of one round; either may be missing. */
export interface RoundData {
  round: number;
  podium: ActualSlot[] | null;
  grid: GridPosition[] | null;
}

export interface ReviewRace {
  round: number;
  name: string;
  date: string;
  country?: string;
  /** Driver codes in finishing order, empty without a result. */
  podium: string[];
  /** Podium places the first three on the grid took, `null` without grid or result. */
  gridHits: number | null;
  /** The model's three most likely drivers, `null` when the race was not evaluated. */
  modelTop3: string[] | null;
  modelHits: number | null;
  /** The prediction was computed after the race, from pre-race data (spec 014). */
  backfilled: boolean;
}

/** Podium places hit out of the places available, over a number of races. */
export interface Tally {
  hits: number;
  slots: number;
  races: number;
}

export interface SeasonReview {
  season: number;
  races: ReviewRace[];
  /** Race winners, most wins first. */
  winners: Array<{ code: string; wins: number }>;
  model: Tally;
  /** The baseline over exactly the races the model was evaluated in. */
  gridOnModelRaces: Tally;
  /** The baseline over every race with a result and a grid. */
  grid: Tally;
  /** Rounds the model was evaluated in, ascending. */
  modelRounds: number[];
  /** Of those, the rounds whose prediction was computed after the race. */
  backfilledRounds: number[];
}

/** True once every race of a non-empty schedule lies before today (UTC). Pure. */
export function isSeasonOver(schedule: ReadonlyArray<ScheduledRace>, now: Date): boolean {
  return schedule.length > 0 && schedule.every((r) => raceHasHappened(r.date, now));
}

/** Podium and grid for each round the snapshot holds of that season; empty for a season it does not hold. */
export function loadSeasonRounds(
  season: number,
  schedule: ReadonlyArray<ScheduledRace>,
): RoundData[] {
  const lastRound = snapshotLastRound(season);
  if (lastRound === null) return [];
  return schedule
    .filter((r) => r.round <= lastRound)
    .map((r) => {
      const base = `${JOLPICA_BASE}/${season}/${r.round}`;
      return {
        round: r.round,
        podium: parseRaceResult(fromSnapshot(`${base}/results/?format=json&limit=3`)),
        grid: parseQualifyingGrid(fromSnapshot(`${base}/qualifying/?format=json`)),
      };
    });
}

function add(tally: Tally, hits: number): void {
  tally.hits += hits;
  tally.slots += 3;
  tally.races += 1;
}

export function buildSeasonReview(
  season: number,
  schedule: ReadonlyArray<ScheduledRace>,
  rounds: ReadonlyArray<RoundData>,
  evaluations: SeasonEvaluationResponse | null,
): SeasonReview {
  const model: Tally = { hits: 0, slots: 0, races: 0 };
  const gridOnModelRaces: Tally = { hits: 0, slots: 0, races: 0 };
  const grid: Tally = { hits: 0, slots: 0, races: 0 };
  const wins = new Map<string, number>();
  const modelRounds: number[] = [];
  const backfilledRounds: number[] = [];

  const races = [...schedule]
    .sort((a, b) => a.round - b.round)
    .map((race): ReviewRace => {
      const data = rounds.find((r) => r.round === race.round);
      const evaluation = evaluations?.races.find((e) => e.round === race.round) ?? null;
      // The evaluation carries the podium too; use it where the snapshot has no result.
      const actual: ActualSlot[] =
        data?.podium ??
        evaluation?.actual_top3.map((d) => ({ position: d.position, code: d.driver_code })) ??
        [];
      const podium = [...actual]
        .sort((a, b) => a.position - b.position)
        .slice(0, 3)
        .map((s) => s.code ?? "?");

      const winner = actual.find((s) => s.position === 1)?.code;
      if (winner) wins.set(winner, (wins.get(winner) ?? 0) + 1);

      const gridTop3 = gridTop3Codes(data?.grid ?? null);
      const gridHits =
        actual.length > 0 && gridTop3.length > 0
          ? hitCount(diffPredictionVsActual(gridTop3, actual))
          : null;
      const modelTop3 = evaluation ? evaluation.predicted_top3.map((d) => d.driver_code) : null;
      const modelHits =
        modelTop3 && actual.length > 0 ? hitCount(diffPredictionVsActual(modelTop3, actual)) : null;

      // A prediction stamped after the race day was computed after the fact.
      const backfilled =
        modelHits !== null && (evaluation?.predicted_at?.slice(0, 10) ?? "") > race.date;

      if (gridHits !== null) add(grid, gridHits);
      if (modelHits !== null) {
        add(model, modelHits);
        modelRounds.push(race.round);
        if (backfilled) backfilledRounds.push(race.round);
        if (gridHits !== null) add(gridOnModelRaces, gridHits);
      }

      return {
        round: race.round,
        name: race.name,
        date: race.date,
        ...(race.country ? { country: race.country } : {}),
        podium,
        gridHits,
        modelTop3,
        modelHits,
        backfilled,
      };
    });

  const winners = [...wins.entries()]
    .map(([code, n]) => ({ code, wins: n }))
    .sort((a, b) => b.wins - a.wins || a.code.localeCompare(b.code));

  return {
    season,
    races,
    winners,
    model,
    gridOnModelRaces,
    grid,
    modelRounds,
    backfilledRounds,
  };
}

/**
 * Whether a review has anything to tell: at least one podium. A season that is neither in the snapshot nor
 * evaluated has none, and the page then says so instead of printing an empty table (spec 021).
 */
export function hasReviewData(review: SeasonReview): boolean {
  return review.races.some((r) => r.podium.length > 0);
}

/** `[12, 13, 14, 17]` → `"12–14 und 17"`. Pure. */
export function formatRounds(rounds: ReadonlyArray<number>): string {
  const sorted = [...rounds].sort((a, b) => a - b);
  const spans: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  if (start === undefined || prev === undefined) return "";
  for (const r of sorted.slice(1)) {
    if (r === prev + 1) {
      prev = r;
      continue;
    }
    spans.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = r;
    prev = r;
  }
  spans.push(start === prev ? `${start}` : `${start}–${prev}`);
  if (spans.length === 1) return spans[0] ?? "";
  return `${spans.slice(0, -1).join(", ")} und ${spans[spans.length - 1]}`;
}

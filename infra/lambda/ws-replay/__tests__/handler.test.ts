import { readFileSync } from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import {
  OPENF1_DATA_ENDPOINTS,
  PIPELINE_EVENT_SCHEMA_VERSION,
  type ServerMessage,
} from "@f1/shared";
import { describe, expect, it, vi } from "vitest";

import {
  buildTimeline,
  expandLines,
  handleReplay,
  MAX_SLEEP_SLICE_MS,
  type ReplayDeps,
  type ReplayOrigin,
} from "../handler.js";

const SESSION = "11291";
/** One ingest stamps every line of a session with the same `fetched_at` (spec 009). */
const FETCHED = "2026-05-24T22:35:00.000+00:00";
const REFETCHED = "2026-05-25T09:00:00.000+00:00";
const BASE = Date.parse("2026-05-24T20:00:00.000Z");
/** OpenF1 timestamp `sec` seconds into the session — microseconds and offset, as archived. */
const at = (sec: number): string =>
  new Date(BASE + sec * 1000).toISOString().replace("Z", "000+00:00");

function line(
  endpoint: string,
  payload: unknown[],
  fetched_at = FETCHED,
  session = SESSION,
): string {
  return JSON.stringify({
    session_id: session,
    endpoint,
    payload,
    fetched_at,
    schema_version: PIPELINE_EVENT_SCHEMA_VERSION,
  });
}

const position = (sec: number, driver: number, pos: number): Record<string, unknown> => ({
  date: at(sec),
  session_key: 11291,
  meeting_key: 1285,
  driver_number: driver,
  position: pos,
});
const interval = (sec: number, driver: number, gap: number): Record<string, unknown> => ({
  date: at(sec),
  session_key: 11291,
  meeting_key: 1285,
  driver_number: driver,
  gap_to_leader: gap,
  interval: gap,
});
const lap = (
  driver: number,
  lapNumber: number,
  startSec: number | null,
  duration: number | null,
): Record<string, unknown> => ({
  session_key: 11291,
  meeting_key: 1285,
  driver_number: driver,
  lap_number: lapNumber,
  date_start: startSec === null ? null : at(startSec),
  lap_duration: duration,
  is_pit_out_lap: false,
});
const stint = (driver: number, n: number, lapStart: number): Record<string, unknown> => ({
  session_key: 11291,
  meeting_key: 1285,
  driver_number: driver,
  stint_number: n,
  lap_start: lapStart,
  lap_end: lapStart + 10,
  compound: "MEDIUM",
  tyre_age_at_start: 0,
});

/** Seconds into the session at which each delta is due, with its entity. */
function schedule(lines: string[]): Array<[string, number]> {
  return buildTimeline(lines, SESSION).deltas.map((d) => [d.message.entity, (d.t - BASE) / 1000]);
}

describe("buildTimeline — rows are timed by when they happened (spec 020)", () => {
  it("uses each row's own date, not the line's fetched_at, and interleaves the endpoints", () => {
    // Archive order: sorted by fetched_at, then endpoint name — intervals before position.
    const lines = [
      line("intervals", [interval(5, 44, 1.2), interval(15, 44, 1.4)]),
      line("position", [position(0, 44, 2), position(10, 44, 1)]),
    ];
    expect(schedule(lines)).toEqual([
      ["position", 0],
      ["interval", 5],
      ["position", 10],
      ["interval", 15],
    ]);
  });

  it("maps every endpoint to its delta entity", () => {
    const lines = [
      line("position", [position(0, 44, 1)]),
      line("intervals", [interval(1, 44, 0)]),
      line("laps", [lap(44, 1, 0, 90)]),
      line("stints", [stint(44, 1, 1)]),
      line("weather", [{ date: at(2), session_key: 11291, rainfall: 0 }]),
    ];
    const entities = buildTimeline(lines, SESSION).deltas.map((d) => d.message.entity);
    expect(entities.sort()).toEqual(["interval", "lap", "position", "stint", "weather"]);
  });

  it("sends a lap when it was completed: date_start + lap_duration", () => {
    expect(schedule([line("laps", [lap(44, 1, 0, 90.5), lap(44, 2, 90.5, 88)])])).toEqual([
      ["lap", 90.5],
      ["lap", 178.5],
    ]);
  });

  it("falls back to the next lap's start when a lap has no duration", () => {
    expect(schedule([line("laps", [lap(44, 1, 0, null), lap(44, 2, 95, 88)])])).toEqual([
      ["lap", 95],
      ["lap", 183],
    ]);
  });

  it("derives a missing date_start from the lap before", () => {
    expect(schedule([line("laps", [lap(44, 1, 0, 90), lap(44, 2, null, 88)])])).toEqual([
      ["lap", 90],
      ["lap", 178],
    ]);
  });

  it("places a stint where its driver starts the stint's first lap", () => {
    const lines = [
      line("laps", [lap(44, 1, 0, 90), lap(44, 2, 90, 90), lap(44, 3, 180, 90)]),
      line("stints", [stint(44, 1, 1), stint(44, 2, 3)]),
    ];
    expect(schedule(lines).filter(([e]) => e === "stint")).toEqual([
      ["stint", 0],
      ["stint", 180],
    ]);
  });

  it("places a stint by the first car on that lap when the driver's own lap is missing", () => {
    const lines = [
      line("laps", [lap(44, 1, 0, 90), lap(1, 1, 0, 80), lap(1, 2, 80, 80), lap(1, 3, 160, 80)]),
      line("stints", [stint(44, 2, 3)]),
    ];
    expect(schedule(lines).filter(([e]) => e === "stint")).toEqual([["stint", 160]]);
  });

  it("leaves out — and counts — a later stint that nothing can place", () => {
    const tl = buildTimeline(
      [line("position", [position(0, 44, 1)]), line("stints", [stint(44, 1, 1), stint(44, 3, 40)])],
      SESSION,
    );
    // Stint 1 belongs to the session start; stint 3 would hide stint 2 if sent early.
    expect(tl.deltas.map((d) => d.message.entity)).toEqual(["position", "stint"]);
    expect(tl.unplaced).toBe(1);
  });

  it("counts rows without the fields that say when they happened", () => {
    const tl = buildTimeline(
      [line("position", [{ driver_number: 44, position: 1 }, position(0, 1, 1)])],
      SESSION,
    );
    expect(tl.deltas).toHaveLength(1);
    expect(tl.unplaced).toBe(1);
  });

  it("pulls everything from before the first lap up to the session start, keeping its order", () => {
    const lines = [
      line("laps", [lap(44, 1, 0, 90)]),
      // grid forms 50 and 40 minutes before the start
      line("position", [position(-3000, 44, 2), position(-2400, 44, 1), position(30, 44, 2)]),
    ];
    const tl = buildTimeline(lines, SESSION);
    expect(
      tl.deltas.map((d) => [
        (d.t - BASE) / 1000,
        (d.message.data as { position: number }).position,
      ]),
    ).toEqual([
      [0, 2],
      [0, 1],
      [30, 2],
      [90, undefined],
    ]);
  });

  it("sends a row once when the archive carries it twice; the latest fetch wins", () => {
    const lines = [
      line("position", [position(0, 44, 1)]),
      line("laps", [lap(44, 1, 0, null)]),
      // a second ingest of the same session: same position row, the lap now complete
      line("position", [position(0, 44, 1)], REFETCHED),
      line("laps", [lap(44, 1, 0, 91)], REFETCHED),
    ];
    const tl = buildTimeline(lines, SESSION);
    expect(tl.deltas.map((d) => d.message.entity)).toEqual(["position", "lap"]);
    expect((tl.deltas[1]!.message.data as { lap_duration: number }).lap_duration).toBe(91);
    expect((tl.deltas[1]!.t - BASE) / 1000).toBe(91);
  });

  it("drops lines and rows of another session instead of relabelling them", () => {
    const foreign = { ...position(1, 99, 1), session_key: 22222 };
    const lines = [
      line("position", [position(0, 44, 1)]),
      line("position", [foreign], FETCHED, "22222"), // foreign line in this session's file
      line("position", [foreign]), // foreign row inside one of our lines
    ];
    const tl = buildTimeline(lines, SESSION);
    expect(tl.deltas).toHaveLength(1);
    expect(tl.deltas[0]!.message).toMatchObject({ session_id: SESSION, entity: "position" });
    expect((tl.deltas[0]!.message.data as { driver_number: number }).driver_number).toBe(44);
  });

  it("skips malformed and unparseable lines", () => {
    const tl = expandLines(
      ["not json", "", JSON.stringify({ nope: true }), line("position", [position(0, 44, 1)])],
      SESSION,
    );
    expect(tl).toHaveLength(1);
  });

  it("builds a chronological timeline from the real OpenF1 fixtures", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const dir = path.resolve(here, "../../../../ml/fixtures/openf1/11291");
    const lines = OPENF1_DATA_ENDPOINTS.map((endpoint) =>
      line(
        endpoint,
        JSON.parse(readFileSync(path.join(dir, `${endpoint}.json`), "utf8")) as unknown[],
      ),
    );
    const tl = buildTimeline(lines, SESSION);
    const times = tl.deltas.map((d) => d.t);

    expect(times.every((t) => Number.isFinite(t))).toBe(true);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    // The fixture is cut to 100 rows per endpoint, so later stints have no lap to hang on.
    expect(tl.deltas.length + tl.unplaced).toBe(100 + 100 + 100 + 56 + 160);
    expect(tl.deltas.length).toBeGreaterThan(400);
    // Not one burst: the session spreads over real time.
    expect(times.at(-1)! - times[0]!).toBeGreaterThan(60 * 60 * 1000);
    // …and the endpoints are mixed, not played one after the other.
    const entities = tl.deltas.map((d) => d.message.entity);
    const switches = entities.filter((e, i) => i > 0 && e !== entities[i - 1]).length;
    expect(switches).toBeGreaterThan(20);
  });
});

/** Three rows of one ingest: 0 s, 10 s and 30 s into the session. */
const LINES = [
  line("intervals", [interval(10, 44, 1.2)]),
  line("position", [position(0, 44, 2), position(30, 44, 1)]),
];

function deps(over: Partial<ReplayDeps> = {}): {
  d: ReplayDeps;
  posted: ServerMessage[];
  postedAt: number[];
  sleeps: number[];
  clock: { t: number };
} {
  const posted: ServerMessage[] = [];
  const postedAt: number[] = [];
  const sleeps: number[] = [];
  const clock = { t: 1_000_000 };
  const d: ReplayDeps = {
    loadLines: vi.fn().mockResolvedValue(LINES),
    post: vi.fn(async (m: ServerMessage) => {
      posted.push(m);
      postedAt.push(clock.t - 1_000_000);
    }),
    isAborted: vi.fn().mockResolvedValue(false),
    scheduleContinuation: vi.fn().mockResolvedValue(undefined),
    now: () => clock.t,
    sleep: vi.fn(async (ms: number) => {
      sleeps.push(ms);
      clock.t += ms;
    }),
    emitMetric: vi.fn(),
    ...over,
  };
  return { d, posted, postedAt, sleeps, clock };
}

describe("handleReplay", () => {
  it("posts session-not-archived when the file is missing", async () => {
    const { d, posted } = deps({ loadLines: vi.fn().mockResolvedValue(null) });
    const r = await handleReplay({ session_id: "x", speed: 1 }, d);
    expect(r.outcome).toBe("not-archived");
    expect(posted).toEqual([{ type: "info", code: "session-not-archived" }]);
  });

  it("plays the whole timeline and ends with replay:end", async () => {
    const { d, posted } = deps();
    const r = await handleReplay({ session_id: SESSION, speed: 1 }, d);
    expect(r).toMatchObject({ outcome: "done", posted: 3 });
    expect(posted.at(-1)).toEqual({ type: "replay:end", session_id: SESSION });
  });

  it.each([
    [1, [0, 10_000, 30_000]],
    [2, [0, 5_000, 15_000]],
    [4, [0, 2_500, 7_500]],
  ] as const)(
    "plays a single-ingest archive at %i× of the original speed",
    async (speed, expected) => {
      const { d, postedAt, sleeps } = deps();
      await handleReplay({ session_id: SESSION, speed }, d);
      // the three deltas, then replay:end right after the last one
      expect(postedAt).toEqual([...expected, expected[2]]);
      expect(sleeps.reduce((a, b) => a + b, 0)).toBe(expected[2]);
    },
  );

  it("never sleeps longer than one slice, so a stop ends a waiting replay", async () => {
    const { d, sleeps } = deps();
    await handleReplay({ session_id: SESSION, speed: 1 }, d);
    expect(Math.max(...sleeps)).toBeLessThanOrEqual(MAX_SLEEP_SLICE_MS);
  });

  it("stops during a wait once the connection is gone or the replay was stopped", async () => {
    const isAborted = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const { d, posted } = deps({ isAborted });
    const r = await handleReplay({ session_id: SESSION, speed: 1 }, d);
    // first delta goes out, then the abort is seen while waiting for the second
    expect(r).toMatchObject({ outcome: "aborted", posted: 1 });
    expect(posted).toHaveLength(1);
  });

  it("self-continues when over the wall budget, handing off the next cursor and the clock", async () => {
    const { d } = deps();
    const r = await handleReplay({ session_id: SESSION, speed: 1, wallBudgetMs: 0 }, d);
    expect(r.outcome).toBe("continued");
    expect(r.cursor).toBe(1);
    expect(d.scheduleContinuation).toHaveBeenCalledWith(1, { t: BASE, wall: 1_000_000 });
  });

  it("hands over before a wait that would outlast the budget, without sending the row early", async () => {
    const { d, posted } = deps();
    // budget 12 s: rows at 0 s and 10 s fit, the one at 30 s does not
    const r = await handleReplay({ session_id: SESSION, speed: 1, wallBudgetMs: 12_000 }, d);
    expect(r).toMatchObject({ outcome: "continued", posted: 2, cursor: 2 });
    expect(posted).toHaveLength(2);
  });

  it("keeps the original clock across a continuation", async () => {
    const origin: ReplayOrigin = { t: BASE, wall: 1_000_000 };
    const { d, postedAt, clock } = deps();
    clock.t = 1_000_000 + 12_500; // the next invocation starts 12.5 s into the replay
    const r = await handleReplay({ session_id: SESSION, speed: 1, cursor: 2, origin }, d);
    expect(r).toMatchObject({ outcome: "done", posted: 1 });
    // the row 30 s into the session is still sent 30 s after the replay began
    expect(postedAt[0]).toBe(30_000);
  });

  it("resumes from a cursor without replaying earlier events", async () => {
    const { d, posted } = deps();
    const r = await handleReplay({ session_id: SESSION, speed: 1, cursor: 2 }, d);
    expect(r.outcome).toBe("done");
    // only the 3rd delta + replay:end
    expect(posted).toHaveLength(2);
  });

  it("stops when aborted (replayStop / disconnect / superseded)", async () => {
    const { d, posted } = deps({ isAborted: vi.fn().mockResolvedValue(true) });
    const r = await handleReplay({ session_id: SESSION, speed: 1 }, d);
    expect(r.outcome).toBe("aborted");
    expect(posted).toHaveLength(0);
  });

  it("reports rows it could not place, once per chain", async () => {
    const lines = [...LINES, line("stints", [stint(44, 3, 40)])];
    const first = deps({ loadLines: vi.fn().mockResolvedValue(lines) });
    await handleReplay({ session_id: SESSION, speed: 4 }, first.d);
    expect(first.d.emitMetric).toHaveBeenCalledWith("ReplayUnplacedRows", 1);

    const later = deps({ loadLines: vi.fn().mockResolvedValue(lines) });
    await handleReplay({ session_id: SESSION, speed: 4, cursor: 2 }, later.d);
    expect(later.d.emitMetric).not.toHaveBeenCalledWith("ReplayUnplacedRows", 1);
  });

  it("stops on a 410-gone connection without throwing", async () => {
    const post = vi.fn().mockRejectedValue({ gone: true });
    const { d } = deps({ post });
    const r = await handleReplay({ session_id: SESSION, speed: 1 }, d);
    expect(r.outcome).toBe("gone");
  });

  it("rethrows a real post error", async () => {
    const post = vi.fn().mockRejectedValue(new Error("throttled"));
    const { d } = deps({ post });
    await expect(handleReplay({ session_id: SESSION, speed: 1 }, d)).rejects.toThrow("throttled");
  });
});

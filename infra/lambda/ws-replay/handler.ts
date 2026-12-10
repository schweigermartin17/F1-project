import { type OpenF1DataEndpoint, PipelineEventSchema, type ServerMessage } from "@f1/shared";

/**
 * Replay logic. Pure DI — index.ts wires S3, the connections-table abort
 * check, the ApiGw management client, and the self-invoke continuation.
 *
 * Plays an archived session's JSONL back over the SAME WebSocket as live, so
 * the frontend renders it identically (R-2).
 *
 * Pacing (spec 020): every row is sent at the moment it happened in the
 * session — its own `date` / lap time, not the `fetched_at` of the archive
 * line. Since spec 009 one ingest stamps the whole session with a single
 * `fetched_at`, so pacing by it sent everything at once and made the speed
 * choice meaningless. `due = origin.wall + (t − origin.t) / speed`; the origin
 * is fixed when the replay starts and travels through the continuation chain.
 *
 * Long sessions outrun the 15-min Lambda wall, so a single invocation plays a
 * bounded wall-budget chunk, then re-invokes itself with the next cursor
 * (Self-Continuation, R-3). A replayId guards the chain: replayStop /
 * disconnect / a fresh replayStart all make `isAborted` return true, so an
 * orphaned chain dies on its next abort check.
 */

export const REPLAY_WALL_BUDGET_MS = 10 * 60_000; // 10 min, leaves headroom under the 15-min cap
/** Look at the connection row at most this often. Time-based, because a paced
 * replay can sit between two rows for a long while. */
export const ABORT_CHECK_INTERVAL_MS = 5_000;
/** Longest single sleep, so a stop or a disconnect ends a waiting replay within seconds. */
export const MAX_SLEEP_SLICE_MS = 5_000;

/** OpenF1 endpoint (as archived) → delta entity (as the frontend reducer keys). */
const ENDPOINT_TO_ENTITY: Record<string, ServerMessageDelta["entity"]> = {
  position: "position",
  intervals: "interval",
  laps: "lap",
  stints: "stint",
  weather: "weather",
};

type ServerMessageDelta = Extract<ServerMessage, { type: "delta" }>;

export interface TimedDelta {
  /** When the row happened in the session, epoch ms. */
  t: number;
  message: ServerMessageDelta;
}

export interface Timeline {
  deltas: TimedDelta[];
  /** Rows left out because nothing in the archive says when they happened. */
  unplaced: number;
}

/** Maps session time to wall time. Fixed for a whole replay chain. */
export interface ReplayOrigin {
  /** Session time of the first row, epoch ms. */
  t: number;
  /** Wall-clock time at which that row was due, epoch ms. */
  wall: number;
}

export interface ReplayInput {
  session_id: string;
  speed: 1 | 2 | 4;
  /** Resume index into the timeline; 0 on a fresh replayStart. */
  cursor?: number;
  /** Set on a continuation: the origin the first invocation fixed. */
  origin?: ReplayOrigin;
  /** Injectable for tests; defaults to REPLAY_WALL_BUDGET_MS. */
  wallBudgetMs?: number;
}

export interface ReplayDeps {
  /** Load the archived JSONL lines for a session, or null if not archived. */
  loadLines: (sessionId: string) => Promise<string[] | null>;
  /** PostToConnection; reject with `{ gone: true }` on a 410. */
  post: (message: ServerMessage) => Promise<void>;
  /** True if the replay should stop (disconnect / replayStop / superseded). */
  isAborted: () => Promise<boolean>;
  /** Async self-invoke to play the next chunk from `cursor`, on the same clock. */
  scheduleContinuation: (cursor: number, origin: ReplayOrigin) => Promise<void>;
  /** Wall clock in ms. */
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  emitMetric: (name: string, value: number, dimensions?: Record<string, string>) => void;
}

export type ReplayOutcome = "not-archived" | "done" | "aborted" | "gone" | "continued";

export interface ReplayResult {
  outcome: ReplayOutcome;
  posted: number;
  cursor?: number;
}

function isGone(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "gone" in err &&
    (err as { gone?: unknown }).gone === true
  );
}

type Row = Record<string, unknown>;

interface ArchivedRow {
  endpoint: OpenF1DataEndpoint;
  row: Row;
  fetchedAt: number;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function time(v: unknown): number | null {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

/**
 * What makes two archived rows the same row. A re-driven ingest, and the
 * archives from before spec 009 (a full snapshot every 5 s), carry each row
 * many times; the replay must send it once. `null` = the row lacks the fields
 * that would say when it happened, so it cannot be placed.
 */
function identity(endpoint: OpenF1DataEndpoint, row: Row): string | null {
  const driver = num(row["driver_number"]);
  switch (endpoint) {
    case "position":
    case "intervals":
      return driver !== null && time(row["date"]) !== null
        ? `${endpoint}|${driver}|${String(row["date"])}`
        : null;
    case "weather":
      return time(row["date"]) !== null ? `weather|${String(row["date"])}` : null;
    case "laps": {
      const lap = num(row["lap_number"]);
      return driver !== null && lap !== null ? `laps|${driver}|${lap}` : null;
    }
    case "stints": {
      const stint = num(row["stint_number"]);
      return driver !== null && stint !== null ? `stints|${driver}|${stint}` : null;
    }
  }
}

/** Read the archive lines of ONE session into de-duplicated rows; the latest fetch wins. */
function collectRows(
  lines: string[],
  session_id: string,
): { rows: ArchivedRow[]; unplaced: number } {
  const byIdentity = new Map<string, ArchivedRow>();
  let unplaced = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      continue;
    }
    const ev = PipelineEventSchema.safeParse(json);
    if (!ev.success) continue;
    // Archives written before the consumer grouped by session can hold lines
    // of a session that was ingested at the same time. Drop them — relabelling
    // them as the requested session would show foreign cars.
    if (ev.data.session_id !== session_id) continue;
    if (!Array.isArray(ev.data.payload)) continue;

    const fetchedAt = Date.parse(ev.data.fetched_at);
    for (const raw of ev.data.payload) {
      if (typeof raw !== "object" || raw === null) continue;
      const row = raw as Row;
      const rowSession = row["session_key"];
      if (rowSession !== undefined && String(rowSession) !== session_id) continue;

      const key = identity(ev.data.endpoint, row);
      if (key === null) {
        unplaced += 1;
        continue;
      }
      const seen = byIdentity.get(key);
      if (seen && seen.fetchedAt > fetchedAt) continue;
      byIdentity.set(key, { endpoint: ev.data.endpoint, row, fetchedAt });
    }
  }
  return { rows: [...byIdentity.values()], unplaced };
}

/**
 * Lap times of one session. OpenF1 gives a lap its start (`date_start`) and
 * its length; either can be missing (the first lap of a race, an in-lap), so
 * both are filled from the same driver's neighbouring laps where possible.
 */
class LapClock {
  private readonly laps = new Map<string, { start: number | null; durationMs: number | null }>();
  private readonly firstStartOfLap = new Map<number, number>();
  /** When the first car starts its first known lap — the start of the session on track. */
  readonly sessionStart: number | null;

  constructor(lapRows: Row[]) {
    for (const row of lapRows) {
      const driver = num(row["driver_number"]);
      const lap = num(row["lap_number"]);
      if (driver === null || lap === null) continue;
      const duration = num(row["lap_duration"]);
      this.laps.set(`${driver}|${lap}`, {
        start: time(row["date_start"]),
        durationMs: duration === null ? null : Math.round(duration * 1000),
      });
    }
    let sessionStart: number | null = null;
    for (const key of this.laps.keys()) {
      const [driver, lap] = key.split("|").map(Number) as [number, number];
      const start = this.start(driver, lap);
      if (start === null) continue;
      const first = this.firstStartOfLap.get(lap);
      if (first === undefined || start < first) this.firstStartOfLap.set(lap, start);
      if (sessionStart === null || start < sessionStart) sessionStart = start;
    }
    this.sessionStart = sessionStart;
  }

  /** Start of a lap: its own `date_start`, else the end of the lap before, else next start − length. */
  start(driver: number, lap: number): number | null {
    const own = this.laps.get(`${driver}|${lap}`);
    if (own?.start != null) return own.start;
    const before = this.laps.get(`${driver}|${lap - 1}`);
    if (before?.start != null && before.durationMs !== null)
      return before.start + before.durationMs;
    const after = this.laps.get(`${driver}|${lap + 1}`);
    if (own?.durationMs != null && after?.start != null) return after.start - own.durationMs;
    return null;
  }

  /** The moment a lap was completed — when its time becomes the driver's "last lap". */
  end(driver: number, lap: number): number | null {
    const own = this.laps.get(`${driver}|${lap}`);
    const start = this.start(driver, lap);
    if (start !== null && own?.durationMs != null) return start + own.durationMs;
    const after = this.laps.get(`${driver}|${lap + 1}`);
    if (after?.start != null) return after.start;
    return start;
  }

  /** When the first car of the field started this lap. */
  firstStart(lap: number): number | null {
    return this.firstStartOfLap.get(lap) ?? null;
  }
}

/**
 * When did this row happen? `null` = the archive does not say.
 *
 * `stints` carry no time at all. A stint is placed where its driver starts
 * the stint's first lap; if that lap is missing, where the first car starts
 * it; a first stint belongs to the start of the session. Anything else is
 * left out rather than guessed: the client only moves forward in stint and
 * lap numbers, so a row placed too early would hide the ones before it.
 */
function rowTime({ endpoint, row }: ArchivedRow, clock: LapClock): number | null | "session-start" {
  const driver = num(row["driver_number"]);
  switch (endpoint) {
    case "position":
    case "intervals":
    case "weather":
      return time(row["date"]);
    case "laps": {
      const lap = num(row["lap_number"]);
      return driver === null || lap === null ? null : clock.end(driver, lap);
    }
    case "stints": {
      const lapStart = num(row["lap_start"]);
      if (driver !== null && lapStart !== null) {
        const t = clock.start(driver, lapStart) ?? clock.firstStart(lapStart);
        if (t !== null) return t;
      }
      const first = (lapStart !== null && lapStart <= 1) || num(row["stint_number"]) === 1;
      return first ? "session-start" : null;
    }
  }
}

/**
 * Turn the archive lines of a session into the order and timing in which the
 * rows happened, all endpoints interleaved.
 *
 * Everything from before the first lap (the grid, the weather of the hour
 * before) is pulled up to the start of the session and sent at once, in
 * order: a replay starts when the cars do, not with an hour of waiting.
 */
export function buildTimeline(lines: string[], session_id: string): Timeline {
  const collected = collectRows(lines, session_id);
  let unplaced = collected.unplaced;

  const clock = new LapClock(collected.rows.filter((r) => r.endpoint === "laps").map((r) => r.row));

  const timed: Array<{ t: number | "session-start"; seq: number; item: ArchivedRow }> = [];
  collected.rows.forEach((item, seq) => {
    const t = rowTime(item, clock);
    if (t === null) unplaced += 1;
    else timed.push({ t, seq, item });
  });

  const firstTimed = timed.reduce<number | null>(
    (min, e) => (typeof e.t === "number" && (min === null || e.t < min) ? e.t : min),
    null,
  );
  const sessionStart = clock.sessionStart ?? firstTimed ?? 0;

  const deltas = timed
    .map((e) => ({ ...e, raw: e.t === "session-start" ? sessionStart : e.t }))
    // Order by when it really happened (so the grid forms in order), ties in archive order.
    .sort((a, b) => a.raw - b.raw || a.seq - b.seq)
    .map(
      (e): TimedDelta => ({
        t: Math.max(e.raw, sessionStart),
        message: {
          type: "delta",
          session_id,
          entity: ENDPOINT_TO_ENTITY[e.item.endpoint]!,
          data: e.item.row,
        },
      }),
    );

  return { deltas, unplaced };
}

/** The timeline's deltas — see `buildTimeline`. */
export function expandLines(lines: string[], session_id: string): TimedDelta[] {
  return buildTimeline(lines, session_id).deltas;
}

export async function handleReplay(input: ReplayInput, deps: ReplayDeps): Promise<ReplayResult> {
  const lines = await deps.loadLines(input.session_id);
  if (lines === null) {
    await deps.post({ type: "info", code: "session-not-archived" });
    return { outcome: "not-archived", posted: 0 };
  }

  const { deltas: timeline, unplaced } = buildTimeline(lines, input.session_id);
  const cursor = input.cursor ?? 0;
  const budget = input.wallBudgetMs ?? REPLAY_WALL_BUDGET_MS;
  // Once per chain, not once per chunk.
  if (cursor === 0 && unplaced > 0) deps.emitMetric("ReplayUnplacedRows", unplaced);

  if (timeline.length === 0 || cursor >= timeline.length) {
    await deps.post({ type: "replay:end", session_id: input.session_id });
    return { outcome: "done", posted: 0 };
  }

  const wallStart = deps.now();
  const origin: ReplayOrigin = input.origin ?? { t: timeline[cursor]!.t, wall: wallStart };
  let posted = 0;
  let lastAbortCheck = -Infinity;

  const aborted = async (): Promise<boolean> => {
    if (deps.now() - lastAbortCheck < ABORT_CHECK_INTERVAL_MS) return false;
    lastAbortCheck = deps.now();
    return deps.isAborted();
  };
  const handOver = async (next: number): Promise<ReplayResult> => {
    await deps.scheduleContinuation(next, origin);
    deps.emitMetric("ReplayChunk", 1);
    return { outcome: "continued", posted, cursor: next };
  };

  for (let i = cursor; i < timeline.length; i++) {
    const td = timeline[i]!;
    const due = origin.wall + (td.t - origin.t) / input.speed;

    for (;;) {
      if (await aborted()) {
        deps.emitMetric("ReplayAborted", 1);
        return { outcome: "aborted", posted };
      }
      const wait = due - deps.now();
      if (wait <= 0) break;
      // A quiet stretch must not carry this invocation past its budget: hand
      // the row over unsent; the next invocation waits for it on the same clock.
      if (deps.now() - wallStart >= budget) return handOver(i);
      await deps.sleep(Math.min(wait, MAX_SLEEP_SLICE_MS));
    }

    try {
      await deps.post(td.message);
      posted += 1;
    } catch (err) {
      if (isGone(err)) {
        deps.emitMetric("ReplayGone", 1);
        return { outcome: "gone", posted };
      }
      throw err;
    }

    if (deps.now() - wallStart >= budget && i + 1 < timeline.length) return handOver(i + 1);
  }

  await deps.post({ type: "replay:end", session_id: input.session_id });
  deps.emitMetric("ReplayChunk", 1);
  return { outcome: "done", posted };
}

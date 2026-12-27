import { PIPELINE_EVENT_SCHEMA_VERSION } from "@f1/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { archive, type ArchiverDeps, type PartObject } from "../handler.js";

const NOW = new Date("2026-05-24T23:30:00.000Z"); // 30+min past last activity
const SESSION = { date: "2026-05-24", session_id: "11291" };

function eventLine(endpoint: string, ts: string, body: unknown = []): string {
  return JSON.stringify({
    session_id: SESSION.session_id,
    endpoint,
    payload: body,
    fetched_at: ts,
    schema_version: PIPELINE_EVENT_SCHEMA_VERSION,
  });
}

function makeMocks(opts: {
  folders?: Array<{ date: string; session_id: string }>;
  parts?: Record<string, PartObject[]>;
  bodies?: Record<string, string>;
  exists?: Set<string>;
}): { deps: ArchiverDeps; mocks: Record<string, ReturnType<typeof vi.fn>> } {
  const parts = opts.parts ?? {};
  const bodies = opts.bodies ?? {};
  const exists = opts.exists ?? new Set<string>();
  const folders = opts.folders ?? [SESSION];

  const listActiveSessionFolders = vi.fn(async () => folders);
  const listParts = vi.fn(async (prefix: string) => parts[prefix] ?? []);
  const readObject = vi.fn(async (key: string) =>
    exists.has(key) ? { body: bodies[key] ?? "", etag: "e" } : null,
  );
  const getObjectText = vi.fn(async (key: string) => bodies[key] ?? "");
  const putObject = vi.fn(async (_k: string, _b: string) => {});
  const deleteObjects = vi.fn(async (_keys: string[]) => {});
  const notifySessionArchived = vi.fn(async (_date: string, _sessionId: string) => {});
  const emitMetric = vi.fn();

  return {
    mocks: {
      listActiveSessionFolders,
      listParts,
      readObject,
      getObjectText,
      putObject,
      deleteObjects,
      notifySessionArchived,
      emitMetric,
    },
    deps: {
      listActiveSessionFolders,
      listParts,
      readObject,
      getObjectText,
      putObject,
      deleteObjects,
      notifySessionArchived,
      now: () => NOW,
      emitMetric,
    },
  };
}

describe("archive — happy path", () => {
  beforeEach(() => vi.clearAllMocks());

  it("merges parts into a final sorted JSONL and deletes the parts", async () => {
    const prefix = "raw/sessions/2026-05-24/11291/parts/";
    const partKeys = [`${prefix}a.jsonl`, `${prefix}b.jsonl`];
    const oldEnough = new Date(NOW.getTime() - 31 * 60 * 1000);
    const m = makeMocks({
      parts: {
        [prefix]: [
          { key: partKeys[0]!, lastModified: oldEnough, size: 100 },
          { key: partKeys[1]!, lastModified: oldEnough, size: 100 },
        ],
      },
      bodies: {
        [partKeys[0]!]: [
          eventLine("position", "2026-05-24T20:30:05.000+00:00"),
          eventLine("intervals", "2026-05-24T20:30:00.000+00:00"),
        ].join("\n"),
        [partKeys[1]!]: [eventLine("laps", "2026-05-24T20:30:10.000+00:00")].join("\n"),
      },
    });

    const result = await archive(m.deps);

    expect(result.consolidated).toEqual([
      {
        date: "2026-05-24",
        session_id: "11291",
        rows: 3,
        parts: 2,
        rejectedLines: 0,
        resumed: false,
        announced: true,
      },
    ]);
    expect(m.mocks["putObject"]).toHaveBeenCalledWith(
      "raw/sessions/2026-05-24/11291.jsonl",
      expect.any(String),
      { ifNoneMatch: true },
    );
    const writtenBody = m.mocks["putObject"]!.mock.calls[0]![1] as string;
    const lines = writtenBody
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l) as { fetched_at: string });
    expect(lines[0]!.fetched_at).toBe("2026-05-24T20:30:00.000+00:00");
    expect(lines[2]!.fetched_at).toBe("2026-05-24T20:30:10.000+00:00");
    expect(m.mocks["deleteObjects"]).toHaveBeenCalledWith(partKeys);
    expect(m.mocks["emitMetric"]).toHaveBeenCalledWith(
      "SessionsArchived",
      1,
      expect.objectContaining({ session_id: "11291" }),
    );
  });
});

describe("archive — idempotency + active sessions", () => {
  it("a final file without parts is left alone", async () => {
    const m = makeMocks({ exists: new Set(["raw/sessions/2026-05-24/11291.jsonl"]) });
    const result = await archive(m.deps);
    expect(result.consolidated).toHaveLength(0);
    expect(m.mocks["putObject"]).not.toHaveBeenCalled();
    expect(m.mocks["deleteObjects"]).not.toHaveBeenCalled();
  });

  it("waits when the most-recent part is still fresh", async () => {
    const prefix = "raw/sessions/2026-05-24/11291/parts/";
    const fresh = new Date(NOW.getTime() - 5 * 60 * 1000);
    const m = makeMocks({
      parts: { [prefix]: [{ key: `${prefix}a.jsonl`, lastModified: fresh, size: 10 }] },
    });
    const result = await archive(m.deps);
    expect(result.skippedStillActive).toBe(1);
    expect(m.mocks["putObject"]).not.toHaveBeenCalled();
    expect(m.mocks["deleteObjects"]).not.toHaveBeenCalled();
  });

  it("processes nothing when there are no parts at all", async () => {
    const m = makeMocks({ parts: {} });
    const result = await archive(m.deps);
    expect(result.consolidated).toHaveLength(0);
    expect(m.mocks["putObject"]).not.toHaveBeenCalled();
  });
});

describe("archive — malformed input tolerance", () => {
  it("keeps valid lines in the final file and counts the others as rejected", async () => {
    const prefix = "raw/sessions/2026-05-24/11291/parts/";
    const oldEnough = new Date(NOW.getTime() - 31 * 60 * 1000);
    const partKey = `${prefix}a.jsonl`;
    const m = makeMocks({
      parts: { [prefix]: [{ key: partKey, lastModified: oldEnough, size: 100 }] },
      bodies: {
        [partKey]: [
          "not-valid-json",
          eventLine("position", "2026-05-24T20:30:05.000+00:00"),
          JSON.stringify({ wrong: "shape" }),
        ].join("\n"),
      },
    });
    const result = await archive(m.deps);
    expect(result.consolidated[0]!.rows).toBe(1);
    expect(result.consolidated[0]!.rejectedLines).toBe(2);
  });
});

describe("archive — SessionArchived notification (Phase 5, AC-1)", () => {
  function consolidatableSession(): ReturnType<typeof makeMocks> {
    const prefix = "raw/sessions/2026-05-24/11291/parts/";
    const oldEnough = new Date(NOW.getTime() - 31 * 60 * 1000);
    const partKey = `${prefix}a.jsonl`;
    return makeMocks({
      parts: { [prefix]: [{ key: partKey, lastModified: oldEnough, size: 100 }] },
      bodies: { [partKey]: eventLine("position", "2026-05-24T20:30:05.000+00:00") },
    });
  }

  it("notifies exactly once per consolidated session, after the final put", async () => {
    const m = consolidatableSession();
    await archive(m.deps);
    expect(m.mocks["notifySessionArchived"]).toHaveBeenCalledTimes(1);
    expect(m.mocks["notifySessionArchived"]).toHaveBeenCalledWith("2026-05-24", "11291");
    expect(m.mocks["putObject"]!.mock.invocationCallOrder[0]!).toBeLessThan(
      m.mocks["notifySessionArchived"]!.mock.invocationCallOrder[0]!,
    );
  });

  it("a notify failure emits ArchiverNotifyFailures, keeps the run green and keeps the parts", async () => {
    const m = consolidatableSession();
    m.mocks["notifySessionArchived"]!.mockRejectedValueOnce(new Error("bus down"));
    const result = await archive(m.deps);
    expect(result.consolidated).toHaveLength(1);
    expect(result.consolidated[0]!.announced).toBe(false);
    expect(m.mocks["deleteObjects"]).not.toHaveBeenCalled();
    expect(m.mocks["emitMetric"]).toHaveBeenCalledWith(
      "ArchiverNotifyFailures",
      1,
      expect.objectContaining({ session_id: "11291" }),
    );
  });
});

/** A bucket in memory: what one run writes and deletes is what the next run finds (spec 031). */
function bucket(initial: Record<string, string>): {
  store: Map<string, string>;
  deps: ArchiverDeps;
  notify: ReturnType<typeof vi.fn>;
  fail: { delete: boolean; notify: boolean; read: string | null };
  /** Runs once between reading the final file and writing it: another run got there first. */
  race: { beforePut: (() => void) | null };
} {
  const store = new Map(Object.entries(initial));
  const version = new Map<string, number>();
  const fail = { delete: false, notify: false, read: null as string | null };
  const race = { beforePut: null as (() => void) | null };
  const old = new Date(NOW.getTime() - 31 * 60 * 1000);
  const etag = (k: string): string => `v${version.get(k) ?? 0}`;
  const notify = vi.fn(async (_d: string, _s: string) => {
    if (fail.notify) throw new Error("bus down");
  });
  const deps: ArchiverDeps = {
    listActiveSessionFolders: async () => {
      const ids = new Set(
        [...store.keys()].filter((k) => k.includes("/parts/")).map((k) => k.split("/")[3]!),
      );
      return [...ids].sort().map((session_id) => ({ date: SESSION.date, session_id }));
    },
    listParts: async (prefix) =>
      [...store.keys()]
        .filter((k) => k.startsWith(prefix))
        .map((key) => ({ key, lastModified: old, size: store.get(key)!.length })),
    readObject: async (key) => {
      if (fail.read === key) throw new Error("timeout");
      return store.has(key) ? { body: store.get(key)!, etag: etag(key) } : null;
    },
    getObjectText: async (key) => store.get(key) ?? "",
    putObject: async (key, body, cond) => {
      if (race.beforePut && key === FINAL) {
        const other = race.beforePut;
        race.beforePut = null;
        other();
      }
      if (cond?.ifNoneMatch && store.has(key)) throw new Error("PreconditionFailed");
      if (cond?.ifMatch && cond.ifMatch !== etag(key)) throw new Error("PreconditionFailed");
      store.set(key, body);
      version.set(key, (version.get(key) ?? 0) + 1);
    },
    deleteObjects: async (keys) => {
      if (fail.delete) throw new Error("delete failed");
      for (const k of keys) store.delete(k);
    },
    notifySessionArchived: notify,
    now: () => NOW,
    emitMetric: () => {},
  };
  return { store, deps, notify, fail, race };
}
const PARTS = "raw/sessions/2026-05-24/11291/parts/";
const FINAL = "raw/sessions/2026-05-24/11291.jsonl";
const REJECTED = "raw/sessions/2026-05-24/11291.rejected.jsonl";
const A = eventLine("position", "2026-05-24T20:30:05.000+00:00");
const B = eventLine("laps", "2026-05-24T20:30:10.000+00:00");
const C = eventLine("intervals", "2026-05-24T20:30:00.000+00:00");
const BAD_SHAPE = JSON.stringify({ wrong: "shape" });
const rejectedOf = (b: { store: Map<string, string> }): object[] =>
  (b.store.get(REJECTED) ?? "")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as object);

describe("archive — integrity (spec 031)", () => {
  it("fully broken parts: no final file, parts kept, nothing announced, the lines are kept as rejected", async () => {
    const b = bucket({ [`${PARTS}a.jsonl`]: ["not-json", BAD_SHAPE].join("\n") });
    const result = await archive(b.deps);
    expect(result.consolidated).toHaveLength(0);
    expect(result.emptySessions).toEqual([
      { date: "2026-05-24", session_id: "11291", parts: 1, rejectedLines: 2 },
    ]);
    expect([...b.store.keys()].sort()).toEqual([REJECTED, `${PARTS}a.jsonl`].sort());
    expect(rejectedOf(b)).toHaveLength(2);
    expect(b.notify).not.toHaveBeenCalled();
    await archive(b.deps); // the retry on the next tick adds nothing
    expect(rejectedOf(b)).toHaveLength(2);
  });

  it("mixed parts: every non-blank line read lands in the final file or in the rejected file", async () => {
    const nullPayload = eventLine("position", "2026-05-24T20:30:06.000+00:00", null);
    const foreign = A.replace('"11291"', '"99999"');
    const b = bucket({
      [`${PARTS}a.jsonl`]: [A, "not-json", "", "not-json"].join("\n"),
      [`${PARTS}b.jsonl`]: [BAD_SHAPE, B, nullPayload, foreign].join("\n"),
    });
    const result = await archive(b.deps);
    expect(result.consolidated[0]).toMatchObject({ rows: 2, rejectedLines: 5, announced: true });
    expect(b.store.get(FINAL)).toBe(`${A}\n${B}\n`);
    expect(rejectedOf(b)).toEqual([
      { part: `${PARTS}a.jsonl`, n: 2, reason: "unparseable", line: "not-json" },
      { part: `${PARTS}a.jsonl`, n: 4, reason: "unparseable", line: "not-json" },
      { part: `${PARTS}b.jsonl`, n: 1, reason: "schema", line: BAD_SHAPE },
      { part: `${PARTS}b.jsonl`, n: 3, reason: "payload", line: nullPayload },
      { part: `${PARTS}b.jsonl`, n: 4, reason: "session", line: foreign },
    ]);
    expect([...b.store.keys()].filter((k) => k.startsWith(PARTS))).toEqual([]);
  });

  it("failure right after the write: parts stay, the next run finishes the job and announces", async () => {
    const b = bucket({ [`${PARTS}a.jsonl`]: A, [`${PARTS}b.jsonl`]: B });
    b.fail.delete = true;
    const first = await archive(b.deps);
    expect(first.failed).toEqual([
      { date: "2026-05-24", session_id: "11291", error: "Error: delete failed" },
    ]);
    expect(b.store.get(FINAL)).toBe(`${A}\n${B}\n`);
    expect(b.store.has(`${PARTS}a.jsonl`)).toBe(true);

    b.fail.delete = false;
    const second = await archive(b.deps);
    expect(second.consolidated[0]).toMatchObject({ rows: 2, resumed: true, announced: true });
    expect(b.store.get(FINAL)).toBe(`${A}\n${B}\n`); // same bytes, no duplicates
    expect([...b.store.keys()]).toEqual([FINAL]);
    expect(b.notify).toHaveBeenCalledTimes(2);
  });

  it("failed announcement: parts stay and the next run announces again", async () => {
    const b = bucket({ [`${PARTS}a.jsonl`]: A });
    b.fail.notify = true;
    expect((await archive(b.deps)).consolidated[0]!.announced).toBe(false);
    expect(b.store.has(`${PARTS}a.jsonl`)).toBe(true);
    b.fail.notify = false;
    expect((await archive(b.deps)).consolidated[0]).toMatchObject({
      announced: true,
      resumed: true,
    });
    expect([...b.store.keys()]).toEqual([FINAL]);
  });

  it("late parts are added to an existing final file, in order and without duplicates", async () => {
    const b = bucket({ [FINAL]: `${A}\n${B}\n`, [`${PARTS}late.jsonl`]: [C, A].join("\n") });
    const result = await archive(b.deps);
    expect(result.consolidated[0]).toMatchObject({ rows: 3, resumed: true });
    expect(b.store.get(FINAL)).toBe(`${C}\n${A}\n${B}\n`);
    expect(b.notify).toHaveBeenCalledTimes(1);
  });

  it("a final file that cannot be read is never treated as missing: nothing is overwritten or deleted", async () => {
    const b = bucket({ [FINAL]: `${A}\n${B}\n`, [`${PARTS}late.jsonl`]: C });
    b.fail.read = FINAL;
    const result = await archive(b.deps);
    expect(result.failed[0]!.error).toBe("Error: timeout");
    expect(b.store.get(FINAL)).toBe(`${A}\n${B}\n`);
    expect(b.store.has(`${PARTS}late.jsonl`)).toBe(true);
    expect(b.notify).not.toHaveBeenCalled();
  });

  it("a damaged line in an existing final file moves to the rejected file instead of vanishing", async () => {
    const b = bucket({ [FINAL]: `${A}\nkaputt\n`, [`${PARTS}late.jsonl`]: B });
    const result = await archive(b.deps);
    expect(result.consolidated[0]).toMatchObject({ rows: 2, rejectedLines: 1 });
    expect(b.store.get(FINAL)).toBe(`${A}\n${B}\n`);
    expect(rejectedOf(b)).toEqual([{ part: FINAL, n: 2, reason: "unparseable", line: "kaputt" }]);
  });

  it("two overlapping runs: the later write is refused, nothing is lost and nothing deleted", async () => {
    const b = bucket({ [FINAL]: `${A}\n`, [`${PARTS}p1.jsonl`]: B });
    b.race.beforePut = () => b.deps.putObject(FINAL, `${C}\n${A}\n${B}\n`) as unknown as void; // the other run wins
    const result = await archive(b.deps);
    expect(result.failed[0]!.error).toBe("Error: PreconditionFailed");
    expect(b.store.get(FINAL)).toBe(`${C}\n${A}\n${B}\n`);
    expect(b.store.has(`${PARTS}p1.jsonl`)).toBe(true);
    expect((await archive(b.deps)).consolidated[0]).toMatchObject({ rows: 3, resumed: true });
  });

  it("one failing session does not stop the next one", async () => {
    const other = "raw/sessions/2026-05-24/11290";
    const b = bucket({
      [`${other}/parts/a.jsonl`]: A.replace('"11291"', '"11290"'),
      [`${PARTS}a.jsonl`]: B,
    });
    b.fail.read = `${other}.jsonl`;
    const result = await archive(b.deps);
    expect(result.failed.map((f) => f.session_id)).toEqual(["11290"]);
    expect(result.consolidated.map((c) => c.session_id)).toEqual(["11291"]);
  });

  it("a second run over the same result changes nothing", async () => {
    const b = bucket({ [`${PARTS}a.jsonl`]: [B, A, "not-json"].join("\n") });
    await archive(b.deps);
    const after = new Map(b.store);
    const second = await archive(b.deps);
    expect(second).toEqual({
      consolidated: [],
      emptySessions: [],
      failed: [],
      skippedStillActive: 0,
    });
    expect(b.store).toEqual(after);
  });

  it("same timestamp and endpoint: the order is still fixed", async () => {
    const x = eventLine("laps", "2026-05-24T20:30:10.000+00:00", [1]);
    const y = eventLine("laps", "2026-05-24T20:30:10.000+00:00", [2]);
    const one = bucket({ [`${PARTS}a.jsonl`]: [x, y].join("\n") });
    const two = bucket({ [`${PARTS}a.jsonl`]: [y, x].join("\n") });
    await archive(one.deps);
    await archive(two.deps);
    expect(one.store.get(FINAL)).toBe(two.store.get(FINAL));
  });
});

describe("recentDates", () => {
  it("returns the last days in UTC, today first, across a month boundary", async () => {
    const { recentDates } = await import("../handler.js");
    expect(recentDates(new Date("2026-12-01T00:30:00Z"), 3)).toEqual([
      "2026-12-01",
      "2026-11-30",
      "2026-11-29",
    ]);
  });
});

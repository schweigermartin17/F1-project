import { PipelineEventSchema, S3_PATHS } from "@f1/shared";

/**
 * Archiver logic. Runs on a 15-min schedule. For each session whose parts
 * folder hasn't been touched in the last `idleMinutes`, merges all parts
 * into a single sorted JSONL `raw/sessions/<date>/<session_id>.jsonl`.
 *
 * Guarantees (spec 031):
 * - Every line read ends up in exactly one place: the final file (valid) or the
 *   rejected file next to it (unparseable or schema-invalid, kept verbatim).
 * - A session without a single valid line gets no final file, keeps its parts
 *   and is not announced.
 * - Parts are deleted last: after the final file is written AND the session was
 *   announced. Any failure in between leaves the parts in place.
 * - A session folder only exists while it has parts. If the final file already
 *   exists (failed delete, failed announcement, late parts), the parts are
 *   merged into it; a second run over the same input writes the same bytes.
 */

const DEFAULT_IDLE_MINUTES = 30;

export interface PartObject {
  key: string;
  lastModified: Date;
  size: number;
}

export interface ArchiverDeps {
  /** List part objects under a prefix. Pagination handled by the caller. */
  listParts: (prefix: string) => Promise<PartObject[]>;
  /**
   * Read an object that may not exist yet (final file, rejected file). Returns null ONLY if the
   * object does not exist; any other failure (timeout, 403, throttling) must throw — treating it
   * as "missing" would overwrite an existing archive.
   */
  readObject: (key: string) => Promise<{ body: string; etag: string } | null>;
  /** Get raw text of a part. */
  getObjectText: (key: string) => Promise<string>;
  /**
   * Write an object. With `ifNoneMatch` the write fails if the key exists, with `ifMatch` if the
   * object changed since it was read — two overlapping runs cannot overwrite each other's work.
   */
  putObject: (
    key: string,
    body: string,
    cond?: { ifNoneMatch?: true; ifMatch?: string },
  ) => Promise<void>;
  /** Delete parts. Must throw if ANY key could not be deleted. */
  deleteObjects: (keys: string[]) => Promise<void>;
  /** Sessions whose parts folders to consider. Discovery is caller's job. */
  listActiveSessionFolders: () => Promise<Array<{ date: string; session_id: string }>>;
  /**
   * Phase 5 (AC-1): announce a consolidated session on the event bus so the
   * Evaluation lambda can score the race. A failure does not fail the run, but
   * the parts are kept, so the next run merges and announces again (the
   * evaluation overwrites its items, a repeated announcement is harmless). It is
   * also surfaced via the ArchiverNotifyFailures metric/alarm.
   */
  notifySessionArchived: (date: string, session_id: string) => Promise<void>;
  now: () => Date;
  emitMetric: (name: string, value: number, dimensions?: Record<string, string>) => void;
}

export interface ArchiverResult {
  consolidated: Array<{
    date: string;
    session_id: string;
    /** Lines in the final file after this run. */
    rows: number;
    parts: number;
    /** Lines of these parts that went to the rejected file instead. */
    rejectedLines: number;
    /** True if a final file already existed and the parts were merged into it. */
    resumed: boolean;
    /** False if the announcement failed; the parts were kept for the next run. */
    announced: boolean;
  }>;
  /** Sessions whose parts held no valid line: nothing written, parts kept. */
  emptySessions: Array<{ date: string; session_id: string; parts: number; rejectedLines: number }>;
  /** Sessions that hit an error. Their parts are untouched; the other sessions still ran. */
  failed: Array<{ date: string; session_id: string; error: string }>;
  skippedStillActive: number;
}

type ValidLine = { fetched_at: string; endpoint: string; line: string };
type RejectedLine = {
  /** Object the line came from and its 1-based line number: together they identify the line. */
  part: string;
  n: number;
  reason: "unparseable" | "schema" | "payload" | "session";
  line: string;
};

/**
 * Splits one object body into valid PipelineEvent lines and rejected ones. Every non-blank line
 * ends up in exactly one of the two. `sessionId` guards against events filed under a foreign session.
 */
export function parsePartBody(
  body: string,
  part: string,
  sessionId: string,
): { valid: ValidLine[]; rejected: RejectedLine[] } {
  const valid: ValidLine[] = [];
  const rejected: RejectedLine[] = [];
  body.split("\n").forEach((raw, i) => {
    if (!raw.trim()) return;
    const reject = (reason: RejectedLine["reason"]): void =>
      void rejected.push({ part, n: i + 1, reason, line: raw });
    let obj: unknown;
    try {
      obj = JSON.parse(raw);
    } catch {
      return reject("unparseable");
    }
    const env = PipelineEventSchema.safeParse(obj);
    if (!env.success) return reject("schema");
    if (env.data.payload === null || env.data.payload === undefined) return reject("payload");
    if (env.data.session_id !== sessionId) return reject("session");
    valid.push({ fetched_at: env.data.fetched_at, endpoint: env.data.endpoint, line: raw });
  });
  return { valid, rejected };
}

/** Total order: fetched_at, then endpoint, then the line itself — a rerun writes the same bytes. */
function sortedUnique(lines: ValidLine[]): ValidLine[] {
  const seen = new Set<string>();
  const out = lines.filter((l) => (seen.has(l.line) ? false : (seen.add(l.line), true)));
  const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return out.sort(
    (a, b) => cmp(a.fetched_at, b.fetched_at) || cmp(a.endpoint, b.endpoint) || cmp(a.line, b.line),
  );
}

/**
 * The UTC dates of the last `days` days, today first. The archiver only looks into these date
 * folders: listing every folder ever written, every 15 minutes, was most of the S3 bill (spec 015).
 * Pure.
 */
export function recentDates(now: Date, days: number): string[] {
  return Array.from({ length: days }, (_, i) =>
    new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
}

export async function archive(deps: ArchiverDeps): Promise<ArchiverResult> {
  const folders = await deps.listActiveSessionFolders();
  const result: ArchiverResult = {
    consolidated: [],
    emptySessions: [],
    failed: [],
    skippedStillActive: 0,
  };
  const idleThreshold = deps.now().getTime() - DEFAULT_IDLE_MINUTES * 60 * 1000;

  for (const { date, session_id } of folders) {
    // One session's failure must not keep the others (e.g. the race after a broken sprint) from being archived.
    try {
      await archiveSession(deps, result, idleThreshold, date, session_id);
    } catch (err) {
      result.failed.push({ date, session_id, error: String(err) });
      deps.emitMetric("ArchiverSessionFailures", 1, { session_id });
    }
  }

  return result;
}

async function archiveSession(
  deps: ArchiverDeps,
  result: ArchiverResult,
  idleThreshold: number,
  date: string,
  session_id: string,
): Promise<void> {
  const finalKey = S3_PATHS.rawSession(date, session_id);
  const rejectedKey = S3_PATHS.rawSessionRejected(date, session_id);

  const parts = await deps.listParts(S3_PATHS.rawSessionPartsPrefix(date, session_id));
  if (parts.length === 0) return;

  const newest = Math.max(...parts.map((p) => p.lastModified.getTime()));
  if (newest > idleThreshold) {
    // Session still seems active — wait for the next Archiver tick.
    result.skippedStillActive += 1;
    return;
  }

  const valid: ValidLine[] = [];
  const rejected: RejectedLine[] = [];
  for (const p of [...parts].sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const parsed = parsePartBody(await deps.getObjectText(p.key), p.key, session_id);
    valid.push(...parsed.valid);
    rejected.push(...parsed.rejected);
  }

  // A final file that already exists (failed delete, failed announcement, late parts) is merged, never
  // skipped. Lines in it that no longer pass (damage, schema change) go to the rejected file, not away.
  const existing = await deps.readObject(finalKey);
  if (existing) {
    const parsed = parsePartBody(existing.body, finalKey, session_id);
    valid.push(...parsed.valid);
    rejected.push(...parsed.rejected);
  }
  const merged = sortedUnique(valid);

  if (rejected.length > 0) {
    // Keep the rejected lines verbatim, before anything can be deleted. One entry per (object, line number):
    // a rerun over the same parts adds nothing, two identical broken lines stay two entries.
    const earlier = await deps.readObject(rejectedKey);
    const before = earlier?.body.split("\n").filter(Boolean) ?? [];
    const all = [...new Set([...before, ...rejected.map((r) => JSON.stringify(r))])];
    await deps.putObject(
      rejectedKey,
      all.join("\n") + "\n",
      earlier ? { ifMatch: earlier.etag } : { ifNoneMatch: true },
    );
  }

  if (merged.length === 0) {
    // No valid line anywhere: do not write an empty archive, do not delete, do not announce.
    result.emptySessions.push({
      date,
      session_id,
      parts: parts.length,
      rejectedLines: rejected.length,
    });
    deps.emitMetric("ArchiverEmptySessions", 1, { session_id });
    return;
  }

  await deps.putObject(
    finalKey,
    merged.map((c) => c.line).join("\n") + "\n",
    existing ? { ifMatch: existing.etag } : { ifNoneMatch: true },
  );
  deps.emitMetric("SessionsArchived", 1, { session_id });

  // Announce BEFORE deleting: if this fails the parts stay and the next run repeats merge + announcement.
  let announced = true;
  try {
    await deps.notifySessionArchived(date, session_id);
  } catch {
    announced = false;
    deps.emitMetric("ArchiverNotifyFailures", 1, { session_id });
  }
  if (announced) await deps.deleteObjects(parts.map((p) => p.key));

  result.consolidated.push({
    date,
    session_id,
    rows: merged.length,
    parts: parts.length,
    rejectedLines: rejected.length,
    resumed: existing !== null,
    announced,
  });
}

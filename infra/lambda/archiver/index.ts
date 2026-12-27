import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  ARCHIVER_EVENT_SOURCE,
  S3_PATHS,
  SESSION_ARCHIVED_DETAIL_TYPE,
  type SessionArchivedDetail,
} from "@f1/shared";

import { archive, recentDates } from "./handler.js";

const BUCKET_NAME = process.env["DATA_BUCKET_NAME"];
if (!BUCKET_NAME) throw new Error("DATA_BUCKET_NAME env var not set");

const s3 = new S3Client({});
const eventBridge = new EventBridgeClient({});

/** How far back the archiver looks for unconsolidated parts. A session is consolidated within
 * the hour after it ends, so three days leave ample room for retries. */
const LOOKBACK_DAYS = 3;

async function listSessionFolders(): Promise<Array<{ date: string; session_id: string }>> {
  const folders: Array<{ date: string; session_id: string }> = [];
  for (const date of recentDates(new Date(), LOOKBACK_DAYS)) {
    let token: string | undefined;
    do {
      const res = await s3.send(
        new ListObjectsV2Command({
          Bucket: BUCKET_NAME,
          Prefix: S3_PATHS.rawSessionsOfDate(date),
          Delimiter: "/",
          ContinuationToken: token,
        }),
      );
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
      for (const sp of res.CommonPrefixes ?? []) {
        const session_id = sp.Prefix?.split("/")[3]; // raw/sessions/2026-05-24/11291/
        if (session_id) folders.push({ date, session_id });
      }
    } while (token);
  }
  return folders;
}

export async function handler(): Promise<{ ok: boolean; result: unknown }> {
  const metrics: Array<{ name: string; value: number; dim?: Record<string, string> }> = [];

  const result = await archive({
    listActiveSessionFolders: listSessionFolders,
    listParts: async (Prefix) => {
      const out: Array<{ key: string; lastModified: Date; size: number }> = [];
      let token: string | undefined;
      do {
        const res = await s3.send(
          new ListObjectsV2Command({ Bucket: BUCKET_NAME, Prefix, ContinuationToken: token }),
        );
        token = res.IsTruncated ? res.NextContinuationToken : undefined;
        for (const o of res.Contents ?? []) {
          if (o.Key && o.LastModified) {
            out.push({ key: o.Key, lastModified: o.LastModified, size: o.Size ?? 0 });
          }
        }
      } while (token);
      return out;
    },
    readObject: async (Key) => {
      try {
        const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key }));
        return { body: (await res.Body?.transformToString()) ?? "", etag: res.ETag ?? "" };
      } catch (err) {
        // Only "does not exist" means missing. A timeout, 403 or throttling must not look like an empty slot.
        const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
        if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404) return null;
        throw err;
      }
    },
    getObjectText: async (Key) => {
      const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key }));
      return (await res.Body?.transformToString()) ?? "";
    },
    putObject: async (Key, Body, cond) => {
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key,
          Body,
          ...(cond?.ifNoneMatch ? { IfNoneMatch: "*" } : {}),
          ...(cond?.ifMatch ? { IfMatch: cond.ifMatch } : {}),
        }),
      );
    },
    deleteObjects: async (keys) => {
      // S3 DeleteObjects takes up to 1000 keys per call and answers 200 even if single keys failed.
      for (let i = 0; i < keys.length; i += 1000) {
        const chunk = keys.slice(i, i + 1000);
        const res = await s3.send(
          new DeleteObjectsCommand({
            Bucket: BUCKET_NAME,
            Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true },
          }),
        );
        if (res.Errors?.length) {
          throw new Error(
            `DeleteObjects: ${res.Errors.length} of ${chunk.length} keys not deleted`,
          );
        }
      }
    },
    // Phase 5 (AC-1): one SessionArchived event per consolidated session on the
    // default bus — the Evaluation λ (InferenceStack) listens for it. The error
    // log line feeds the ArchiverNotifyFailures metric filter/alarm; the handler
    // catches the rethrow so the archive run itself stays green.
    notifySessionArchived: async (date, session_id) => {
      try {
        const detail: SessionArchivedDetail = { date, session_id };
        const res = await eventBridge.send(
          new PutEventsCommand({
            Entries: [
              {
                Source: ARCHIVER_EVENT_SOURCE,
                DetailType: SESSION_ARCHIVED_DETAIL_TYPE,
                Detail: JSON.stringify(detail),
              },
            ],
          }),
        );
        if ((res.FailedEntryCount ?? 0) > 0) {
          throw new Error(res.Entries?.[0]?.ErrorMessage ?? "PutEvents entry failed");
        }
      } catch (err) {
        console.error(
          JSON.stringify({
            level: "error",
            msg: "archiver.notify_failed",
            date,
            session_id,
            error: String(err),
          }),
        );
        throw err;
      }
    },
    now: () => new Date(),
    emitMetric: (name, value, dim) => metrics.push({ name, value, dim }),
  });

  // Spec 031: a session whose parts hold no valid line is never archived as empty; say so loudly.
  for (const e of result.failed) {
    console.error(JSON.stringify({ level: "error", msg: "archiver.session_failed", ...e }));
  }
  for (const e of result.emptySessions) {
    console.error(JSON.stringify({ level: "error", msg: "archiver.empty_session", ...e }));
  }
  console.log(JSON.stringify({ level: "info", msg: "archiver.tick", result, metrics }));
  return { ok: result.failed.length === 0, result };
}

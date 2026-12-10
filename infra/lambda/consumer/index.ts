import { randomUUID } from "node:crypto";

import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { BatchWriteCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { SQSBatchResponse, SQSEvent } from "aws-lambda";

import { batchWriteAll } from "./batch-write.js";
import { consumeBatch } from "./handler.js";

const TABLE_NAME = process.env["LIVE_TABLE_NAME"];
const BUCKET_NAME = process.env["DATA_BUCKET_NAME"];
if (!TABLE_NAME) throw new Error("LIVE_TABLE_NAME env var not set");
if (!BUCKET_NAME) throw new Error("DATA_BUCKET_NAME env var not set");

const ddbClient = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(ddbClient);
const s3 = new S3Client({});

/** One BatchWriteItem call; hands back what DynamoDB did not process (see batch-write.ts). */
async function sendBatch(
  items: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  const res = await ddb.send(
    new BatchWriteCommand({
      RequestItems: { [TABLE_NAME!]: items.map((Item) => ({ PutRequest: { Item } })) },
    }),
  );
  return (res.UnprocessedItems?.[TABLE_NAME!] ?? []).flatMap((r) =>
    r.PutRequest?.Item ? [r.PutRequest.Item] : [],
  );
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const metrics: Array<{ name: string; value: number; dim?: Record<string, string> }> = [];

  try {
    const result = await consumeBatch(
      { Records: event.Records.map((r) => ({ messageId: r.messageId, body: r.body })) },
      {
        putItems: (items) => batchWriteAll(items, { send: sendBatch, sleep }),
        putObject: async (Key, Body) => {
          await s3.send(new PutObjectCommand({ Bucket: BUCKET_NAME, Key, Body }));
        },
        now: () => new Date(),
        partSuffix: () => randomUUID().slice(0, 8),
        emitMetric: (name, value, dim) => metrics.push({ name, value, dim }),
      },
    );
    console.log(JSON.stringify({ level: "info", msg: "consumer.batch", result, metrics }));
    return { batchItemFailures: result.batchItemFailures };
  } catch (err) {
    const failures: Array<{ itemIdentifier: string }> = Array.isArray(
      (err as { batchItemFailures?: unknown }).batchItemFailures,
    )
      ? (err as { batchItemFailures: Array<{ itemIdentifier: string }> }).batchItemFailures
      : event.Records.map((r) => ({ itemIdentifier: r.messageId }));
    console.error(
      JSON.stringify({
        level: "error",
        msg: "consumer.batch.failed",
        error: err instanceof Error ? err.message : String(err),
        metrics,
        failedIds: failures.map((f) => f.itemIdentifier),
      }),
    );
    return { batchItemFailures: failures };
  }
}

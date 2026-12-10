/**
 * DynamoDB BatchWriteItem for the consumer (spec 020). Pure DI — index.ts
 * wires the SDK call.
 *
 * BatchWriteItem takes 25 items and may hand some of them back as
 * `UnprocessedItems` (throttling, a busy partition) while still answering 200.
 * Ignoring that list loses rows silently. They are sent again with a growing
 * pause; if some still remain after the last attempt the write throws, the
 * consumer reports the whole SQS batch as failed, and SQS delivers it again.
 * Puts are idempotent (same PK/SK), so the repeat is harmless.
 */

const CHUNK_SIZE = 25;
/** Attempts per chunk, the first one included. Pauses of 100/200/400/800 ms stay far below the
 * consumer's 30 s timeout even for a full batch. */
export const BATCH_WRITE_MAX_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 100;

type Item = Record<string, unknown>;

export interface BatchWriteDeps {
  /** Writes up to 25 items; resolves with the ones DynamoDB did not process. */
  send: (items: Item[]) => Promise<Item[]>;
  sleep: (ms: number) => Promise<void>;
}

export async function batchWriteAll(items: Item[], deps: BatchWriteDeps): Promise<void> {
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    let pending = items.slice(i, i + CHUNK_SIZE);
    for (let attempt = 1; pending.length > 0; attempt++) {
      pending = await deps.send(pending);
      if (pending.length === 0) break;
      if (attempt >= BATCH_WRITE_MAX_ATTEMPTS) {
        throw new Error(
          `DynamoDB left ${pending.length} item(s) unprocessed after ${attempt} attempts`,
        );
      }
      await deps.sleep(BASE_BACKOFF_MS * 2 ** (attempt - 1));
    }
  }
}

import { describe, expect, it, vi } from "vitest";

import { BATCH_WRITE_MAX_ATTEMPTS, batchWriteAll } from "../batch-write.js";

const items = (n: number): Array<Record<string, unknown>> =>
  Array.from({ length: n }, (_, i) => ({ PK: "session#1", SK: `row#${i}` }));

describe("batchWriteAll — unprocessed items are not dropped (spec 020)", () => {
  it("writes in chunks of 25", async () => {
    const send = vi.fn(async (_chunk: Array<Record<string, unknown>>) => []);
    await batchWriteAll(items(60), { send, sleep: vi.fn() });
    expect(send.mock.calls.map(([c]) => c.length)).toEqual([25, 25, 10]);
  });

  it("sends items DynamoDB reports as unprocessed again, after a pause", async () => {
    const all = items(3);
    const send = vi
      .fn<(chunk: Array<Record<string, unknown>>) => Promise<Array<Record<string, unknown>>>>()
      .mockResolvedValueOnce([all[1]!, all[2]!])
      .mockResolvedValueOnce([all[2]!])
      .mockResolvedValueOnce([]);
    const sleep = vi.fn(async (_ms: number) => {});

    await batchWriteAll(all, { send, sleep });

    expect(send.mock.calls.map(([c]) => c)).toEqual([all, [all[1], all[2]], [all[2]]]);
    expect(sleep).toHaveBeenCalledTimes(2);
    // backs off: the second pause is longer than the first
    expect(sleep.mock.calls[1]![0]).toBeGreaterThan(sleep.mock.calls[0]![0]);
  });

  it("gives up after a bounded number of attempts and throws, so SQS redelivers the batch", async () => {
    const all = items(2);
    const send = vi.fn(async (_chunk: Array<Record<string, unknown>>) => [all[0]!]);

    await expect(batchWriteAll(all, { send, sleep: vi.fn() })).rejects.toThrow(
      /1 item.*unprocessed/,
    );
    expect(send).toHaveBeenCalledTimes(BATCH_WRITE_MAX_ATTEMPTS);
  });

  it("does nothing for an empty list", async () => {
    const send = vi.fn(async () => []);
    await batchWriteAll([], { send, sleep: vi.fn() });
    expect(send).not.toHaveBeenCalled();
  });
});

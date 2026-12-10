import { describe, expect, it, vi } from "vitest";

import { type ArchiveStore, createArchiveLoader } from "../archive.js";

const KEY = "raw/sessions/2026-05-24/11291.jsonl";

function store(
  pages: string[][],
  body = "a\n\nb\n",
): ArchiveStore & {
  listKeys: ReturnType<typeof vi.fn>;
  getText: ReturnType<typeof vi.fn>;
} {
  return {
    listKeys: vi.fn(async (_prefix: string, token?: string) => {
      const page = token === undefined ? 0 : Number(token);
      const next = page + 1 < pages.length ? String(page + 1) : undefined;
      return { keys: pages[page] ?? [], next };
    }),
    getText: vi.fn(async () => body),
  };
}

describe("createArchiveLoader — one lookup per replay chain (spec 020)", () => {
  it("finds the dated key by listing, and returns the non-empty lines", async () => {
    const s = store([["raw/sessions/2026-05-23/11290.jsonl", KEY]]);
    const loaded = await createArchiveLoader(s).load("11291");
    expect(loaded).toEqual({ key: KEY, lines: ["a", "b"] });
    expect(s.listKeys).toHaveBeenCalledWith("raw/sessions/", undefined);
  });

  it("follows the listing's pages until the session shows up", async () => {
    const s = store([
      ["raw/sessions/2026-03-01/1.jsonl"],
      ["raw/sessions/2026-03-08/2.jsonl"],
      [KEY],
    ]);
    expect((await createArchiveLoader(s).load("11291"))?.key).toBe(KEY);
    expect(s.listKeys).toHaveBeenCalledTimes(3);
  });

  it("does not mistake another session's parts or a longer id for the archive", async () => {
    const s = store([
      ["raw/sessions/2026-05-24/11291/parts/x.jsonl", "raw/sessions/2026-05-24/911291.jsonl"],
    ]);
    expect(await createArchiveLoader(s).load("11291")).toBeNull();
    expect(s.getText).not.toHaveBeenCalled();
  });

  it("answers null for a session that is not archived", async () => {
    expect(await createArchiveLoader(store([[]])).load("11291")).toBeNull();
  });

  it("does not list again when the chain already knows the key", async () => {
    const s = store([[KEY]]);
    const loaded = await createArchiveLoader(s).load("11291", KEY);
    expect(loaded?.lines).toEqual(["a", "b"]);
    expect(s.listKeys).not.toHaveBeenCalled();
    expect(s.getText).toHaveBeenCalledWith(KEY);
  });

  it("keeps the last file for a warm container: the next chunk costs no S3 request", async () => {
    const s = store([[KEY]]);
    const loader = createArchiveLoader(s);
    const first = await loader.load("11291");
    const second = await loader.load("11291", first!.key);
    const third = await loader.load("11291"); // even without the key
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(s.listKeys).toHaveBeenCalledTimes(1);
    expect(s.getText).toHaveBeenCalledTimes(1);
  });

  it("holds one session at a time", async () => {
    const other = "raw/sessions/2026-06-07/11300.jsonl";
    const s = store([[KEY, other]]);
    const loader = createArchiveLoader(s);
    await loader.load("11291");
    await loader.load("11300");
    await loader.load("11291");
    expect(s.getText).toHaveBeenCalledTimes(3);
  });

  it("answers null when the known key has vanished", async () => {
    const s = store([[KEY]]);
    s.getText.mockResolvedValue(null);
    expect(await createArchiveLoader(s).load("11291", KEY)).toBeNull();
  });
});

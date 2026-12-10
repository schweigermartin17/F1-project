/**
 * Locates and loads a session's archive file for the replay (spec 020).
 *
 * The date is part of the key and the client only knows the session id, so the
 * file has to be found by listing `raw/sessions/`. That used to happen in every
 * continuation chunk, together with a fresh download. Now the first invocation
 * of a chain lists once and hands the key on, and the lines of the last file
 * stay in memory for as long as the container lives — a chain's invocations
 * follow each other directly, so they usually share one.
 *
 * Pure DI; index.ts wires S3.
 */

const ARCHIVE_PREFIX = "raw/sessions/";

export interface ArchiveStore {
  /** One page of keys under `prefix`; `next` continues the listing. */
  listKeys: (prefix: string, token?: string) => Promise<{ keys: string[]; next?: string }>;
  /** The object's text, or null if it does not exist. */
  getText: (key: string) => Promise<string | null>;
}

export interface LoadedArchive {
  key: string;
  lines: string[];
}

export interface ArchiveLoader {
  /** `knownKey` comes from an earlier invocation of the same chain and skips the listing. */
  load: (sessionId: string, knownKey?: string) => Promise<LoadedArchive | null>;
}

export function createArchiveLoader(store: ArchiveStore): ArchiveLoader {
  /** The archive is written once and never changed, so the copy cannot go stale. */
  let cached: (LoadedArchive & { sessionId: string }) | undefined;

  async function locate(sessionId: string): Promise<string | undefined> {
    const suffix = `/${sessionId}.jsonl`;
    let token: string | undefined;
    do {
      const page = await store.listKeys(ARCHIVE_PREFIX, token);
      const key = page.keys.find((k) => k.endsWith(suffix));
      if (key) return key;
      token = page.next;
    } while (token);
    return undefined;
  }

  return {
    load: async (sessionId, knownKey) => {
      if (cached && cached.sessionId === sessionId && (!knownKey || knownKey === cached.key)) {
        return { key: cached.key, lines: cached.lines };
      }
      const key = knownKey ?? (await locate(sessionId));
      if (!key) return null;
      const body = await store.getText(key);
      if (body === null) return null;
      const lines = body.split("\n").filter((l) => l.trim().length > 0);
      cached = { sessionId, key, lines };
      return { key, lines };
    },
  };
}

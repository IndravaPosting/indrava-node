// The opt-in read cache: GET operations only, one HTTP call for any number of parallel callers
// of the same URL (single-flight), ETag revalidation where the API sends one.

export type CacheRule = {
  /** How long an OK answer is served without asking again (default 0: ask, but share parallel calls and revalidate by ETag). */
  ttlMs?: number;
  /** How long a 4xx answer (404 ...) is remembered (default 0). */
  errorTtlMs?: number;
  /** After the ttl, how long an old answer may stand in when the API fails (5xx, network); default 0. */
  staleOnErrorMs?: number;
};
export type CacheOptions = CacheRule & {
  /** Most answers kept, the oldest dropped first (default 500). */
  max?: number;
  /** Per operation id (`"partners.list"`): a rule, or `false` to leave that operation uncached. */
  operations?: Record<string, CacheRule | false>;
};
export type Cache = {
  /** Forgets every answer, or those whose operation id starts with `prefix`. */
  clear(prefix?: string): void;
  /** @internal */
  get(
    id: string,
    key: string,
    run: (headers: Record<string, string>) => Promise<Response>,
  ): Promise<Response>;
};

type Entry = {
  at: number;
  ok: boolean;
  status: number;
  text: string;
  headers: [string, string][];
  etag?: string;
  id: string;
};

const rebuild = (e: Entry, url: string) => {
  const res = new Response(e.text, { status: e.status, headers: e.headers });
  Object.defineProperty(res, "url", { value: url });
  return res;
};

export function createCache(options: CacheOptions, now = Date.now): Cache {
  const entries = new Map<string, Entry>();
  const flights = new Map<string, Promise<Entry>>();
  const max = options.max ?? 500;
  return {
    clear: (prefix) => {
      for (const [k, e] of entries) if (!prefix || e.id.startsWith(prefix)) entries.delete(k);
    },
    async get(id, key, run) {
      const rule = options.operations?.[id];
      if (rule === false) return run({});
      const { ttlMs = 0, errorTtlMs = 0, staleOnErrorMs = 0 } = { ...options, ...rule };
      const old = entries.get(key);
      const age = old ? now() - old.at : 0;
      if (old && age < (old.ok ? ttlMs : errorTtlMs)) return rebuild(old, key);
      let flight = flights.get(key);
      if (!flight) {
        flight = (async () => {
          const res = await run(old?.etag ? { "if-none-match": old.etag } : {});
          if (res.status === 304 && old) {
            old.at = now();
            return old;
          }
          const e: Entry = {
            at: now(),
            id,
            ok: res.ok,
            status: res.status,
            text: await res.text(),
            headers: [...res.headers].filter(([k]) => k !== "content-length"),
            etag: res.headers.get("etag") ?? undefined,
          };
          // 5xx and 429 are never remembered: the next call asks again
          if (res.ok || (res.status < 500 && res.status !== 429)) {
            entries.delete(key);
            entries.set(key, e);
            if (entries.size > max) entries.delete(entries.keys().next().value as string);
          }
          return e;
        })().finally(() => flights.delete(key));
        flights.set(key, flight);
      }
      try {
        const e = await flight;
        if (e.status >= 500 && old?.ok && age < ttlMs + staleOnErrorMs) return rebuild(old, key);
        return rebuild(e, key);
      } catch (error) {
        if (old?.ok && age < ttlMs + staleOnErrorMs) return rebuild(old, key);
        throw error;
      }
    },
  };
}

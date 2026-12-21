import { expect, test, vi } from "vitest";
import { createCache } from "./cache.ts";

const ok = (body: unknown, etag?: string) =>
  new Response(JSON.stringify(body), { headers: etag ? { etag } : {} });

test("100 parallel reads make one call; ttl serves, then expiry revalidates by ETag", async () => {
  let t = 0;
  const cache = createCache({ ttlMs: 1000 }, () => t);
  const run = vi.fn(async (h: Record<string, string>) =>
    h["if-none-match"] === "W/1" ? new Response(null, { status: 304 }) : ok([1], "W/1"),
  );
  const all = await Promise.all(Array.from({ length: 100 }, () => cache.get("a", "/a", run)));
  expect(run).toHaveBeenCalledTimes(1);
  expect(await all[99]?.json()).toEqual([1]);
  await cache.get("a", "/a", run);
  expect(run).toHaveBeenCalledTimes(1);
  t = 2000;
  expect(await (await cache.get("a", "/a", run)).json()).toEqual([1]);
  expect(run).toHaveBeenCalledTimes(2);
});

test("stale on error, uncached operation and clear", async () => {
  let t = 0;
  const cache = createCache({ ttlMs: 10, staleOnErrorMs: 100, operations: { x: false } }, () => t);
  await cache.get("a", "/a", async () => ok({ v: 1 }));
  t = 50;
  const res = await cache.get("a", "/a", async () => new Response("boom", { status: 503 }));
  expect(await res.json()).toEqual({ v: 1 });
  const run = vi.fn(async () => ok(1));
  await cache.get("x", "/x", run);
  await cache.get("x", "/x", run);
  expect(run).toHaveBeenCalledTimes(2);
  cache.clear();
  const fresh = await cache.get("a", "/a", async () => ok({ v: 2 }));
  expect(await fresh.json()).toEqual({ v: 2 });
});

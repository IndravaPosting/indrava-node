import { expect, test, vi } from "vitest";
import { createClient } from "./index.ts";

const file = new Blob(["0123456789"]);

/** A stand-in for /media/uploads with 4-byte pieces; `drop` fails that many PATCHes after storing them. */
function server(drop = 0) {
  let stored = 0;
  const log: string[] = [];
  const handler = (async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname.replace("/media/uploads", "");
    const method = init.method ?? "GET";
    log.push(`${method} ${path}`);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (method === "POST" && path === "") return json({ id: "u1", chunkBytes: 4, direct: false });
    if (method === "GET" && path === "/u1") return json({ offset: stored });
    if (method === "GET" && path.startsWith("/u1/part")) return json({}, 404);
    if (method === "PATCH") {
      stored += (init.body as Blob).size;
      if (drop-- > 0) throw new TypeError("fetch failed");
      return json({ offset: stored });
    }
    if (path === "/u1/complete") return json({ id: "m1" });
    return json({}, 404);
  }) as typeof fetch;
  return { fetch: handler, log, stored: () => stored };
}
const client = (fetch: typeof globalThis.fetch) =>
  createClient({ token: "k", baseUrl: "https://api.test", fetch });

test("a dropped piece is not sent again: it goes on from the server's offset", async () => {
  vi.useFakeTimers();
  const s = server(1);
  const done = client(s.fetch).uploadFile(file, { name: "a.bin" });
  await vi.runAllTimersAsync();
  expect((await done).id).toBe("m1");
  vi.useRealTimers();
  expect(s.stored()).toBe(10);
  expect(s.log.filter((l) => l.startsWith("PATCH"))).toHaveLength(3);
});

test("a rerun with the remembered upload id continues it, and a gone one starts again", async () => {
  const s = server();
  let started = "";
  // the first run dies after one piece
  const dying = (async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH" && s.stored() >= 4) throw new Error("killed");
    return s.fetch(url, init);
  }) as typeof fetch;
  const ctl = new AbortController();
  await expect(
    client(dying).uploadFile(file, {
      onStarted: (id) => (started = id),
      onProgress: () => ctl.abort(new Error("killed")),
      signal: ctl.signal,
    }),
  ).rejects.toThrow();
  expect(started).toBe("u1");
  expect((await client(s.fetch).uploadFile(file, { resume: started })).id).toBe("m1");
  expect(s.log.filter((l) => l === "POST ")).toHaveLength(1);
  expect(s.stored()).toBe(10);
  // an id the server does not know: a new upload
  const fresh = server();
  expect((await client(fresh.fetch).uploadFile(file, { resume: "gone" })).id).toBe("m1");
  expect(fresh.log).toContain("POST ");
});

import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import {
  createClient,
  IndravaError,
  isIndravaError,
  OPERATIONS,
  type ResponseInfo,
  VERSION,
} from "./index.ts";
import { retrying } from "./retry.ts";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const make = (send: typeof fetch, extra = {}) =>
  createClient({ baseUrl: "https://x.test", token: "t", fetch: send, ...extra });

test("VERSION is the package's", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  expect(VERSION).toBe(pkg.version);
});

test("hooks hear each attempt without the query or body; the user agent and key are sent", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(json(503, { code: "BAD_GATEWAY" }))
    .mockResolvedValueOnce(json(200, { id: "p1" }, { "x-request-id": "r1" }));
  const seen: ResponseInfo[] = [];
  const asked: number[] = [];
  const c = make(send as never, {
    userAgent: "app/1",
    retry: { on: ["5xx"], backoff: 1, max: 2 },
    onRequest: (i: { attempt: number }) => asked.push(i.attempt),
    onResponse: (i: ResponseInfo) => seen.push(i),
  });
  // a GET is retried on a 503
  await c.posts.get({ id: "p1" }, { idempotencyKey: "k" });
  expect(asked).toEqual([1, 2]);
  expect(seen.map((i) => [i.status, i.attempt, i.requestId, i.error?.code])).toEqual([
    [503, 1, undefined, "BAD_GATEWAY"],
    [200, 2, "r1", undefined],
  ]);
  expect(seen[0]).toMatchObject({
    operationId: "posts.get",
    pathTemplate: "/posts/{id}",
    path: "/posts/p1",
  });
  const headers = send.mock.calls[0]?.[1].headers;
  expect(headers["user-agent"]).toBe(`indrava-sdk-js/${VERSION} app/1`);
  expect(headers["idempotency-key"]).toBe("k");
});

test("a write is not retried on a 5xx without a key, a read is, and retry:false stops it", async () => {
  const send = vi.fn(async () => json(500, {}));
  const c = make(send as never, { retry: { on: ["5xx"], backoff: 1, max: 2 } });
  await expect(c.posts.save({} as never)).rejects.toBeInstanceOf(IndravaError);
  expect(send).toHaveBeenCalledTimes(1);
  send.mockClear();
  await expect(c.posts.get({ id: "a" })).rejects.toBeInstanceOf(IndravaError);
  expect(send).toHaveBeenCalledTimes(3);
  send.mockClear();
  await expect(c.posts.get({ id: "a" }, { retry: false })).rejects.toBeInstanceOf(IndravaError);
  expect(send).toHaveBeenCalledTimes(1);
});

test("a network error is retried only when asked, and only when safe", async () => {
  const down = vi.fn(async () => {
    throw new TypeError("fetch failed");
  });
  const sleep = async () => {};
  await expect(retrying(down, true, undefined, sleep)).rejects.toThrow("fetch failed");
  expect(down).toHaveBeenCalledTimes(1);
  down.mockClear();
  await expect(
    retrying(down, true, undefined, sleep, { on: ["network"], max: 2 }),
  ).rejects.toThrow();
  expect(down).toHaveBeenCalledTimes(3);
  down.mockClear();
  await expect(retrying(down, false, undefined, sleep, { on: ["network"] })).rejects.toThrow();
  expect(down).toHaveBeenCalledTimes(1);
});

test("a call that outlasts the timeout is a TIMEOUT error with status 0", async () => {
  const slow = ((_: unknown, init: RequestInit) =>
    new Promise((_, reject) =>
      init.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      ),
    )) as never;
  const c = make(slow, { timeout: 20 });
  const e = await c.posts.get({ id: "a" }).catch((x) => x);
  expect(isIndravaError(e, "TIMEOUT")).toBe(true);
  expect(e.status).toBe(0);
});

test("errors carry the reason and the missing scope; isIndravaError narrows by code or reason", async () => {
  const c = make((async () =>
    json(403, {
      code: "FORBIDDEN",
      message: "Missing scope posts:write",
      data: {
        required: "posts:write",
        scopeRequest: { pending: true },
        reason: { code: "missing_scope", params: { scope: "posts:write" } },
      },
    })) as never);
  const r = await c.safe.posts.get({ id: "a" });
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.error.scope).toEqual({ required: "posts:write", scopeRequest: { pending: true } });
  expect(r.error.reason?.code).toBe("missing_scope");
  expect(isIndravaError(r.error, "FORBIDDEN")).toBe(true);
  expect(isIndravaError(r.error, "missing_scope")).toBe(true);
  expect(isIndravaError(r.error, "NOT_FOUND")).toBe(false);
  expect(isIndravaError(new Error("x"))).toBe(false);
});

test("safe returns the data, and a dropped connection as a NETWORK error", async () => {
  const ok = await make((async () => json(200, { id: "a" })) as never).safe.posts.get({ id: "a" });
  expect(ok).toEqual({ ok: true, data: { id: "a" } });
  const bad = await make((async () => {
    throw new TypeError("fetch failed");
  }) as never).safe.posts.get({ id: "a" });
  expect(bad.ok === false && bad.error.code).toBe("NETWORK");
});

test("pages walks an offset list and unwraps a wrapped one", async () => {
  expect(OPERATIONS["links.list"].paged).toBe("offset");
  const urls: string[] = [];
  const send = vi.fn(async (url: string) => {
    urls.push(url);
    const offset = Number(new URL(url).searchParams.get("offset"));
    return json(200, offset === 0 ? [{ id: "a" }, { id: "b" }] : [{ id: "c" }]);
  });
  const ids: string[] = [];
  for await (const l of make(send as never).pages("links.list", { limit: 2 })) ids.push(l.id);
  expect(ids).toEqual(["a", "b", "c"]);
  expect(urls[1]).toContain("offset=2");
  const wrapped = make((async () => json(200, { rows: [{ id: "r" }] })) as never);
  const rows: string[] = [];
  for await (const r of wrapped.pages("bio.signups", { id: "p1", limit: 5 }))
    rows.push((r as { id: string }).id);
  expect(rows).toEqual(["r"]);
});

test("request with only option keys as the third argument is options, not a body", async () => {
  const never = ((_: unknown, init: RequestInit) =>
    new Promise((_, reject) =>
      init.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      ),
    )) as never;
  const e = await make(never)
    .request("GET", "/me", { timeout: 300 })
    .catch((x: unknown) => x);
  expect(isIndravaError(e, "TIMEOUT")).toBe(true);
});

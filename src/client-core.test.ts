import { afterEach, expect, test, vi } from "vitest";
import { createClient, isNotFound, type ResponseInfo, unwrapOr } from "./index.ts";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
afterEach(() => vi.unstubAllGlobals());

test("fetch is looked up at call time", async () => {
  const c = createClient({ baseUrl: "https://x.test", token: "t" });
  const stub = vi.fn(async () => json(200, { id: "me" }));
  vi.stubGlobal("fetch", stub);
  await c.request("GET", "/me");
  expect(stub).toHaveBeenCalledOnce();
});

test("baseUrl may end in /api/v1", async () => {
  const stub = vi.fn(async () => json(200, {}));
  const c = createClient({ baseUrl: "https://api.indrava.net/api/v1/", token: "t", fetch: stub });
  await c.request("GET", "/me");
  expect((stub.mock.calls[0] as unknown[])[0]).toBe("https://api.indrava.net/api/v1/me");
});

test("parallel calls each hear their own context, operationId and one final", async () => {
  const seen: ResponseInfo[] = [];
  const c = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: (async () => json(200, {}, { "x-request-id": "r" })) as never,
    onResponse: (i) => seen.push(i),
  });
  await Promise.all([
    c.posts.get({ id: "a" }, { context: { n: 1 } }),
    c.request("GET", "/posts/b", { context: { n: 2 } }),
  ]);
  expect(seen.map((i) => [(i.context as { n: number }).n, i.operationId, i.final]).sort()).toEqual([
    [1, "posts.get", true],
    [2, "posts.get", true],
  ]);
});

test("a retried call reports final once, with the attempts", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(json(429, {}, { "retry-after": "0" }))
    .mockResolvedValueOnce(json(200, {}));
  const seen: ResponseInfo[] = [];
  const c = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: send as never,
    onResponse: (i) => seen.push(i),
  });
  vi.useFakeTimers();
  const p = c.posts.get({ id: "a" });
  await vi.runAllTimersAsync();
  await p;
  vi.useRealTimers();
  expect(seen.map((i) => [i.attempt, i.attempts, i.final])).toEqual([
    [1, 1, false],
    [2, 2, true],
  ]);
});

test("raw.call answers the envelope; errors carry the same facts", async () => {
  const c = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: (async () => json(200, { id: "p" }, { "x-request-id": "rq" })) as never,
  });
  const r = await c.raw.call("posts.get", { id: "p" });
  expect(r).toMatchObject({ data: { id: "p" }, status: 200, requestId: "rq", attempts: 1 });
  const bad = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: (async () => json(404, { code: "NOT_FOUND" }, { "x-request-id": "r2" })) as never,
  });
  const e = await bad.posts.get({ id: "p" }).catch((x) => x);
  expect([e.requestId, e.attempts, e.method, e.pathTemplate]).toEqual([
    "r2",
    1,
    "GET",
    "/posts/{id}",
  ]);
  expect(isNotFound(e)).toBe(true);
  const safe = await bad.safe.posts.get({ id: "p" });
  expect(unwrapOr(safe, "none")).toBe("none");
});

test("request takes query and options; the positional body still works", async () => {
  const stub = vi.fn(async () => json(200, {}));
  const c = createClient({ baseUrl: "https://x.test", token: "t", fetch: stub });
  await c.request("GET", "/posts", { query: { status: ["a", "b"], limit: 5, gone: undefined } });
  expect((stub.mock.calls[0] as unknown[])[0]).toBe(
    "https://x.test/api/v1/posts?status=a&status=b&limit=5",
  );
  await c.request("POST", "/posts/validate", { text: "hi" });
  await c.request("POST", "/posts/validate", { headers: 1 });
  await c.request({ method: "GET", path: "/posts", query: { limit: 2 }, timeout: 5000 });
  expect(((stub.mock.calls[2] as unknown[])[1] as { body: string }).body).toBe('{"headers":1}');
  expect((stub.mock.calls[3] as unknown[])[0]).toBe("https://x.test/api/v1/posts?limit=2");
  expect(((stub.mock.calls[1] as unknown[])[1] as { body: string }).body).toBe('{"text":"hi"}');
});

test("timeout aborts the fetch and throws TIMEOUT with status 0", async () => {
  vi.useFakeTimers();
  let aborted = false;
  const hang = (_: unknown, init: RequestInit) =>
    new Promise<Response>((_, reject) =>
      init.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("aborted", "AbortError"));
      }),
    );
  const c = createClient({ baseUrl: "https://x.test", token: "t", fetch: hang as never });
  const p = c.safe.posts.get({ id: "a" }, { timeout: 2000 });
  await vi.advanceTimersByTimeAsync(2000);
  const r = await p;
  vi.useRealTimers();
  expect(aborted).toBe(true);
  expect(r).toMatchObject({ ok: false, error: { code: "TIMEOUT", status: 0 } });
});

test("retry false never retries; retry.max wins over maxRetries", async () => {
  const send = vi.fn(async () => json(429, {}, { "retry-after": "0" }));
  const never = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: send as never,
    retry: false,
  });
  await never.posts.get({ id: "a" }).catch(() => {});
  expect(send).toHaveBeenCalledTimes(1);
  send.mockClear();
  vi.useFakeTimers();
  const c = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: send as never,
    maxRetries: 4,
    retry: { max: 1 },
  });
  const p = c.posts.get({ id: "a" }).catch(() => {});
  await vi.runAllTimersAsync();
  await p;
  vi.useRealTimers();
  expect(send).toHaveBeenCalledTimes(2);
});

test("safe names an abort ABORTED and bad input INPUT", async () => {
  const ac = new AbortController();
  ac.abort();
  const c = createClient({
    baseUrl: "https://x.test",
    token: "t",
    fetch: (async (_: unknown, init: RequestInit) => {
      init.signal?.throwIfAborted();
      return json(200, {});
    }) as never,
  });
  expect(await c.safe.posts.get({ id: "a" }, { signal: ac.signal })).toMatchObject({
    error: { code: "ABORTED", status: 0 },
  });
  const none = createClient({
    baseUrl: "https://x.test",
    fetch: (async () => json(200, {})) as never,
  });
  vi.stubEnv("INDRAVA_API_KEY", "");
  expect(await none.safe.posts.get({ id: "a" })).toMatchObject({
    error: { code: "INPUT", status: 0 },
  });
  vi.unstubAllEnvs();
});

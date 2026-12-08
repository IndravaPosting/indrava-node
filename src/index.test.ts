import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { generate, typeOf } from "../scripts/generate.ts";
import { buildRequest, createClient, IndravaError } from "./index.ts";

test("operations.ts is what the OpenAPI document generates", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  // stale? run: npm run generate
  expect(read("./operations.ts")).toBe(generate(JSON.parse(read("../openapi.json"))));
});

test("a schema becomes a type, and what it cannot say becomes unknown", () => {
  expect(
    typeOf({
      type: "object",
      properties: {
        id: { type: "string" },
        "a-b": { anyOf: [{ type: "number" }, { type: "null" }] },
        tags: { type: "array", items: { enum: ["x", "y"] } },
      },
      required: ["id"],
    }),
  ).toBe('{ id: string; "a-b"?: number | null; tags?: ("x" | "y")[] }');
  expect(typeOf({ anyOf: [{}, { not: {} }] })).toBe("unknown");
  expect(typeOf({ type: "object", additionalProperties: { type: "string" } })).toBe(
    "{ [key: string]: string }",
  );
});

test("an input is split over the path, the query string and the body", () => {
  expect(buildRequest("posts.get", { id: "a/b" })).toEqual({ method: "GET", path: "/posts/a%2Fb" });
  expect(
    buildRequest("posts.list", { status: ["draft", "failed"], limit: 5, cursor: undefined }),
  ).toEqual({ method: "GET", path: "/posts?status%5B%5D=draft&status%5B%5D=failed&limit=5" });
  expect(buildRequest("media.remove", { id: "m1", force: true })).toEqual({
    method: "DELETE",
    path: "/media/m1",
    body: '{"force":true}',
  });
  expect(() => buildRequest("posts.get", {})).toThrow("posts.get needs id");
});

test("the client calls with the bearer, pages by cursor, and throws what the API said", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const client = createClient({ token: () => "ak_1", baseUrl: "https://api.test/", maxRetries: 0, fetch });

  fetch.mockResolvedValueOnce(Response.json({ id: "p1" }));
  expect(
    await client.posts.save(
      { parts: [{ text: "hi" }], targets: [], action: "draft" },
      { headers: { "idempotency-key": "k1" } },
    ),
  ).toEqual({ id: "p1" });
  const [url, init] = fetch.mock.calls[0] ?? [];
  expect(url).toBe("https://api.test/api/v1/posts");
  expect(init).toMatchObject({
    method: "POST",
    headers: {
      authorization: "Bearer ak_1",
      "content-type": "application/json",
      "idempotency-key": "k1",
    },
  });

  fetch
    .mockResolvedValueOnce(Response.json([{ id: "a" }, { id: "b" }]))
    .mockResolvedValueOnce(Response.json([{ id: "c" }]));
  const ids: string[] = [];
  for await (const post of client.pages("posts.list", { limit: 2 })) ids.push(post.id);
  expect(ids).toEqual(["a", "b", "c"]);
  expect(fetch.mock.calls[2]?.[0]).toBe("https://api.test/api/v1/posts?limit=2&cursor=b");

  fetch.mockResolvedValueOnce(
    Response.json(
      { code: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" },
      { status: 429, headers: { "retry-after": "12" } },
    ),
  );
  const error = await client.tags.list().catch((e) => e);
  expect(error).toBeInstanceOf(IndravaError);
  expect(error).toMatchObject({ status: 429, code: "TOO_MANY_REQUESTS", retryAfter: 12 });

  fetch.mockResolvedValueOnce(Response.json({ id: "m1" }, { status: 201 }));
  await client.upload(new Blob(["x"]), { name: "a.png", clientId: "c 1" });
  const [uploadUrl, upload] = fetch.mock.calls.at(-1) ?? [];
  expect(uploadUrl).toBe("https://api.test/media/upload?clientId=c%201");
  expect(upload?.body).toBeInstanceOf(FormData);
});

test("a 429 is retried after its Retry-After, then the answer is returned", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const client = createClient({ token: "k", baseUrl: "https://api.test", fetch });
  fetch
    .mockResolvedValueOnce(
      Response.json({ message: "slow down" }, { status: 429, headers: { "retry-after": "0" } }),
    )
    .mockResolvedValueOnce(Response.json([]));
  expect(await client.channels.list()).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(2);
  fetch.mockClear();
  fetch.mockResolvedValue(
    Response.json({ message: "no" }, { status: 429, headers: { "retry-after": "0" } }),
  );
  await expect(client.channels.list()).rejects.toMatchObject({ status: 429 });
  expect(fetch).toHaveBeenCalledTimes(3); // the call and two retries
});

test("the key and the base URL come from the environment by default", async () => {
  vi.stubEnv("INDRAVA_API_KEY", "env_key");
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({}));
  await createClient({ fetch }).info.me();
  expect(fetch.mock.calls[0]?.[0]).toBe("https://api.indrava.net/api/v1/me");
  expect(fetch.mock.calls[0]?.[1]?.headers).toMatchObject({ authorization: "Bearer env_key" });
  vi.stubEnv("INDRAVA_API_KEY", "");
  expect(() => createClient({ fetch })).toThrow("INDRAVA_API_KEY");
  vi.unstubAllEnvs();
});

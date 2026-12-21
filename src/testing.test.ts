import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import { example } from "./fixtures-generate.ts";
import { createMockClient, FIXTURES, signCodeProviderRequest, signWebhook } from "./testing.ts";

test("signWebhook is the Standard Webhooks signature the receivers check", async () => {
  const secret = `whsec_${Buffer.from("k".repeat(24)).toString("base64")}`;
  const h = await signWebhook(secret, '{"a":1}', { id: "msg_1", now: 1_700_000_000_999 });
  const want = createHmac("sha256", Buffer.from("k".repeat(24)))
    .update('msg_1.1700000000.{"a":1}')
    .digest("base64");
  expect(h).toEqual({
    "webhook-id": "msg_1",
    "webhook-timestamp": "1700000000",
    "webhook-signature": `v1,${want}`,
  });
});

test("signCodeProviderRequest is t=<unix>,v1=hmac of t.body, one v1 per secret", async () => {
  const hex = (s: string) => createHmac("sha256", s).update('1700000000.{"a":1}').digest("hex");
  expect(await signCodeProviderRequest(["s", "old"], '{"a":1}', 1_700_000_000_999)).toBe(
    `t=1700000000,v1=${hex("s")},v1=${hex("old")}`,
  );
});

test("the mock answers from handlers, logs calls and names what it lacks", async () => {
  const client = createMockClient({
    "posts.get": (input) => ({ ...FIXTURES["posts.get"], id: input.id }),
    "posts.list": FIXTURES["posts.list"],
  });
  expect((await client.posts.get({ id: "p1" })).id).toBe("p1");
  expect((await client.call("posts.list")).length).toBe(1);
  expect((await client.request<{ id: string }>("GET", "/posts/p2")).id).toBe("p2");
  expect(client.calls.map((c) => c.id)).toEqual(["posts.get", "posts.list", "posts.get"]);
  await expect(client.media.list()).rejects.toThrow('no handler for "media.list"');
  await expect(client.upload(new Blob(["x"]))).rejects.toThrow("not mocked");
});

test("example fills required fields and takes the first non-null alternative", () => {
  expect(
    example({
      type: "object",
      required: ["a", "b", "c"],
      properties: {
        a: { type: "array", items: { type: "integer" } },
        b: { anyOf: [{ type: "null" }, { type: "string", enum: ["x", "y"] }] },
        c: { type: "string", format: "date-time" },
        d: { type: "string" },
      },
    }),
  ).toEqual({ a: [1], b: "x", c: "2027-01-04T09:00:00.000Z" });
});

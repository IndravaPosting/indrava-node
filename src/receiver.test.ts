import { expect, test } from "vitest";
import { signCodeProviderBody } from "./code-provider.ts";
import { createReceiver } from "./receiver.ts";
import { signWebhook } from "./sign.ts";

const old = `whsec_${btoa("old-secret-old-secret-0000")}`;
const fresh = `whsec_${btoa("new-secret-new-secret-1111")}`;

test("webhook: rotated secret verifies, handler runs, replay refused", async () => {
  const seen: unknown[] = [];
  const recv = createReceiver({
    webhookSecret: [fresh, old],
    webhooks: { "code.redeemed": (d) => seen.push(d) },
  });
  const body = JSON.stringify({
    id: "e1",
    type: "code.redeemed",
    timestamp: "",
    organization_id: "o",
    data: { code: "A" },
  });
  const headers = await signWebhook(old, body, { id: "msg_1" });
  expect((await recv(body, headers)).status).toBe(200);
  expect(seen).toHaveLength(1);
  expect((await recv(body, headers)).status).toBe(409);
  expect(
    (await recv(body, await signWebhook("whsec_" + btoa("zzzzzzzzzzzzzzzzzzzz"), body))).status,
  ).toBe(401);
});

test("code provider: ping answered once, same signature refused", async () => {
  const recv = createReceiver({
    codeProviderSecret: "s",
    codeProvider: { mint: () => ({ code: "A" }) },
  });
  const body = '{"action":"ping","idempotencyKey":"k","audience":"test","run":{}}';
  const headers = { "x-indrava-signature": signCodeProviderBody("s", body) };
  expect((await recv(body, headers)).status).toBe(200);
  expect((await recv(body, headers)).status).toBe(409);
});

test("a shared replay store decides, and forgets after a failed handler", async () => {
  const keys = new Set<string>();
  const store = {
    seen: (k: string) => (keys.has(k) ? true : (keys.add(k), false)),
    forget: (k: string) => keys.delete(k),
  };
  let fail = true;
  const recv = createReceiver({
    webhookSecret: fresh,
    replayStore: store,
    webhooks: {
      "code.redeemed": () => {
        if (fail) throw new Error("x");
      },
    },
  });
  const body = JSON.stringify({
    id: "e",
    type: "code.redeemed",
    timestamp: "",
    organization_id: "o",
    data: {},
  });
  const headers = await signWebhook(fresh, body, { id: "msg_2" });
  expect((await recv(body, headers)).status).toBe(500);
  fail = false;
  expect((await recv(body, headers)).status).toBe(200);
  expect((await recv(body, headers)).status).toBe(409);
});

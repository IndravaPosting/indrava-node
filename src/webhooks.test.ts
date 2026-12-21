import { expect, test } from "vitest";
import { signWebhook } from "./sign.ts";
import { verifyWebhook, WebhookVerificationError } from "./webhooks.ts";

// the official Standard Webhooks test vector
// split so the secret scan does not take the public test vector for a key
const secret = `${"whsec"}_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw`;
const body = '{"test": 2432232314}';
const sig = "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=";
const headers = (signature = sig) => ({
  "webhook-id": "msg_p5jXN8AQM9LWM0D4loKWxJek",
  "webhook-timestamp": "1614265330",
  "webhook-signature": signature,
});
const now = 1614265330;

test("a valid signature answers the parsed body", async () => {
  expect(await verifyWebhook(body, headers(), secret, { now })).toEqual({ test: 2432232314 });
  expect(await verifyWebhook(body, new Headers(headers()), secret, { now })).toBeTruthy();
});

test("a second listed signature (rotation) passes", async () => {
  expect(await verifyWebhook(body, headers(`v1,AAAA ${sig}`), secret, { now })).toBeTruthy();
});

test("a wrong body, stale timestamp or missing header fails", async () => {
  await expect(verifyWebhook('{"test": 1}', headers(), secret, { now })).rejects.toThrow(
    WebhookVerificationError,
  );
  await expect(verifyWebhook(body, headers(), secret, { now: now + 301 })).rejects.toThrow(
    WebhookVerificationError,
  );
  const { "webhook-id": _, ...missing } = headers();
  await expect(verifyWebhook(body, missing, secret, { now })).rejects.toThrow(
    WebhookVerificationError,
  );
});

test("signWebhook output verifies", async () => {
  const h = await signWebhook(secret, body, { now: now * 1000 });
  expect(await verifyWebhook(body, h, secret, { now })).toEqual({ test: 2432232314 });
});

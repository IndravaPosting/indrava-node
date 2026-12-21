import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import {
  CodeProviderError,
  codeProviderHandler,
  parseCodeProviderRequest,
  signCodeProviderBody,
  verifyCodeProviderSignature,
} from "./code-provider.ts";

const now = 1_800_000_000_000;
const body = '{"action":"ping","idempotencyKey":"k","audience":"test","run":{}}';

test("signing matches node's HMAC and verifies", () => {
  const h = signCodeProviderBody("s3cret", body, now);
  const v1 = createHmac("sha256", "s3cret").update(`1800000000.${body}`).digest("hex");
  expect(h).toBe(`t=1800000000,v1=${v1}`);
  expect(
    verifyCodeProviderSignature(body, { "X-Indrava-Signature": h }, "s3cret", { now }),
  ).toEqual({ ok: true });
});

test("rotation: either secret passes; failures say why", () => {
  const two = signCodeProviderBody(["new", "old"], body, now);
  expect(verifyCodeProviderSignature(body, { "x-indrava-signature": two }, "old", { now }).ok).toBe(
    true,
  );
  const h = { "x-indrava-signature": signCodeProviderBody("a", body, now) };
  expect(verifyCodeProviderSignature(body, {}, "a", { now })).toEqual({
    ok: false,
    reason: "missing_header",
  });
  expect(
    verifyCodeProviderSignature(body, { "x-indrava-signature": "junk" }, "a", { now }),
  ).toEqual({ ok: false, reason: "bad_header" });
  expect(verifyCodeProviderSignature(body, h, "a", { now: now + 301_000 })).toEqual({
    ok: false,
    reason: "stale",
  });
  expect(verifyCodeProviderSignature(`${body} `, h, "a", { now })).toEqual({
    ok: false,
    reason: "mismatch",
  });
});

test("parse rejects a mint without a suggested code", () => {
  expect(() => parseCodeProviderRequest({ action: "mint", idempotencyKey: "k", code: {} })).toThrow(
    "suggested",
  );
  expect(() => parseCodeProviderRequest({ action: "nope" })).toThrow("Unknown action");
});

test("the handler verifies, dispatches and turns a thrown refusal into an error body", async () => {
  const run = codeProviderHandler(
    {
      mint: (r) => {
        if (r.code.suggested === "TAKEN") throw new CodeProviderError("code_taken", "exists");
        return { code: r.code.suggested };
      },
    },
    { secret: "s", now },
  );
  const call = (b: string, sig = signCodeProviderBody("s", b, now)) =>
    run(
      new Request("https://x.test", {
        method: "POST",
        body: b,
        headers: { "x-indrava-signature": sig },
      }),
    );
  const mint = (s: string) =>
    JSON.stringify({
      action: "mint",
      idempotencyKey: "k",
      audience: "live",
      run: {},
      code: { suggested: s },
    });
  expect(await (await call(mint("A1"))).json()).toEqual({ code: "A1" });
  expect(await (await call(mint("TAKEN"))).json()).toEqual({
    error: { code: "code_taken", message: "exists", retryable: false },
  });
  expect((await call(mint("A1"), "t=1,v1=00")).status).toBe(401);
  expect(await (await call(body)).json()).toEqual({ status: "ok" });
});

test("bytes, a bare header and a rotation list verify", () => {
  const h = signCodeProviderBody("new", body, now);
  expect(verifyCodeProviderSignature(Buffer.from(body), h, ["new", "old"], { now })).toEqual({
    ok: true,
  });
});

test("a zero-padded t is hashed as sent", () => {
  const v1 = createHmac("sha256", "s3cret").update(`01800000000.${body}`).digest("hex");
  expect(verifyCodeProviderSignature(body, `t=01800000000,v1=${v1}`, "s3cret", { now })).toEqual({
    ok: true,
  });
});

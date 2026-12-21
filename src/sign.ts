import { signCodeProviderBody } from "./code-provider.ts";

// Signing, for tests and local receivers (re-exported by @indrava/testing). Web Crypto only: no node:crypto.
const hmac = async (key: Uint8Array | string, text: string) => {
  const raw = typeof key === "string" ? new TextEncoder().encode(key) : key;
  const k = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(raw),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
};

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/**
 * The headers of a workspace webhook delivery (Standard Webhooks): `webhook-id`,
 * `webhook-timestamp` (seconds) and `webhook-signature` = `v1,<base64 HMAC-SHA256 of
 * "<id>.<timestamp>.<body>">`, keyed with the base64-decoded part of the `whsec_…` secret.
 * `secrets` may list several (a rotation): one `v1,…` entry each.
 */
export async function signWebhook(
  secrets: string | string[],
  body: string,
  options: { id?: string; now?: number | Date } = {},
): Promise<Record<"webhook-id" | "webhook-timestamp" | "webhook-signature", string>> {
  const id = options.id ?? `msg_${crypto.randomUUID()}`;
  const t = Math.floor(Number(options.now ?? Date.now()) / 1000);
  const parts = await Promise.all(
    [secrets].flat().map(async (secret) => {
      const key = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0));
      return `v1,${base64(await hmac(key, `${id}.${t}.${body}`))}`;
    }),
  );
  return { "webhook-id": id, "webhook-timestamp": String(t), "webhook-signature": parts.join(" ") };
}

/** The `x-indrava-signature` of a request to your code provider: one signer, `signCodeProviderBody`. */
export async function signCodeProviderRequest(
  secrets: string | string[],
  body: string,
  now: number | Date = Date.now(),
): Promise<string> {
  return signCodeProviderBody(secrets, body, now);
}

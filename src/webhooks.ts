import type { WebhookEvent, WebhookEventMap, WebhookEventType } from "./webhook-events.ts";

export type WebhookHeaders = Headers | Record<string, string | string[] | undefined>;
export type VerifyOptions = {
  /** Seconds the `webhook-timestamp` may differ from now (default 300). */
  tolerance?: number;
  /** Unix seconds now; for tests. */
  now?: number;
};

/** The signature, timestamp or a header is wrong or missing: do not trust the body. */
export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

const base64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/**
 * Checks a webhook's Standard Webhooks signature (`webhook-id`, `webhook-timestamp`,
 * `webhook-signature`) against your endpoint's `whsec_…` secret and answers the parsed event.
 * `rawBody` must be the exact bytes received, before any JSON parsing. Throws
 * `WebhookVerificationError` when it does not check out.
 */
export async function verifyWebhook(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string,
  options: VerifyOptions = {},
): Promise<WebhookEvent> {
  const header = (name: string) => {
    const value =
      headers instanceof Headers
        ? headers.get(name)
        : (headers[name] ?? headers[name.toLowerCase()]);
    return Array.isArray(value) ? value[0] : (value ?? undefined);
  };
  const id = header("webhook-id");
  const timestamp = header("webhook-timestamp");
  const signatures = header("webhook-signature");
  if (!id || !timestamp || !signatures)
    throw new WebhookVerificationError("Missing webhook headers");
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!/^\d+$/.test(timestamp) || Math.abs(now - Number(timestamp)) > (options.tolerance ?? 300))
    throw new WebhookVerificationError("Webhook timestamp is too old or too new");
  const body = typeof rawBody === "string" ? new TextEncoder().encode(rawBody) : rawBody;
  const prefix = new TextEncoder().encode(`${id}.${timestamp}.`);
  const signed = new Uint8Array(prefix.length + body.length);
  signed.set(prefix);
  signed.set(body, prefix.length);
  const key = await crypto.subtle.importKey(
    "raw",
    base64(secret.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  // several signatures during a secret rotation; HMAC verify compares in constant time
  for (const entry of signatures.split(" ")) {
    const [version, signature] = entry.split(",");
    if (version !== "v1" || !signature) continue;
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = base64(signature);
    } catch {
      continue;
    }
    if (await crypto.subtle.verify("HMAC", key, bytes, signed))
      return JSON.parse(new TextDecoder().decode(body)) as WebhookEvent;
  }
  throw new WebhookVerificationError("No matching webhook signature");
}

type Handlers<C> = {
  [T in WebhookEventType]?: (
    data: WebhookEventMap[T],
    event: Extract<WebhookEvent, { type: T }>,
    client: C,
  ) => unknown;
};

/**
 * Routes a verified event to the handler of its type: `onWebhook(client, { "code.redeemed": (data) => ... })`
 * (the client is optional and handed to every handler). Answers true when a handler ran; an
 * event type without a handler is ignored (false). A handler's throw reaches the caller.
 */
export function onWebhook<C = undefined>(
  client: C | undefined,
  handlers: Handlers<C>,
): (event: WebhookEvent) => Promise<boolean>;
export function onWebhook(handlers: Handlers<undefined>): (event: WebhookEvent) => Promise<boolean>;
export function onWebhook(a: unknown, b?: unknown) {
  const [client, handlers] = (b ? [a, b] : [undefined, a]) as [
    unknown,
    Record<string, (...x: unknown[]) => unknown>,
  ];
  return async (event: WebhookEvent) => {
    const run = handlers[event.type];
    if (!run) return false;
    await run(event.data, event, client);
    return true;
  };
}

/** Shared replay memory (several servers): `seen` records the key atomically and answers true if it was already there, e.g. Redis `SET key 1 NX EX ttl` returning null. */
export type ReplayStore = {
  seen(key: string, ttlSeconds: number): Promise<boolean> | boolean;
  /** Called when the handler failed, so the sender's retry is not taken for a replay. */
  forget?(key: string): unknown;
};

/**
 * Replay memory: `seen(key)` is true when the key came before and records it otherwise (atomic). In memory
 * by default (this process only, `ttlMs` 24 h, `max` 10 000 keys); give `store` to share it between servers.
 */
export function createDedupe(
  options: { ttlMs?: number; max?: number; now?: () => number; store?: ReplayStore } = {},
) {
  const { ttlMs = 86_400_000, max = 10_000, now = Date.now, store } = options;
  const keys = new Map<string, number>();
  return {
    seen(key: string): Promise<boolean> | boolean {
      if (store) return store.seen(key, Math.ceil(ttlMs / 1000));
      const hit = (keys.get(key) ?? 0) > now();
      if (!hit) {
        keys.delete(key);
        keys.set(key, now() + ttlMs);
        for (const [k, until] of keys) {
          if (keys.size <= max && until > now()) break;
          keys.delete(k);
        }
      }
      return hit;
    },
    forget: (key: string) => (store ? store.forget?.(key) : keys.delete(key)),
  };
}

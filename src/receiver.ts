// The framework-free receiver behind @indrava/fastify, /express, /hono and toNodeHandler: raw bytes and
// headers in, { status, body, headers } out. Verify (one or several secrets), refuse a replay, dispatch.
import {
  type CodeProviderHandlers,
  codeProviderHandler,
  verifyCodeProviderSignature,
} from "./code-provider.ts";
import type { WebhookEvent, WebhookEventMap, WebhookEventType } from "./webhook-events.ts";
import {
  createDedupe,
  onWebhook,
  type ReplayStore,
  verifyWebhook,
  type WebhookHeaders,
  WebhookVerificationError,
} from "./webhooks.ts";

export type ReceiverOptions = {
  /** Your endpoint's `whsec_…` secret, or a list while you rotate it. Needed to receive webhooks. */
  webhookSecret?: string | string[];
  /** Handlers by event type (see `onWebhook`). An event without one is answered 200 and ignored. */
  webhooks?: {
    [T in WebhookEventType]?: (
      data: WebhookEventMap[T],
      event: Extract<WebhookEvent, { type: T }>,
    ) => unknown;
  };
  /** The code provider's secret(s). Needed to receive code provider calls. */
  codeProviderSecret?: string | string[];
  codeProvider?: CodeProviderHandlers;
  /** Seconds a timestamp may differ from now (default 300). */
  tolerance?: number;
  /** Replay memory shared between servers (Redis `SET NX EX`); in memory, per process, when left out. */
  replayStore?: ReplayStore;
};

export type ReceiverResult = { status: number; body: string; headers: Record<string, string> };

const JSON_HEADERS = { "content-type": "application/json" };
const reply = (status: number, body: unknown): ReceiverResult => ({
  status,
  body: JSON.stringify(body),
  headers: JSON_HEADERS,
});

/** (raw body, headers) -> { status, body, headers }. 401 bad signature, 409 replay, 404 nothing configured for it, 500 a handler failed (the sender retries). */
export function createReceiver(options: ReceiverOptions) {
  const dedupe = createDedupe({ store: options.replayStore });
  const provider = options.codeProvider && codeProviderHandler(options.codeProvider);
  const dispatch = onWebhook((options.webhooks ?? {}) as Parameters<typeof onWebhook>[0]);
  return async (raw: string | Uint8Array, headers: WebhookHeaders): Promise<ReceiverResult> => {
    const get = (name: string) => {
      const v = headers instanceof Headers ? headers.get(name) : headers[name];
      return (Array.isArray(v) ? v[0] : v) ?? undefined;
    };
    const signature = get("x-indrava-signature");
    if (signature) {
      if (!provider || !options.codeProviderSecret)
        return reply(404, { error: { code: "not_configured" } });
      const v = verifyCodeProviderSignature(raw, signature, options.codeProviderSecret, {
        toleranceSeconds: options.tolerance,
      });
      if (!v.ok) return reply(401, { error: { code: "bad_signature", message: v.reason } });
      const key = `cp:${signature}`;
      if (await dedupe.seen(key))
        return reply(409, { error: { code: "replay", retryable: false } });
      const res = await provider(
        new Request("http://indrava.invalid/", {
          method: "POST",
          body: typeof raw === "string" ? raw : new Uint8Array(raw),
        }),
      );
      if (res.status >= 500) await dedupe.forget(key);
      return { status: res.status, body: await res.text(), headers: JSON_HEADERS };
    }
    if (!get("webhook-signature")) return reply(400, { error: { code: "unsigned" } });
    if (!options.webhookSecret) return reply(404, { error: { code: "not_configured" } });
    let event: WebhookEvent | undefined;
    for (const secret of [options.webhookSecret].flat()) {
      try {
        event = await verifyWebhook(raw, headers, secret, { tolerance: options.tolerance });
        break;
      } catch (e) {
        if (!(e instanceof WebhookVerificationError)) throw e;
      }
    }
    if (!event) return reply(401, { error: { code: "bad_signature" } });
    const key = `wh:${get("webhook-id")}`;
    if (await dedupe.seen(key)) return reply(409, { error: { code: "replay" } });
    try {
      await dispatch(event);
    } catch {
      await dedupe.forget(key);
      return reply(500, { error: { code: "handler_failed" } });
    }
    return reply(200, { ok: true });
  };
}

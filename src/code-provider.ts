// The receiving end of a code provider webhook: what Indrava POSTs when it makes, moves, reads
// and stops a discount code, how to verify it, and the answers it accepts. The contract is
// content/forumulate/docs/05-webhooks/03-code-provider.md. The API signs with the same code.

import type { Discount, Limits } from "./broadcast-types.ts";
import { hex, hmacSha256 } from "./sha256.ts";

export type CodeAction = "mint" | "update" | "deactivate" | "delete" | "usage" | "ping";

/** The body of every call, before narrowing by `action`. */
export type CodeProviderCall = {
  action: CodeAction;
  idempotencyKey: string;
  audience: "live" | "test";
  run: {
    id: string;
    seriesSlug?: string | null;
    year?: number;
    startsAt: string;
    endsAt: string;
    name?: string;
  };
  /** "post": a file's code (read `post`); "run": `post` is left out */
  source?: "run" | "post";
  post?: {
    id: string;
    /** the same as id, for receivers written before `id` */
    postId: string;
    name: string;
    client: string | null;
    campaign: string | null;
    /** what "send" resolved to */
    sentAt: string;
    /** 0 for the first set of codes, 1, 2.. for every --again */
    again: number;
    startsAt: string;
    endsAt: string;
  };
  partner?: { key: string; name: string; id: string };
  server?: {
    key: string;
    id?: string;
    name?: string;
    displayName?: string;
    code?: string;
    /** a file's code: every group the server's partners are in */
    groups?: string[];
    /** a file's code: the group this send targeted */
    group?: string;
  };
  code?: CodeBlock;
  existing?: { providerRef?: string | null; code?: string | null };
};
export type CodeBlock = {
  suggested?: string;
  /** a file's code: the pattern before rendering and what its variables became */
  pattern?: string;
  variables?: Record<string, string>;
  /** "group:Crossly VIP": the override that changed the program, else null */
  override?: string | null;
  discount?: Discount;
  limits?: Limits;
  /** ISO times in UTC, already resolved */
  window?: { startsAt: string; endsAt: string };
  metadata?: Record<string, string>;
};

type Of<A extends CodeAction, X = unknown> = Omit<CodeProviderCall, "action" | "code"> & {
  action: A;
  code: CodeBlock;
} & X;
/** What Indrava sends, told apart by `action`. */
export type CodeProviderRequest =
  | (Omit<CodeProviderCall, "action" | "code"> & { action: "ping" })
  | Of<"mint", { code: CodeBlock & { suggested: string } }>
  | Of<"update", { existing: NonNullable<CodeProviderCall["existing"]> }>
  | Of<"deactivate">
  | Of<"delete", { existing: NonNullable<CodeProviderCall["existing"]> }>
  | Of<"usage", { existing: NonNullable<CodeProviderCall["existing"]> }>;
export type CodeRequestOf<A extends CodeAction> = Extract<CodeProviderRequest, { action: A }>;

/** The answer to `mint`: the code people type. */
export type MintAnswer = {
  code: string;
  providerRef?: string;
  /** a link that applies the code: `{code.url}` */
  url?: string;
  /** the words for the offer: `{code.deal}` */
  deal?: string;
};
/** The answer to `update`, `deactivate` and `delete`; all of it optional. */
export type DoneAnswer = {
  status?: string;
  state?: "deactivated" | "deleted" | "kept_used";
  redemptions?: number;
};
export type UsageAnswer = {
  redemptions: number;
  /** minor units */
  revenue?: { amount: number; currency: string };
  firstAt?: string;
  lastAt?: string;
  byDay?: unknown[];
};
export type CodeProviderAnswers = {
  ping: Record<string, unknown>;
  mint: MintAnswer;
  update: DoneAnswer;
  deactivate: DoneAnswer;
  delete: DoneAnswer;
  usage: UsageAnswer;
};
export type CodeAnswerOf<A extends CodeAction> = CodeProviderAnswers[A];
/** A refusal: it counts as a failure whatever the HTTP status is. */
export type CodeProviderFailure = {
  error: { code?: string; message?: string; retryable?: boolean };
};

// ---- signing --------------------------------------------------------------------------

/**
 * `t=<unix>,v1=<hex hmac sha256 of "t.body">`, one `v1` per secret (a rotation signs with
 * both); `now` in ms. The API signs its calls with this.
 */
export function signCodeProviderBody(
  secret: string | string[],
  body: string,
  now: number | Date = Date.now(),
): string {
  const t = Math.floor(Number(now) / 1000);
  const v1 = [secret].flat().map((s) => `v1=${hex(hmacSha256(s, `${t}.${body}`))}`);
  return `t=${t},${v1.join(",")}`;
}

type HeaderBag = Headers | Record<string, string | string[] | undefined>;
const headerOf = (h: HeaderBag, name: string): string | undefined => {
  if (typeof (h as Headers).get === "function") return (h as Headers).get(name) ?? undefined;
  const found = Object.entries(h).find(([k]) => k.toLowerCase() === name)?.[1];
  return Array.isArray(found) ? found[0] : found;
};
const same = (a: string, b: string) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};

export type SignatureResult =
  | { ok: true }
  | { ok: false; reason: "missing_header" | "bad_header" | "stale" | "mismatch" };

/**
 * Checks `x-indrava-signature` of a call (`headers` is the header bag or the bare header value): `rawBody` is the text or bytes (Buffer) exactly as received (never
 * parsed and written out again). `secret` may be a list while you rotate yours. A `t` more than
 * `toleranceSeconds` (default 300) from `now` (ms) is `stale`.
 */
export function verifyCodeProviderSignature(
  rawBody: string | Uint8Array,
  headers: HeaderBag | string,
  secret: string | string[],
  options: { toleranceSeconds?: number; now?: number | Date } = {},
): SignatureResult {
  const header = typeof headers === "string" ? headers : headerOf(headers, "x-indrava-signature");
  // shortcut: bytes are read as UTF-8 text, so a non-UTF-8 body cannot verify (JSON never is)
  const text = typeof rawBody === "string" ? rawBody : new TextDecoder().decode(rawBody);
  if (!header) return { ok: false, reason: "missing_header" };
  const pairs = header.split(",").map((p) => p.trim().split("=") as [string, string?]);
  const stamp = pairs.find(([k]) => k === "t")?.[1] ?? ""; // hashed as sent: "0123" is not "123"
  const t = stamp.trim() === "" ? Number.NaN : Number(stamp);
  const given = pairs.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!Number.isFinite(t) || !given.length) return { ok: false, reason: "bad_header" };
  const now = Number(options.now ?? Date.now()) / 1000;
  if (Math.abs(now - t) > (options.toleranceSeconds ?? 300)) return { ok: false, reason: "stale" };
  const expected = [secret].flat().map((s) => hex(hmacSha256(s, `${stamp}.${text}`)));
  // no early exit: every comparison runs
  const match = given.reduce(
    (hit, g) => expected.reduce((h, e) => (same(g, e) ? true : h), false) || hit,
    false,
  );
  return match ? { ok: true } : { ok: false, reason: "mismatch" };
}

// ---- reading and answering ------------------------------------------------------------

const ACTIONS: CodeAction[] = ["ping", "mint", "update", "deactivate", "delete", "usage"];

/** The call as typed; throws an Error naming what is wrong when it is no call of Indrava's. */
export function parseCodeProviderRequest(json: unknown): CodeProviderRequest {
  const o = json as Partial<CodeProviderCall> | null;
  if (!o || typeof o !== "object") throw new Error("The body is not a JSON object");
  if (!ACTIONS.includes(o.action as CodeAction))
    throw new Error(`Unknown action ${String(o.action)}`);
  if (typeof o.idempotencyKey !== "string") throw new Error("idempotencyKey is missing");
  if (o.action !== "ping" && (!o.code || typeof o.code !== "object"))
    throw new Error(`${o.action} needs a code block`);
  if (o.action === "mint" && typeof o.code?.suggested !== "string")
    throw new Error("mint needs code.suggested");
  return o as CodeProviderRequest;
}

type Handler<A extends CodeAction> = (
  request: CodeRequestOf<A>,
) => CodeAnswerOf<A> | Promise<CodeAnswerOf<A>>;
export type CodeProviderHandlers = {
  mint: Handler<"mint">;
  update?: Handler<"update">;
  deactivate?: Handler<"deactivate">;
  delete?: Handler<"delete">;
  usage?: Handler<"usage">;
};

/** Throw this from a handler to refuse a call: `code_taken` (mint), `not_found` (deactivate), `cannot_extend` (update). */
export class CodeProviderError extends Error {
  code: string;
  retryable?: boolean;
  constructor(code: string, message = code, retryable?: boolean) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refuse = (status: number, code: string, message: string, retryable = false) =>
  json({ error: { code, message, retryable } } satisfies CodeProviderFailure, status);

/**
 * A fetch-style handler (Request in, Response out: Hono, Cloudflare, Deno, Bun, Next route
 * handlers) for a code provider. With `secret` every call is verified first (401 otherwise);
 * `ping` is answered, and `update`, `deactivate` and `delete` you leave out answer `{}`.
 */
export function codeProviderHandler(
  handlers: CodeProviderHandlers,
  options: { secret?: string | string[]; toleranceSeconds?: number; now?: number | Date } = {},
): (request: Request) => Promise<Response> {
  return async (request) => {
    const raw = await request.text();
    if (options.secret) {
      const v = verifyCodeProviderSignature(raw, request.headers, options.secret, options);
      if (!v.ok) return refuse(401, "bad_signature", `The signature is not valid (${v.reason})`);
    }
    let call: CodeProviderRequest;
    try {
      call = parseCodeProviderRequest(JSON.parse(raw));
    } catch (e) {
      return refuse(400, "bad_request", (e as Error).message);
    }
    try {
      if (call.action === "ping") return json({ status: "ok" });
      const run = handlers[call.action] as ((r: CodeProviderRequest) => unknown) | undefined;
      if (run) return json(await run(call));
      if (call.action === "usage" || call.action === "mint")
        return refuse(501, "not_supported", `This provider does not answer ${call.action}`);
      return json({});
    } catch (e) {
      const err = e as Partial<CodeProviderError>;
      return refuse(
        err.retryable === false || err.code ? 400 : 500,
        err.code ?? "handler_failed",
        (err.message ?? "The handler failed").slice(0, 300),
        err.retryable ?? !err.code,
      );
    }
  };
}

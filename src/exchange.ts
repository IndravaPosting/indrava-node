// One HTTP exchange with the API: hooks, timeout and retries. The read cache wraps it in index.ts (`raw`).

import type { ClientOptions, Meta, RequestOptions, ResponseInfo } from "./client-types.ts";
import { IndravaError } from "./errors.ts";
import { type CallOptions, OPERATIONS, type OperationId } from "./operations.ts";
import { isSafe, pause, type RetryPolicy, retrying } from "./retry.ts";

export type Exchange = { res: Response; meta: Meta };
export type ExchangeOptions = CallOptions & { operationId?: string };

const OPTION_KEYS = new Set([
  "body",
  "query",
  "context",
  "signal",
  "headers",
  "idempotencyKey",
  "timeout",
  "retry",
]);

/**
 * A third argument is options when it is a plain object that has `body`, `query` or `context`
 * (no API body has a top-level `context`), or whose keys are ALL request options (`timeout`,
 * `retry`, `headers`, `signal`, `idempotencyKey`, ...) and which is not empty; otherwise it is the body.
 */
// an option key only counts with an option's type: `{ headers: 1 }` is still a body
const optionValue = (k: string, v: unknown): boolean =>
  k === "timeout"
    ? typeof v === "number"
    : k === "retry"
      ? v === false || typeof v === "number" || (typeof v === "object" && v !== null)
      : k === "signal"
        ? typeof (v as AbortSignal)?.aborted === "boolean"
        : k === "idempotencyKey"
          ? typeof v === "string"
          : typeof v === "object" && v !== null;

export function requestArgs(third: unknown, headers?: Record<string, string>): RequestOptions {
  const o = third as Record<string, unknown> | null | undefined;
  const plain = !!o && typeof o === "object" && Object.getPrototypeOf(o) === Object.prototype;
  const keys = plain ? Object.keys(o) : [];
  return plain &&
    ("body" in o ||
      "query" in o ||
      "context" in o ||
      (keys.length > 0 && keys.every((k) => OPTION_KEYS.has(k) && optionValue(k, o[k]))))
    ? { headers, ...(third as RequestOptions) }
    : { body: third, headers };
}

/** `path` with `query` appended: arrays repeat the key, undefined is dropped. */
export function withQuery(path: string, query: RequestOptions["query"] = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined) for (const x of Array.isArray(v) ? v : [v]) params.append(k, String(x));
  return params.size ? `${path}${path.includes("?") ? "&" : "?"}${params}` : path;
}

let table: { method: string; re: RegExp; id: string; params: number }[] | undefined;
/** The operation a method and path belong to (the one with the fewest `{params}` that matches). */
export function operationFor(method: string, path: string): OperationId | undefined {
  table ??= Object.entries(OPERATIONS).map(([id, op]) => ({
    method: op.method,
    id,
    params: (op.path.match(/\{/g) ?? []).length,
    re: new RegExp(
      `^${op.path.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, "[^/]+")}$`,
    ),
  }));
  const bare = path.split("?")[0] as string;
  const hit = table
    .filter((o) => o.method === method.toUpperCase() && o.re.test(bare))
    .sort((a, b) => a.params - b.params)[0];
  return hit?.id as OperationId | undefined;
}

export function createExchange(
  options: ClientOptions,
  deps: {
    url: (path: string) => string;
    send: typeof fetch;
    bearer: () => Promise<string>;
    userAgent: string;
    retry?: RetryPolicy;
  },
) {
  // a 429 was refused before it ran: sent again as is (same Idempotency-Key), up to 5 times; a
  // gateway error too when sending twice changes nothing (see `retrying`)
  return async function fetchApi(
    method: string,
    path: string,
    body: string | undefined,
    o: ExchangeOptions = {},
  ): Promise<Exchange> {
    const bare = path.split("?")[0] as string;
    const pathTemplate = o.operationId ? OPERATIONS[o.operationId as OperationId]?.path : undefined;
    const info = {
      operationId: o.operationId,
      method,
      pathTemplate,
      path: bare,
      ...(o.context !== undefined && { context: o.context }),
    };
    const timeout = o.timeout ?? options.timeout;
    const policy = o.retry === false ? { on: [] } : (o.retry ?? deps.retry);
    const began = Date.now();
    let attempts = 0;
    // an attempt is reported once we know whether another follows (`final`)
    let pending: ResponseInfo | undefined;
    const flush = (final: boolean) => {
      if (pending) options.onResponse?.({ ...pending, final });
      pending = undefined;
    };
    const meta = (res?: Response): Meta => ({
      requestId: res?.headers.get("x-request-id") ?? undefined,
      attempts,
      durationMs: Date.now() - began,
      method,
      pathTemplate,
    });
    const exchange = () =>
      retrying(
        async (attempt) => {
          attempts = attempt;
          const started = Date.now();
          options.onRequest?.({ ...info, attempt });
          const timer = timeout ? new AbortController() : undefined;
          const clock = timer && setTimeout(() => timer.abort(), timeout);
          const signals = [o.signal, timer?.signal].filter(Boolean) as AbortSignal[];
          const done = (status: number, extra: Partial<ResponseInfo> = {}) => {
            pending = {
              ...info,
              attempt,
              attempts: attempt,
              final: false,
              status,
              durationMs: Date.now() - started,
              ...extra,
            };
          };
          try {
            const res = await deps.send(deps.url(path), {
              method,
              headers: {
                authorization: await deps.bearer(),
                "user-agent": deps.userAgent,
                ...options.headers,
                ...(body && { "content-type": "application/json" }),
                ...(o.idempotencyKey && { "idempotency-key": o.idempotencyKey }),
                ...o.headers,
              },
              body,
              signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0],
            });
            if (options.onResponse) {
              const code = res.ok
                ? undefined
                : (
                    (await res
                      .clone()
                      .json()
                      .catch(() => ({}))) as { code?: string }
                  ).code;
              done(res.status, {
                requestId: res.headers.get("x-request-id") ?? undefined,
                ...(!res.ok && { error: { code, status: res.status } }),
              });
            }
            return res;
          } catch (e) {
            if (timer?.signal.aborted && !o.signal?.aborted) {
              done(0, { error: { code: "TIMEOUT", status: 0 } });
              throw new IndravaError(0, {
                code: "TIMEOUT",
                message: `No answer within ${timeout} ms`,
              });
            }
            if (e instanceof TypeError) done(0, { error: { code: "NETWORK", status: 0 } });
            throw e;
          } finally {
            clearTimeout(clock);
          }
        },
        isSafe(method, path, body) || !!o.idempotencyKey,
        options.onRetry && ((line) => options.onRetry?.(line, { ...info, attempt: attempts })),
        async (ms) => {
          flush(false);
          await pause(ms, o.signal);
        },
        policy,
      );
    try {
      const res = await exchange();
      flush(true);
      return { res, meta: meta(res) };
    } catch (e) {
      flush(true);
      if (e instanceof IndravaError) Object.assign(e, meta());
      throw e;
    }
  };
}

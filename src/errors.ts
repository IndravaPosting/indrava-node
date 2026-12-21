import type { ReasonCode } from "./operations.ts";

/** What `error.code` is: the API's own, or the client's (`TIMEOUT`, `NETWORK`, status 0). */
export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "INSUFFICIENT_SCOPE"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PRECONDITION_FAILED"
  | "VALIDATION_FAILED"
  | "PLAN_LIMIT_REACHED"
  | "SEAT_LIMIT_REACHED"
  | "ACCESS_EXPIRED"
  | "AI_NOT_CONFIGURED"
  | "BILLING_NOT_CONFIGURED"
  | "AUTH_UNAVAILABLE"
  | "TOO_MANY_REQUESTS"
  | "INTERNAL_SERVER_ERROR"
  | "BAD_GATEWAY"
  | "TIMEOUT"
  | "NETWORK"
  /** Only from `client.safe.*`: the caller's own `signal` aborted the call (status 0). */
  | "ABORTED"
  /** Only from `client.safe.*`: the input could not be sent (an `InputError`, no request made; status 0). */
  | "INPUT";

/** The API refused or failed. `code` is the API's own (`FORBIDDEN`, `PLAN_LIMIT_REACHED`, ...). */
export class IndravaError extends Error {
  status: number;
  code?: string;
  data?: unknown;
  /** The address that answered, when the response said. */
  url?: string;
  /** Seconds to wait, on a 429. */
  retryAfter?: number;
  /** The `x-request-id` of the answer, to quote to support. */
  requestId?: string;
  /** HTTP attempts made (retries included). */
  attempts?: number;
  durationMs?: number;
  method?: string;
  /** `/posts/{id}`, when the call was an operation. */
  pathTemplate?: string;
  constructor(
    status: number,
    body: { code?: string; message?: string; data?: unknown },
    url?: string,
  ) {
    super(body.message ?? `The API answered ${status}`);
    this.name = "IndravaError";
    this.status = status;
    this.code = body.code;
    this.data = body.data;
    this.url = url;
  }
  /** `data.reason`: a stable code (`ReasonCode`) and the values its sentence was built from. */
  get reason(): { code: ReasonCode; params?: Record<string, string | number> } | undefined {
    return (this.data as { reason?: { code: ReasonCode } } | undefined)?.reason as never;
  }
  /** On a 403 for a missing scope: the scope, and whether a request for it is already waiting. */
  get scope():
    | { required: string; scopeRequest?: { pending: boolean; requestId?: string } }
    | undefined {
    const d = this.data as
      | { required?: string; scopeRequest?: { pending: boolean; requestId?: string } }
      | undefined;
    if (this.status !== 403 || typeof d?.required !== "string") return undefined;
    return { required: d.required, ...(d.scopeRequest && { scopeRequest: d.scopeRequest }) };
  }
}

/**
 * Whether `e` is an IndravaError, and with `code`: its own `code` (`NOT_FOUND`, `TIMEOUT`) or
 * its `reason.code` (`missing_scope`). Also true across two copies of the package.
 */
export function isIndravaError(e: unknown, code?: ErrorCode | ReasonCode): e is IndravaError {
  if (!(e instanceof IndravaError) && (e as Error | undefined)?.name !== "IndravaError")
    return false;
  const err = e as IndravaError;
  return code === undefined || err.code === code || err.reason?.code === code;
}

/** What the caller gave is wrong (an ambiguous channel, a bad time, a body that cannot be sent): no request was made. */
export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

/** A call that did not throw: `{ ok: true, data }` or `{ ok: false, error }` (what `client.safe.*` answers). */
export type Result<T> = { ok: true; data: T } | { ok: false; error: IndravaError };

/** The data of a `Result`, or `fallback` when it failed. */
export const unwrapOr = <T, F = T>(result: Result<T>, fallback: F): T | F =>
  result.ok ? result.data : fallback;

/** A 404 (`NOT_FOUND`): the thing is not there, as against the call failing. */
export const isNotFound = (error: unknown): boolean =>
  isIndravaError(error) && (error.status === 404 || error.code === "NOT_FOUND");

export const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });

/** Sending twice changes nothing: a read, a dry run, a validation. */
export const isSafe = (method: string, path: string, body?: string) =>
  method === "GET" || /"dryRun":\s*true/.test(body ?? "") || path.endsWith("/validate");

export type RetryPolicy = {
  /** What is sent again: a 429, a 5xx, a network error (a dropped connection). */
  on?: ("429" | "5xx" | "network")[];
  /** How many times at most (default 5). */
  max?: number;
  /** Milliseconds before the first retry of a 5xx or network error; doubles each time (default 500). */
  backoff?: number;
};

/**
 * Sends again on a 429 (refused before it ran, so a write is safe to repeat with the same
 * headers, Idempotency-Key included) after `Retry-After` (capped at 60 s), up to `max` (5)
 * times; and on a gateway error 502/503/504 or a network error only when `safe` (sending twice
 * changes nothing, or an Idempotency-Key makes it so). With `policy.on` naming "5xx", every
 * 5xx is sent again; without a policy only 502/503/504 are, and a network error never.
 * `send` is told the attempt number, from 1.
 */
export async function retrying(
  send: (attempt: number) => Promise<Response>,
  safe: boolean,
  log: (line: string) => void = () => {},
  sleep: (ms: number) => Promise<void> = pause,
  policy: RetryPolicy = {},
): Promise<Response> {
  const on = policy.on ?? ["429", "5xx"];
  const max = policy.max ?? 5;
  let backoff = policy.backoff ?? 500;
  for (let tries = 1; ; tries++) {
    let res: Response;
    try {
      res = await send(tries);
    } catch (e) {
      // fetch throws a TypeError when the connection fails; anything else (abort, timeout) is final
      if (!(safe && on.includes("network") && e instanceof TypeError && tries <= max)) throw e;
      await sleep(Math.min(backoff, 30_000));
      backoff *= 2;
      continue;
    }
    if (tries > max) return res;
    let wait: number;
    if (res.status === 429 && on.includes("429")) {
      const after = Number(res.headers.get("retry-after") ?? res.headers.get("x-ratelimit-reset"));
      wait = Math.min(60, Math.max(1, Number.isFinite(after) ? after : 1)) * 1000;
      log(`rate limited, retrying in ${wait / 1000}s`);
    } else if (
      safe &&
      on.includes("5xx") &&
      (policy.on ? res.status >= 500 : [502, 503, 504].includes(res.status)) &&
      (policy.on !== undefined || backoff <= 4000)
    ) {
      wait = backoff;
      backoff *= 2;
    } else return res;
    await sleep(wait);
  }
}

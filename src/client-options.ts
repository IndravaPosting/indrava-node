import type { ClientOptions } from "./client-types.ts";
import type { RetryPolicy } from "./retry.ts";

export const DEFAULT_BASE_URL = "https://api.indrava.net";

/** `https://api.indrava.net/api/v1` (the address in the docs) works as well as the bare origin. */
export function originOf(options: ClientOptions, env: Record<string, string | undefined>) {
  return (options.baseUrl ?? env.INDRAVA_API_URL ?? env.INDRAVA_BASE_URL ?? DEFAULT_BASE_URL)
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/, "")
    .replace(/\/+$/, "");
}

/** `retry.max` wins over its alias `maxRetries`; `retry: false` never retries. */
export function retryPolicyOf(options: ClientOptions): RetryPolicy | undefined {
  if (options.retry === false) return { on: [] };
  if (options.maxRetries === undefined && !options.retry) return undefined;
  return {
    ...(options.maxRetries !== undefined && { max: options.maxRetries }),
    ...options.retry,
  };
}

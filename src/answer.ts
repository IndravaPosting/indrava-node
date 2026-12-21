import type { Meta } from "./client-types.ts";
import { IndravaError } from "./errors.ts";

/** The parsed body of an OK answer, else throws the API's error. */
export async function answer(res: Response, meta?: Meta) {
  const text = await res.text();
  let body: Record<string, unknown> | undefined;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    // not JSON (a gateway's page): an error says the status line, not the markup
    if (res.ok) return undefined;
  }
  if (res.ok) return body;
  const said = (body ?? {}) as { message?: string; error_description?: string; error?: string };
  const message =
    said.message ??
    said.error_description ??
    said.error ??
    (res.statusText || text.slice(0, 500) || undefined);
  // a wrong base URL shows up as this 404: say which address was called
  const where = res.status === 404 && /no such api path/i.test(message ?? "") ? `: ${res.url}` : "";
  const error = new IndravaError(
    res.status,
    {
      ...(body as { code?: string; data?: unknown }),
      message: message ? `${message}${where}` : undefined,
    },
    res.url || undefined,
  );
  Object.assign(error, meta);
  const wait = Number(res.headers.get("retry-after"));
  if (res.status === 429 && Number.isFinite(wait)) error.retryAfter = wait;
  throw error;
}

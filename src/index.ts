import {
  type Api,
  buildRequest,
  type CallOptions,
  type Input,
  type OperationId,
  type Output,
} from "./operations.ts";

export type { Api, CallOptions, Input, OperationId, Operations, Output } from "./operations.ts";
export { buildRequest, OPERATIONS } from "./operations.ts";

export const DEFAULT_BASE_URL = "https://api.indrava.net";

export type ClientOptions = {
  /** An API key, an OAuth access token, or a function that returns a fresh one. Default: `$INDRAVA_API_KEY`. */
  token?: string | (() => string | Promise<string>);
  /** The API's origin, without `/api/v1`. Default: `$INDRAVA_BASE_URL`, else `https://api.indrava.net`. */
  baseUrl?: string;
  /** How many times a 429 is retried after waiting its `Retry-After` (default 2, 0 turns it off). */
  maxRetries?: number;
  fetch?: typeof fetch;
};

/** The API refused or failed. `code` is the API's own (`FORBIDDEN`, `PLAN_LIMIT_REACHED`, ...). */
export class IndravaError extends Error {
  status: number;
  code?: string;
  data?: unknown;
  /** Seconds to wait, on a 429. */
  retryAfter?: number;
  constructor(status: number, body: { code?: string; message?: string; data?: unknown }) {
    super(body.message ?? `The API answered ${status}`);
    this.name = "IndravaError";
    this.status = status;
    this.code = body.code;
    this.data = body.data;
  }
}

export type Client = Api & {
  /** Calls an operation by its id: `client.call("posts.get", { id })`. */
  call<K extends OperationId>(id: K, input?: Input<K>, options?: CallOptions): Promise<Output<K>>;
  /**
   * Every item of a list that pages with `cursor`, page after page:
   * `for await (const post of client.pages("posts.list", { limit: 100 }))`.
   */
  pages<K extends "posts.list" | "media.list">(
    id: K,
    input?: Input<K>,
  ): AsyncGenerator<Output<K> extends (infer Item)[] ? Item : never>;
  /** Adds a file to the media library; the answer's `id` goes into a post part's `mediaIds`. */
  upload(file: Blob, options?: { name?: string; clientId?: string }): Promise<Output<"media.get">>;
};

export function createClient(options: ClientOptions = {}): Client {
  const env = typeof process === "undefined" ? {} : process.env;
  const origin = (options.baseUrl ?? env.INDRAVA_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const token = options.token ?? env.INDRAVA_API_KEY;
  if (!token) throw new TypeError("No API key: pass `token` or set INDRAVA_API_KEY");
  const maxRetries = options.maxRetries ?? 2;
  const raw = options.fetch ?? fetch;
  // A 429 means nothing was done, so any request may be sent again after the wait the API names.
  const send: typeof fetch = async (url, init) => {
    for (let attempt = 0; ; attempt++) {
      const res = await raw(url, init);
      const header = res.headers.get("retry-after");
      const wait = header === null ? Number.NaN : Number(header);
      if (res.status !== 429 || attempt >= maxRetries || !Number.isFinite(wait)) return res;
      await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 60) * 1000));
    }
  };
  const bearer = async () => `Bearer ${typeof token === "function" ? await token() : token}`;

  async function answer(res: Response) {
    const text = await res.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = { message: text.slice(0, 500) };
    }
    if (res.ok) return body;
    const error = new IndravaError(res.status, (body ?? {}) as { message?: string });
    const wait = Number(res.headers.get("retry-after"));
    if (res.status === 429 && Number.isFinite(wait)) error.retryAfter = wait;
    throw error;
  }

  async function call(id: OperationId, input?: unknown, opts: CallOptions = {}) {
    const { method, path, body } = buildRequest(id, input as Record<string, unknown> | undefined);
    return answer(
      await send(`${origin}/api/v1${path}`, {
        method,
        headers: {
          authorization: await bearer(),
          ...(body && { "content-type": "application/json" }),
          ...opts.headers,
        },
        body,
        signal: opts.signal,
      }),
    );
  }

  const extras = {
    call,
    async *pages(id: OperationId, input: { limit?: number; cursor?: string } = {}) {
      const limit = input.limit ?? 100;
      let cursor = input.cursor;
      for (;;) {
        const page = (await call(id, { ...input, limit, cursor })) as { id: string }[];
        yield* page;
        if (page.length < limit) return;
        cursor = page.at(-1)?.id;
      }
    },
    async upload(file: Blob, { name, clientId }: { name?: string; clientId?: string } = {}) {
      const form = new FormData();
      form.set("file", file, name ?? (file as File).name ?? "upload");
      // outside /api/v1: the one route that takes a file instead of JSON
      const search = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";
      return answer(
        await send(`${origin}/media/upload${search}`, {
          method: "POST",
          headers: { authorization: await bearer() },
          body: form,
        }),
      );
    },
  };

  // client.posts.list(...) is call("posts.list", ...): the path of property names is the id
  const node = (path: string[]): unknown =>
    new Proxy(() => {}, {
      get: (_, name) =>
        typeof name !== "string" || name === "then"
          ? undefined
          : !path.length && name in extras
            ? extras[name as keyof typeof extras]
            : node([...path, name]),
      apply: (_, __, args: [unknown, CallOptions?]) =>
        call(path.join(".") as OperationId, args[0], args[1]),
    });
  return node([]) as Client;
}

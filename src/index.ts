import {
  type Api,
  buildRequest,
  type CallOptions,
  type Input,
  type OperationId,
  type Output,
} from "./operations.ts";

export { buildRequest, OPERATIONS, WEBHOOK_EVENT_TYPES } from "./operations.ts";
export type * from "./operations.ts";
export {
  type VerifyOptions,
  verifyWebhook,
  type WebhookHeaders,
  WebhookVerificationError,
} from "./webhooks.ts";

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
  /**
   * Adds a file of any size through the resumable upload, piece by piece (straight to the
   * storage where the server offers it), going on from where it stopped after a dropped
   * connection. In Node, `fs.openAsBlob(path)` gives a Blob that is read as it is sent.
   * `resume`: the `uploadId` of an upload started earlier (`onProgress` reports it).
   */
  uploadFile(file: Blob, options?: UploadOptions): Promise<Output<"media.get">>;
  /** Adds a file from a public address (`POST /media/import`). */
  importUrl(
    url: string,
    options?: Omit<Input<"media.importUrl">, "url">,
  ): Promise<Output<"media.importUrl">>;
  /** The file once the library has it: waits while `GET /media/{id}` answers 404. */
  waitForMedia(id: string, options?: WaitOptions): Promise<Output<"media.get">>;
  /**
   * The post once every channel is done: published, failed, partly published, or a draft
   * again after its `mediaAsync` files failed. Polls `GET /posts/{id}` with a growing pause;
   * the targets carry `remoteUrl`, `error` and `errorCode`. Throws when `timeout` passes first.
   */
  waitUntilSettled(postId: string, options?: WaitOptions): Promise<Output<"posts.get">>;
  /**
   * Channel ids for words as the CLI's `--channel` takes them: an id, `all` (every channel but
   * partner/broadcast ones), `all+broadcast` (those too), a channel set's
   * name (all its channels), or one channel by platform (`instagram`), `@handle` or name.
   * A word that matches several channels (or none) throws, listing them.
   * Only ids come back: when the words were anything but `all` alone, add `includeBroadcast: true`
   * to the post, or the API answers 400 `broadcast_not_confirmed` for a partner channel.
   */
  resolveChannels(words: string[]): Promise<string[]>;
};

type Named = {
  id: string;
  name: string;
  provider: string;
  handle?: string | null;
  /** A partner/broadcast channel: left out of `all`, kept by `all+broadcast` or by name. */
  broadcast?: boolean;
};
const same = (a: string | null | undefined, b: string) =>
  !!a && a.replace(/^@/, "").toLowerCase() === b.replace(/^@/, "").toLowerCase();
/** The CLI's `match`: the two must agree. */
export function matchChannels(
  word: string,
  channels: Named[],
  sets: { name: string; channelIds: string[] }[],
): string[] {
  // a broadcast channel fans out to partners: only `all+broadcast` or its own name sends there
  if (word === "all") return channels.filter((c) => !c.broadcast).map((c) => c.id);
  if (word === "all+broadcast") return channels.map((c) => c.id);
  if (channels.some((c) => c.id === word)) return [word];
  const set = sets.find((x) => same(x.name, word));
  if (set) return set.channelIds;
  const found = word.startsWith("@")
    ? channels.filter((c) => same(c.handle, word))
    : ([
        channels.filter((c) => c.provider === word),
        channels.filter((c) => same(c.name, word) || same(c.handle, word)),
      ].find((l) => l.length) ?? []);
  if (found.length === 1) return [(found[0] as Named).id];
  throw new Error(
    found.length
      ? `"${word}" matches ${found.length} channels: ${found.map((c) => `${c.id} (${c.provider} ${c.name})`).join(", ")}`
      : `No channel matches "${word}"`,
  );
}

export type UploadOptions = {
  name?: string;
  clientId?: string;
  resume?: string;
  onProgress?: (p: { uploadId: string; sent: number; size: number }) => void;
  signal?: AbortSignal;
};
/** `timeout` in ms (default 10 minutes); the pause starts at `interval` ms (2 s) and grows to 30 s. */
export type WaitOptions = { timeout?: number; interval?: number; signal?: AbortSignal };

/** The statuses a post leaves only when a person acts. */
const SETTLED = ["published", "failed", "partial"];

export function createClient(options: ClientOptions = {}): Client {
  const env = typeof process === "undefined" ? {} : process.env;
  const origin = (options.baseUrl ?? env.INDRAVA_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const token = options.token ?? env.INDRAVA_API_KEY;
  if (!token) throw new TypeError("No API key: pass `token` or set INDRAVA_API_KEY");
  const maxRetries = options.maxRetries ?? 2;
  const transport = options.fetch ?? fetch;
  // A 429 means nothing was done, so any request may be sent again after the wait the API names.
  const send: typeof fetch = async (url, init) => {
    for (let attempt = 0; ; attempt++) {
      const res = await transport(url, init);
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

  async function raw(id: OperationId, input?: unknown, opts: CallOptions = {}) {
    const { method, path, body } = buildRequest(id, input as Record<string, unknown> | undefined);
    return send(`${origin}/api/v1${path}`, {
      method,
      headers: {
        authorization: await bearer(),
        ...(body && { "content-type": "application/json" }),
        ...opts.headers,
      },
      body,
      signal: opts.signal,
    });
  }
  const call = async (id: OperationId, input?: unknown, opts: CallOptions = {}) =>
    answer(await raw(id, input, opts));

  // the resumable upload lives outside /api/v1, beside /media/upload
  async function uploads(path: string, init: RequestInit = {}) {
    return send(`${origin}/media/uploads${path}`, {
      ...init,
      headers: { authorization: await bearer(), ...init.headers },
    });
  }
  const pause = (ms: number, signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const timer = setTimeout(resolve, ms);
      const stop = () => {
        clearTimeout(timer);
        reject(signal?.reason);
      };
      signal?.addEventListener("abort", stop, { once: true });
    });
  /** Calls `poll` with a growing pause until it answers something, or `timeout` passes. */
  async function waitFor<T>(what: string, poll: () => Promise<T | undefined>, o: WaitOptions) {
    const until = Date.now() + (o.timeout ?? 600_000);
    for (let wait = o.interval ?? 2000; ; wait = Math.min(wait * 1.5, 30_000)) {
      const found = await poll();
      if (found !== undefined) return found;
      if (Date.now() + wait > until) throw new Error(`Timed out waiting for ${what}`);
      await pause(wait, o.signal);
    }
  }

  const extras = {
    call,
    async *pages(id: OperationId, input: { limit?: number; cursor?: string } = {}) {
      const limit = input.limit ?? 100;
      let cursor = input.cursor;
      for (;;) {
        const res = await raw(id, { ...input, limit, cursor });
        const page = (await answer(res)) as { id: string }[];
        yield* page;
        // the server says where the next page starts; an older one only fills the page
        const next = res.headers.get("x-next-cursor");
        if (next) cursor = next;
        else if (page.length < limit) return;
        else cursor = page.at(-1)?.id;
      }
    },
    async uploadFile(file: Blob, o: UploadOptions = {}) {
      const size = file.size;
      let id = o.resume;
      let offset = 0;
      let chunkBytes = 16 * 1024 ** 2;
      let direct = false;
      if (id) {
        const at = (await answer(await uploads(`/${id}`, { signal: o.signal }))) as {
          offset: number;
        };
        offset = at.offset;
        // a piece is 16 MB on every server so far; `direct` is found out on the first piece
        direct = (await uploads(`/${id}/part?offset=${offset}`, { signal: o.signal })).ok;
      } else {
        const made = (await answer(
          await uploads("", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              name: o.name ?? (file as File).name ?? "upload",
              size,
              ...(o.clientId && { clientId: o.clientId }),
            }),
            signal: o.signal,
          }),
        )) as { id: string; chunkBytes: number; direct: boolean };
        ({ id, chunkBytes, direct } = made);
      }
      const uploadId = id as string;
      let failures = 0;
      while (offset < size) {
        const piece = file.slice(offset, offset + chunkBytes);
        try {
          if (direct) {
            const { url } = (await answer(
              await uploads(`/${uploadId}/part?offset=${offset}`, { signal: o.signal }),
            )) as { url: string };
            // a presigned address: our bearer must not go to the store
            const put = await send(url, { method: "PUT", body: piece, signal: o.signal });
            if (!put.ok)
              throw new IndravaError(put.status, { message: "The storage refused a piece" });
            offset += piece.size;
          } else {
            const res = await uploads(`/${uploadId}`, {
              method: "PATCH",
              headers: {
                "upload-offset": String(offset),
                "content-type": "application/offset+octet-stream",
              },
              body: piece,
              signal: o.signal,
            });
            // 409: the server has more or less than we thought; it says how much
            const body = (await res.json().catch(() => ({}))) as {
              offset?: number;
              message?: string;
            };
            if (!res.ok && res.status !== 409) throw new IndravaError(res.status, body);
            offset = body.offset ?? offset;
          }
          failures = 0;
        } catch (e) {
          if (
            o.signal?.aborted ||
            (e instanceof IndravaError && e.status < 500 && e.status !== 429)
          )
            throw e;
          if (++failures > 5) throw e;
          await pause(1000 * 2 ** failures, o.signal);
          // where the server is now: a piece that arrived before the line dropped is not sent again
          offset = (
            (await answer(await uploads(`/${uploadId}`, { signal: o.signal }))) as {
              offset: number;
            }
          ).offset;
        }
        o.onProgress?.({ uploadId, sent: offset, size });
      }
      return answer(
        await uploads(`/${uploadId}/complete`, { method: "POST", signal: o.signal }),
      ) as Promise<Output<"media.get">>;
    },
    importUrl(url: string, options: Record<string, unknown> = {}) {
      return call("media.importUrl" as OperationId, { ...options, url });
    },
    waitForMedia(id: string, o: WaitOptions = {}) {
      return waitFor(
        `media ${id}`,
        async () => {
          try {
            return await call("media.get" as OperationId, { id });
          } catch (e) {
            if (e instanceof IndravaError && e.status === 404) return undefined;
            throw e;
          }
        },
        o,
      );
    },
    waitUntilSettled(postId: string, o: WaitOptions = {}) {
      return waitFor(
        `post ${postId}`,
        async () => {
          const p = (await call("posts.get" as OperationId, { id: postId })) as {
            status: string;
            draftProblem?: unknown;
          };
          // a draft with a problem: its `mediaAsync` files could not be fetched
          return SETTLED.includes(p.status) || (p.status === "draft" && p.draftProblem)
            ? p
            : undefined;
        },
        o,
      );
    },
    async resolveChannels(words: string[]) {
      const [channels, sets] = await Promise.all([
        call("channels.list" as OperationId, { status: "active" }) as Promise<Named[]>,
        (
          call("channelSets.list" as OperationId) as Promise<
            { name: string; channelIds: string[] }[]
          >
        ).catch(() => []),
      ]);
      return [...new Set(words.flatMap((w) => matchChannels(w, channels, sets)))];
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

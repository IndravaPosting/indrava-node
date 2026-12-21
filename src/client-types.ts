// Types of the client's options, hooks and results, apart from index.ts to keep it short.
import type { BroadcastFileApi, FileHostOptions } from "./broadcast-inline.ts";
import type { Cache, CacheOptions } from "./cache.ts";
import type { Resolved } from "./channels.ts";
import type { IndravaError, Result } from "./errors.ts";
import type { Helpers } from "./helpers.ts";
import type { Api, CallOptions, Input, OperationId, Output, PagedId } from "./operations.ts";
import type { RetryPolicy } from "./retry.ts";
import type { WatchChange, WatchOptions, WatchOutcome } from "./watch.ts";

/** What a hook is told about one HTTP attempt. Never the query string or the body. */
export type RequestInfo = {
  /** `posts.get`; absent for `client.request`. */
  operationId?: string;
  method: string;
  /** `/posts/{id}`; absent for `client.request`. */
  pathTemplate?: string;
  /** The path called, without its query string. */
  path: string;
  /** 1 for the first try, 2 for the first retry. */
  attempt: number;
  /** What the caller passed as `context` to this call (any JSON): a trace id, a feature name. */
  context?: unknown;
};

/** What a call took: also on an `IndravaError` (`requestId`, `attempts`, `durationMs`, `method`, `pathTemplate`). */
export type Meta = {
  requestId?: string;
  attempts: number;
  durationMs: number;
  method: string;
  pathTemplate?: string;
};
/** An answer with its envelope: `client.raw.call(...)`. */
export type Raw<T> = Meta & { data: T; status: number; headers: Headers };
/** `client.request(method, path, options)`; `query` values may be arrays (the key repeats). */
export type RequestOptions = CallOptions & {
  query?: Record<string, string | number | boolean | string[] | undefined>;
  body?: unknown;
};
export type ResponseInfo = RequestInfo & {
  /** 0 when there was no answer (timeout, network error). */
  status: number;
  durationMs: number;
  /** The `x-request-id` the API answered with, to quote to support. */
  requestId?: string;
  /** Attempts made for this call so far; on the `final` one, the total. */
  attempts: number;
  /** True on the last attempt of the call: no retry follows. Each call gets exactly one. */
  final: boolean;
  error?: { code?: string; status: number };
};
export type Safe<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R>
    ? (...args: A) => Promise<Result<R>>
    : Safe<T[K]>;
};
export type Item<O> = O extends (infer I)[]
  ? I
  : O extends { rows: (infer I)[] } | { events: (infer I)[] }
    ? I
    : never;

export type ResolveOptions = { resolved?: Resolved; onSet?: () => void };

export type UploadOptions = {
  name?: string;
  clientId?: string;
  /** An upload started earlier: goes on from the server's offset (starts again if it is gone). */
  resume?: string;
  /** Told the upload id as soon as there is one, so a rerun can pass it as `resume`. */
  onStarted?: (uploadId: string) => void;
  onProgress?: (p: { uploadId: string; sent: number; size: number }) => void;
  signal?: AbortSignal;
};
/** `timeout` in ms (default 10 minutes); the pause starts at `interval` ms (2 s) and grows to 30 s. */
export type WaitOptions = { timeout?: number; interval?: number; signal?: AbortSignal };

export type ClientOptions = {
  /** Told before every HTTP attempt (a retry is another attempt). */
  onRequest?: (info: RequestInfo) => void;
  /** Told after every attempt, also a failed one. */
  onResponse?: (info: ResponseInfo) => void;
  /** Milliseconds before a call fails with `TIMEOUT` (status 0); none by default. Covers the wait for the answer, not the reading of a large body. */
  timeout?: number;
  /**
   * What is sent again, how often and how soon; `false` never retries. A 5xx or a network error only
   * when the call is a read or has an `idempotencyKey`. Default: 429 and gateway errors, 5 times.
   * The one option for retries: `maxRetries` is shorthand for `retry: { max }` and `retry.max` wins.
   */
  retry?: RetryPolicy | false;
  /** Appended to the `User-Agent`, after `indrava-sdk-js/<version>`. */
  userAgent?: string;
  /** An API key, an OAuth access token, or a function that returns a fresh one. Default: `$INDRAVA_API_KEY`. */
  token?: string | (() => string | Promise<string>);
  /** The API's origin; a trailing `/api/v1` or `/` is dropped, so the URL from the docs works. Default: `$INDRAVA_API_URL`, else `$INDRAVA_BASE_URL`, else `https://api.indrava.net`. */
  baseUrl?: string;
  /** Alias of `retry: { max }` (default 5, 0 turns it off); ignored for the `max` that `retry` names itself. */
  maxRetries?: number;
  /** Reads, parses and uploads the files a broadcast file names (Node: see the README). Without it `client.broadcastFile` takes parsed objects. */
  fileHost?: FileHostOptions;
  /** Default: `globalThis.fetch`, looked up at each call, so a test's `vi.stubGlobal("fetch", ...)` works after `createClient`. */
  fetch?: typeof fetch;
  /** Opt-in read cache for GET operations: `{ ttlMs, errorTtlMs, staleOnErrorMs, max, operations }`. Parallel identical reads share one call; an ETag is revalidated. Off by default. */
  cache?: CacheOptions;
  /** Sent with every request to `/api/v1` (the CLI marks its posts with `x-indrava-client`). */
  headers?: Record<string, string>;
  /** Told each time a retry makes the client wait: `rate limited, retrying in 7s`; `info` carries the call's `context`. */
  onRetry?: (line: string, info: RequestInfo) => void;
};

export type Client = Api & {
  /** `client.cache.clear()` forgets every cached read (or those of operations starting with a prefix); a no-op without `cache`. */
  cache: Pick<Cache, "clear">;
  /** The broadcast file flows: `plan`, `preview`, `send`, `diff`, `apply`, `edit`, `reply`, `unsend`, `export`, `validate`. A file is a path with a `fileHost`, else a parsed object. */
  broadcastFile: BroadcastFileApi;
  /**
   * The same calls, but they never throw: a refusal, a `TIMEOUT`, a `NETWORK` failure, an `ABORTED`
   * (your `signal`) or a bad `INPUT` all come back as `{ ok: false, error }`, status 0. `const r = await client.safe.posts.get({ id }); if (!r.ok) r.error.code`.
   */
  safe: Safe<Api>;
  /** The answer with its envelope (`data`, `status`, `headers`, `requestId`, `durationMs`, `attempts`), for logging or support. */
  raw: {
    call<K extends OperationId>(
      id: K,
      input?: Input<K>,
      options?: CallOptions,
    ): Promise<Raw<Output<K>>>;
    request<T = unknown>(method: string, path: string, options?: RequestOptions): Promise<Raw<T>>;
    request<T = unknown>(call: RequestOptions & { method: string; path: string }): Promise<Raw<T>>;
  };
  /** Calls an operation by its id: `client.call("posts.get", { id })`. */
  call<K extends OperationId>(id: K, input?: Input<K>, options?: CallOptions): Promise<Output<K>>;
  /**
   * Every item of any list, page after page, by `cursor` or by `offset` as the list does:
   * `for await (const post of client.pages("posts.list", { limit: 100 }))`.
   */
  pages<K extends PagedId>(id: K, input?: Input<K>): AsyncGenerator<Item<Output<K>>>;
  /**
   * Any call by method and path, for what has no operation id. Two forms: positional,
   * `request("POST", "/x", body, headers?)`, where the third argument is always the body (an
   * object or JSON text) unless it is a plain object with `body` or `query`, which is then
   * options; or one object, `request({ method, path, query, body, headers, context, signal,
   * timeout, retry })`. Retried like `call`; a gateway error 502/503/504 also on a read, a dry
   * run or a validation. An empty answer is `undefined`.
   */
  request<T = unknown>(
    method: string,
    path: string,
    bodyOrOptions?: unknown,
    headers?: Record<string, string>,
  ): Promise<T>;
  request<T = unknown>(call: RequestOptions & { method: string; path: string }): Promise<T>;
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
   * the targets carry `remoteUrl`, `error` and `errorCode`. Waits for `delivered` (every part
   * out), not only `status`. Throws when `timeout` passes first.
   */
  waitUntilSettled(postId: string, options?: WaitOptions): Promise<Output<"posts.get">>;
  /**
   * Channel ids for words as the CLI's `--channel` takes them: an id, `all` (every channel but
   * partner/broadcast ones), `all+broadcast` (those too), a channel set's
   * name (all its channels), or one channel by platform (`instagram`), `@handle` or name.
   * A word that matches several channels (or none) throws, listing them.
   */
  resolveChannels(words: string[], options?: ResolveOptions): Promise<string[]>;
  /**
   * Waits for a post like `waitUntilSettled`, but looks at every channel: `emit` hears each
   * status change, a timeout is an outcome (`code` 2) and not a throw; `until: "accepted"` stops
   * once the post is scheduled, a draft or awaiting approval. See `watchPost`.
   */
  watchPost(
    postId: string,
    options: WatchOptions,
    emit?: (change: WatchChange) => void,
  ): Promise<WatchOutcome>;
} & Helpers;

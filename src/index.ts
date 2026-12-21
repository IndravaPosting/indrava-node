import { answer } from "./answer.ts";
import { type BroadcastFileApi, broadcastFiles } from "./broadcast-inline.ts";
import { type Channel, type ChannelSet, resolveChannelWords } from "./channels.ts";
import type {
  Client,
  ClientOptions,
  ResolveOptions,
  ResponseInfo,
  UploadOptions,
  WaitOptions,
} from "./client-types.ts";
import { IndravaError, InputError } from "./errors.ts";
import {
  buildRequest,
  type CallOptions,
  OPERATIONS,
  type OperationId,
  type Output,
} from "./operations.ts";
import { isSafe, pause, retrying } from "./retry.ts";
import { type WatchChange, type WatchOptions, type WatchPost, watchPost } from "./watch.ts";

export type { Channel, ChannelSet, ChannelSource, Resolved } from "./channels.ts";
export { channelLabel, matchChannels, needsConfirm, resolveChannelWords } from "./channels.ts";
export type {
  Client,
  ClientOptions,
  RequestInfo,
  ResolveOptions,
  ResponseInfo,
  Result,
  UploadOptions,
  WaitOptions,
} from "./client-types.ts";
export type { ErrorCode } from "./errors.ts";
export { IndravaError, InputError, isIndravaError } from "./errors.ts";
export type * from "./operations.ts";
export { API_VERSION, buildRequest, OPERATIONS } from "./operations.ts";
export { prepare } from "./prepare.ts";
export type { RetryPolicy } from "./retry.ts";
export { isSafe, pause, retrying } from "./retry.ts";
export type {
  WatchChange,
  WatchOptions,
  WatchOutcome,
  WatchPost,
  WatchTarget,
} from "./watch.ts";
export { finalSummary, timedOut, watchPost } from "./watch.ts";
export type { When } from "./when.ts";
export { hasOffset, resolveAt, showAt } from "./when.ts";

/** Sent as `User-Agent` (a browser ignores it): `indrava-sdk-js/<version>`, then `userAgent`. Kept equal to package.json by a test. */
export const VERSION = "0.3.3";

/** The statuses a post leaves only when a person acts. */
const SETTLED = ["published", "failed", "partial"];

export function createClient(options: ClientOptions): Client {
  const env =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const origin = (options.baseUrl ?? env.INDRAVA_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const retryPolicy =
    options.retry ?? (options.maxRetries === undefined ? undefined : { max: options.maxRetries });
  const send = options.fetch ?? fetch;
  const bearer = async () => {
    const token = options.token ?? env.INDRAVA_API_KEY;
    if (!token) throw new InputError("No token: pass `token` or set INDRAVA_API_KEY");
    return `Bearer ${typeof token === "function" ? await token() : token}`;
  };

  // a 429 was refused before it ran: sent again as is (same Idempotency-Key), up to 5 times; a
  // gateway error too when sending twice changes nothing (see `retrying`)
  function fetchApi(
    method: string,
    path: string,
    body: string | undefined,
    o: CallOptions & { operationId?: string } = {},
  ) {
    const info = {
      operationId: o.operationId,
      method,
      pathTemplate: o.operationId ? OPERATIONS[o.operationId as OperationId]?.path : undefined,
      path: path.split("?")[0] as string,
    };
    const timeout = o.timeout ?? options.timeout;
    const policy = o.retry === false ? { on: [] } : (o.retry ?? retryPolicy);
    return retrying(
      async (attempt) => {
        const started = Date.now();
        options.onRequest?.({ ...info, attempt });
        const timer = timeout ? new AbortController() : undefined;
        const clock = timer && setTimeout(() => timer.abort(), timeout);
        const signals = [o.signal, timer?.signal].filter(Boolean) as AbortSignal[];
        const done = (status: number, extra: Partial<ResponseInfo> = {}) =>
          options.onResponse?.({
            ...info,
            attempt,
            status,
            durationMs: Date.now() - started,
            ...extra,
          });
        try {
          const res = await send(`${origin}/api/v1${path}`, {
            method,
            headers: {
              authorization: await bearer(),
              "user-agent": `indrava-sdk-js/${VERSION}${options.userAgent ? ` ${options.userAgent}` : ""}`,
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
      options.onRetry,
      (ms) => pause(ms, o.signal),
      policy,
    );
  }
  function raw(id: OperationId, input?: unknown, opts: CallOptions = {}) {
    const { method, path, body } = buildRequest(id, input as Record<string, unknown> | undefined);
    return fetchApi(method, path, body, { ...opts, operationId: id });
  }
  async function call(id: OperationId, input?: unknown, opts: CallOptions = {}) {
    return answer(await raw(id, input, opts));
  }

  // the resumable upload lives outside /api/v1, beside /media/upload
  async function uploads(path: string, init: RequestInit = {}) {
    return send(`${origin}/media/uploads${path}`, {
      ...init,
      headers: { authorization: await bearer(), ...init.headers },
    });
  }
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

  let files: BroadcastFileApi | undefined;
  const extras = {
    call,
    // built on first use: the file flows call back into the client
    get broadcastFile() {
      files ??= broadcastFiles(node([]) as never, options.fileHost);
      return files;
    },
    async *pages(
      id: OperationId,
      input: { limit?: number; cursor?: string; offset?: number } = {},
    ) {
      const by = (OPERATIONS[id] as { paged?: string } | undefined)?.paged;
      if (!by) throw new TypeError(`${id} is not a list that pages`);
      const limit = input.limit ?? 100;
      let cursor = input.cursor;
      let offset = input.offset ?? 0;
      for (;;) {
        const res = await raw(id, {
          ...input,
          limit,
          ...(by === "cursor" ? { cursor } : { offset }),
        });
        const body = await answer(res);
        // a few lists wrap theirs: `{ rows }`, `{ events }`
        const page = (
          Array.isArray(body) ? body : (Object.values(body ?? {}).find(Array.isArray) ?? [])
        ) as { id: string }[];
        yield* page;
        if (by === "offset") {
          if (page.length < limit) return;
          offset += page.length;
          continue;
        }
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
        const at = await uploads(`/${id}`, { signal: o.signal });
        // gone or finished elsewhere: start again
        if (at.ok) {
          offset = ((await answer(at)) as { offset: number }).offset;
          // a piece is 16 MB on every server so far; `direct` is found out on the first piece
          direct = (await uploads(`/${id}/part?offset=${offset}`, { signal: o.signal })).ok;
        } else id = undefined;
      }
      if (!id) {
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
      o.onStarted?.(uploadId);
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
            delivered?: boolean;
          };
          // `published` is only part 0 live: `delivered` (when the API sends it) says all is out
          // a draft with a problem: its `mediaAsync` files could not be fetched
          return (SETTLED.includes(p.status) && p.delivered !== false) ||
            (p.status === "draft" && p.draftProblem)
            ? p
            : undefined;
        },
        o,
      );
    },
    resolveChannels(words: string[], r: ResolveOptions = {}) {
      return resolveChannelWords(
        words,
        {
          channels: () =>
            call("channels.list" as OperationId, { status: "active" }) as unknown as Promise<
              Channel[]
            >,
          sets: () => call("channelSets.list" as OperationId) as unknown as Promise<ChannelSet[]>,
        },
        r.resolved,
        r.onSet,
      );
    },
    async request(method: string, path: string, body?: unknown, headers?: Record<string, string>) {
      const text =
        body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
      return answer(await fetchApi(method, path, text || undefined, { headers }));
    },
    watchPost(postId: string, o: WatchOptions, emit: (c: WatchChange) => void = () => {}) {
      return watchPost(
        () => call("posts.get" as OperationId, { id: postId }) as Promise<WatchPost>,
        o,
        emit,
      );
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
  const node = (path: string[], safe = false): unknown =>
    new Proxy(() => {}, {
      get: (_, name) =>
        typeof name !== "string" || name === "then"
          ? undefined
          : !path.length && !safe && name === "safe"
            ? node([], true)
            : !path.length && !safe && name in extras
              ? extras[name as keyof typeof extras]
              : node([...path, name], safe),
      apply: (_, __, args: [unknown, CallOptions?]) => {
        const made = call(path.join(".") as OperationId, args[0], args[1]);
        return safe
          ? made.then(
              (data) => ({ ok: true, data }),
              (e) => ({
                ok: false,
                error:
                  e instanceof IndravaError
                    ? e
                    : new IndravaError(0, { code: "NETWORK", message: String(e?.message ?? e) }),
              }),
            )
          : made;
      },
    });
  return node([]) as Client;
}

export type { Caller } from "./broadcast-call.ts";
export { broadcastFile } from "./broadcast-client.ts";
export {
  codeLines,
  fillCode,
  jumpLinks,
  planJson,
  previewCode,
  type Suggested,
  suggestCodes,
} from "./broadcast-codes.ts";
export {
  broadcastMessages,
  eachPicture,
  emptyValues,
  type FileHost,
  fillVars,
  isPath,
  loadBroadcastFile,
  localFiles,
} from "./broadcast-file.ts";
export { type MediaFile, markdown, page, type Shown } from "./broadcast-html.ts";
export {
  applyBroadcast,
  type BroadcastDiff,
  type Confirm,
  diffLines,
  diffSent,
  type EditResult,
  editBroadcast,
  editSummary,
  exportSentBroadcast,
  type Follow,
  postReply,
  replyBroadcast,
  scheduleLater,
  unsendBroadcast,
} from "./broadcast-live.ts";
export {
  type BroadcastCheck,
  type BroadcastPlan,
  checkBroadcast,
  NO_WAY_BACK,
  type Problem,
  planBroadcast,
  planOf,
  type Server,
} from "./broadcast-plan.ts";
export {
  type BroadcastHost,
  type Group,
  groupFor,
  type PreparedBroadcast,
  prepareBroadcast,
} from "./broadcast-prepare.ts";
export { type PreviewPart, previewBroadcast, sendBroadcast } from "./broadcast-send.ts";
export type {
  Block,
  BlockButton,
  BlockKind,
  BlockOf,
  BroadcastFile,
  Button,
  Cleanup,
  CodeProgram,
  Discount,
  Edit,
  Embed,
  FileCodes,
  FileEdit,
  FileMessage,
  FilePart,
  FileReply,
  Limits,
  Manifest,
  Media,
  Mint,
  Override,
  Part,
  Persist,
  Remind,
  Reply,
  Window,
} from "./broadcast-types.ts";
export { validateBroadcastFile } from "./broadcast-validate.ts";
export {
  type Change,
  diffBroadcast,
  editOf,
  exportBroadcast,
  type Files,
  idempotencyKey,
  isCard,
  partsOfPost,
  postBody,
  type Sent,
  stableJson,
  uncarded,
  wirePart,
} from "./broadcast-wire.ts";
export {
  type ConnectOptions,
  type ConnectPlan,
  type ConnectResult,
  connectChannel,
  planConnect,
} from "./channels-connect.ts";
export {
  type CodeAction,
  type CodeAnswerOf,
  type CodeBlock,
  type CodeProviderAnswers,
  type CodeProviderCall,
  CodeProviderError,
  type CodeProviderFailure,
  type CodeProviderHandlers,
  type CodeProviderRequest,
  type CodeRequestOf,
  codeProviderHandler,
  type DoneAnswer,
  type MintAnswer,
  parseCodeProviderRequest,
  type SignatureResult,
  signCodeProviderBody,
  type UsageAnswer,
  verifyCodeProviderSignature,
} from "./code-provider.ts";
export {
  CODE_MAX,
  CODE_WORD,
  type CodesAnswer,
  codeWordProblem,
  groupNamed,
  type PatternOptions,
  parseServerCodes,
  postCodesTable,
  type ServerCode,
  type ServerCodesOptions,
  setGroupCode,
  setServerCode,
  setServerCodes,
  tryPattern,
} from "./codes.ts";
export {
  deleteProgram,
  getProgram,
  listPrograms,
  providerTest,
  saveProgram,
} from "./codes-programs.ts";
export { seconds } from "./duration.ts";
export { COUNTRIES, easter, type Holiday, holidaysBetween } from "./holidays.ts";
export {
  type Cadence,
  cadence,
  dryRunLine,
  local,
  parseCsv,
  prepareCsv,
  readBodies,
  toCsv,
} from "./import.ts";
export {
  type CodeCalendar,
  fileTime,
  holidayOf,
  type PatternCtx,
  type PatternOpts,
  type PatternProblem,
  problemsOf,
  renderCodePattern,
  renderMetadata,
  renderPattern,
  renderText,
  seasonOf,
  splitBraces,
} from "./pattern.ts";
export {
  WEBHOOK_EVENT_TYPES,
  type WebhookEnvelope,
  type WebhookEvent,
  type WebhookEventMap,
  type WebhookEventType,
} from "./webhook-events.ts";
export {
  type VerifyOptions,
  verifyWebhook,
  type WebhookHeaders,
  WebhookVerificationError,
} from "./webhooks.ts";
export const DEFAULT_BASE_URL = "https://api.indrava.net";
export type { Call } from "./operations.ts";
export {
  importRoles,
  listRoles,
  type PartnerRole,
  parseRolesCsv,
  removeRole,
  rolesFromVariable,
  setRole,
} from "./partner-roles.ts";

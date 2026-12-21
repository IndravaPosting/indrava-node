# @indrava/sdk

A typed client for the Indrava API. No runtime dependencies; needs Node 20 or a browser
with `fetch`.

```ts
import { createClient } from "@indrava/sdk";

const indrava = createClient({
  baseUrl: "https://api.example.com", // the API's origin, without /api/v1
  token: process.env.INDRAVA_API_KEY!, // an API key or an OAuth access token
});

const me = await indrava.info.me(); // works with any valid key: scopes, plan, timezone
const channels = await indrava.channels.list();
const file = await indrava.upload(await fs.openAsBlob("photo.jpg"), { name: "photo.jpg" });
const { id } = await indrava.posts.save(
  {
    parts: [{ text: "Hello", mediaIds: [file.id] }],
    targets: [{ channelId: channels[0].id }],
    action: "schedule",
    scheduledAt: "2027-01-31T09:00:00Z",
  },
  { idempotencyKey: crypto.randomUUID() }, // a retry returns the same post
);
for await (const post of indrava.pages("posts.list", { status: ["scheduled"] }))
  console.log(post.id);
```

Webhook endpoints, limits and usage:

```ts
const hook = await indrava.webhooks.create({
  name: "CRM",
  url: "https://example.com/hook",
  events: ["post.published", "post.failed"],
  channelIds: ["<channel id>"], // optional: only events about these channels
}); // hook.secret is shown once
await indrava.webhooks.test({ id: hook.id });
const log = await indrava.webhooks.deliveries({ id: hook.id, status: "failed" });
await indrava.webhooks.redeliver({ id: hook.id, deliveryId: log[0].id });
const { secret } = await indrava.webhooks.rotateSecret({ id: hook.id }); // the old one works 24 h

const limits = await indrava.limits.channel({ id: channels[0].id }); // [{ used, limit, windowHours, source }]
const usage = await indrava.usage.get(); // plan, usage per limit, API requests per day
const team = await indrava.members.list(); // id, name, role (email only with members:emails)
```

- Every operation of the API is a method named after its id (`posts.save`,
  `analytics.overview`, ...). `indrava.call("posts.get", { id })` does the same by name, and
  `OPERATIONS` lists them all.
- A refusal throws `IndravaError` with `status`, the API's `code`, `data`, and `retryAfter`
  (seconds) on a 429.
- `token` may be a function, called before each request: return a fresh OAuth token from it.
- Without the `posts:publish` scope a key can only save drafts; `indrava.approvals.submit({
  postId })` then sends a draft on its way (for approval where the workspace asks for it).

`src/operations.ts` is generated from the API's OpenAPI document by
`node --env-file=.env scripts/api-docs.ts` (from the repository root). Do not edit it by hand;
a test fails when it is stale.

Agent tools (Vercel AI SDK, LangChain): `AGENT-TOOLS.md`.

Publishing: `pnpm --filter @indrava/sdk publish` builds `dist/` first (`prepublishOnly`).

## Discount codes, imports and connecting channels

Each function takes the client first and throws `InputError` for input that cannot work.
The code helpers answer `{ data, lines, code? }`: the raw answer, the lines the CLI prints, and
the exit code a script should use (1 = refused or too long).

```ts
import { createClient, tryPattern, setServerCodes, parseServerCodes } from "@indrava/sdk";

const client = createClient({ baseUrl, token });
await tryPattern(client, "{server}{season}{year}", { server: "crossly" });
await setServerCodes(client, { codes: parseServerCodes(csvText), dryRun: true });
```

- Codes: `postCodesTable`, `groupNamed`, `setServerCode`, `setGroupCode`, `tryPattern`,
  `parseServerCodes`, `setServerCodes` (saves only without `dryRun` and when nothing is refused).
- Code programs: `listPrograms`, `getProgram`, `saveProgram`, `deleteProgram`, `providerTest`.
- Imports: `readBodies` (JSON, NDJSON), `parseCsv`, `toCsv`, `prepareCsv(text, upload, cadence, isFile)`
  (you say which cells are files and how to upload them), `cadence`, `local`, `dryRunLine`.
  These use the global `Temporal` (Node 26; load `temporal-polyfill` on older runtimes).
- Connecting: `planConnect(client, { provider, fields | invite })` names the call (and checks the
  provider's fields), `connectChannel(client, plan)` makes it. Opening the sign-in URL is yours.

## Requests, retries, uploads, waiting and channel words

`createClient` retries a 429 after `Retry-After` (up to 5 times, the same `Idempotency-Key`) and a
502/503/504 too when sending twice changes nothing (a read, a dry run, a validation). Options:
`headers` (sent with every API call), `onRetry(line)` (told `rate limited, retrying in 7s`).
Errors are `IndravaError` (`status`, `code`, `data`, `url`, `retryAfter`); an answer that is not
JSON (a gateway page) gives its status line as the message.

- `client.request(method, path, body?, headers?)`: any call by path, same retries; an empty answer is `undefined`.
- `client.uploadFile(blob, { resume, onStarted(uploadId), onProgress })`: the resumable upload;
  `resume` goes on from the server's offset, or starts again if the server no longer knows the id.
- `client.watchPost(id, { until: "settled" | "accepted", inbox, timeout, interval }, emit)`: polls
  every target, `emit` hears each status change; a timeout is an outcome (`code` 2), not a throw.
  Same as the standalone `watchPost(get, options, emit)`, plus `timedOut`, `finalSummary`.
- `client.resolveChannels(words, { resolved, onSet })` and the pure `matchChannels(word, channels, sets)`
  (`all`, `all+broadcast`, an id, a set's name, `@handle`, a name, a platform; an ambiguous word throws
  `InputError` listing the candidates), `resolveChannelWords`, `channelLabel`, `needsConfirm`.
- `prepare(body, { channels, sets }, { upload, isFile }, resolved)`: channel words to targets, local
  files uploaded through the hooks you give (the SDK reads no disk), `campaign` into each target's UTM.
- `resolveAt({ at, date?, zone? }, workspaceZone)` / `showAt(iso, zone)` / `hasOffset`: a local wall-clock
  time as UTC and back (needs the global `Temporal`; its messages name the CLI's flags).
- `retrying(send, safe, log?, sleep?)`, `isSafe`, `pause`: the retry rule itself.

## Client behaviour: hooks, timeout, retry, idempotency, errors, pages

```ts
const indrava = createClient({
  baseUrl,
  token,
  timeout: 15_000, // ms; a call that takes longer throws IndravaError code "TIMEOUT", status 0
  retry: { on: ["429", "5xx", "network"], max: 3, backoff: 500 },
  userAgent: "my-app/2.1", // sent as `User-Agent: indrava-sdk-js/<version> my-app/2.1` (browsers ignore it)
  onRequest: (i) => {}, // before every HTTP attempt
  onResponse: (i) => log(i.operationId, i.status, i.durationMs, i.requestId),
});
```

- `baseUrl` defaults to `$INDRAVA_BASE_URL`, else `https://api.indrava.net`; `token` to `$INDRAVA_API_KEY`;
  `maxRetries` (0 turns the 429 retry off) is `retry: { max }`.
- `client.broadcastFile.plan|preview|send|diff|apply|edit|reply|unsend|export|validate`: a file is a
  parsed object, or a path when `createClient` got a `fileHost` (`read`, `parse`, `stringify`, `resolve`,
  `dirname`, `isAbsolute`, `extname`, `home`, `isFile`, `upload`; the CLI's is in `apps/cli/src/manifest.ts`).
- Hooks get `{ operationId, method, pathTemplate, path, attempt, status, durationMs, requestId, error? }`
  (`error: { code, status }`); never the query string, the body or the token. A retry is another attempt.
- Retries: a 429 is always sent again after `Retry-After`. A 5xx or a network error only for a read or a
  call with an `idempotencyKey`, so a write is never sent twice by accident. Per call:
  `indrava.posts.get({ id }, { retry: false, timeout: 2000 })`.
- `{ idempotencyKey }` is sent as `Idempotency-Key`. The API honours it on `posts.save` (a repeat
  answers the first post) and `members.invite`; on any other write it is ignored, but it still
  allows the retry of a 5xx.
- Errors: `IndravaError` has `status`, `code` (type `ErrorCode`), `data`, `retryAfter`, `reason`
  (`data.reason`: a stable `ReasonCode` plus `params`) and, on a 403 for a missing scope, `scope`
  (`{ required, scopeRequest? }`). `isIndravaError(e, "FORBIDDEN")` narrows, also by `reason.code`.
- `indrava.safe.posts.get({ id })` never throws an API error: `{ ok: true, data }` or `{ ok: false, error }`.
- `indrava.pages(id, input)` walks every list, newest first: by `cursor` (`PagedId` names them) or by
  `offset`. Lists that wrap their rows (`bio.signups`, `audit.list`) are unwrapped.
- `OPERATIONS[id]` has `method`, `path`, `scope` (null: any valid credential), `query`, `paged` and
  `deprecated`; `API_VERSION` is the OpenAPI document's version. A test fails when `OPERATIONS` and the
  served OpenAPI document differ, so every operation has a method.

## Broadcast files: plan, preview, send, edit, unsend

A partner broadcast is one YAML or JSON file. The SDK reads it, checks it, and runs every flow of
`indrava broadcast`; what touches the machine (files, YAML, paths, uploads) is a hook you pass, so
the SDK itself needs no Node.

```ts
import { createClient, planBroadcast, sendBroadcast, type BroadcastHost } from "@indrava/sdk";
import { openAsBlob, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import * as path from "node:path";
import { parse, stringify } from "yaml";

const host: BroadcastHost = {
  read: (p) => readFileSync(p, "utf8"),
  parse,
  stringify,
  ...path, // resolve, dirname, isAbsolute, extname
  home: homedir(),
  isFile: (p) => statSync(p, { throwIfNoEntry: false })?.isFile() === true,
  upload: async (p) => (await client.uploadFile(await openAsBlob(p))).id, // a media id
};
const plan = await planBroadcast(client, host, "launch.yaml", { test: true });
plan.ready;
plan.exitCode;
plan.json; // what `plan --json` prints; 0 ready, 2 problems
const sent = await sendBroadcast(client, host, "launch.yaml", {
  test: true,
  follow: async (postId) => ({ lines: [], code: 0 }), // wait for the post (client.waitUntilSettled)
});
sent.sent ? sent.exitCode : sent.plan.errors; // 0 all out, 1 a part failed or the plan stopped it
```

- Reading: `loadBroadcastFile(host, file, vars)`, `fillVars`, `isPath(host, v)`, `localFiles(host, m)`, `emptyValues(m)`.
- Bodies: `postBody`, `wirePart`, `idempotencyKey` (the same file gives the same key), `stableJson`.
- Flows: `prepareBroadcast`, `checkBroadcast`, `planBroadcast`, `previewBroadcast` (one partner's message, `mint` for a test code), `sendBroadcast` (`again`, `confirm`, `follow`, `progress`), `editBroadcast`, `replyBroadcast`, `diffSent`, `applyBroadcast`, `unsendBroadcast`, `exportSentBroadcast`.
- Exit codes are data: every result has `exitCode` (0 done, 2 a plan with problems, 1 a send that stopped, failed or had failed parts). A mistake in the input throws `InputError`.
- Codes: `suggestCodes`, `codeLines`, `planJson`, `fillCode`, `previewCode`, `jumpLinks` (the message links of a send; opening one is yours).
- Pictures: `page(who, parts, width)` builds the HTML of a preview; `markdown` is its Discord text.

### `client.broadcastFile`, validation, code patterns and types

`broadcastFile(client, host)` binds the flows to a client and host: `plan`, `preview`, `send`, `diff`,
`apply`, `edit`, `reply` (each takes the file path, then the options of the flow above), `unsend(postId)`,
`export(postId)` and `validate`.

```ts
import {
  broadcastFile,
  renderCodePattern,
  validateBroadcastFile,
  type BroadcastFile,
} from "@indrava/sdk";

const file: BroadcastFile = { name: "drop", group: "Crossly", parts: [{ text: "Hi {value.x}" }] };
validateBroadcastFile(file); // sync, offline: [{ level: "warn", message: "part 1: {value.x} has no starting value ..." }]
renderCodePattern("{server.code}{season}{yy}", { server: { key: "w", code: "WOLVES" } }).code; // WOLVES<SEASON><yy>, the API's renderer
const files = broadcastFile(client, host);
const plan = await files.plan("drop.yaml", { test: true });
```

Types: `BroadcastFile`, `FilePart`, `FileEdit`, `FileReply` (the file as written); `Manifest`, `Part`, `Edit`,
`Reply` (as read); `Block` / `BlockOf<"gallery">` (cards, keyed by kind), `Embed`, `Button`; `CodeProgram`,
`Override`, `Window`, `Discount`, `Limits`, `Mint`, `Persist`, `Remind`, `FileCodes`.

## Receiving code provider calls

A webhook code provider gets signed `POST`s (see the code provider page). `codeProviderHandler` is a whole
receiver (`Request` in, `Response` out); `verifyCodeProviderSignature`, `parseCodeProviderRequest` and the
`CodeProviderRequest` / `MintAnswer` / `UsageAnswer` types are there if you route yourself.

```ts
import { CodeProviderError, codeProviderHandler } from "@indrava/sdk";

export default {
  fetch: codeProviderHandler(
    {
      mint: async ({ code }) => {
        if (await shop.has(code.suggested)) throw new CodeProviderError("code_taken");
        return { code: code.suggested };
      },
      usage: async ({ existing }) => ({ redemptions: await shop.count(existing.code) }),
    },
    { secret: process.env.INDRAVA_CODE_SECRET },
  ),
};
```

`verifyCodeProviderSignature(rawBody, headers, secret)` answers `{ ok: true }` or `{ ok: false, reason }`
(`missing_header`, `bad_header`, `stale`, `mismatch`).

## Testing your code (`@indrava/sdk/testing`)

```ts
import {
  createMockClient,
  FIXTURES,
  signCodeProviderRequest,
  signWebhook,
} from "@indrava/sdk/testing";

const client = createMockClient({
  "posts.get": (input) => ({ ...FIXTURES["posts.get"], id: input.id }), // a function, or a plain answer
});
await client.posts.get({ id: "p1" });
client.calls; // [{ id: "posts.get", input: { id: "p1" } }]
await client.media.list(); // throws: createMockClient: no handler for "media.list"
```

`createMockClient` is typed like `createClient`'s client and never touches the network; `call`, `pages` and
`request` run the same handlers. `upload`, `uploadFile`, `watchPost` and `resolveChannels` throw unless given as
the second argument. `FIXTURES` holds one example answer per operation (required fields only, generated from
the OpenAPI document). `await signWebhook(secret, body)` returns the `webhook-id`, `webhook-timestamp` and
`webhook-signature` headers of a workspace webhook delivery; `await signCodeProviderRequest(secret, body)` the
`x-indrava-signature` value of a request to your code provider.

# @indrava/sdk

[![npm](https://img.shields.io/npm/v/@indrava/sdk)](https://www.npmjs.com/package/@indrava/sdk)
[![CI](https://github.com/IndravaPosting/indrava-node/actions/workflows/ci.yml/badge.svg)](https://github.com/IndravaPosting/indrava-node/actions/workflows/ci.yml)

The official TypeScript / JavaScript client for the [Indrava](https://indrava.net) API. Typed,
no runtime dependencies, ESM, Node 20+ or any runtime with `fetch` (browsers, Deno, Bun,
Cloudflare Workers). Every operation of the API is a method, generated from the
[OpenAPI spec](https://github.com/IndravaPosting/indrava-openapi).

## Install

```sh
npm install @indrava/sdk
```

## Quickstart

```ts
import { createClient } from "@indrava/sdk";

const indrava = createClient(); // key from INDRAVA_API_KEY

const me = await indrava.info.me(); // works with any valid key: scopes, plan, timezone
const channels = await indrava.channels.list();

const post = await indrava.posts.save({
  parts: [{ text: "Hello from Indrava" }],
  targets: [{ channelId: channels[0].id }],
  action: "draft", // "schedule" + scheduledAt needs the posts:publish scope
});
```

## Authentication

Make an API key under **Developers** in the app (<https://app.indrava.net>); keys carry scopes
(`posts:read`, `posts:write`, `posts:publish`, `channels:read`, ...). Without `posts:publish` a
key can only save drafts.

| Option | Default |
| --- | --- |
| `token` | `$INDRAVA_API_KEY`; a string or a function returning a fresh token |
| `baseUrl` | `$INDRAVA_BASE_URL`, else `https://api.indrava.net` (origin, no `/api/v1`) |
| `maxRetries` | `2`: a 429 is retried after its `Retry-After` |
| `fetch` | global `fetch` |

## Usage notes

- Method names are the operation ids: `indrava.posts.save`, `indrava.analytics.overview`,
  and so on. `indrava.call("posts.get", { id })` calls by name; `OPERATIONS` lists all of them.
- Path and query values and the JSON body go in one input object.
- `indrava.pages("posts.list", { limit: 100 })` is an async iterator over a cursor-paged list
  (it follows the `X-Next-Cursor` header).
- `indrava.upload(blob, { name })` adds a file of up to 100 MB in one request; use its `id` in
  `mediaIds`. `indrava.uploadFile(blob)` takes any size through the resumable upload and goes on
  where it stopped (`resume: uploadId`). `indrava.importUrl(url)` adds a file from a public URL.
- `indrava.waitUntilSettled(postId)` polls until the post is published, failed or partly
  published; `indrava.waitForMedia(id)` until a file is in the library.
- Send an `idempotency-key` header with `posts.save` so a retry returns the same post.
- A refusal throws `IndravaError` with `status`, `code`, `data` and, on a 429, `retryAfter`.
  A key without the scope an operation needs gets 403 `INSUFFICIENT_SCOPE`, with the missing
  scope in `data.required`.

```ts
import { IndravaError } from "@indrava/sdk";
try {
  await indrava.posts.get({ id: "nope" });
} catch (e) {
  if (e instanceof IndravaError && e.status === 404) console.log("no such post");
}
```

Large media, publish and wait:

```ts
import { openAsBlob } from "node:fs";

const file = await indrava.uploadFile(await openAsBlob("video.mp4"), {
  name: "video.mp4",
  onProgress: ({ sent, size }) => console.log(`${sent}/${size}`),
});
const { id } = await indrava.posts.save(
  {
    parts: [{ text: "Launch day https://example.com", mediaIds: [file.id] }],
    targets: [{ channelId: channels[0].id }],
    action: "schedule",
    scheduledAt: new Date(Date.now() + 60_000).toISOString(),
    standard: { links: { shorten: true } }, // short links are opt-in, per post or per target
  },
  { headers: { "idempotency-key": crypto.randomUUID() } },
);
const post = await indrava.waitUntilSettled(id); // targets carry remoteUrl, error, errorCode
```

Link settings (shortening is off unless the workspace turns it on):

```ts
const settings = await indrava.links.settings();
await indrava.links.updateSettings({ shorten: true, utm: { source: "indrava" } });
const { limits, credits } = await indrava.limits.channel({ id: channels[0].id });
```

See [`examples/`](examples): list channels, schedule a post with media, list posts.

## Channel words

`client.resolveChannels(words)` (and `matchChannels` for one word) turns the words the CLI's `--channel` takes into channel ids: an id,
`all` (every channel but partner/broadcast ones), `all+broadcast` (those too), a channel set's name,
a platform, an `@handle` or a channel name. A word that matches several channels, or none, is an error
listing them.

It answers only ids. When the words were anything but `all` alone, add `includeBroadcast: true` to the post you
create, dry-run or validate with them: the API answers 400 `broadcast_not_confirmed` to a key that
sends partner broadcast channels by id without it.

## Webhooks

```ts
import { verifyWebhook } from "@indrava/sdk";

// rawBody: the exact request body, before JSON parsing
const event = await verifyWebhook(rawBody, request.headers, process.env.INDRAVA_WEBHOOK_SECRET!);
switch (event.type) {
  case "post.published":
    console.log(event.data); // typed as PostPublishedData
}
```

It throws `WebhookVerificationError` when the signature, the timestamp (5 minutes' tolerance)
or a header is wrong.

## Develop

```sh
npm install
npm run generate   # regenerate src/operations.ts from openapi.json (or pass a path or URL)
npm test
npm run build
```

`src/operations.ts` is generated: do not edit it by hand (a test fails when it is stale).
Other tools: [CLI](https://github.com/IndravaPosting/indrava-cli),
[MCP bridge](https://github.com/IndravaPosting/indrava-mcp). Docs: <https://indrava.forumulate.com>.
MIT licensed.

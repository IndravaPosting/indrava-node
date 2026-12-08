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
- `indrava.pages("posts.list", { limit: 100 })` is an async iterator over a cursor-paged list.
- `indrava.upload(blob, { name })` adds a file to the media library; use its `id` in `mediaIds`.
- Send an `idempotency-key` header with `posts.save` so a retry returns the same post.
- A refusal throws `IndravaError` with `status`, `code`, `data` and, on a 429, `retryAfter`.

```ts
import { IndravaError } from "@indrava/sdk";
try {
  await indrava.posts.get({ id: "nope" });
} catch (e) {
  if (e instanceof IndravaError && e.status === 404) console.log("no such post");
}
```

See [`examples/`](examples): list channels, schedule a post with media, list posts.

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

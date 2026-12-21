# Changelog

## 0.3.3

- `CODE_WORD`, `CODE_MAX` and `codeWordProblem`: the one code-word rule (A-Z, 0-9, 1 to 12), also used by the API.
- `setServerCodes` checks every row with that rule and for duplicates, names the server on the row, takes `onlyMissing` and `set` (per-server exceptions), and answers `[{serverKey, serverName, old, new, status, error}]`.
- `rolesFromVariable` names the partners it set and takes `removeVariable`.

## 0.3.2

- `VERSION` (and the User-Agent) said 0.3.0 in 0.3.1; it now matches the package, and a test keeps them in step.

## 0.3.1

- Operations: `OPERATIONS` carries each operation's `scope`, `paged` (`cursor` or `offset`) and
  `deprecated`; `API_VERSION`; the `ReasonCode` and `PagedId` types. Every operation of the served
  OpenAPI document is a method (873 at this release; 0.2.x on npm was published before the later
  ones were added), checked by a test. Operations added, changed or removed are listed here from now on
  (none removed or deprecated in this release); a deprecated one is marked `@deprecated`.
- Client: `onRequest` / `onResponse` hooks, `timeout` (code `TIMEOUT`), `retry` policy (429, 5xx, network;
  5xx and network only for reads or calls with an `idempotencyKey`), per-call `idempotencyKey`, `timeout`
  and `retry`, `User-Agent: indrava-sdk-js/<version>` plus `userAgent`.
- Errors: `ErrorCode`, `isIndravaError(e, code?)`, `IndravaError.reason` and `.scope`.
- `client.safe.<operation>` returns `{ ok, data } | { ok: false, error }`; `client.pages` works for every
  list (cursor and offset).
- ESM and CommonJS builds (`require("@indrava/sdk")` works).

## 0.2.0

- The CLI's client plumbing now lives here, one copy: `client.request`, `client.watchPost`,
  `watchPost`/`timedOut`/`finalSummary`, `prepare`, `resolveAt`/`showAt`, `retrying`/`isSafe`/`pause`,
  `resolveChannelWords`, `needsConfirm`, `channelLabel`; `IndravaError` and `InputError` moved to `errors.ts`.
- `createClient` takes `headers` and `onRetry`; a gateway error 502/503/504 is retried on a read, a
  dry run or a validation; every call (`pages` too) retries a 429.
- `IndravaError.url`; an error's message also reads `error_description` and `error`, falls back to the
  status line (not a gateway page's markup), and a 404 "no such API path" names the address.
- `uploadFile`: `onStarted(uploadId)`; `resume` with an id the server no longer knows starts a new upload.
- Changed: `matchChannels` follows the CLI's rules (an exact name, then a handle, then a platform id;
  `InputError` instead of `Error`) and `client.resolveChannels(words, options?)` uses it.

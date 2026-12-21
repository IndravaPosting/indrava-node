# Changelog

## 0.5.0

- Themes: a broadcast file takes `themes` (named patches on the base, by part id) and `theme` (`auto`, `none` or a name). The theme is picked by the send day's season or holiday in the workspace zone and merged in; `plan` and `preview` take `at` and `theme` and name the theme, and a theme that names a part, embed, field or button the base lacks is a plan error. `send` hands the server the base with its `themes` and `theme` in the post's settings, so a scheduled send picks the theme when it goes out.
- New exports: `themeAt`, `pickTheme`, `applyTheme`, `patchPart`, `resolveTheme`, `themeProblems`, `themeDates`, `listThemes`, `wireThemes`, `themeVars`; `file(...).theme(name, patch)` and `.chooseTheme(choice)`. `{theme}` is a variable Indrava fills in.
- `diff`, `apply`, `edit` and `reply` read the file in the theme the sent post went out in (`theme` / `settings.themeUsed`), so an edit of a Christmas post is computed against the Christmas version. An edit goes on top of the themed part: the keys it sets win, the rest is the theme's. `plan` and `validate` check every theme (`posts.validate` per theme, its edits and replies; unknown `{variables}` in theme text, embeds and buttons), and the link checks cover each theme's version; link errors name the card block or button (`part card block 2 button "Go"`).

## 0.4.5

- Operations for edits of a sent post: `dryRun` on edit-all and scheduled edits answers `preview`, each partner's edited message with its variables filled; `GET /broadcasts/sends/{sendId}` and `?include=rendered` on the sends list read what a partner's message says now.

## 0.4.4

- `plan` and `preview` refuse a link or button address made of `{value.x}` that renders empty or not http(s), its default included (`{value.coupon_code|NOTAURL}`, `{value.no_such_link|}`), naming the part and the variable. 0.4.3 had the check but never ran it.

## 0.4.3

- `preview --test --mint` makes a fresh test code when the file's earlier one failed (a provider timeout left it failed, and it was reused every time).
- `plan` stops a link or button address made of the file's own `{value.x}` that renders empty or not http(s), naming the part and the variable.

## 0.4.2

- `broadcast preview --test` fills `{code.url}` (the code's own, else the provider's `fallbackUrl` with the code in it) and `{code.deal}` (the file's `discount.note`), as a send does.
- `preview --test --mint` answers the code a per-server program reuses (it said "made no test code").
- `plan` stops a part whose `{code.url}` would render empty or not http(s), naming the part, partner and variable.

## 0.4.1

- Fix: verifyCodeProviderSignature (TS and Python) hashes the header's `t` exactly as sent, so `t=0<unix>` verifies; it is parsed as a number only for the age check. Webhook (Standard Webhooks) verification already hashed the text.
- Fix: `request(method, path, { timeout: 300 })` treats an object whose keys are all request options (timeout, retry, headers, signal, idempotencyKey, query, body, context) as options, not a JSON body.

- Fix: a test code fills `{code.url}` (the mint answer's url, else the provider's `fallbackUrl`) and
  `{code.deal}` like a real one. A button or markdown link whose address renders empty or is not
  http(s) is now an error in plan, preview and send (it named nothing and failed at Discord with a 400).

## 0.4.0

API changelog entries it covers: "2026-12-21 (round 4)" (named partner roles, `pinged` on sends) and
"2026-12-21 (round 3)" (code programs, fallback codes, `scheduled-edits`), plus the round 6 entry for
the added examples. Operations were not removed.

- Breaking: `@indrava/sdk/testing` moved to `@indrava/testing`. The server adapters moved too:
  `@indrava/fastify`, `@indrava/express` and `@indrava/hono` (the `/fastify`, `/express`, `/hono` and
  `/node` subpaths are gone). The root now exports `createReceiver` (raw body and headers in,
  `{ status, body, headers }` out: verify, replay refusal, dispatch), `toNodeHandler`, and
  `signWebhook` / `signCodeProviderRequest`.

- `file({ name, group, vars }).codes(...).part(id, {...}).edit(...).reply(...)`: a typed builder over the
  broadcast file types; `.build()`, `.validate()`, `.plan(client)`, `.preview(client)`, `.send(client)` call
  the same code a YAML file uses. A `{name}` in a part's `text` that is neither one of the file's `vars`
  nor a name Indrava fills in (`partner.`, `server.`, `value.`, `code`, ...) does not compile.
- `@indrava/sdk/testing`: `createMockClient(handlers, helpers, { errors, delays })` throws a given error
  or waits per operation (a `timeout` or `signal` of the call ends the wait), records each call's
  `context` (`calls[i].context`), and `recordedFixtures()` returns each operation's last answer with
  secret-looking fields stripped; `request` takes the options-object form. `webhookDelivery(type,
  secret, data?)` signs a fixture of any event, and `WEBHOOK_FIXTURES` has one for every event.
- `FIXTURES` for `broadcasts.codes.list`, `broadcasts.partners.list` (named roles),
  `broadcasts.sends.list` (`pinged`) and `broadcasts.live.scheduledEdits.list` now come from realistic
  examples in the API's response schemas (`apps/api/src/responses/broadcast-examples.ts`), so the OpenAPI
  document shows them too. Run `node --env-file=.env scripts/api-docs.ts` to regenerate `fixtures.ts`.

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

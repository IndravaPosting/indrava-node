# Changelog

## 0.10.0

- Channels added to and removed from stored posts, backfill (now or at a time), left-out channels; channel sets with default templates and an announce default; scheduled edits updated in place with final states; named edits and replies (`broadcast diff|apply`); giveaway timeline and stages (`waitForStage`); campaign `add` with `now`, `again`, `at`; short ids (8 or more characters) wherever an id is taken; batch costs.
- 0.9.0 and 0.9.1 (2026-12-22): one message per server per campaign, held-server release, test-only keys.

## 0.8.8

- Campaign event payloads carry `postId` (`campaign.code_problem`: the post whose code it is).

## 0.8.7

- `campaign.versions`, `campaign.restore`; the edit answer has `plan` on a dry run; `confirm.by` is `string[]`; hold `until` may be null; `refused` items carry `server`; `notify` is `string[]`.

## 0.8.6

- `campaign.edit` (PATCH, `CampaignEdit` → `CampaignDiff`), `campaign.unhold`, `campaign.promote`; `campaign.export` is typed as `create`'s input; `campaign.move` takes `onlyStart`.

## 0.8.5

- `CampaignInput.test`: a test campaign (runs for real on test partners only, marked TEST).

## 0.8.4

- `codesAt` matches a late-wave server by server key, `partner:` key, partner keys or name, in any case; such rows carry `mintedAtRelease` and `codeLines` prints "minted at release".

## 0.8.3

- `codesAt(suggest, { sendAt, sendAtOf })`; `clockIn(iso, zone)`; `codeLines` prints windows in their zone's clock (UTC with "Z" when there is none).

## 0.8.2

- `checkBroadcast(client, prepared, { sendAt?, sendAtOf? })`: codes are suggested as of that send time (`sendAtOf` per server key); `suggestCodes` takes `sendAt`.

## 0.8.1

- `sendBody(prepared, settings?)`: the POST /posts body `sendBroadcast` makes of a prepared file. `campaign.create` takes `post` (that body): the campaign sends the file as `broadcast send` would, held servers later as posts of their own. A campaign block's `endsAt: null` (or `"none"`) means no end (`campaignConfig` gives `lengthHours: null`).

## 0.8.0

- Campaigns: `client.campaign.create / update / list / status / timeline / logs / diff / export / move / pause / resume / cancel / undoEdit / hold / release / add / remove / confirm / reject / snooze` (singular; `client.campaigns` is unchanged; REST `/campaigns...`; every write takes `dryRun`), `client.servers.hold / holds / find`, `client.calendar.list`, `client.notifications.subscribe / subscriptions / unsubscribe` beside the existing `notifications.*` operations.
- `parseWhen(text, { tz, now })`: "tomorrow 6pm", "dec 22 6pm", "next monday 9am", "+2d", "+30m", `2026-12-22 18:00` or an ISO time, as a Date (DST like `resolveAt`).
- A broadcast file takes a `campaign` block (`name, at, endsAt, tz, hold, confirm, notify, spread, timeline, themeAt, onProblem, onBlocked, onNewPartner, freezeMinutes`), checked offline (`checkCampaign`); `file(...).campaign({...})`. An edit's or reply's `at` also takes `+7d` (after that server's own send) and `end` / `end+30m` (the campaign's end). An `exclude` entry takes `until`, `onRelease` (send, skip, ask) and `reason`.

## 0.7.0

- New `verifyRoles(client, partnerIds, { probe })`: asks the server (`POST /broadcasts/partners/check` with `roles: true`) whether each named role is real in the partner's server and pingable; each row has `roles: [{ name, id, status, discordName, color, why, via }]` (status: ok, not_in_server, deleted, not_mentionable, everyone, here, unknown).
- `resolvePings` reads each partner's `roleCheck` and adds `status` and `discordName` to each role. `plan` prints `PING giveaway Cyclone main=@Members 1317313732442980353 ok`; a role that is not ok / everyone / here is a WARN (`ROLE <partner> <role> <id> <why>`, code `role_problem`). `strictRoles(plan)` turns those into errors.
- `sends` and `postStats` carry `pingedActual` (`{ roles, everyone }`, what Discord resolved) and `pingMismatch` (saved role ids it did not resolve).

## 0.6.0

- A partner role may ping `@everyone` or `@here`: `setRole(client, partner, "main", { mention: "everyone" })` (`PUT .../roles/{name}` with `{ mention }`), and `roles.csv` takes `everyone` / `here` as the id. `PartnerRole` has `mention`; `id` is optional.
- Exclusions: a broadcast file takes `exclude: [{ partner | server | tag | group, from: "post" | "ping" | "codes" | "edits" | "replies" | "part:<id>" }]`, at file and part level (a part's own list means `part:<its id>` unless `from` is given); it is checked (one matcher, a valid `from`, a part that exists) and sent as the post's `settings.exclude` with source `file`. `file(...).exclude(...)` builds it. `pingOverrides` is accepted at file and part level too (part: `partSettings[i].pingOverrides`). A theme's `settings` may patch `ping`, `pingOverrides` and `exclude`.
- New `resolvePings(file, partners, date, { allowEveryone, groups })`: who each part pings at each partner (role chains `giveaway|main`, mention roles, `@everyone` gating, `ping` / `pingOverrides`, exclusions) with the server's rules. `plan` uses it: PING lines name `everyone` / `here` / roles, a role that is @everyone where that is not allowed is a warning (`Kenji main is @everyone but @everyone is not allowed`) and pings nobody, each exclusion is a warning naming rule and source, and a partner left out of the post gets no code lines. Also exported: `checkExclude`, `checkOverrides`.
- A role name may hold several Discord role ids (a server's pings are a set): `setRole(client, partner, "main", ["id1", "id2"])` (`PUT .../roles/{name}` takes `{ id }`, `{ ids: [...] }` or `{ mention }`, exactly one), `roles.csv` and the partner CSV's `role_<name>` take ids separated by space or semicolon, `PartnerRole.ids`. A ping of the name pings all of them. In a chain, `default` means the partner's default roles (all of them, mention defaults and its @here / @everyone flags included): `"ping": ["giveaway|default"]`. `resolvePings` and the plan's PING lines follow.
- `{partner.roles}` renders `@everyone` / `@here` for a partner that pings them (a legacy `pingEveryone` flag or a default mention role), and the message pings them once; `preview` renders the same.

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

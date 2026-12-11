# Changelog

## 0.2.2 (2026-12-11)

- Typed webhook events: `WebhookEvent` (a union narrowed by `type`), one `<Name>Event` and
  `<Name>Data` per event type, `WEBHOOK_EVENT_TYPES`.
- `verifyWebhook(rawBody, headers, secret)`: checks the Standard Webhooks signature and answers
  the typed event.

## 0.2.1

- `GET /links/domains/{host}/setup`: the setup snippets for a short-link domain (proxy or redirect).
- Link domains take and answer `pathPrefix` and `mode` (short links on a path of your own domain).
- `firstCommentDelayMinutes`: post the first comment a set number of minutes after the post.
- Preview parts carry `kind` (post, comment or reply).
- Channels answer `expiresAt` and `statusReason`; the API sends a `channel.expiring` webhook
  before a channel's access runs out.
- `GET /channels/{channelId}/options/{field}`: live options for a provider field.
- 689 operations (was 686).

## 0.2.0

- Every operation of the live API: 686 (was 270), and typed answers where 0.1.0 had `unknown`.
- `uploadFile` (resumable upload of any size, `resume`, `onProgress`), `importUrl`,
  `waitForMedia`, `waitUntilSettled`.
- `pages` follows the `X-Next-Cursor` header the server sends.
- `INSUFFICIENT_SCOPE` (403) names the missing scope in `IndravaError.data.required`.
- Breaking: `limits.channel` answers `{ limits, credits }` instead of a bare array.
- Post statuses now include `partial` and `media_pending`; short links are opt-in
  (`standard.links.shorten`, a target's `settings.links.shorten`, or `links.updateSettings`).

## 0.1.0

- Initial release: TypeScript SDK for the Indrava API.

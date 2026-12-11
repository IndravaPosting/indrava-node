# Changelog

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

// `client.broadcastFile`: the broadcast file flows with the client and the machine's host bound.
import type { Caller } from "./broadcast-call.ts";
import {
  applyBroadcast,
  diffSent,
  editBroadcast,
  exportSentBroadcast,
  replyBroadcast,
  resendBroadcast,
  unsendBroadcast,
} from "./broadcast-live.ts";
import { planBroadcast } from "./broadcast-plan.ts";
import type { BroadcastHost } from "./broadcast-prepare.ts";
import { previewBroadcast, sendBroadcast } from "./broadcast-send.ts";
import { validateBroadcastFile } from "./broadcast-validate.ts";

type Tail<F> = F extends (a: never, b: never, ...rest: infer R) => unknown ? R : never;

/**
 * The file functions of a client, each taking the file path (read through `host`) and the
 * options of the function it wraps: `plan(file, { test })`, `send(file, { follow })`,
 * `diff(file, postId)`, `apply`, `edit`, `reply`, `unsend(postId)`, `export(postId)`.
 * `validate` needs no host: it checks a parsed file offline.
 */
export function broadcastFile(client: Caller, host: BroadcastHost) {
  return {
    plan: (...a: Tail<typeof planBroadcast>) => planBroadcast(client, host, ...a),
    preview: (...a: Tail<typeof previewBroadcast>) => previewBroadcast(client, host, ...a),
    send: (...a: Tail<typeof sendBroadcast>) => sendBroadcast(client, host, ...a),
    diff: (...a: Tail<typeof diffSent>) => diffSent(client, host, ...a),
    apply: (...a: Tail<typeof applyBroadcast>) => applyBroadcast(client, host, ...a),
    edit: (...a: Tail<typeof editBroadcast>) => editBroadcast(client, host, ...a),
    reply: (...a: Tail<typeof replyBroadcast>) => replyBroadcast(client, host, ...a),
    unsend: (postId: string, options?: Parameters<typeof unsendBroadcast>[2]) =>
      unsendBroadcast(client, postId, options),
    resend: (postId: string, options: Parameters<typeof resendBroadcast>[2]) =>
      resendBroadcast(client, postId, options),
    export: (postId: string) => exportSentBroadcast(client, host, postId),
    validate: validateBroadcastFile,
  };
}

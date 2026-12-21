// A broadcast that is out, without a file: change its values, schedule its closing edit, reply,
// and read what each partner got.

import type { Manifest, Ping } from "./broadcast-types.ts";
import { idempotencyKey } from "./broadcast-wire.ts";
import type { Api, Input, Output } from "./operations.ts";

type Values = Record<string, string | number>;
type Edit = Omit<Input<"broadcasts.live.scheduledEdits.create">, "postId" | "at">;
type ScheduledEdit = Output<"broadcasts.live.scheduledEdits.list">[number];

/**
 * Merges `values` (every partner) and `perPartner` (`{ partnerId: values }`) into the post's live
 * values. `nextEditAt`: the time by which the sent messages show them (a re-edit is queued at
 * most once a minute; one already waiting keeps its earlier time).
 */
export const setValues = (
  client: Api,
  postId: string,
  values: Values = {},
  o: { perPartner?: Record<string, Values> } = {},
) => client.broadcasts.live.values.set({ postId, values, perPartner: o.perPartner });

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Schedules `patch` (the fields of `scheduledEdits.create`: `parts`, `embeds`, `buttons` ...) to
 * edit the sent messages at `at`. Asked again with the same time and patch it schedules nothing
 * and answers the edit already waiting (`created: false`).
 */
export async function closeAt(
  client: Api,
  postId: string,
  at: string | Date,
  patch: Edit,
): Promise<{ edit: ScheduledEdit; created: boolean }> {
  const when = new Date(at).toISOString();
  const waiting = await client.broadcasts.live.scheduledEdits.list({ postId });
  const found = waiting.find(
    (w) =>
      w.status === "pending" &&
      Date.parse(w.at) === Date.parse(when) &&
      // the stored change holds what the patch said (and may add what the API filled in)
      Object.entries(patch).every(([k, v]) => same(w.change[k], v)),
  );
  if (found) return { edit: found, created: false };
  await client.broadcasts.live.scheduledEdits.create({ postId, at: when, ...patch });
  const after = await client.broadcasts.live.scheduledEdits.list({ postId });
  const edit = after.find((w) => w.status === "pending" && Date.parse(w.at) === Date.parse(when));
  return { edit: edit as ScheduledEdit, created: true };
}

/**
 * Replies to part `partIndex` of a sent post in every partner's server, now. `parts` are the
 * reply's messages (text); `ping` is who it pings (default: nobody beyond the partner's defaults,
 * as a send). The same reply twice is sent once (idempotent by its content).
 */
export async function reply(
  client: Api,
  postId: string,
  partIndex: number,
  parts: string | string[],
  o: { ping?: Ping } = {},
): Promise<{ id: string }> {
  const post = await client.posts.get({ id: postId });
  const t = post.targets[0];
  if (!t) throw new Error(`Post ${postId} has no target`);
  const body = {
    parts: (Array.isArray(parts) ? parts : [parts]).map((text) => ({ text })),
    targets: [{ channelId: t.channelId, settings: { ...(o.ping && { ping: o.ping }) } }],
    includeBroadcast: true,
    replyToPostId: postId,
    replyPartIndex: partIndex,
    action: "now",
  };
  const key = await idempotencyKey({ name: postId } as Manifest, "reply", body);
  return client.posts.save({ ...body, idempotencyKey: key } as never) as Promise<{ id: string }>;
}

export type SentRow = {
  partnerId: string;
  partnerKey: string | null;
  partnerName: string | null;
  serverKey: string | null;
  partIndex: number;
  status: string;
  jumpUrl: string | null;
  clicks: number;
  /** roles (and here / everyone) this message pinged */
  pinged: string[];
  /** what Discord resolved of the mentions (absent before a send records it) */
  pingedActual?: { roles: string[]; everyone: boolean };
  /** role ids saved but not resolved by Discord */
  pingMismatch?: string[];
};

/** What each partner got of each part: its link to the message, its clicks and who it pinged. */
export async function sends(client: Api, postId: string): Promise<SentRow[]> {
  const rows = await client.broadcasts.sends.list({ postId, limit: 500 });
  return (rows as Extract<(typeof rows)[number], { partnerId: string }>[]).map((s) => ({
    partnerId: s.partnerId,
    partnerKey: s.partnerKey,
    partnerName: s.partnerName,
    serverKey: s.serverKey,
    partIndex: s.partIndex,
    status: s.status,
    jumpUrl: s.jumpUrl,
    clicks: s.clicks,
    pinged: s.pinged,
    ...((s as Partial<SentRow>).pingedActual && { pingedActual: (s as SentRow).pingedActual }),
    ...((s as SentRow).pingMismatch?.length && { pingMismatch: (s as SentRow).pingMismatch }),
  }));
}

// A broadcast that is out: timed edits and replies, edit, reply, diff, apply, unsend and export.
import { type Caller, op } from "./broadcast-call.ts";
import { loadBroadcastFile } from "./broadcast-file.ts";
import { NO_WAY_BACK } from "./broadcast-plan.ts";
import {
  type BroadcastHost,
  type Group,
  type PreparedBroadcast,
  prepareBroadcast,
} from "./broadcast-prepare.ts";
import type { Manifest } from "./broadcast-types.ts";
import {
  type Change,
  diffBroadcast,
  editOf,
  exportBroadcast,
  type Files,
  idempotencyKey,
  postBody,
  type Sent,
  stableJson,
  uncarded,
  wirePart,
} from "./broadcast-wire.ts";
import { InputError } from "./errors.ts";

/** Asks a person before something that cannot be undone; throws (a `InputError`) to stop. */
export type Confirm = (question: string) => Promise<void>;
/** Waits until a post is out; `code` is the exit code it earns (0 when every part went). */
export type Follow = (postId: string) => Promise<{ lines: string[]; code: number }>;
export type EditResult = { partnerId: string; partIndex: number; status: string; reason?: string };

const getPost = (client: Caller, id: string) => op<Sent>(client, "posts.get", { id });

/** What an edit-all answered: how many messages were edited, which failed, and the exit code (1 when any failed). */
export const editSummary = (results: EditResult[]) => {
  const failed = results.filter((r) => r.status === "failed");
  return {
    edited: results.filter((r) => r.status === "edited").length,
    total: results.length,
    failed,
    exitCode: (failed.length ? 1 : 0) as 0 | 1,
  };
};

/** The edit-all body of one of the file's edits; its files only when it changes them. */
export const wholePart = (
  m: Manifest,
  { part: partIndex, change }: Manifest["edits"][number],
  files: Files,
) => {
  const { part, own } = wirePart(change, files);
  const swaps = stableJson(change.media) !== stableJson(m.parts[partIndex]?.media);
  const { embeds = [], buttons = [], ...look } = own as Record<string, unknown>;
  return {
    partIndex,
    parts: [{ text: part.text, ...(swaps && { mediaIds: part.mediaIds }) }],
    embeds,
    buttons,
    ...(Object.keys(look).length && { partSettings: look }),
  };
};

/** A reply of the file to a sent post, now or `scheduledAt`. `again`: a new key, so it is sent again. */
export async function postReply(
  client: Caller,
  r: PreparedBroadcast,
  postId: string,
  x: Manifest["replies"][number],
  when: Record<string, unknown>,
  again = "",
) {
  const body = postBody(r.m, [x.message], r.to, r.files, {
    ...x.settings,
    replyToPostId: postId,
    replyPartIndex: x.part,
    // the post's codes are minted already: a reply mints none
    codes: undefined,
  });
  const key = await idempotencyKey(r.m, `reply-${x.id}`, body, again);
  return op<{ id: string }>(client, "posts.save", { ...body, ...when, idempotencyKey: key });
}

/** The timed edits and replies of a sent post, scheduled; what is already scheduled is left as it is. */
export async function scheduleLater(
  client: Caller,
  r: PreparedBroadcast,
  postId: string,
): Promise<string[]> {
  const lines: string[] = [];
  const now = Date.now();
  const waiting = r.m.edits.some((e) => e.at)
    ? await op<{ at: string; partIndex?: number }[]>(
        client,
        "broadcasts.live.scheduledEdits.list",
        {
          postId,
        },
      )
    : [];
  for (const e of r.m.edits) {
    if (!e.at) lines.push(`Edit ${e.id}: run "indrava broadcast edit" when you want it`);
    else if (+new Date(e.at) <= now) lines.push(`Edit ${e.id}: ${e.at} has passed, left out`);
    else if (
      waiting.some((w) => +new Date(w.at) === +new Date(e.at as string) && w.partIndex === e.part)
    )
      lines.push(`Edit ${e.id}: already scheduled for ${e.at}`);
    else {
      await op(client, "broadcasts.live.scheduledEdits.create", {
        postId,
        at: e.at,
        ...wholePart(r.m, e, r.files),
      });
      lines.push(`Edit ${e.id}: scheduled for ${e.at}`);
    }
  }
  for (const x of r.m.replies) {
    if (!x.at) lines.push(`Reply ${x.id}: run "indrava broadcast reply" when you want it`);
    else if (+new Date(x.at) <= now) lines.push(`Reply ${x.id}: ${x.at} has passed, left out`);
    else {
      const { id } = await postReply(client, r, postId, x, {
        action: "schedule",
        scheduledAt: x.at,
      });
      lines.push(`Reply ${x.id}: scheduled for ${x.at} as ${id}`);
    }
  }
  return lines;
}

type LiveOptions = { vars?: Record<string, string> };
/** The theme a sent post went out in, when the file still has it; else "none". */
export function usedTheme(
  post: Sent,
  file: string,
  host: BroadcastHost,
  vars?: Record<string, string>,
) {
  const used = post.theme ?? (post.targets[0]?.settings?.themeUsed as string | undefined);
  const names = Object.keys(loadBroadcastFile(host, file, vars).themes ?? {});
  return names.find((n) => n.toLowerCase() === used?.toLowerCase()) ?? "none";
}

/** The file, prepared for a post that is out: a test post stays with the test group. */
async function livePost(
  client: Caller,
  host: BroadcastHost,
  file: string,
  postId: string,
  options: LiveOptions,
) {
  const post = await getPost(client, postId);
  const r = await prepareBroadcast(client, host, file, {
    vars: options.vars,
    test: post.testMode === true,
    // the file is read in the theme the post went out in (the server's record), so an edit starts from that version
    theme: usedTheme(post, file, host, options.vars),
  });
  if (post.targets[0]?.channelId !== r.to.channelId)
    throw new InputError(`Post ${postId} did not go to ${r.group.name}`);
  return { post, r };
}

const one = <T extends { id: string }>(list: T[], what: string, pick?: string): T => {
  const found = pick ? list.find((x) => x.id === pick) : list.length === 1 ? list[0] : undefined;
  if (!found)
    throw new InputError(
      list.length
        ? `Say which ${what} with --id (${list.map((x) => x.id).join(", ")})`
        : `The file has no ${what}`,
    );
  return found;
};

/** Edits one of the file's edits into the sent messages of every partner. `pick`: the edit's id when the file has several. */
export async function editBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  postId: string,
  options: LiveOptions & { pick?: string; confirm?: Confirm } = {},
) {
  const { r } = await livePost(client, host, file, postId, options);
  const e = one(r.m.edits, "edit", options.pick);
  await options.confirm?.(`This edits part ${r.m.parts[e.part]?.id} in every partner's server.`);
  const results = await op<EditResult[]>(client, "broadcasts.posts.editAll", {
    postId,
    ...wholePart(r.m, e, r.files),
  });
  return { results, ...editSummary(results) };
}

/** Sends one of the file's replies to a sent post in every partner's server, and waits for it. */
export async function replyBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  postId: string,
  options: LiveOptions & {
    pick?: string;
    again?: boolean;
    confirm?: Confirm;
    follow: Follow;
  },
) {
  const { r } = await livePost(client, host, file, postId, options);
  const x = one(r.m.replies, "reply", options.pick);
  await options.confirm?.(
    `This replies to part ${r.m.parts[x.part]?.id} in every partner's server.`,
  );
  const { id } = await postReply(
    client,
    r,
    postId,
    x,
    { action: "now" },
    options.again ? new Date().toISOString() : "",
  );
  const done = await options.follow(id);
  return { id, lines: done.lines, exitCode: done.code };
}

/** What the file says differently from a sent post, per part, and the live values that start differently. */
export type BroadcastDiff = { changes: Change[]; values: Record<string, unknown> };

/** The lines `diff` shows: each changed field as `- was` and `+ is`, then the live values. */
export function diffLines(d: BroadcastDiff): string[] {
  const lines = d.changes.flatMap((c) =>
    Object.entries(c.fields).flatMap(([k, { from, to }]) => [
      `part ${c.id} ${k}`,
      `- ${stableJson(from) ?? ""}`,
      `+ ${stableJson(to) ?? ""}`,
    ]),
  );
  if (Object.keys(d.values).length)
    lines.push(`live values start at ${stableJson(d.values)} in the file`);
  return lines;
}

/** `indrava broadcast diff`: the file against a sent post; nothing changes. */
export async function diffSent(
  client: Caller,
  host: BroadcastHost,
  file: string,
  postId: string,
  options: LiveOptions = {},
): Promise<BroadcastDiff & { prepared: PreparedBroadcast; post: Sent }> {
  const { post, r } = await livePost(client, host, file, postId, options);
  const changes = diffBroadcast(r.m, post, r.files);
  const was = (post.targets[0]?.settings?.values ?? {}) as Record<string, unknown>;
  const values = Object.fromEntries(
    Object.entries(r.m.values).filter(([k, v]) => stableJson(was[k]) !== stableJson(v)),
  );
  return { changes, values, prepared: r, post };
}

/** `indrava broadcast apply`: edits every changed part of a sent post to what the file says. `results` is empty when nothing differs. */
export async function applyBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  postId: string,
  options: LiveOptions & { confirm?: Confirm } = {},
) {
  const d = await diffSent(client, host, file, postId, options);
  if (!d.changes.length)
    return { ...d, applied: false, results: [] as EditResult[], ...editSummary([]) };
  const back = uncarded(d.prepared.m, d.post);
  if (back.length) throw new InputError(`Part ${back.join(", ")}: ${NO_WAY_BACK}`);
  await options.confirm?.(
    `${diffLines(d).join("\n")}\nThis edits ${d.changes.length} part(s) in every server.`,
  );
  const results: EditResult[] = [];
  for (const c of d.changes)
    results.push(
      ...(await op<EditResult[]>(client, "broadcasts.posts.editAll", { postId, ...editOf(c) })),
    );
  return { ...d, applied: true, results, ...editSummary(results) };
}

type Unsent = { partnerId: string; partIndex: number; status: string; reason?: string };
/** Deletes a broadcast's messages from Discord: all, some partners' (`partners`) or one part's (`part`, from 1). */
export async function unsendBroadcast(
  client: Caller,
  postId: string,
  options: { partners?: string[]; part?: number; confirm?: Confirm } = {},
) {
  const partners = options.partners ?? [];
  const what = [
    options.part ? `part ${options.part}` : "every part",
    partners.length ? `from ${partners.join(", ")}` : "from every partner's server",
  ].join(" ");
  await options.confirm?.(`This deletes ${what} of post ${postId}. It cannot be undone.`);
  const results = await op<Unsent[]>(client, "broadcasts.posts.deleteAll", {
    postId,
    ...(partners.length && { partnerIds: partners }),
    ...(options.part && { partIndex: options.part - 1 }),
  });
  if (!results.length)
    throw new InputError(
      "Nothing was deleted: the post has no sent message that matches (check the partner keys and the part)",
    );
  const failed = results.filter((r) => r.status === "failed");
  return {
    results,
    deleted: results.filter((r) => r.status === "deleted").length,
    exitCode: (failed.length ? 1 : 0) as 0 | 1,
  };
}

/** A sent post as the YAML of a broadcast file (its uploaded files by media id). */
export async function exportSentBroadcast(client: Caller, host: BroadcastHost, postId: string) {
  const [post, groups] = await Promise.all([
    getPost(client, postId),
    op<Group[]>(client, "broadcasts.groups.list"),
  ]);
  const group = groups.find((g) => g.channelId === post.targets[0]?.channelId);
  if (!group || post.targets.length !== 1)
    throw new InputError("This post is no partner broadcast of one group");
  const clientName = post.clientId
    ? (await op<{ id: string; name: string }[]>(client, "clients.list")).find(
        (c) => c.id === post.clientId,
      )?.name
    : undefined;
  return exportBroadcast(host, post, group.name, clientName);
}

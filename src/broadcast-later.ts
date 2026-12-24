// The timed edits and replies of a broadcast file against what a sent post has waiting: matched
// by name (the mark each scheduled copy carries), planned, then applied. Nothing here sends a
// message now: a reply is only ever scheduled for a time still ahead.
import { type Caller, op } from "./broadcast-call.ts";
import { NAME } from "./broadcast-file.ts";
import type { Manifest, Obj } from "./broadcast-types.ts";
import { idempotencyKey, type Sent, stableJson } from "./broadcast-wire.ts";

const EDITS = "broadcasts.live.scheduledEdits";
export const EDIT_MARK = "file-edit:";
export const REPLY_MARK = "file-reply:";

/** One timed edit or reply of the file: its name, its `at` as written, and the body that makes it. */
export type Wanted = { name: string; at?: string; partIndex: number; body: Obj };
export type LaterAction =
  | "create"
  | "move"
  | "rewrite"
  /** only the mark changes: a copy an older version made is given its name */
  | "adopt"
  | "cancel"
  | "unchanged"
  /** it already ran (or was sent): never made again under the same name */
  | "ran"
  /** its time has passed: nothing is run or sent from here */
  | "past"
  | "unresolved"
  /** it has no time: run by hand */
  | "manual"
  /** not from the file: never touched */
  | "foreign"
  /** a campaign's post: its edits and replies are the campaign's */
  | "campaign";
export type LaterItem = {
  kind: "edit" | "reply";
  action: LaterAction;
  name?: string;
  /** the scheduled edit, or the reply's post */
  id?: string;
  from?: string;
  to?: string;
  note?: string;
  /** what apply writes */
  body?: Obj;
};
const WRITES: LaterAction[] = ["create", "move", "rewrite", "adopt", "cancel"];
/** Whether apply has something to do for it. */
export const writes = (x: LaterItem) => WRITES.includes(x.action);

const UNIT = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
/**
 * When a file's `at` falls for a post that is no campaign's: "+7d" from its send, "end" and
 * "end+30m" from the file's `ends`, anything else is the time itself. Undefined when it has
 * nothing to count from. (The campaign's own grammar is the server's: core/campaign-at.ts.)
 */
export function whenOf(at: string, ctx: { sentAt?: string | null; ends?: string }) {
  const m = /^(end)?(?:([+-])(\d+)([smhdw]))?$/.exec(at);
  if (!m) return new Date(at);
  const from = m[1] ? ctx.ends : ctx.sentAt;
  if (!from) return undefined;
  const off = m[2] ? (m[2] === "-" ? -1 : 1) * Number(m[3]) * UNIT[m[4] as "s"] : 0;
  return new Date(+new Date(from) + off);
}

/** A reply's post body with the mark its scheduled copy is found by. */
export const markReply = (body: Obj, mark: string): Obj => {
  const [t, ...rest] = body.targets as { settings: Obj }[];
  return {
    ...body,
    targets: [{ ...t, settings: { ...t?.settings, campaignMark: mark } }, ...rest],
  };
};

type Row = {
  id: string;
  at?: string | null;
  status: string;
  state: "live" | "ran" | "gone";
  mark?: string;
  partIndex?: number;
  /** whether it says what this body says (its mark aside) */
  same(body: Obj): boolean;
};
type EditRow = { id: string; at: string; status: string; change: Obj };

const EDIT_KEYS = ["partIndex", "parts", "embeds", "buttons", "partSettings"];
async function editRows(client: Caller, postId: string): Promise<Row[]> {
  const rows = await op<EditRow[]>(client, `${EDITS}.list`, { postId, status: "all" });
  return rows.map((r) => ({
    id: r.id,
    at: r.at,
    status: r.status,
    state: r.status === "pending" ? "live" : r.status === "cancelled" ? "gone" : "ran",
    ...(typeof r.change.mark === "string" && { mark: r.change.mark }),
    partIndex: (r.change.partIndex as number | undefined) ?? 0,
    same: (b: Obj) =>
      EDIT_KEYS.every((k) => stableJson(r.change[k] ?? null) === stableJson(b[k] ?? null)),
  }));
}

const WAITING = ["scheduled", "pending_approval", "media_pending"];
const words = (parts: Sent["parts"]) => stableJson(parts.map((p) => [p.text, p.mediaIds ?? []]));
async function replyRows(client: Caller, post: Sent): Promise<Row[]> {
  const found: Sent[] = [];
  let cursor: string | undefined;
  // shortcut: reads the channel's posts made since this one (the API has no filter by the post replied to), use that filter when there is one
  for (;;) {
    const page = await op<Sent[]>(client, "posts.list", {
      channelId: post.targets[0]?.channelId,
      limit: 100,
      ...(cursor && { cursor }),
    });
    found.push(...page.filter((p) => p.targets[0]?.settings?.replyToPostId === post.id));
    const last = page.at(-1);
    // newest first: a reply is never older than its post
    const older = post.createdAt && last?.createdAt && last.createdAt < post.createdAt;
    if (page.length < 100 || !last || older) break;
    cursor = last.id;
  }
  return found.map((p) => {
    const s = p.targets[0]?.settings ?? {};
    const status = p.status ?? "";
    return {
      id: p.id,
      at: p.scheduledAt,
      status,
      state: WAITING.includes(status) ? "live" : status === "draft" ? "gone" : "ran",
      ...(typeof s.campaignMark === "string" && { mark: s.campaignMark }),
      partIndex: (s.replyPartIndex as number | undefined) ?? 0,
      same: (b: Obj) => {
        const want = (b.targets as { settings: Obj }[])[0]?.settings ?? {};
        return (
          words(p.targets[0]?.parts ?? p.parts) === words(b.parts as Sent["parts"]) &&
          Object.entries(want).every(
            ([k, v]) =>
              k === "campaignMark" || v === undefined || stableJson(s[k]) === stableJson(v),
          )
        );
      },
    };
  });
}

function plan(
  kind: LaterItem["kind"],
  want: Wanted[],
  rows: Row[],
  ctx: Parameters<typeof whenOf>[1],
  now: number,
): LaterItem[] {
  const prefix = kind === "edit" ? EDIT_MARK : REPLY_MARK;
  const stamp = (body: Obj, mark: string) =>
    kind === "edit" ? { ...body, mark } : markReply(body, mark);
  const when = want.map((w) => (w.at === undefined ? undefined : whenOf(w.at, ctx)));
  // a copy still waiting is matched before one that ran
  const free = new Set(
    rows
      .filter((r) => r.state !== "gone")
      .sort((a, b) => +(b.state === "live") - +(a.state === "live")),
  );
  const mine = new Map<number, Row>();
  const claim = (ok: (w: Wanted, i: number, r: Row) => boolean) =>
    want.forEach((w, i) => {
      const r = mine.has(i) ? undefined : [...free].find((x) => ok(w, i, x));
      if (!r) return;
      mine.set(i, r);
      free.delete(r);
    });
  claim((w, _i, r) => r.mark === prefix + w.name);
  // older versions marked by position: matched once, the name is written on the first apply
  claim((_w, i, r) => r.mark === `${prefix}${i}`);
  // and an older `send` set no mark: the copy at the same time on the same part is this one
  claim(
    (w, i, r) =>
      r.state === "live" &&
      r.mark === undefined &&
      !!r.at &&
      +new Date(r.at) === Number(when[i]) &&
      r.partIndex === w.partIndex,
  );

  const items = want.map((w, i): LaterItem => {
    const row = mine.get(i);
    const at = when[i];
    const mark = NAME.test(w.name) ? prefix + w.name : undefined;
    const item = { kind, name: w.name, ...(row && { id: row.id, from: row.at ?? undefined }) };
    if (row?.state === "ran")
      return {
        ...item,
        action: "ran",
        note: `already ${row.status}: not made again (a new run needs a new name)`,
      };
    if (w.at === undefined)
      return row
        ? { ...item, action: "cancel", note: "it has no time in the file any more" }
        : { ...item, action: "manual" };
    if (!at || Number.isNaN(+at))
      return {
        ...item,
        action: "unresolved",
        note: `"${w.at}" has nothing to count from${w.at.startsWith("end") ? ": give the file ends:" : ""}`,
      };
    const to = at.toISOString();
    if (+at <= now)
      return {
        ...item,
        to,
        action: "past",
        note: `past, skipped: ${kind === "reply" ? "send it with broadcast reply" : "run it with broadcast edit"}`,
      };
    const body = mark ? stamp(w.body, mark) : w.body;
    const unnamed = mark
      ? {}
      : { note: "its id is no name (a-z, 0-9, - and _): found by its time only" };
    if (!row) return { ...item, ...unnamed, to, body, action: "create" };
    const moved = +new Date(row.at ?? 0) !== +at;
    const action = !row.same(w.body)
      ? "rewrite"
      : moved
        ? "move"
        : mark && row.mark !== mark
          ? "adopt"
          : "unchanged";
    return { ...item, ...unnamed, to, body, action };
  });
  for (const r of free)
    if (r.state === "live")
      items.push(
        r.mark?.startsWith(prefix)
          ? {
              kind,
              action: "cancel",
              id: r.id,
              from: r.at ?? undefined,
              name: r.mark.slice(prefix.length),
              note: "it left the file",
            }
          : {
              kind,
              action: "foreign",
              id: r.id,
              from: r.at ?? undefined,
              note: "not from the file: left alone",
            },
      );
  return items;
}

/** What the file's timed edits and replies ask of a sent post, against what it has scheduled. Reads only. */
export async function planLater(
  client: Caller,
  post: Sent,
  ends: string | undefined,
  want: { edits: Wanted[]; replies: Wanted[] },
  now = Date.now(),
): Promise<LaterItem[]> {
  // a campaign makes and moves its own, per server (campaign update): two hands on them would fight
  if (post.source === "broadcast_run")
    return want.edits.length + want.replies.length
      ? [
          {
            kind: "edit",
            action: "campaign",
            note: "a campaign's post: its timed edits and replies are the campaign's, change them with indrava campaign update",
          },
        ]
      : [];
  const ctx = {
    ends,
    sentAt: post.targets[0]?.publishedAt ?? post.scheduledAt ?? post.createdAt,
  };
  // nothing timed in the file: what is scheduled is still read, to cancel what left the file
  return [
    ...plan("edit", want.edits, await editRows(client, post.id), ctx, now),
    ...plan("reply", want.replies, await replyRows(client, post), ctx, now),
  ];
}

/** Writes a plan: scheduled edits are made, changed or cancelled; replies only ever scheduled, never sent now. */
export async function applyLater(
  client: Caller,
  post: Sent,
  m: Manifest,
  items: LaterItem[],
): Promise<LaterItem[]> {
  const done: LaterItem[] = [];
  for (const x of items.filter(writes)) {
    const change = x.action !== "create" && x.action !== "cancel";
    // the plan is minutes old at most, but a reply is a message: never one whose time has come
    if (x.to && +new Date(x.to) <= Date.now()) continue;
    if (x.kind === "edit") {
      if (x.action === "create")
        await op(client, `${EDITS}.create`, { postId: post.id, at: x.to, ...x.body });
      else if (change) await op(client, `${EDITS}.update`, { id: x.id, at: x.to, ...x.body });
      else await op(client, `${EDITS}.cancel`, { id: x.id });
    } else if (x.action === "cancel") await op(client, "posts.remove", { id: x.id });
    else {
      const { id } = await op<{ id: string }>(client, "posts.save", {
        ...x.body,
        action: "schedule",
        scheduledAt: x.to,
        ...(change
          ? { id: x.id }
          : // the same reply for the same time is the same post: a retry schedules nothing twice
            {
              idempotencyKey: await idempotencyKey(m, `reply-${x.name}`, x.body as Obj, x.to ?? ""),
            }),
      });
      x.id = id;
    }
    done.push(x);
  }
  return done;
}

const SAYS: Partial<Record<LaterAction, string>> = {
  ran: "already ran",
  foreign: "not from the file",
};
/** One line per timed edit and reply: what apply does with it, or why it leaves it. */
export const laterLines = (items: LaterItem[]): string[] =>
  items.map((x) =>
    x.action === "campaign"
      ? `edits and replies\t${x.note}`
      : [
          `${x.kind} ${x.name ?? x.id}`,
          SAYS[x.action] ?? x.action,
          x.from && x.to && +new Date(x.from) !== +new Date(x.to)
            ? `${new Date(x.from).toISOString()} -> ${x.to}`
            : (x.to ?? (x.from ? new Date(x.from).toISOString() : "")),
          x.note ?? "",
        ]
          .filter(Boolean)
          .join("\t"),
  );

// Sending a broadcast file, and showing one partner's message first.
import { type Caller, op } from "./broadcast-call.ts";
import { fillCode, previewCode } from "./broadcast-codes.ts";
import type { MediaFile } from "./broadcast-html.ts";
import { type Confirm, type Follow, scheduleLater, wholePart } from "./broadcast-live.ts";
import { checkOnly } from "./broadcast-only.ts";
import { checkBroadcast, fileLinkProblems, planOf, type Server } from "./broadcast-plan.ts";
import {
  type BroadcastHost,
  type PreparedBroadcast,
  prepareBroadcast,
} from "./broadcast-prepare.ts";
import { idempotencyKey, postBody, wirePart } from "./broadcast-wire.ts";
import { InputError } from "./errors.ts";
import { wireThemes } from "./themes.ts";

/**
 * The POST /posts body a send makes of a prepared file (no action, time or key yet). The base goes
 * out with its themes: the server picks the theme when the post sends, so a scheduled one gets
 * that day's (`theme` here overrides the file's choice, e.g. "auto" for a campaign).
 */
export function sendBody(
  r: PreparedBroadcast,
  settings: Record<string, unknown> = {},
  o: { later?: boolean } = {},
) {
  const { base } = r;
  const themed = base.themes
    ? { themes: wireThemes(base, r.files), theme: base.theme ?? "auto" }
    : {};
  const body = postBody(base, base.parts, r.to, r.files, { ...themed, ...settings });
  // a campaign's post carries the file's timed edits and replies: the server makes them for each
  // post it sends (the start and every late wave), `at` read per server ("+7d", "end+30m", a time)
  if (!o.later) return body;
  return {
    ...body,
    edits: r.m.edits.filter((e) => e.at).map((e) => ({ at: e.at, ...wholePart(r.m, e, r.files) })),
    replies: r.m.replies
      .filter((x) => x.at)
      .map((x) => {
        const b = postBody(r.m, [x.message], r.to, r.files, {
          ...x.settings,
          replyPartIndex: x.part,
          codes: undefined,
        }) as { parts: unknown; targets: { settings: unknown }[] };
        return { at: x.at, parts: b.parts, settings: b.targets[0]?.settings };
      }),
  };
}

/** `at`: the day to show or send as (a theme is picked by it); `theme`: a name, "auto" or "none". */
type RunOptions = { test?: boolean; vars?: Record<string, string>; at?: Date; theme?: string };
type Send = {
  partIndex: number;
  status: string;
  partnerName: string | null;
  error: string | null;
  jumpUrl?: string | null;
};

/**
 * `indrava broadcast send`: checks the file (as `plan` does), and when nothing stops it sends it
 * and waits until every part is out. Not sent: `sent` is false and `plan` says why (exit code 1).
 * The same file sent again returns the first post; `again` sends a new one with new codes.
 * `confirm` is asked before a live send (a test send needs none); `progress` hears "Post id: waiting".
 * `only`: partners or servers of the group by id, key or name: the send goes to them alone, and
 * codes are made for them alone.
 */
export async function sendBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  options: RunOptions & {
    again?: boolean;
    only?: string[];
    confirm?: Confirm;
    follow: Follow;
    progress?: (message: string) => void;
  },
) {
  const again = options.again ? new Date().toISOString() : "";
  const r = await prepareBroadcast(client, host, file, options);
  const whole = await checkBroadcast(client, r);
  const narrowed = options.only?.length
    ? await checkOnly(client, r, whole, options.only)
    : undefined;
  const check = narrowed?.check ?? whole;
  if (check.errors.length) return { sent: false as const, plan: planOf(r, check, 1), exitCode: 1 };
  const test = r.to.test;
  const reach = check.servers.reduce((n, s) => n + s.picked.length, 0);
  if (!test) await options.confirm?.(`This sends ${r.m.name} to ${reach} real partners.`);
  // --again: a new set of codes under new keys
  const body = sendBody(r, {
    ...(again && { codesAgain: true }),
    // the server sends to, and mints for, the partners a post names
    ...(narrowed && { partners: narrowed.partnerIds.join(",") }),
  });
  const { id } = await op<{ id: string }>(client, "posts.save", {
    ...body,
    // the same content again on purpose (only a send takes it, not a check)
    ...((again || r.m.allowDuplicate) && { allowDuplicate: true }),
    action: "now",
    idempotencyKey: await idempotencyKey(r.m, test ? "test" : "live", body, again),
  });
  options.progress?.(`Post ${id}: waiting until every part is out`);
  const done = await options.follow(id);
  const sends = await op<Send[]>(client, "broadcasts.sends.list", { postId: id, limit: 500 });
  const parts = r.m.parts.map((p, i) => {
    const mine = sends.filter((s) => s.partIndex === i);
    return {
      part: p.id,
      sent: mine.filter((s) => s.status === "sent").length,
      failed: mine
        .filter((s) => s.status === "failed")
        .map((s) => ({ partner: s.partnerName, error: s.error })),
    };
  });
  const later = done.code ? [] : await scheduleLater(client, r, id);
  return {
    sent: true as const,
    id,
    test,
    parts,
    later,
    sends,
    /** what the wait printed */
    followLines: done.lines,
    /** the wait's own code (what `--json` shows as `exitCode`) */
    followCode: done.code,
    /** 0 all out, 1 the wait failed or a part failed somewhere */
    exitCode: done.code || (parts.some((p) => p.failed.length) ? 1 : 0),
  };
}

/** The partner a preview shows when none is named: the group's only one. */
async function onlyPartner(client: Caller, r: PreparedBroadcast): Promise<string> {
  const { servers } = await op<{ servers: Server[] }>(client, "broadcasts.preview", {
    dryRun: true,
    groupId: r.group.id,
    ...(r.to.test && { audience: "test" }),
  });
  const keys = servers.flatMap((s) => s.picked);
  if (keys.length !== 1)
    throw new InputError(
      `--partner <key> says whose message to show${keys.length ? ` (${keys.join(", ")})` : ""}`,
    );
  return keys[0] as string;
}

/** One part as one partner's server would show it: the message as Discord gets it, and what is missing. */
export type PreviewPart = {
  id: string;
  media: (MediaFile & { mime: string })[];
  /** the message exactly as Discord gets it, and the rest of the preview answer */
  message?: unknown;
  missing: string[];
  warning: string | null;
  [more: string]: unknown;
};

/**
 * `indrava broadcast preview`: each part as one partner's server would see it (`partner`: its key;
 * the group's only partner when left out). `mint` (with `test`) makes a real test code. Nothing is
 * sent. `exitCode` is 1 when a `{value.x}` has no value.
 */
export async function previewBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  options: RunOptions & { partner?: string; mint?: boolean },
) {
  const test = options.test === true;
  const r = await prepareBroadcast(client, host, file, options);
  const key = options.partner ?? (await onlyPartner(client, r));
  const partner = await op<{ id: string; username: string | null; avatarUrl: string | null }>(
    client,
    "broadcasts.partners.byKey",
    { key },
  );
  const suggested = await previewCode(client, r, partner.id, { mint: options.mint === true, test });
  const roles = r.m.parts.some((p) => p.text.includes("{partner.roles}"));
  const fileOf = async (f: string): Promise<MediaFile & { mime: string }> => {
    const x = await op<{ url: string; mime: string; name: string }>(client, "media.get", {
      id: r.files.media[f] ?? f,
    });
    return { ...x, video: x.mime.startsWith("video/"), picture: x.mime.startsWith("image/") };
  };
  const parts: PreviewPart[] = await Promise.all(
    r.m.parts.map(async (p, i) => {
      const media = await Promise.all(p.media.map(fileOf));
      const pings =
        (roles ? p.text.includes("{partner.roles}") : i === 0) &&
        !["false", "off"].includes(String(r.m.settings.partnerPings));
      return {
        id: p.id,
        media,
        ...(await op<{ missing: string[]; warning: string | null }>(client, "broadcasts.preview", {
          partnerId: partner.id,
          groupId: r.group.id,
          text: fillCode(p.text, suggested),
          partSettings: fillCode(
            { ...r.m.settings, id: p.id, ...wirePart(p, r.files).own },
            suggested,
          ),
          files: media.map(({ name, mime }) => ({ name, mime })),
          values: r.m.values,
          partnerPings: pings,
          ...(r.m.settings.mentions !== undefined && { mentions: r.m.settings.mentions }),
          ...(test && { audience: "test" }),
        })),
      };
    }),
  );
  const missing = [
    ...parts.flatMap((s) => s.missing.map((k) => `part ${s.id}: {${k}} has no value`)),
    // a link or button address that renders empty or not http(s): Discord would refuse the message
    ...fileLinkProblems(r.m, suggested ? [suggested] : []),
  ];
  return {
    partner: key,
    /** the partner's name and picture, for drawing the page */
    who: { name: partner.username ?? "Indrava", picture: partner.avatarUrl },
    parts,
    theme: r.theme,
    missing,
    exitCode: (missing.length ? 1 : 0) as 0 | 1,
  };
}

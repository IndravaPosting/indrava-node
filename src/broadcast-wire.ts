// A broadcast file as the API takes it: post bodies, keys, and a sent post compared with the file.
import type { FileHost } from "./broadcast-file.ts";
import { eachPicture, isObj, LOOK, POLL } from "./broadcast-file.ts";
import type { Button, Manifest, Obj, Part } from "./broadcast-types.ts";
import { InputError } from "./errors.ts";

/** Uploaded files: path to media id, and path to the lasting address of an embed's picture. */
export type Files = { media: Record<string, string>; pictures: Record<string, string> };

const withPictures = (embeds: Obj[], files: Files): Obj[] =>
  embeds.map((e) => eachPicture(e, (url) => files.pictures[url] ?? url));
/** One part as `parts[i]` and `partSettings[i]` take it. */
export const wirePart = (p: Part, files: Files) => ({
  part: {
    text: p.text,
    mediaIds: p.media.map((f) => files.media[f] ?? f),
    ...(p.delay !== undefined && { delaySeconds: p.delay }),
  },
  own: {
    ...p.look,
    ...(p.embeds.length && { embeds: withPictures(p.embeds, files) }),
    ...(p.buttons.length && { buttons: p.buttons }),
  },
});

/** The POST /posts body of these parts (no action, time or key yet). */
export function postBody(
  m: Manifest,
  parts: Part[],
  to: { channelId: string; clientId?: string; test: boolean },
  files: Files,
  settings: Obj = {},
): Obj {
  const sent = parts.map((p) => wirePart(p, files));
  return {
    parts: sent.map((x) => x.part),
    targets: [
      {
        channelId: to.channelId,
        settings: {
          ...m.settings,
          ...(m.codes && { codes: { fileName: m.name, ...m.codes } }),
          ...settings,
          ...(Object.keys(m.values).length && { values: m.values }),
          // the id lets the server match `part:<id>` exclusions; without it, it counts by position
          partSettings: sent.map((x, i) => ({ id: parts[i]?.id, ...x.own })),
          ...(to.test && { audience: "test" }),
        },
      },
    ],
    includeBroadcast: true,
    ...(to.clientId && { clientId: to.clientId }),
    ...(to.test && { testMode: true }),
  };
}

/** JSON with its keys in order: the same content is the same text. */
export const stableJson = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    isObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x,
  );
/** The same file gives the same key, so a second run returns the first post instead of sending. */
export async function idempotencyKey(
  m: Manifest,
  what: string,
  body: Obj,
  again = "",
): Promise<string> {
  const bytes = new TextEncoder().encode(stableJson(body) + again);
  const hex = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `broadcast:${what}:${m.name.slice(0, 60)}:${hex.slice(0, 32)}`;
}

// ---- a sent post, compared with the file or turned into one ----

export type Sent = {
  id: string;
  clientId?: string | null;
  testMode?: boolean;
  /** the theme the post went out in (also settings.themeUsed of a target) */
  theme?: string | null;
  createdAt?: string;
  status?: string;
  scheduledAt?: string | null;
  /** "broadcast_run": a campaign made the post */
  source?: string | null;
  parts: { text: string; mediaIds?: string[]; delaySeconds?: number }[];
  targets: {
    channelId: string;
    parts?: Sent["parts"] | null;
    settings?: Obj;
    publishedAt?: string | null;
  }[];
};

const embedsFrom = (v: unknown): Obj[] => {
  const found = typeof v === "string" ? (v.trim() ? JSON.parse(v) : []) : (v ?? []);
  return (Array.isArray(found) ? found : [found]) as Obj[];
};
const buttonsFrom = (v: unknown): Button[] =>
  Array.isArray(v)
    ? (v as Button[])
    : String(v ?? "")
        .split("\n")
        .filter((l) => l.trim())
        .map((line) => {
          // the address stands after the last bar outside braces: a label may hold one
          // ({emoji:x|fallback}) and so may the address ({code.url|https://…})
          const [, label = "", url = "", off] =
            /^(.*?)\|\s*((?:\{[^{}]*\}|[^\s|])*)\s*(\|\s*disabled\s*)?$/i.exec(line) ?? [];
          return { label: label.trim(), url, ...(off && { disabled: true }) };
        });

/** Each part of a sent post as the manifest writes one. */
export function partsOfPost(post: Sent): Part[] {
  const t = post.targets[0];
  const { partSettings, values: _v, ...shared } = t?.settings ?? {};
  return (t?.parts ?? post.parts).map((p, i) => {
    const own = (Array.isArray(partSettings) ? partSettings[i] : (partSettings as Obj)?.[i]) as Obj;
    const s: Obj = { ...shared, ...own };
    const look = Object.fromEntries(
      [...LOOK, ...POLL, "media"].flatMap((k) =>
        s[k] === undefined || s[k] === "" ? [] : [[k, s[k]]],
      ),
    );
    if (typeof look.blocks === "string") look.blocks = JSON.parse(look.blocks);
    return {
      id: String(i + 1),
      text: p.text,
      media: p.mediaIds ?? [],
      ...(p.delaySeconds && { delay: p.delaySeconds }),
      embeds: embedsFrom(s.embeds),
      buttons: buttonsFrom(s.buttons),
      look,
    };
  });
}

export type Change = {
  part: number;
  id: string;
  fields: Record<string, { from: unknown; to: unknown }>;
};
/** What the file says differently from the sent post, per part. */
export function diffBroadcast(m: Manifest, post: Sent, files: Files): Change[] {
  const sent = partsOfPost(post);
  if (sent.length !== m.parts.length)
    throw new InputError(
      `The post has ${sent.length} parts and the file ${m.parts.length}: a sent post cannot gain or lose parts`,
    );
  return m.parts.flatMap((p, i) => {
    const was = sent[i] as Part;
    const now = {
      text: p.text,
      embeds: withPictures(p.embeds, files),
      buttons: p.buttons,
      media: p.media.map((f) => files.media[f] ?? f),
      ...p.look,
    };
    const before: Obj = {
      text: was.text,
      embeds: was.embeds,
      buttons: was.buttons,
      media: was.media,
      ...was.look,
    };
    const fields = Object.fromEntries(
      Object.entries(now).flatMap(([k, to]) =>
        stableJson(before[k] ?? null) === stableJson(to ?? null)
          ? []
          : [[k, { from: before[k], to }]],
      ),
    );
    return Object.keys(fields).length ? [{ part: i, id: p.id, fields }] : [];
  });
}

/** Whether a part goes out as a card: Discord never turns a sent card back into a classic message. */
export const isCard = (p: Part) => p.look.layout === "card" || p.look.blocks !== undefined;
/** Parts a card was sent for that the file now writes as a classic message. */
export const uncarded = (m: Manifest, post: Sent): string[] => {
  const sent = partsOfPost(post);
  return m.parts.filter((p, i) => sent[i] && isCard(sent[i]) && !isCard(p)).map((p) => p.id);
};

/** Whether Discord cannot make `was` into `now` in place: the message would be deleted and sent again. */
export const replaces = (was: Part, now: Part) =>
  isCard(was) !== isCard(now) && (isCard(was) || was.media.length + now.media.length > 0);
/** Parts whose change the API makes by deleting the message and sending it again: a card going back to classic, a classic message with files becoming a card. */
export const replaced = (m: Manifest, post: Sent): string[] => {
  const sent = partsOfPost(post);
  return m.parts.filter((p, i) => sent[i] && replaces(sent[i], p)).map((p) => p.id);
};

/** The edit-all body of one changed part. */
export function editOf(c: Change): Obj {
  const { text, embeds, buttons, media, ...look } = c.fields;
  return {
    partIndex: c.part,
    ...((text || media) && {
      parts: [{ ...(text && { text: text.to }), ...(media && { mediaIds: media.to }) }],
    }),
    ...(embeds && { embeds: embeds.to }),
    ...(buttons && { buttons: buttons.to }),
    ...(Object.keys(look).length && {
      partSettings: Object.fromEntries(Object.entries(look).map(([k, v]) => [k, v.to])),
    }),
  };
}

/** A sent post as a manifest: the same message, with its uploaded files by media id. */
export function exportBroadcast(
  host: FileHost,
  post: Sent,
  group: string,
  client?: string,
): string {
  const s = post.targets[0]?.settings ?? {};
  const {
    partSettings: _p,
    values,
    embeds: _e,
    buttons: _b,
    audience: _a,
    confirm: _c,
    codes,
    codesAgain: _again,
    ...rest
  } = s as Obj;
  const settings = Object.fromEntries(
    Object.entries(rest).filter(
      ([k, v]) => ![...LOOK, ...POLL].includes(k) && k !== "media" && v !== "" && v != null,
    ),
  );
  const parts = partsOfPost(post).map(({ id, text, media, delay, embeds, buttons, look }) => {
    const { media: files, pollOptions, pollMultiple, pollDurationMinutes, ...own } = look;
    return {
      id,
      ...(delay && { delay: `${delay}s` }),
      ...(pollOptions
        ? {
            poll: {
              question: text,
              answers: String(pollOptions).split("\n"),
              ...(pollMultiple === true && { multiple: true }),
              ...(pollDurationMinutes !== undefined && { duration: `${pollDurationMinutes}m` }),
            },
          }
        : text && { text }),
      ...(media.length && { media: media.length === 1 ? media[0] : media }),
      ...own,
      ...(files !== undefined && { files }),
      ...(embeds.length === 1 ? { embed: embeds[0] } : embeds.length && { embeds }),
      ...(buttons.length && { buttons }),
    };
  });
  return host.stringify({
    name: `post-${post.id.slice(0, 8)}`,
    group,
    ...(client && { client }),
    ...(isObj(codes) && { codes }),
    ...(isObj(values) && Object.keys(values).length && { liveValues: values }),
    ...(Object.keys(settings).length && { settings }),
    parts,
  });
}

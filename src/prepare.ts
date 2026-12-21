// What a post body needs before it is sent: channels by name, local files uploaded, and a
// post-level `campaign` turned into each target's utm_campaign. No disk access here: the caller
// says what a local file is (`isFile`) and how it is uploaded (`upload`).
import { type ChannelSource, type Resolved, resolveChannelWords } from "./channels.ts";
import { InputError } from "./errors.ts";

type Part = { text?: string; mediaIds?: string[] };
type Target = { channelId: string; parts?: Part[] | null; settings?: Record<string, unknown> };

/**
 * `channels` ("all" or words) and every target's `channelId` word become targets with ids;
 * local paths in `media` (a list, or `{ video, image, cover, captions }`) and in any `mediaIds`
 * are uploaded (`upload` gives the id); `campaign` fills utm_campaign on each target that names
 * none. `upload` absent (a dry run): paths stay as written.
 */
export async function prepare(
  body: Record<string, unknown>,
  source: ChannelSource,
  hooks: { upload?: (file: string) => Promise<string>; isFile?: (v: unknown) => v is string } = {},
  resolved?: Resolved,
): Promise<Record<string, unknown>> {
  const { channels, media, campaign, text, ...rest } = body;
  const out: Record<string, unknown> = { ...rest };
  // a top-level "text" is the first part's text, as `posts schedule --text` sends it
  if (text !== undefined) {
    if (out.parts) throw new InputError('give "text" or "parts", not both');
    out.parts = [{ text: String(text) }];
  }
  const given = (rest.targets as Target[] | undefined) ?? [];
  const words = [
    ...given.map((t) => t.channelId),
    ...(channels === undefined ? [] : [channels].flat().map(String)),
  ];
  const sets: string[] = [];
  if (words.length) {
    const targets: Target[] = [];
    // a word may stand for several channels: each gets the target's settings and parts
    for (const t of [...given, ...words.slice(given.length).map((channelId) => ({ channelId }))])
      for (const channelId of await resolveChannelWords([t.channelId], source, resolved, () => {
        sets.push(t.channelId);
      }))
        if (!targets.some((x) => x.channelId === channelId)) targets.push({ ...t, channelId });
    out.targets = targets;
    // the API leaves a set's blocked channels out by default; it only sees ids, so say so here
    if (sets.length && out.skipBlocked === undefined) out.skipBlocked = true;
    // the set's name too: the API names back its channels this key may not post to (`skipped`)
    if (sets.length) out.channels = [...new Set(sets)];
    // the API refuses partner channels by id unless told: here they can only have come from a
    // word naming them or "all+broadcast" ("all" never takes them), so the user meant them
    if (words.some((w) => w !== "all")) out.includeBroadcast = true;
  }
  const id = async (v: unknown) =>
    hooks.isFile?.(v) && hooks.upload ? hooks.upload(v) : String(v);
  const ids = (list: unknown[] = []) => Promise.all(list.map(id));
  const files =
    media && typeof media === "object" && !Array.isArray(media)
      ? (media as Record<string, unknown>)
      : undefined;
  const extra = await ids(
    files ? [files.video, files.image].filter(Boolean) : media === undefined ? [] : [media].flat(),
  );
  const parts = async (list?: Part[] | null) =>
    list && Promise.all(list.map(async (p) => ({ ...p, mediaIds: await ids(p.mediaIds) })));
  const shared =
    (await parts(out.parts as Part[] | undefined)) ??
    (extra.length ? [{ text: "" } as Part] : undefined);
  if (shared?.[0] && extra.length)
    shared[0] = { ...shared[0], mediaIds: [...(shared[0].mediaIds ?? []), ...extra] };
  if (shared) out.parts = shared;
  if (campaign !== undefined && !out.targets)
    throw new InputError('"campaign" needs the channels as "channels" or "targets"');
  if (out.targets)
    out.targets = await Promise.all(
      (out.targets as Target[]).map(async (t) => ({
        ...t,
        ...(t.parts && { parts: await parts(t.parts) }),
        ...(campaign !== undefined && {
          settings: {
            ...t.settings,
            utm: { campaign: String(campaign), ...(t.settings?.utm as object) },
          },
        }),
      })),
    );
  if (files?.cover) out.cover = { mediaId: await id(files.cover) };
  if (files?.captions)
    out.standard = { ...(out.standard as object), captions: { mediaId: await id(files.captions) } };
  return out;
}

import { InputError } from "./errors.ts";

export type Channel = {
  id: string;
  name: string;
  provider: string;
  handle?: string | null;
  /** A partner/broadcast channel: left out of `all`, kept by `all+broadcast` or by name. */
  broadcast?: boolean;
};
export type ChannelSet = { id?: string; name: string; channelIds: string[] };
/** What each word stood for, as `provider @handle (id)`: so a person sees where a post goes. */
export type Resolved = Map<string, string[]>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const same = (a: string | null | undefined, b: string) =>
  !!a && a.toLowerCase() === b.toLowerCase();
/** A channel as every table and message prints it: `provider @handle`, else `provider name`. */
export const channelLabel = (c: {
  provider: string;
  name?: string | null;
  handle?: string | null;
}) => `${c.provider} ${c.handle ? `@${c.handle.replace(/^@/, "")}` : (c.name ?? "")}`.trimEnd();
const label = (c: Channel) => `${c.id}  ${channelLabel(c)}`;
// partner broadcast channels fan out to other people's servers: only "all+broadcast" takes them
// (the provider check: APIs before `broadcast` was in GET /channels)
const broadcast = (c: Channel) => c.broadcast ?? c.provider.endsWith("-broadcast");

/**
 * The channels one word stands for, first match wins: `all` (every channel but partner/broadcast
 * ones), `all+broadcast` (those too), a channel id, a channel set's name (all of them), an exact
 * `@handle`, an exact channel name (or handle without the @), a platform id (`instagram`).
 * Several channels for one word is ambiguous: a post must never go to an account nobody meant.
 * Throws `InputError`, listing the candidates.
 */
export function matchChannels(spec: string, channels: Channel[], sets: ChannelSet[]): string[] {
  if (spec === "all") return channels.filter((c) => !broadcast(c)).map((c) => c.id);
  if (spec === "all+broadcast") return channels.map((c) => c.id);
  const byId = channels.find((c) => c.id === spec);
  if (byId) return [byId.id];
  // the short id tables print: 8 or more characters of one channel's id, never the first of several
  const short = /^[0-9a-f-]{8,}$/i.test(spec)
    ? channels.filter((c) => c.id.startsWith(spec.toLowerCase()))
    : [];
  if (short.length === 1) return [(short[0] as Channel).id];
  if (short.length > 1)
    throw new InputError(
      `"${spec}" starts ${short.length} channel ids; give more of the id:\n${short.map(label).join("\n")}`,
    );
  const set = sets.find((s) => same(s.name, spec));
  if (set) return set.channelIds;
  const bare = spec.replace(/^@/, "");
  const found = spec.startsWith("@")
    ? channels.filter((c) => same(c.handle?.replace(/^@/, ""), bare))
    : ([
        channels.filter((c) => same(c.name, spec)),
        channels.filter((c) => same(c.handle?.replace(/^@/, ""), spec)),
        channels.filter((c) => c.provider === spec),
      ].find((l) => l.length) ?? []);
  if (found.length === 1) return [(found[0] as Channel).id];
  throw new InputError(
    found.length
      ? `"${spec}" matches ${found.length} channels; name one by id or @handle:\n${found.map(label).join("\n")}`
      : `No channel matches "${spec}" ("indrava channels list" shows them)`,
  );
}

/** Where the active channels and the channel sets come from (`client.channels.list(...)`). */
export type ChannelSource = {
  channels: () => Promise<Channel[]>;
  sets: () => Promise<ChannelSet[]>;
};

/**
 * Every word to channel ids, the channels and sets fetched only when a word is not an id.
 * `resolved` records what each word became; `onSet` is told when a word was a set's name.
 */
export async function resolveChannelWords(
  words: string[],
  source: ChannelSource,
  resolved?: Resolved,
  onSet?: () => void,
): Promise<string[]> {
  if (words.every((s) => UUID.test(s))) return words;
  const [channels, sets] = await Promise.all([source.channels(), source.sets().catch(() => [])]);
  return [
    ...new Set(
      words.flatMap((s) => {
        const ids = matchChannels(s, channels, sets);
        if (!channels.some((c) => c.id === s) && sets.some((x) => same(x.name, s))) onSet?.();
        resolved?.set(
          s,
          ids.map((id) => {
            const c = channels.find((x) => x.id === id);
            return c ? `${channelLabel(c)} (${id})` : id;
          }),
        );
        return ids;
      }),
    ),
  ];
}

/**
 * The channels a publish or schedule goes to, when they need a yes first: more than 5, or
 * "all" was used. Undefined when no confirmation is needed.
 */
export function needsConfirm(
  ids: string[],
  channels: Channel[],
  resolved: Resolved,
): string[] | undefined {
  if (ids.length <= 5 && !resolved.has("all") && !resolved.has("all+broadcast")) return;
  return ids.map((id) => {
    const c = channels.find((x) => x.id === id);
    return c ? `${channelLabel(c)} (${id})` : id;
  });
}

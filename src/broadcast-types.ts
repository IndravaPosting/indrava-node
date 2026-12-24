// The types of a broadcast file and of its discount codes: the one definition. The API, the
// worker and the database tables import them from @indrava/sdk, the CLI and Crossly too.

import type { ExcludeRule } from "./broadcast-pings.ts";
import type { CampaignBlock } from "./campaign-block.ts";

export type Obj = Record<string, unknown>;

/** A Discord embed as the API takes it; Discord's own fields, any others pass through. */
export type Embed = {
  title?: string;
  description?: string;
  url?: string;
  color?: number | string;
  timestamp?: string;
  author?: { name: string; url?: string; icon_url?: string };
  footer?: { text: string; icon_url?: string };
  image?: { url: string };
  thumbnail?: { url: string };
  fields?: { name: string; value: string; inline?: boolean }[];
  [other: string]: unknown;
};
/** A link button, as the API stores it (the emoji stands before the label). */
export type Button = { label: string; url: string; emoji?: string; disabled?: boolean };

// ---- cards: blocks keyed by their kind ----------------------------------------------------

/** A picture or video: the part's file by its index, or an address. */
export type Media =
  | number
  | string
  | { file?: number; url?: string; alt?: string; spoiler?: boolean; size?: string };
export type BlockButton = { label?: string; url: string; emoji?: string; disabled?: boolean };
/** One block of a card: exactly one of the kinds below, plus `showIf`. */
export type Block = {
  /** a variable (`code.endsAt`): the block is left out when it has no value for the partner */
  showIf?: string;
  text?: string | string[];
  accessory?: { thumbnail?: Media; button?: BlockButton };
  gallery?: Media[];
  separator?: boolean | "line" | "space" | { divider?: boolean; spacing?: "small" | "large" };
  file?: number | { file: number; spoiler?: boolean };
  buttons?: BlockButton[];
  collapsible?: { label: string; description?: string; expanded?: boolean; blocks: Block[] }[];
  container?: { blocks: Block[]; accentColor?: string | number; spoiler?: boolean };
};
export type BlockKind = Exclude<keyof Block, "showIf" | "accessory">;
/** The block of one kind, e.g. `BlockOf<"gallery">`. */
export type BlockOf<K extends BlockKind> = { showIf?: string } & Pick<Block, K>;

// ---- discount codes (`codes` of a file, the saved programs and runs) -----------------------

export type Discount = {
  type: "percent" | "amount";
  value: number;
  currency?: string;
  duration?: "once" | "repeating" | "forever";
  months?: number;
  appliesTo?: string[];
  note?: string;
};
export type Limits = {
  maxRedemptions?: number | null;
  perPerson?: number | null;
  firstTimeOnly?: boolean;
  minAmount?: number | null;
};
/**
 * runs: "run.startsAt - 1h", "run.endsAt" or an ISO time; files also "send", "send + 30d",
 * "never", "endOfDay(send + 7d)", "endOfMonth(send)". expiresAt: the code outlives endsAt
 */
export type Window = { startsAt: string; endsAt: string; graceHours: number; expiresAt?: string };
export type Mint = {
  leadHours: number;
  onFailure: "skip_server" | "send_without_code" | "hold_run" | "use_fallback";
  fallbackCode?: string;
  /** a fallback with variables, per partner ("{value.coupon_code}"); wins over fallbackCode */
  fallback?: string;
  /** what `{code.deal}` says for a fallback code, with variables ("{value.deal|10% off}"); else `discount.note` */
  fallbackDeal?: string;
  /** a static or pool provider that gives the code when the main mint gives up */
  fallbackProviderId?: string;
};
export type Cleanup = {
  deactivateAfterGraceHours: number;
  deleteUnusedAfterDays: number;
  keepUsed: true;
  /** how long a test code lives after its window (default 6) */
  testCodeTtlHours?: number;
};
/** One code per server reused until the period turns: season|year|quarter|month|never|"<n>d". */
export type Persist = { rotate: string };
/** A reply on the post per server while its code is live. */
export type Remind = { before: string; text: string };
export type CodeProgram = {
  enabled: boolean;
  provider: string;
  scope: "per_server" | "per_partner" | "per_run";
  codePattern: string;
  discount: Discount;
  limits?: Limits;
  window: Window;
  mint: Mint;
  cleanup: Cleanup;
  /** values may hold pattern variables ({group.name}, {season}); rendered before the call */
  metadata?: Record<string, string>;
  /** the name of {season} when set ("BFCM"); else the workspace calendar's */
  season?: string;
  campaign?: string;
  timezone?: string;
  persist?: Persist;
  /** most specific first: partner, server, group, tag. Any field of the program */
  overrides?: Override[];
  remind?: Remind;
  /** workspace webhook event code.expiring this long before the end ("24h") */
  expiringLead?: string;
  /** a file's code: what the send was when it was minted (told to the provider as `post`) */
  sent?: { at: string; again: number; override: string | null };
};
export type Override = {
  partner?: string;
  server?: string;
  group?: string;
  tag?: string;
} & Partial<Omit<CodeProgram, "overrides">>;
/** The `codes` of a file: a program with most fields optional; `provider` is an id or a name, `program` a saved one. */
export type FileCodes = { provider?: string; program?: string } & Partial<
  Omit<CodeProgram, "provider" | "window" | "mint" | "cleanup" | "discount">
> & {
    discount?: Partial<Discount>;
    window?: Partial<Window>;
    mint?: Partial<Mint>;
    cleanup?: Partial<Cleanup>;
  };

// ---- the parsed file (what every function takes) -------------------------------------------

export type Part = {
  id: string;
  text: string;
  /** absolute paths of local files, or media ids */
  media: string[];
  delay?: number;
  embeds: Obj[];
  buttons: Button[];
  /** what else the part has of its own (layout, accentColor ...), as `partSettings` takes it */
  look: Obj;
};
/**
 * What a theme changes in one part, keys it leaves out stay as the base has them. `embeds` and
 * `buttons` are positional: entry i merges into the base's i-th (null keeps it; one past the end
 * adds); an embed key `fields[i]` replaces that one field; a button `remove` drops it.
 */
export type PartPatch = {
  text?: string;
  media?: string[];
  embeds?: (Obj | null)[];
  buttons?: ({ label?: string; url?: string; disabled?: boolean; remove?: boolean } | null)[];
  look?: Obj;
};
/** A theme as loaded: patches by part id, and settings merged over the file's. */
export type ThemePatch = { parts?: Record<string, PartPatch>; settings?: Obj };
/** `id` is the entry's name (the key of a named map): `broadcast apply` finds its scheduled copy by it. */
export type Edit = { id: string; at?: string; part: number; change: Part };
export type Reply = { id: string; at?: string; part: number; message: Part; settings: Obj };
export type Manifest = {
  name: string;
  group: string;
  testGroup?: string;
  client?: string;
  parts: Part[];
  edits: Edit[];
  replies: Reply[];
  /** the file's `ends`: what "end" and "end+30m" count from for a post that is no campaign's */
  ends?: string;
  values: Obj;
  settings: Obj;
  /** the discount codes each server gets: the target's settings.codes */
  codes?: FileCodes;
  /** sends the same content to a channel again within 24 hours */
  allowDuplicate: boolean;
  themes?: Record<string, ThemePatch>;
  /** "auto" (the send day's theme), "none", or a theme's name */
  theme?: string;
};

// ---- the file as written (YAML or JSON), for validateBroadcastFile and for building one ----

/** A message's own words: what a part, a patch and a reply share. */
export type FileMessage = {
  /**
   * The words, with variables (`{partner.name}`, `{value.x|fallback}`, `{code}`, `{code.deal}`)
   * and conditional text: `{?code}Use {code}{/}` shows only for a partner that has a `code`.
   */
  text?: string;
  embed?: Embed | string;
  embeds?: (Embed | string)[];
  buttons?: { label?: string; url: string; emoji?: string; disabled?: boolean }[];
  blocks?: Block[];
  layout?: string;
  accentColor?: string | number;
  cardDivider?: boolean;
  cardSpoiler?: boolean;
  cardFrame?: boolean;
  suppressEmbeds?: boolean;
  silent?: boolean;
  tts?: boolean;
  senderName?: string;
  senderAvatarUrl?: string;
  files?: string | string[];
  /** who the message pings at each partner: its default roles, none, or role names (see `Ping`) */
  ping?: Ping;
  [other: string]: unknown;
};
/**
 * "default" (the partner's default roles), "none", or role names / chains: `["giveaway|main"]`
 * pings the first role the partner has; "here" and "everyone" are allowed.
 */
export type Ping = "default" | "none" | string[];
/** A different `ping` for some partners (`settings.pingOverrides`): the first entry that matches wins. */
export type PingOverride = {
  group?: string;
  partner?: string;
  server?: string;
  tag?: string;
  ping: Ping;
};
/** The file's `settings`: what a target takes. Other keys pass through to the API. */
export type FileSettings = {
  ping?: Ping;
  pingOverrides?: PingOverride[];
  /** partners, servers, tags or groups left out, and of what (see `ExcludeRule`) */
  exclude?: ExcludeRule[];
  /** the live values the post starts with */
  values?: Record<string, string | number>;
  [other: string]: unknown;
};
export type FilePart = FileMessage & {
  id?: string | number;
  /** like the file's `exclude`; `from` defaults to this part (`part:<id>`) */
  exclude?: ExcludeRule[];
  /** this part's own `pingOverrides` */
  pingOverrides?: PingOverride[];
  media?: string | string[];
  delay?: string | number;
  liveValues?: Obj;
  poll?: {
    question?: string;
    answers: (string | { text: string; emoji?: string })[];
    duration?: string | number;
    multiple?: boolean;
  };
};
export type FileEdit = {
  id?: string | number;
  at?: string;
  part?: string | number;
  patch: FileMessage & { media?: string | string[] };
};
export type FileReply = FileMessage & {
  id?: string | number;
  at?: string;
  part?: string | number;
  link?: { button?: string; text?: string };
  mentions?: unknown;
  media?: string | string[];
  partnerPings?: unknown;
};
/** What a theme changes in a part: file-form words; `embeds` and `buttons` are positional patches (see `PartPatch`), `embed` is `embeds[0]`. */
export type FileThemePart = FileMessage & { media?: string | string[] };
/** A seasonal variant: only what differs from the base, by part id. Named like a season or holiday of the calendar to be picked by date. */
export type FileTheme = { parts?: Record<string, FileThemePart>; settings?: FileSettings };
export type BroadcastFile = {
  name: string;
  group: string;
  testGroup?: string;
  client?: string;
  allowDuplicate?: boolean;
  codes?: FileCodes;
  vars?: Record<string, string | number | boolean>;
  liveValues?: Obj;
  settings?: FileSettings;
  /** left out of the whole post, a part, its pings, codes, edits or replies: `[{ partner: "<id>", from: "post" }]` */
  exclude?: ExcludeRule[];
  pingOverrides?: PingOverride[];
  parts: FilePart[];
  /** a YAML file may also write a map by name, `edits: { ended: { at, patch } }`: the key is the `id` */
  edits?: FileEdit[];
  /** like `edits`: a list, or in YAML a map by name */
  replies?: FileReply[];
  /** when the offer ends (a time with its offset): `{ends}` in the file, and what `at: end` or `end+30m` counts from */
  ends?: string;
  /** variants by name, each a patch on the base */
  themes?: Record<string, FileTheme>;
  /** "auto" (the default when there are themes): the theme named like the send day's season or holiday; "none"; or a name */
  theme?: "auto" | "none" | (string & {});
  /** when, to whom and under what rules this file goes out as a campaign (`indrava campaign create -f`) */
  campaign?: CampaignBlock;
};

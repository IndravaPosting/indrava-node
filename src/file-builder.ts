// A typed way to write a broadcast file in code. The types are the file's own (broadcast-types.ts);
// the checks and calls are the ones a YAML file gets: validate/plan/preview/send run the same code.

import type { FILLED } from "./broadcast-file.ts";
import type { BroadcastFileApi } from "./broadcast-inline.ts";
import type { ExcludeRule } from "./broadcast-pings.ts";
import type {
  BroadcastFile,
  FileCodes,
  FileEdit,
  FileMessage,
  FilePart,
  FileReply,
  FileTheme,
} from "./broadcast-types.ts";
import { validateBroadcastFile } from "./broadcast-validate.ts";
import type { CampaignBlock } from "./campaign-block.ts";

/** Names Indrava fills in for each partner: the same list the validator refuses in `vars`. */
type Filled = (typeof FILLED)[number];

type Plain<P extends string> = P extends `${infer N}|${string}` ? N : P;
// `{?x}`, `{/}` and `{#...}` are conditional/block markers, not variables; `{partner.name}` starts with a filled name
type Placeholders<S extends string> = S extends `${string}{${infer P}}${infer R}`
  ? (Plain<P> extends `${"?" | "/" | "#"}${string}` ? never : Plain<P>) | Placeholders<R>
  : never;
type Known<V extends string> = V | Filled | `${Filled}.${string}` | `${Filled}:${string}`;
/** `unknown` when every `{name}` of the text is known, else an object no text can satisfy. */
type Check<T, V extends string> = T extends string
  ? [Exclude<Placeholders<T>, Known<V>>] extends [never]
    ? unknown
    : { text: `Unknown variable {${Exclude<Placeholders<T>, Known<V>>}}` }
  : unknown;

type Options<V extends string> = {
  name: string;
  group: string;
  testGroup?: string;
  client?: string;
  allowDuplicate?: boolean;
  /** The file's own `{name}` values; a typo in a part's `text` is a compile error. */
  vars?: Record<V, string | number | boolean>;
  liveValues?: BroadcastFile["liveValues"];
  settings?: BroadcastFile["settings"];
};
type RunOptions = {
  test?: boolean;
  vars?: Record<string, string>;
  at?: Date;
  theme?: string;
};
type Api = { broadcastFile: BroadcastFileApi };

export type FileBuilder<V extends string> = {
  codes(codes: FileCodes): FileBuilder<V>;
  /** Only `text` is checked while you type (`{name}` must be a var or a filled name); the validator checks the rest. */
  part<const M extends Omit<FilePart, "id">>(
    id: string,
    message: M & Check<M["text"], V>,
  ): FileBuilder<V>;
  /** Leaves a partner, server, tag or group out: `.exclude({ partner: id, from: "post" })`; `from` is post, ping, codes, edits, replies or part:<id>. */
  exclude(...rules: ExcludeRule[]): FileBuilder<V>;
  /** When, to whom and under what rules the file goes out as a campaign: hold, confirm, notify, spread, ... */
  campaign(block: CampaignBlock): FileBuilder<V>;
  edit(id: string, edit: FileEdit): FileBuilder<V>;
  /** A seasonal variant: only what differs from the base. Named like a season or holiday, it goes out on those days. */
  theme(name: string, theme: FileTheme): FileBuilder<V>;
  /** Which theme goes out: "auto" (by the send day), "none", or a theme's name. */
  chooseTheme(choice: "auto" | "none" | (string & {})): FileBuilder<V>;
  reply(id: string, message: Omit<FileReply, "id"> & Pick<FileMessage, "text">): FileBuilder<V>;
  /** The file as plain data: what a YAML or JSON file parses to. */
  build(): BroadcastFile;
  /** Offline, the same check `plan` starts with. */
  validate(vars?: Record<string, string>): ReturnType<BroadcastFileApi["validate"]>;
  plan(client: Api, options?: RunOptions): ReturnType<BroadcastFileApi["plan"]>;
  preview(
    client: Api,
    options: RunOptions & { partner?: string; mint?: boolean },
  ): ReturnType<BroadcastFileApi["preview"]>;
  send(
    client: Api,
    options: Parameters<BroadcastFileApi["send"]>[1],
  ): ReturnType<BroadcastFileApi["send"]>;
};

/**
 * `file({ name, group }).codes({...}).part("promo", { text, ping: "none" })`. A mistyped
 * `{variable}` in a part's text does not compile; anything else the validator reports in
 * `validate()`, as it does for a YAML file.
 */
export function file<const V extends string = never>(options: Options<V>): FileBuilder<V> {
  const out: BroadcastFile = { ...options, parts: [] };
  const self: FileBuilder<V> = {
    codes: (codes) => {
      out.codes = codes;
      return self;
    },
    part: (id, message) => (out.parts.push({ ...message, id } as FilePart), self),
    exclude: (...rules) => {
      out.exclude = [...(out.exclude ?? []), ...rules];
      return self;
    },
    campaign: (block) => {
      out.campaign = block;
      return self;
    },
    edit: (id, edit) => {
      out.edits ??= [];
      out.edits.push({ ...edit, id });
      return self;
    },
    theme: (name, theme) => {
      out.themes = { ...out.themes, [name]: theme };
      return self;
    },
    chooseTheme: (choice) => {
      out.theme = choice;
      return self;
    },
    reply: (id, message) => {
      out.replies ??= [];
      out.replies.push({ ...message, id });
      return self;
    },
    build: () => structuredClone(out),
    validate: (vars) => validateBroadcastFile(out, vars),
    plan: (client, o) => client.broadcastFile.plan(self.build(), o),
    preview: (client, o) => client.broadcastFile.preview(self.build(), o),
    send: (client, o) => client.broadcastFile.send(self.build(), o),
  };
  return self;
}

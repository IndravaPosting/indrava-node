// A whole partner broadcast as one file (YAML or JSON): its parts, edits and replies in plain
// objects. Pure: files are read through `read`, nothing here talks to the API.

import { checkExclude, checkOverrides, checkPing } from "./broadcast-pings.ts";
import type {
  Button,
  Edit,
  FileCodes,
  Manifest,
  Obj,
  Part,
  PartPatch,
  Reply,
  ThemePatch,
} from "./broadcast-types.ts";
import { checkCampaign, RELATIVE_AT } from "./campaign-block.ts";
import { seconds } from "./duration.ts";
import { InputError } from "./errors.ts";

/**
 * What reading a broadcast file needs from the machine. The SDK has no file or YAML code of its
 * own (it runs in browsers too): in Node pass `readFileSync`, the `yaml` package and `node:path`.
 */
export type FileHost = {
  /** The text of a file; throws when it cannot be read. */
  read(path: string): string;
  /** YAML (JSON is YAML too) to a value. */
  parse(text: string): unknown;
  stringify(value: unknown): string;
  /** Node's `path.resolve`. */
  resolve(...parts: string[]): string;
  dirname(path: string): string;
  isAbsolute(path: string): boolean;
  extname(path: string): string;
  /** What `~/` stands for. */
  home: string;
};
export const LOOK =
  "layout blocks accentColor cardDivider cardSpoiler cardFrame suppressEmbeds silent tts senderName senderAvatarUrl ping files".split(
    " ",
  );
export const POLL = ["pollOptions", "pollMultiple", "pollDurationMinutes"];
const WORDS = ["text", "embed", "embeds", "buttons", ...LOOK];
/**
 * Every key the validator takes, by level: the one list `broadcast-types.ts` is checked
 * against (broadcast-types.test.ts fails for a key the types do not name).
 */
export const FILE_KEYS = {
  manifest:
    "name group testGroup client allowDuplicate codes parts edits replies ends vars liveValues settings exclude pingOverrides themes theme campaign".split(
      " ",
    ),
  part: ["id", "media", "delay", "liveValues", "poll", "exclude", "pingOverrides", ...WORDS],
  edit: ["id", "at", "part", "patch"],
  reply: ["id", "at", "part", "link", "mentions", "media", "partnerPings", ...WORDS],
  button: ["label", "url", "emoji", "disabled"],
  poll: ["question", "answers", "duration", "multiple"],
  link: ["button", "text"],
  theme: ["parts", "settings"],
};
const THEME_PART = [
  "text",
  "embed",
  "embeds",
  "buttons",
  "media",
  ...LOOK.filter((k) => k !== "blocks"),
];
const KEYS = FILE_KEYS;
/** Filled in by Indrava for each partner: a manifest's own `vars` may not take these names. */
export const FILLED = [
  "partner",
  "server",
  "value",
  "group",
  "campaign",
  "workspace",
  "reply",
  "run",
  "code",
  "snippet",
  "emoji",
  "date",
  "time",
  "theme",
] as const;
const SERVER = new RegExp(`^(${FILLED.join("|")})([.:]|$)`);
export const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
/** The name of an edit or a reply: what `broadcast apply` finds its scheduled copy by. */
export const NAME = /^[a-z0-9_-]{1,40}$/;

function only(o: Obj, keys: string[], where: string): void {
  const odd = Object.keys(o).filter((k) => !keys.includes(k));
  if (odd.length)
    throw new InputError(`${where}: unknown ${odd.join(", ")} (it takes ${keys.join(", ")})`);
}
const list = (v: unknown, where: string): unknown[] => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new InputError(`${where} must be a list`);
  return v;
};
const object = (v: unknown, where: string): Obj => {
  if (!isObj(v)) throw new InputError(`${where} must be an object`);
  return v;
};

/**
 * `{name}` of the manifest's own vars filled in, at any depth; every other placeholder stays.
 * `{name|t:R}` of a date is Discord's timestamp, shown in each reader's own zone.
 */
export function fillVars<T>(value: T, vars: Obj): T {
  if (typeof value === "string")
    return value.replace(
      /\{([A-Za-z0-9_.-]+)(?:\|t:([tTdDfFsSR]))?\}/g,
      (whole, k: string, style?: string) => {
        if (!Object.hasOwn(vars, k)) return whole;
        if (!style) return String(vars[k]);
        const at = timeOf(vars[k]);
        if (!at) throw new InputError(`${whole}: ${k} is no time with an offset, e.g. ${EXAMPLE}`);
        return `<t:${Math.floor(+at / 1000)}:${style}>`;
      },
    ) as T;
  if (Array.isArray(value)) return value.map((v) => fillVars(v, vars)) as T;
  if (isObj(value))
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillVars(v, vars)])) as T;
  return value;
}

const EXAMPLE = "2026-12-24T18:00:00Z";
/** A time that says its offset; undefined for anything else. */
const timeOf = (v: unknown): Date | undefined => {
  const at = new Date(String(v));
  return Number.isNaN(+at) || !/(Z|[+-]\d\d:?\d\d)$/i.test(String(v)) ? undefined : at;
};

/** A path of the file: relative to it, absolute, or from the home folder. */
const pathOf = (host: FileHost, dir: string, p: string) =>
  /^~[\\/]/.test(p) ? host.resolve(host.home, p.slice(2)) : host.resolve(dir, p);

/** A local file: absolute (C:\\ or C:/ on Windows too), ./, ../, ~/, or a bare name with an extension. */
export const isPath = (host: FileHost, v: string) =>
  host.isAbsolute(v) ||
  /^[A-Za-z]:[\\/]/.test(v) ||
  /^(\.{0,2}|~)[\\/]/.test(v) ||
  (!!host.extname(v) && !/^\w{2,}:/.test(v) && !v.startsWith("{"));
const PICTURE = ["image", "thumbnail"];
const ICON = ["author", "footer"];
/** `fn` over every picture address of an embed: image, thumbnail, author and footer icons. */
export const eachPicture = (e: Obj, fn: (url: string) => string): Obj =>
  Object.fromEntries(
    Object.entries(e).map(([k, v]) => {
      const key = PICTURE.includes(k) ? "url" : ICON.includes(k) ? "icon_url" : "";
      const url = key && isObj(v) ? v[key] : undefined;
      return [k, typeof url === "string" ? { ...(v as Obj), [key]: fn(url) } : v];
    }),
  );

function embedOf(host: FileHost, raw: unknown, dir: string, where: string): Obj {
  const e = { ...object(raw, where) };
  // `thumbnail: ./x.png` is short for `thumbnail: { url: ./x.png }`
  for (const k of PICTURE) if (typeof e[k] === "string") e[k] = { url: e[k] };
  return eachPicture(e, (url) => (isPath(host, url) ? pathOf(host, dir, url) : url));
}

/**
 * Blocks with each file they name (a path or a media id) as its place in the part's `media`,
 * added there when it is new. Addresses and placeholders stay; the API checks the rest.
 */
function placed(host: FileHost, value: unknown, media: string[], dir: string): unknown {
  const file = (v: unknown): unknown => {
    if (typeof v !== "string" || /^(https?:|\{)/.test(v)) return v;
    const f = isPath(host, v) ? pathOf(host, dir, v) : v;
    if (!media.includes(f)) media.push(f);
    return media.indexOf(f);
  };
  const item = (v: unknown) =>
    isObj(v) && v.file !== undefined ? { ...v, file: file(v.file) } : file(v);
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!isObj(v)) return v;
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [
        k,
        k === "gallery" && Array.isArray(x)
          ? x.map(item)
          : k === "thumbnail" || k === "file"
            ? item(x)
            : walk(x),
      ]),
    );
  };
  return walk(value);
}

/** Reads and checks a manifest. `given` (--var) wins over the file's `vars`. */
export function loadBroadcastFile(
  host: FileHost,
  file: string,
  given: Record<string, string> = {},
): Manifest {
  const path = host.resolve(file);
  const data = (p: string): unknown => {
    let text: string;
    try {
      text = host.read(p);
    } catch {
      throw new InputError(`Cannot read ${p}`);
    }
    try {
      return host.parse(text);
    } catch (e) {
      throw new InputError(`${p}: ${(e as Error).message}`);
    }
  };
  const raw = object(data(path), file);
  only(raw, KEYS.manifest, file);
  const own = raw.vars === undefined ? {} : object(raw.vars, "vars");
  if (raw.ends !== undefined && own.ends !== undefined)
    throw new InputError("ends is given twice: at the top of the file and in vars");
  // `ends:` is also the variable {ends}; --var ends=... moves both
  const vars = { ...(raw.ends !== undefined && { ends: raw.ends }), ...own, ...given };
  const taken = Object.keys(vars).filter((k) => SERVER.test(k));
  if (taken.length)
    throw new InputError(`vars: ${taken.join(", ")} is filled in by Indrava; pick another name`);
  const dir = host.dirname(path);
  const m = fillVars({ ...raw, vars: undefined }, vars) as Obj;
  if (!m.name || !m.group) throw new InputError(`${file} needs a name and a group`);

  const values: Obj = { ...(m.liveValues as Obj) };
  // an embed as an object, or the path of a JSON or YAML file that holds one
  const embed = (v: unknown, where: string): Obj[] => {
    if (typeof v !== "string") return [embedOf(host, v, dir, where)];
    const p = pathOf(host, dir, v);
    const found = fillVars(data(p), vars);
    return (Array.isArray(found) ? found : [found]).map((e) =>
      embedOf(host, e, host.dirname(p), v),
    );
  };
  const buttons = (v: unknown, where: string): Button[] =>
    list(v, `${where}: buttons`).map((b, i) => {
      const o = object(b, `${where}: button ${i + 1}`);
      only(o, KEYS.button, `${where}: button ${i + 1}`);
      if (!(o.label || o.emoji) || !o.url)
        throw new InputError(`${where}: button ${i + 1} needs a url, and a label or an emoji`);
      return {
        // the emoji stands before the label, as the API stores it
        label: [o.emoji, o.label].filter(Boolean).join(" "),
        url: String(o.url),
        ...(o.disabled === true && { disabled: true }),
      };
    });
  const words = (o: Obj, id: string, where: string, base?: Part): Part => {
    if (o.embed !== undefined && o.embeds !== undefined)
      throw new InputError(`${where}: give embed or embeds, not both`);
    if (o.blocks !== undefined && (o.embed !== undefined || o.embeds !== undefined))
      throw new InputError(`${where}: blocks stand instead of embeds; give one of them`);
    const ask = o.poll === undefined ? undefined : object(o.poll, `${where}: poll`);
    if (ask) only(ask, KEYS.poll, `${where}: poll`);
    const poll = ask && {
      pollOptions: list(ask.answers, `${where}: poll answers`)
        .map((a) => (isObj(a) ? [a.emoji, a.text].filter(Boolean).join(" ") : String(a)))
        .join("\n"),
      ...(ask.multiple === true && { pollMultiple: true }),
      ...(ask.duration !== undefined && {
        pollDurationMinutes: Math.round(seconds(String(ask.duration)) / 60),
      }),
    };
    const media = (o.media === undefined ? (base?.media ?? []) : [o.media].flat().map(String)).map(
      (p) => (isPath(host, p) ? pathOf(host, dir, p) : p),
    );
    for (const b of Array.isArray(o.blocks) ? o.blocks : [])
      if (isObj(b) && "type" in b)
        throw new InputError(
          `${where}: a block is keyed by its kind, e.g. { text: "Hi" } or { gallery: [./a.png] }, not { type: "${String(b.type)}" } (indrava broadcast schema)`,
        );
    const blocks = o.blocks === undefined ? undefined : placed(host, o.blocks, media, dir);
    const look = Object.fromEntries(
      LOOK.flatMap((k) => (o[k] === undefined ? [] : [[k === "files" ? "media" : k, o[k]]])),
    );
    return {
      id,
      text: ask
        ? String(ask.question ?? "")
        : o.text === undefined
          ? (base?.text ?? "")
          : String(o.text),
      media,
      // a card's blocks stand instead of embeds
      embeds:
        blocks !== undefined
          ? []
          : o.embeds !== undefined
            ? list(o.embeds, `${where}: embeds`).flatMap((e) => embed(e, where))
            : o.embed !== undefined
              ? embed(o.embed, where)
              : (base?.embeds ?? []),
      buttons: o.buttons === undefined ? (base?.buttons ?? []) : buttons(o.buttons, where),
      look: { ...base?.look, ...look, ...(blocks !== undefined && { blocks }), ...poll },
      ...(o.delay !== undefined && { delay: seconds(String(o.delay)) }),
    };
  };

  const top = m.settings === undefined ? {} : object(m.settings, "settings");
  // a card's words in settings are each part's own (their files are the part's), unless the part sets them
  const shared = Object.fromEntries(
    Object.entries(top).filter(([k]) => WORDS.includes(k) && k !== "text"),
  );
  const settings = Object.fromEntries(
    Object.entries(top).filter(([k]) => !(k in shared) && k !== "allowDuplicate"),
  );
  const partExclude: unknown[] = [];
  const parts = list(m.parts, "parts").map((p, i) => {
    const own = object(p, `part ${i + 1}`);
    // a part's own blocks or embeds stand instead of all of the shared ones
    const body = ["blocks", "embed", "embeds"];
    const o = {
      ...Object.fromEntries(
        Object.entries(shared).filter(([k]) => !body.includes(k) || !body.some((x) => x in own)),
      ),
      ...own,
    };
    const id = String(o.id ?? i + 1);
    only(o, KEYS.part, `part ${id}`);
    if (o.poll !== undefined && o.text !== undefined)
      throw new InputError(`part ${id}: the poll's question is its text; leave text out`);
    for (const [k, v] of Object.entries((o.liveValues as Obj) ?? {})) {
      // a live value belongs to the whole post: two parts cannot start it differently
      if (Object.hasOwn(values, k) && values[k] !== v)
        throw new InputError(`liveValues: ${k} has two starting values`);
      values[k] = v;
    }
    if (o.ping !== undefined) checkPing(o.ping, `part ${id}`);
    const part = words(o, id, `part ${id}`);
    if (o.pingOverrides !== undefined)
      part.look.pingOverrides = checkOverrides(o.pingOverrides, `part ${id}`);
    partExclude.push(o.exclude);
    return part;
  });
  checkCampaign(m.campaign);
  if (!parts.length) throw new InputError(`${file} has no parts`);
  const twice = parts.find((p, i) => parts.findIndex((x) => x.id === p.id) !== i);
  if (twice) throw new InputError(`Two parts are named ${twice.id}`);
  // exclusions and ping overrides of the file, its settings and each part, as the post's settings take them
  const partIds = parts.map((p) => p.id);
  const exclude = [
    ...checkExclude(m.exclude, "exclude", { partIds }),
    ...checkExclude(settings.exclude, "settings", { partIds }),
    ...partExclude.flatMap((x, i) =>
      checkExclude(x, `part ${partIds[i]}`, { partIds, part: partIds[i] }),
    ),
  ];
  const overrides = [
    ...checkOverrides(m.pingOverrides, "file"),
    ...checkOverrides(settings.pingOverrides, "settings"),
  ];
  if (exclude.length) settings.exclude = exclude;
  else delete settings.exclude;
  if (overrides.length) settings.pingOverrides = overrides;
  const indexOf = (v: unknown, where: string) => {
    if (v === undefined && parts.length === 1) return 0;
    const i = parts.findIndex((p) => p.id === String(v));
    if (i < 0)
      throw new InputError(
        `${where}: no part "${String(v ?? "")}" (parts: ${parts.map((p) => p.id).join(", ")})`,
      );
    return i;
  };
  const time = (v: unknown, where: string) => {
    if (v === undefined) return {};
    // "+7d" and "end+30m" are the server's to resolve, at each server's send
    if (typeof v === "string" && RELATIVE_AT.test(v.trim())) return { at: v.trim() };
    const at = timeOf(v);
    if (!at)
      throw new InputError(
        `${where}: at "${String(v)}" is no time with an offset, e.g. ${EXAMPLE}`,
      );
    return { at: at.toISOString() };
  };
  // a list, or a map whose keys are the entries' names
  const entries = (v: unknown, many: string, what: string): unknown[] =>
    isObj(v)
      ? Object.entries(v).map(([id, x]) => {
          if (!NAME.test(id))
            throw new InputError(`${what} "${id}": a name is 1 to 40 of a-z, 0-9, - and _`);
          return { ...object(x, `${what} ${id}`), id };
        })
      : list(v, many);
  const unique = (found: { id: string }[], many: string) => {
    const twice = found.find((x, i) => found.findIndex((y) => y.id === x.id) !== i);
    if (twice) throw new InputError(`Two ${many} are named ${twice.id}`);
  };
  const ends = raw.ends === undefined ? undefined : timeOf(vars.ends);
  if (raw.ends !== undefined && !ends)
    throw new InputError(`ends "${String(vars.ends)}" is no time with an offset, e.g. ${EXAMPLE}`);
  const edits = entries(m.edits, "edits", "edit").map((e, i): Edit => {
    const o = object(e, `edit ${i + 1}`);
    const id = String(o.id ?? i + 1);
    const where = `edit ${id}`;
    only(o, KEYS.edit, where);
    const part = indexOf(o.part, where);
    const base = parts[part] as Part;
    const patch = { ...object(o.patch, `${where}: patch`) };
    only(patch, ["media", ...WORDS], `${where}: patch`);
    // an embed in a patch is merged into the part's first one
    if (isObj(patch.embed) && base.embeds.length) {
      patch.embeds = [{ ...base.embeds[0], ...patch.embed }, ...base.embeds.slice(1)];
      delete patch.embed;
    }
    return { id, part, change: words(patch, base.id, where, base), ...time(o.at, where) };
  });
  const replies = entries(m.replies, "replies", "reply").map((r, i): Reply => {
    const o = object(r, `reply ${i + 1}`);
    const id = String(o.id ?? i + 1);
    const where = `reply ${id}`;
    only(o, KEYS.reply, where);
    const link = o.link === undefined ? {} : object(o.link, `${where}: link`);
    only(link, KEYS.link, `${where}: link`);
    return {
      id,
      part: indexOf(o.part, where),
      message: words(o, id, where),
      settings: {
        ...(link.button !== undefined && {
          replyLink: "button",
          replyLinkLabel: String(link.button),
        }),
        ...(link.text !== undefined && { replyLink: "text" }),
        ...(o.mentions !== undefined && { mentions: o.mentions }),
        ...(o.partnerPings !== undefined && { partnerPings: o.partnerPings }),
      },
      ...time(o.at, where),
    };
  });
  unique(edits, "edits");
  unique(replies, "replies");
  // a theme is a patch on a part: only the keys it names are kept, the base is merged in at send
  const patchOf = (o: Obj, where: string): PartPatch => {
    only(o, THEME_PART, where);
    if (o.embed !== undefined && o.embeds !== undefined)
      throw new InputError(`${where}: give embed or embeds, not both`);
    const one = (v: unknown) => (v === null ? null : embedOf(host, v, dir, where));
    const embeds =
      o.embed !== undefined
        ? [one(o.embed)]
        : o.embeds !== undefined
          ? list(o.embeds, `${where}: embeds`).map(one)
          : undefined;
    const buttons =
      o.buttons === undefined
        ? undefined
        : list(o.buttons, `${where}: buttons`).map((b, i) => {
            if (b === null) return null;
            const x = object(b, `${where}: button ${i + 1}`);
            only(x, [...KEYS.button, "remove"], `${where}: button ${i + 1}`);
            if (x.emoji !== undefined && x.label === undefined)
              throw new InputError(`${where}: button ${i + 1} takes an emoji with its label`);
            return {
              ...(x.label !== undefined && { label: [x.emoji, x.label].filter(Boolean).join(" ") }),
              ...(x.url !== undefined && { url: String(x.url) }),
              ...(x.disabled !== undefined && { disabled: x.disabled === true }),
              ...(x.remove === true && { remove: true }),
            };
          });
    const look = Object.fromEntries(
      LOOK.flatMap((k) => (o[k] === undefined ? [] : [[k === "files" ? "media" : k, o[k]]])),
    );
    return {
      ...(o.text !== undefined && { text: String(o.text) }),
      ...(o.media !== undefined && {
        media: [o.media]
          .flat()
          .map((f) => (isPath(host, String(f)) ? pathOf(host, dir, String(f)) : String(f))),
      }),
      ...(embeds && { embeds }),
      ...(buttons && { buttons }),
      ...(Object.keys(look).length && { look }),
    };
  };
  const raws = m.themes === undefined ? {} : object(m.themes, "themes");
  const themes: Record<string, ThemePatch> = Object.fromEntries(
    Object.entries(raws).map(([name, raw]) => {
      const where = `theme ${name}`;
      const t = object(raw, where);
      only(t, KEYS.theme, where);
      const ps = t.parts === undefined ? {} : object(t.parts, `${where}: parts`);
      return [
        name,
        {
          parts: Object.fromEntries(
            Object.entries(ps).map(([id, p]) => [
              id,
              patchOf(object(p, `${where}: part ${id}`), `${where}: part ${id}`),
            ]),
          ),
          ...(t.settings !== undefined && { settings: themeSettings(t.settings, where, partIds) }),
        },
      ];
    }),
  );
  return {
    name: String(m.name),
    group: String(m.group),
    ...(m.testGroup !== undefined && { testGroup: String(m.testGroup) }),
    ...(m.client !== undefined && { client: String(m.client) }),
    parts,
    edits,
    replies,
    ...(ends && { ends: ends.toISOString() }),
    values,
    settings,
    ...(m.codes !== undefined && { codes: object(m.codes, "codes") as FileCodes }),
    allowDuplicate: m.allowDuplicate === true || top.allowDuplicate === true,
    ...(Object.keys(themes).length && { themes }),
    ...(m.theme !== undefined && { theme: String(m.theme) }),
  };
}

/** A theme's settings: `ping`, `pingOverrides` and `exclude` checked like the file's; they replace the file's. */
function themeSettings(raw: unknown, where: string, partIds: string[]): Obj {
  const s = { ...object(raw, `${where}: settings`) };
  if (s.ping !== undefined) checkPing(s.ping, `${where}: settings`);
  if (s.pingOverrides !== undefined)
    s.pingOverrides = checkOverrides(s.pingOverrides, `${where}: settings`);
  if (s.exclude !== undefined)
    s.exclude = checkExclude(s.exclude, `${where}: settings`, { partIds });
  return s;
}

/** Every message of the broadcast: its parts, the parts after each edit, and the replies. */
export const broadcastMessages = (m: Manifest): { where: string; part: Part }[] => [
  ...m.parts.map((part) => ({ where: `part ${part.id}`, part })),
  ...m.edits.map((e) => ({ where: `edit ${e.id}`, part: e.change })),
  ...m.replies.map((r) => ({ where: `reply ${r.id}`, part: r.message })),
];

/** Local files the broadcast needs: `media` of a message, `picture` of an embed. */
export const localFiles = (
  host: FileHost,
  m: Manifest,
): { media: string[]; pictures: string[] } => {
  // a theme's files are uploaded too: any of them may be the one sent
  const own = Object.values(m.themes ?? {}).flatMap((t) =>
    Object.values(t.parts ?? {}).map((p) => ({
      media: p.media ?? [],
      embeds: (p.embeds ?? []).flatMap((e) => (e ? [e] : [])),
    })),
  );
  const all = [...broadcastMessages(m).map((x) => x.part), ...own];
  const pictures = all.flatMap((p) =>
    p.embeds.flatMap((e) => {
      const found: string[] = [];
      eachPicture(e, (url) => {
        if (host.isAbsolute(url)) found.push(url);
        return url;
      });
      return found;
    }),
  );
  return {
    media: [...new Set(all.flatMap((p) => p.media.filter((f) => host.isAbsolute(f))))],
    pictures: [...new Set(pictures)],
  };
};

/** `{value.x}` that nothing starts and that has no fallback: it would be sent empty. One right after a `|` is itself a fallback ({code|{value.coupon_code}}), so it is left alone. */
export const emptyValues = (m: Manifest): string[] =>
  broadcastMessages(m).flatMap(({ where, part }) =>
    [
      ...JSON.stringify([part.text, part.embeds, part.buttons, part.look.blocks]).matchAll(
        /(?<!\|)\{value\.([\w-]+)\}/g,
      ),
    ]
      .filter(([, k]) => !Object.hasOwn(m.values, k as string))
      .map(([whole]) => `${where}: ${whole} has no starting value (liveValues) and no fallback`),
  );

/** `{name}` left after the file's own vars are filled that Indrava does not fill either: a typo. */
export const unknownVariables = (m: Manifest): string[] =>
  broadcastMessages(m).flatMap(({ where, part }) =>
    [
      ...JSON.stringify([part.text, part.embeds, part.buttons, part.look.blocks]).matchAll(
        /\{([^{}"]+)\}/g,
      ),
    ]
      .map(([whole, p]) => [whole, (p as string).split("|")[0] as string] as const)
      .filter(([, n]) => !/^[?/#]/.test(n) && !SERVER.test(n))
      .map(([whole]) => `${where}: ${whole} is not a variable of the file or one Indrava fills in`),
  );

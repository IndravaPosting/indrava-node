// Code patterns: "{server.code}{season}{yy}" → WOLVESWINTER26. One renderer for runs and files,
// plus the season and holiday lookups and the window expressions ("send + 30d"). No I/O.
// Lives in the SDK so a developer renders the same code offline; the API imports it from here.
// Needs the global Temporal (Node 26 or a polyfill).
import { holidaysBetween } from "./holidays.ts";
import { sha256 } from "./sha256.ts";

/** A workspace's seasons ("MM-DD" bounds, inclusive) and holidays (a date or a rule). */
export type CodeCalendar = {
  seasons?: { name: string; from: string; to: string }[];
  holidays?: { holiday: string; date?: string; rule?: string }[];
  /** a client's own calendar, by client id: it replaces the workspace's for that client's posts */
  clients?: Record<string, Omit<CodeCalendar, "clients">>;
};

export type PatternCtx = {
  server?: { key: string; code?: string; name?: string; displayName?: string; codePrefix?: string };
  partner?: { key: string; name: string };
  group?: { name: string; code?: string };
  client?: { name: string; code?: string };
  values?: Record<string, string>;
  run?: { name?: string; slug?: string };
  series?: { slug?: string };
  post?: { name?: string };
  campaign?: string;
  discount?: { type: string; value: number | string };
  at: Date;
  timezone: string;
  season?: string;
  calendar?: CodeCalendar;
  seq?: number;
  hashSeed?: string;
};
export type PatternOpts = { charset?: string; maxLength?: number };
/** `warn` does not stop a send or a plan; `error` does. */
export type PatternProblem = {
  code: string;
  message: string;
  server?: string;
  level: "error" | "warn";
};

const bad = (message: string): never => {
  throw Object.assign(new Error(message), { code: "bad_pattern" });
};

const HEAD = /^[A-Za-z0-9_.:-]+(?:\||$)/;

/**
 * The ONE tokenizer for `{expr}`: text and expressions, with a nested `{...}` kept inside its
 * expression ("{a|default:{b|slug}}"). A `{` that does not start an expression stays text;
 * `strict` makes one that never closes an error that quotes it.
 */
export function splitBraces(s: string, strict = false): (string | { expr: string })[] {
  const out: (string | { expr: string })[] = [];
  let text = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "{") {
      text += s[i];
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < s.length; j++) {
      if (s[j] === "{") depth++;
      else if (s[j] === "}" && --depth === 0) break;
    }
    const closed = j < s.length;
    if (!closed && strict) bad(`Unclosed { in ${s.slice(i)}`);
    if (!closed || !HEAD.test(s.slice(i + 1, j))) {
      text += "{";
      continue;
    }
    if (text) out.push(text);
    text = "";
    out.push({ expr: s.slice(i + 1, j) });
    i = j;
  }
  if (text) out.push(text);
  return out;
}

/** Splits at the `|` outside any nested braces. */
const splitTop = (e: string) => {
  const out = [""];
  let depth = 0;
  for (const ch of e) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    if (ch === "|" && depth === 0) out.push("");
    else out[out.length - 1] += ch;
  }
  return out;
};
// no 0 O 1 I: a code is read aloud and typed by hand
const RAND = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];
const DAY = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const zoned = (at: Date, tz: string) =>
  Temporal.Instant.fromEpochMilliseconds(at.getTime()).toZonedDateTimeISO(tz);
const p2 = (n: number) => String(n).padStart(2, "0");

// ---- seasons and holidays -----------------------------------------------------------------

/** Meteorological seasons unless the workspace calendar names its own (MM-DD bounds, may wrap the year). */
export function seasonOf(at: Date, tz: string, calendar?: CodeCalendar, override?: string): string {
  if (override) return override;
  const z = zoned(at, tz);
  const md = `${p2(z.month)}-${p2(z.day)}`;
  for (const s of calendar?.seasons ?? [])
    if (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to) return s.name;
  return ["WINTER", "SPRING", "SUMMER", "FALL"][Math.floor((z.month % 12) / 3)] as string;
}

const ruleDate = (rule: string, year: number): string | null => {
  const m = /^(\d+|last)(?:st|nd|rd|th)?\s+(\w+)\s+of\s+(\w+)$/i.exec(rule.trim());
  const wd = WEEKDAYS.indexOf(m?.[2]?.toLowerCase() ?? "") + 1;
  const mon = MONTH.findIndex((n) => n.toLowerCase() === m?.[3]?.toLowerCase()) + 1;
  if (!m || !wd || !mon) return null;
  if (m[1]?.toLowerCase() === "last") {
    const last = Temporal.PlainDate.from({ year, month: mon, day: 1 }).with(
      { day: 31 },
      { overflow: "constrain" },
    );
    return last.subtract({ days: (last.dayOfWeek - wd + 7) % 7 }).toString();
  }
  const first = Temporal.PlainDate.from({ year, month: mon, day: 1 });
  return first.add({ days: ((wd - first.dayOfWeek + 7) % 7) + 7 * (Number(m[1]) - 1) }).toString();
};

/** The holiday on that day: the workspace's own list first, then US public holidays; "" when none. */
export function holidayOf(at: Date, tz: string, calendar?: CodeCalendar): string {
  const z = zoned(at, tz);
  const day = z.toPlainDate().toString();
  for (const h of calendar?.holidays ?? []) {
    const d = h.date
      ? h.date.length === 5
        ? `${z.year}-${h.date}`
        : h.date
      : ruleDate(h.rule ?? "", z.year);
    if (d === day) return h.holiday;
  }
  return holidaysBetween(["US"], day, day)[0]?.name ?? "";
}

// ---- window expressions -------------------------------------------------------------------

const endOfDay = (z: Temporal.ZonedDateTime) =>
  z.startOfDay().add({ days: 1 }).subtract({ seconds: 1 });

/**
 * "send", "send + 30d|12h|90m", an ISO time, "never" (null), endOfDay|endOfMonth|endOfWeek(<expr>)
 * (the week ends on Sunday), in `tz`.
 */
export function fileTime(expr: string, send: Date, tz: string): Date | null {
  const e = expr.trim();
  if (/^never$/i.test(e)) return null;
  const wrap = /^(endOfDay|endOfMonth|endOfWeek)\((.*)\)$/s.exec(e);
  if (wrap) {
    const inner = fileTime(wrap[2] as string, send, tz);
    if (!inner) return null;
    let z = zoned(inner, tz);
    if (wrap[1] === "endOfMonth") z = z.with({ day: z.daysInMonth });
    if (wrap[1] === "endOfWeek") z = z.add({ days: 7 - z.dayOfWeek });
    return new Date(endOfDay(z).epochMilliseconds);
  }
  const rel = /^send(?:\s*([+-])\s*(\d+)\s*([dhm]))?$/i.exec(e);
  if (rel) {
    if (!rel[1]) return send;
    const n = Number(rel[2]) * (rel[1] === "-" ? -1 : 1);
    const z = zoned(send, tz);
    const d = rel[3]?.toLowerCase();
    // days follow the wall clock (a DST change keeps the hour)
    return new Date(
      z.add(d === "d" ? { days: n } : d === "h" ? { hours: n } : { minutes: n }).epochMilliseconds,
    );
  }
  try {
    return /(?:Z|[+-]\d\d:?\d\d)$/i.test(e)
      ? new Date(Temporal.Instant.from(e).epochMilliseconds)
      : new Date(Temporal.PlainDateTime.from(e).toZonedDateTime(tz).epochMilliseconds);
  } catch {
    return bad(
      `"${expr}" is not a time: use send, send + 30d, an ISO time, never or endOfDay(...)`,
    );
  }
}

// ---- rendering ----------------------------------------------------------------------------

const alnum = (s: string, extra = "") =>
  s
    .normalize("NFKD")
    .replace(new RegExp(`[^A-Za-z0-9${extra.replace(/[\]\\^-]/g, "\\$&")}]`, "g"), "");

type Part = { text: string; cut: boolean };

/** The value of one variable; undefined = not a variable. A missing optional value is "". */
function varValue(name: string, arg: string | undefined, c: PatternCtx, z: Temporal.ZonedDateTime) {
  const s = c.server;
  const serverCode =
    s?.code ??
    alnum(s?.codePrefix ?? s?.displayName ?? s?.name ?? "")
      .toUpperCase()
      .slice(0, 12);
  const n = Number(arg);
  switch (name) {
    case "server.code":
      return serverCode;
    case "server.key":
      return s?.key ?? "";
    case "server.name":
      return s?.displayName ?? s?.name ?? "";
    case "partner.key":
      return c.partner?.key ?? "";
    case "partner.name":
      return c.partner?.name ?? "";
    case "group.name":
      return c.group?.name ?? "";
    case "group.code":
      return c.group?.code ?? "";
    case "client.name":
      return c.client?.name ?? "";
    case "client.code":
      return c.client?.code ?? "";
    case "run.name":
      return c.run?.name ?? "";
    case "run.slug":
      return c.run?.slug ?? "";
    case "series.slug":
      return c.series?.slug ?? c.run?.slug ?? "";
    case "post.name":
      return c.post?.name ?? "";
    case "campaign":
      return c.campaign ?? "";
    case "discount.value":
      return c.discount ? String(c.discount.value) : "";
    case "discount.type":
      return c.discount ? (c.discount.type === "percent" ? "PCT" : "OFF") : "";
    case "year":
    case "run.year":
      return String(z.year);
    case "yy":
    case "run.yy":
      return p2(z.year % 100);
    case "mm":
    case "run.mm":
      return p2(z.month);
    case "mmyy":
    case "run.mmyy":
      return p2(z.month) + p2(z.year % 100);
    case "mon":
      return MON[z.month - 1] as string;
    case "month":
      return MONTH[z.month - 1] as string;
    case "dd":
      return p2(z.day);
    case "quarter":
      return `Q${Math.ceil(z.month / 3)}`;
    case "week":
      return String(z.weekOfYear ?? "");
    case "weekday":
      return DAY[z.dayOfWeek - 1] as string;
    case "season":
      return seasonOf(c.at, c.timezone, c.calendar, c.season);
    case "holiday":
      return holidayOf(c.at, c.timezone, c.calendar);
    case "seq":
      return String(c.seq ?? 1).padStart(Number.isInteger(n) && n > 0 ? n : 0, "0");
    case "rand":
      if (!(n >= 2 && n <= 12)) return bad("{rand:N} takes N from 2 to 12");
      return Array.from(
        { length: n },
        () => RAND[(crypto.getRandomValues(new Uint8Array(1))[0] as number) % RAND.length],
      ).join("");
    case "hash": {
      if (!(n >= 2 && n <= 12)) return bad("{hash:N} takes N from 2 to 12");
      const digest = sha256(`${c.hashSeed ?? ""}|${s?.key ?? ""}`);
      return Array.from({ length: n }, (_, i) => RAND[(digest[i] as number) % RAND.length]).join(
        "",
      );
    }
  }
  const user = /^(?:value|var)\.(.+)$/.exec(name);
  return user ? (c.values?.[user[1] as string] ?? "") : undefined;
}

function modify(raw: string, mods: string[], codeMax = false): { text: string; lower: boolean } {
  let text = raw;
  let lower = false;
  for (const m of mods) {
    const [k, ...rest] = m.split(":");
    const arg = rest.join(":");
    if (k === "upper") lower = false;
    else if (k === "lower") lower = true;
    else if (k === "first" || k === "max") {
      // in a code only letters and digits count, so "{x|slug|max:12}" is 12 characters of the code
      let left = Math.max(0, Number(arg) || 0);
      let i = 0;
      for (; i < text.length && left > 0; i++)
        if (!codeMax || /[A-Za-z0-9]/.test(text[i] as string)) left--;
      text = text.slice(0, i);
    } else if (k === "slug")
      text = text
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    else if (k === "initials")
      text = text
        .split(/[^A-Za-z0-9]+/)
        .map((w) => w.charAt(0))
        .join("");
    else if (k === "default") text = text === "" ? arg : text;
    else if (k === "trimEnd") text = text.slice(0, Math.max(0, text.length - (Number(arg) || 0)));
    else if (k === "stripDigits") text = text.replace(/\d+/g, "");
    else if (k === "replace") {
      // |replace:<regex>:<text>: the regex cannot hold ":" or "|" (a modifier ends at either)
      const at = arg.indexOf(":");
      let re: RegExp;
      try {
        re = new RegExp(at < 0 ? arg : arg.slice(0, at), "gi");
      } catch {
        return bad(`|${m} is not a regular expression`);
      }
      text = text.replace(re, at < 0 ? "" : arg.slice(at + 1));
    } else bad(`Unknown modifier |${m}`);
  }
  return { text, lower };
}

const MOD_NAMES = /^(upper|lower|slug|initials|stripDigits|(first|max|default|trimEnd|replace):)/;

/** One expression: the variable, its modifiers, and a `default:` that may hold more expressions. */
function evalExpr(
  expr: string,
  c: PatternCtx,
  z: Temporal.ZonedDateTime,
  bare: boolean,
  code = !bare,
) {
  const [head = "", ...mods] = splitTop(expr);
  const [name = "", arg] = head.split(":");
  const raw = varValue(name, arg, c, z);
  if (raw === undefined) return bad(`Unknown variable {${head}}`);
  return modify(
    raw,
    mods.map((m) => {
      // "{value.x|20}": a bare word after | is the default, as in the numbers of a program
      if ((bare || m.startsWith("{")) && !MOD_NAMES.test(m)) m = `default:${m}`;
      return m.startsWith("default:") ? `default:${nested(m.slice(8), c, z, code)}` : m;
    }),
    code,
  );
}

// inside a default the bare-word fallback grammar applies: "{value.b|NONE}"
const nested = (s: string, c: PatternCtx, z: Temporal.ZonedDateTime, code: boolean): string =>
  splitBraces(s)
    .map((t) => (typeof t === "string" ? t : evalExpr(t.expr, c, z, true, code).text))
    .join("");

/** Renders a pattern for one server/partner; the variables are what each {…} became. */
export function renderPattern(
  pattern: string,
  ctx: PatternCtx,
  opts: PatternOpts = {},
): { code: string; variables: Record<string, string> } {
  const extra = opts.charset ?? "";
  const max = opts.maxLength ?? 40;
  const z = zoned(ctx.at, ctx.timezone);
  const variables: Record<string, string> = {};
  const parts: Part[] = [];
  const lit = (s: string) => {
    const t = alnum(s, extra).toUpperCase();
    if (t) parts.push({ text: t, cut: false });
  };
  for (const t of splitBraces(pattern, true)) {
    if (typeof t === "string") {
      lit(t);
      continue;
    }
    const head = splitTop(t.expr)[0] as string;
    let r: { text: string; lower: boolean };
    try {
      r = evalExpr(t.expr, ctx, z, false);
    } catch (e) {
      return bad(`${(e as Error).message} (in {${t.expr}})`);
    }
    const name = head.split(":")[0] as string;
    const safe = alnum(r.text, extra);
    const out = r.lower ? safe.toLowerCase() : safe.toUpperCase();
    variables[head] = out;
    // rand, seq and hash must stay whole: they are what makes a code unique
    parts.push({
      text: out,
      cut: !/^(?:rand|seq|hash)$/.test(name) && !/^(?:year|yy|mm|mmyy|dd)$/.test(name),
    });
  }
  let over = parts.reduce((n, p) => n + p.text.length, 0) - max;
  while (over > 0) {
    const widest = parts
      .filter((p) => p.cut && p.text)
      .sort((a, b) => b.text.length - a.text.length)[0];
    if (!widest) bad(`The code is longer than ${max} characters`);
    widest!.text = widest!.text.slice(0, Math.max(0, widest!.text.length - over));
    over = parts.reduce((n, p) => n + p.text.length, 0) - max;
  }
  const code = parts.map((p) => p.text).join("");
  return code ? { code, variables } : bad("The pattern makes an empty code");
}

/**
 * Free text with the same variables (a code's metadata): the words stay as written, a variable
 * that is empty or unknown becomes "", never a raw "{...}".
 */
export function renderText(text: string, ctx: PatternCtx): string {
  const z = zoned(ctx.at, ctx.timezone);
  return splitBraces(text)
    .map((t) => {
      if (typeof t === "string") return t;
      try {
        return evalExpr(t.expr, ctx, z, true).text;
      } catch {
        return "";
      }
    })
    .join("");
}

/**
 * What a provider is sent as `code.metadata`: every value rendered, "" kept; the partner's or
 * server's `code_roles` is `discord_role_ids`, and an empty one leaves the key out.
 */
export function renderMetadata(
  metadata: Record<string, string> | undefined,
  ctx: PatternCtx,
  roles?: string,
): Record<string, string> {
  const out = Object.fromEntries(
    Object.entries(metadata ?? {}).map(([k, v]) => [k, renderText(v, ctx)]),
  );
  if (roles) out.discord_role_ids = roles;
  if (!out.discord_role_ids) delete out.discord_role_ids;
  return out;
}

/** Everything wrong with a pattern for these servers/partners, for plan: nothing is minted. */
export function problemsOf(pattern: string, ctxs: PatternCtx[], opts: PatternOpts = {}) {
  const out: PatternProblem[] = [];
  const seen = new Map<string, string>();
  const usesServerCode = /\{server\.code[|}]/.test(pattern);
  for (const c of ctxs) {
    const server = c.server?.key;
    if (usesServerCode && c.server && !c.server.code) {
      // the renderer falls back to the name made code-safe: say which code that is
      const used = alnum(c.server.codePrefix ?? c.server.displayName ?? c.server.name ?? "")
        .toUpperCase()
        .slice(0, 12);
      out.push(
        used
          ? {
              code: "no_server_code",
              message: `The server has no code word: using ${used}, from its name`,
              server,
              level: "warn",
            }
          : {
              code: "no_server_code",
              message: "The server has no code word and no name to make one from",
              server,
              level: "error",
            },
      );
    }
    try {
      const { code } = renderPattern(pattern, c, { ...opts, maxLength: 1000 });
      if (code.length > (opts.maxLength ?? 40))
        out.push({
          code: "too_long",
          message: `${code} is ${code.length} characters`,
          server,
          level: "error",
        });
      const other = seen.get(code);
      if (other && server && other !== server)
        out.push({
          code: "same_code",
          message: `${code} is also the code of ${other}`,
          server,
          level: "error",
        });
      if (server) seen.set(code, server);
    } catch (e) {
      out.push({ code: "bad_pattern", message: (e as Error).message, server, level: "error" });
    }
  }
  return out;
}

/**
 * Renders a pattern offline, the way the API mints it: `{server.code}{season}{yy}` with
 * server `{ key, code: "WOLVES" }` in winter 2026 is WOLVESWINTER26. `at` defaults to now and
 * `timezone` to UTC; `rand` variables differ on every call.
 */
export function renderCodePattern(
  pattern: string,
  vars: Omit<PatternCtx, "at" | "timezone"> & { at?: Date; timezone?: string } = {},
  opts: PatternOpts = {},
): { code: string; variables: Record<string, string> } {
  return renderPattern(pattern, { at: new Date(), timezone: "UTC", ...vars }, opts);
}

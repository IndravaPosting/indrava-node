// The `campaign` block of a broadcast file and the `at` words of its edits and replies, checked offline.
import { seconds } from "./duration.ts";
import { InputError } from "./errors.ts";
import { parseWhen } from "./natural-date.ts";

export type CampaignHold = {
  server: string;
  until?: string;
  reason?: string;
  onRelease?: "send" | "skip" | "ask";
};
export type CampaignBlock = {
  name?: string;
  at?: string;
  /** null or "none": no end (the window stays open) */
  endsAt?: string | null;
  tz?: string;
  hold?: CampaignHold[];
  /** servers (key, short name, partner key or name) that are not part of the campaign at all */
  exclude?: string[];
  /** the campaign goes to these servers of the group alone */
  only?: string[];
  confirm?: {
    before?: string[] | "all" | "none";
    lead?: string;
    by?: string[];
    timeout?: string;
    onTimeout?: "hold" | "send" | "cancel";
  };
  /** where and how to tell people: "discord:<channel>", "email:<addr>", "webhook:<url>", "push" */
  notify?: string[];
  spread?: { minutes: number; order?: "biggest-first" | "stable" };
  timeline?: "own" | "campaign";
  themeAt?: "start" | "send";
  onProblem?: "hold" | "skip-server" | "send";
  onBlocked?: "wait" | "skip";
  onNewPartner?: "send" | "skip" | "ask";
  freezeMinutes?: number;
};

const ON_RELEASE = ["send", "skip", "ask"];
const ONE_OF: Record<string, string[]> = {
  timeline: ["own", "campaign"],
  themeAt: ["start", "send"],
  onProblem: ["hold", "skip-server", "send"],
  onBlocked: ["wait", "skip"],
  onNewPartner: ["send", "skip", "ask"],
};
const BEFORE = ["start", "late-waves", "edits", "replies", "end"];
const KEYS =
  "name at endsAt tz hold exclude only confirm notify spread timeline themeAt onProblem onBlocked onNewPartner freezeMinutes".split(
    " ",
  );

/** An edit's or reply's `at`: "+7d" or "+2h" after the server's own send, "end" or "end+30m" from the campaign's end. Anything else is an absolute time. */
export const RELATIVE_AT = /^(?:\+\d+[smhdw]|end(?:[+-]\d+[smhdw])?)$/;

const obj = (v: unknown, where: string) => {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new InputError(`${where} must be an object`);
  return v as Record<string, unknown>;
};
const dur = (v: unknown, where: string) => {
  try {
    seconds(String(v));
  } catch {
    throw new InputError(`${where}: "${String(v)}" is not a duration (e.g. 1h, 30m)`);
  }
};

/** `hold`, `confirm`, `spread` and the rest of the block as written; the server checks names and partners. */
export function checkCampaign(v: unknown): void {
  if (v === undefined) return;
  const c = obj(v, "campaign");
  const odd = Object.keys(c).filter((k) => !KEYS.includes(k));
  if (odd.length)
    throw new InputError(`campaign: unknown ${odd.join(", ")} (it takes ${KEYS.join(", ")})`);
  const tz = typeof c.tz === "string" ? c.tz : "UTC";
  for (const k of ["at", "endsAt"]) {
    if (c[k] === undefined || (k === "endsAt" && (c[k] === null || c[k] === "none"))) continue;
    try {
      parseWhen(String(c[k]), { tz });
    } catch (e) {
      throw new InputError(`campaign: ${k}: ${(e as Error).message}`);
    }
  }
  for (const [k, ok] of Object.entries(ONE_OF))
    if (c[k] !== undefined && !ok.includes(String(c[k])))
      throw new InputError(`campaign: ${k} is ${ok.join(", ")}`);
  if (c.hold !== undefined) {
    if (!Array.isArray(c.hold)) throw new InputError("campaign: hold must be a list");
    c.hold.forEach((h, i) => {
      const at = `campaign: hold ${i + 1}`;
      const x = obj(h, at);
      if (typeof x.server !== "string" || !x.server) throw new InputError(`${at} needs a server`);
      if (x.onRelease !== undefined && !ON_RELEASE.includes(String(x.onRelease)))
        throw new InputError(`${at}: onRelease is send, skip or ask`);
      if (x.until !== undefined) checkUntil(x.until, at, tz);
    });
  }
  for (const k of ["exclude", "only"])
    if (
      c[k] !== undefined &&
      !(Array.isArray(c[k]) && c[k].every((x) => typeof x === "string" && x))
    )
      throw new InputError(`campaign: ${k} is a list of servers`);
  if (c.confirm !== undefined) {
    const f = obj(c.confirm, "campaign: confirm");
    const b = f.before;
    if (b !== undefined && b !== "all" && b !== "none") {
      const bad = Array.isArray(b) ? b.filter((x) => !BEFORE.includes(String(x))) : ["(a list)"];
      if (bad.length)
        throw new InputError(`campaign: confirm.before is all, none or ${BEFORE.join(", ")}`);
    }
    for (const k of ["lead", "timeout"])
      if (f[k] !== undefined) dur(f[k], `campaign: confirm.${k}`);
    if (f.onTimeout !== undefined && !["hold", "send", "cancel"].includes(String(f.onTimeout)))
      throw new InputError("campaign: confirm.onTimeout is hold, send or cancel");
  }
  if (c.spread !== undefined) {
    const s = obj(c.spread, "campaign: spread");
    if (typeof s.minutes !== "number" || s.minutes < 0)
      throw new InputError("campaign: spread.minutes is a number of minutes");
    if (s.order !== undefined && !["biggest-first", "stable"].includes(String(s.order)))
      throw new InputError("campaign: spread.order is biggest-first or stable");
  }
  if (c.freezeMinutes !== undefined && (typeof c.freezeMinutes !== "number" || c.freezeMinutes < 0))
    throw new InputError("campaign: freezeMinutes is a number of minutes");
  if (
    c.notify !== undefined &&
    !(Array.isArray(c.notify) && c.notify.every((n) => typeof n === "string"))
  )
    throw new InputError(
      "campaign: notify is a list of destinations (discord:<channel>, email:<address>, webhook:<url>)",
    );
}

/** An exclude entry's `until`: a time the server can read (absolute or in words). */
export function checkUntil(v: unknown, where: string, tz = "UTC"): void {
  try {
    parseWhen(String(v), { tz });
  } catch (e) {
    throw new InputError(`${where}: until: ${(e as Error).message}`);
  }
}

export { ON_RELEASE };

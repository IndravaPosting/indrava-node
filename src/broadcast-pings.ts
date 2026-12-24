// Who a broadcast pings and who it leaves out, as the server decides it: `resolvePings` is the
// same answer for a plan, a preview and a send. Pure; the server's own copy is
// packages/providers/src/partner-roles.ts and broadcast-exclude.ts (keep the three equal).
import { checkUntil, ON_RELEASE } from "./campaign-block.ts";
import { InputError } from "./errors.ts";

export * from "./role-check.ts";

export type Mention = "everyone" | "here";
export type ExcludeRule = {
  partner?: string;
  server?: string;
  tag?: string;
  group?: string;
  /** "post" | "ping" | "codes" | "edits" | "replies" | "part:<id>" */
  from: string;
  source?: "file" | "post" | "series" | "run" | "template" | "partner";
  /** a hold: the rule ends then (a time or words like "dec 26 10am") */
  until?: string;
  onRelease?: "send" | "skip" | "ask";
  reason?: string;
};
type Obj = Record<string, unknown>;
const MATCH = ["partner", "server", "tag", "group"] as const;
const FROM = ["post", "ping", "codes", "edits", "replies"];

/** A ping as the file writes it: "default", "none", or role names (a chain "giveaway|main"). */
export function checkPing(v: unknown, where: string): void {
  if (typeof v === "string" && v) return;
  if (Array.isArray(v) && v.every((x) => typeof x === "string" && x)) return;
  throw new InputError(`${where}: ping is "default", "none" or a list of role names`);
}

/** `pingOverrides` as written (file, part or settings): entries with one or more matchers and a `ping`. */
export function checkOverrides(v: unknown, where: string): unknown[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new InputError(`${where}: pingOverrides must be a list`);
  v.forEach((o, i) => {
    const at = `${where}: pingOverrides ${i + 1}`;
    if (!o || typeof o !== "object" || Array.isArray(o))
      throw new InputError(`${at} must be an object`);
    const odd = Object.keys(o).filter((k) => ![...MATCH, "ping"].includes(k));
    if (odd.length)
      throw new InputError(
        `${at}: unknown ${odd.join(", ")} (it takes group, partner, server, tag, ping)`,
      );
    if (!MATCH.some((k) => (o as Obj)[k] !== undefined))
      throw new InputError(`${at} needs one of group, partner, server, tag`);
    if ((o as Obj).ping === undefined) throw new InputError(`${at} needs a ping`);
    checkPing((o as Obj).ping, at);
  });
  return v;
}

/**
 * `exclude` as written: each entry names exactly one of partner, server, tag, group and where it
 * is left out (`from`; a part's own list defaults to that part: `part:<id>`). `partIds` are the
 * file's part ids, for `part:<id>`.
 */
export function checkExclude(
  v: unknown,
  where: string,
  o: { partIds: string[]; part?: string; source?: ExcludeRule["source"] },
): ExcludeRule[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new InputError(`${where}: exclude must be a list`);
  return v.map((e, i) => {
    const at = `${where}: exclude ${i + 1}`;
    if (!e || typeof e !== "object" || Array.isArray(e))
      throw new InputError(`${at} must be an object`);
    const x = e as Obj;
    const odd = Object.keys(x).filter(
      (k) => ![...MATCH, "from", "until", "onRelease", "reason"].includes(k),
    );
    if (odd.length)
      throw new InputError(
        `${at}: unknown ${odd.join(", ")} (it takes partner, server, tag or group, and from, until, onRelease, reason)`,
      );
    const named = MATCH.filter((k) => x[k] !== undefined);
    if (named.length !== 1 || typeof x[named[0] as string] !== "string" || !x[named[0] as string])
      throw new InputError(`${at} needs exactly one of partner, server, tag, group, as text`);
    const from = String(x.from ?? (o.part !== undefined ? `part:${o.part}` : ""));
    const part = /^part:(.+)$/.exec(from)?.[1];
    if (!from)
      throw new InputError(`${at} needs from: post, ping, codes, edits, replies or part:<id>`);
    if (part === undefined && !FROM.includes(from))
      throw new InputError(
        `${at}: from "${from}" is not post, ping, codes, edits, replies or part:<id>`,
      );
    if (part !== undefined && !o.partIds.includes(part))
      throw new InputError(`${at}: from "${from}" names no part (parts: ${o.partIds.join(", ")})`);
    if (x.until !== undefined) checkUntil(x.until, at);
    if (x.onRelease !== undefined && !ON_RELEASE.includes(String(x.onRelease)))
      throw new InputError(`${at}: onRelease is send, skip or ask`);
    return {
      [named[0] as string]: x[named[0] as string],
      from,
      source: o.source ?? "file",
      ...(x.until !== undefined && { until: String(x.until) }),
      ...(x.onRelease !== undefined && { onRelease: x.onRelease }),
      ...(x.reason !== undefined && { reason: String(x.reason) }),
    } as ExcludeRule;
  });
}

/** The rule as a person reads it: `partner kenji`. */
export const ruleText = (r: ExcludeRule) =>
  `${MATCH.find((k) => r[k] !== undefined)} ${r[MATCH.find((k) => r[k] !== undefined) as "partner"]}`;

export type PingRole = {
  name: string;
  id?: string;
  /** several Discord role ids under one name: all of them ping */
  ids?: string[];
  mention?: Mention;
  default?: boolean;
  status?: string;
};
export type PingPartner = {
  id: string;
  key?: string;
  name: string;
  server?: string;
  serverKey?: string;
  serverId?: string;
  serverName?: string;
  tags?: string[];
  roles?: PingRole[];
  roleIds?: string[];
  pingHere?: boolean;
  pingEveryone?: boolean;
  /** the last check of each Discord role id (GET partners) */
  roleCheck?: Record<
    string,
    {
      status: string;
      why?: string;
      name?: string;
      color?: number | string;
      checkedAt?: string;
      via?: string;
    }
  >;
};
/** What a file gives: a parsed Manifest, or a BroadcastFile (a part's `ping` may stand on it or in `look`). */
export type PingFile = {
  group?: string;
  settings?: Obj;
  exclude?: ExcludeRule[];
  pingOverrides?: unknown;
  parts: { id?: string | number; look?: Obj; ping?: unknown; pingOverrides?: unknown }[];
};
export type PartPing = {
  part: string;
  partnerId: string;
  partner: string;
  /** false: the partner gets nothing of this part (left out of the post or of this part) */
  sent: boolean;
  roles: { name: string; id: string; status: string; discordName?: string }[];
  here: boolean;
  everyone: boolean;
  /** entries the partner has no role for: it pings nobody for them */
  lacking: string[];
  /** a role that is @everyone / @here while that is not allowed: it pings nobody */
  blocked: { role: string; mention: Mention }[];
  /** the exclusions that apply to this partner for this part, why it is left out or not pinged */
  excluded: ExcludeRule[];
};

const low = (s: string | undefined) => s?.toLowerCase();
const hit = (want: unknown, have: (string | undefined)[]) =>
  want === undefined || want === "" || have.some((h) => !!h && low(h) === low(String(want)));
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** The same match as the server's `excludedFrom`. */
function leftOut(p: PingPartner, groups: string[], list: ExcludeRule[], from: string) {
  return list.filter(
    (r) =>
      (r.from === from || r.from === "post") &&
      (r.partner === p.id ||
        (r.partner !== undefined && low(r.partner) === low(p.name)) ||
        (r.server !== undefined &&
          (r.server === (p.server ?? p.serverKey) || r.server === p.serverId)) ||
        (r.tag !== undefined && !!p.tags?.includes(r.tag)) ||
        (r.group !== undefined && groups.includes(r.group))),
  );
}

function specOf(v: unknown): "none" | string[] | undefined {
  if (v === undefined || v === null || v === "" || v === "default") return undefined;
  if (v === "none" || v === false) return "none";
  const l = (Array.isArray(v) ? v : [v]).map(String).filter(Boolean);
  return l.length === 1 && l[0] === "none" ? "none" : l.length ? l : undefined;
}

/**
 * Who each part pings at each partner, and who it leaves out. `allowEveryone` is the workspace's
 * setting and the group's (both must allow it; default allowed): a role that is @everyone or @here
 * pings nobody when it is off. `groups` are the names or ids a `group` rule or override can match
 * (default: the file's group). `date` is the send day: a file resolved for a theme day is the
 * caller's (resolveTheme), so the answer is for the file as given.
 */
export function resolvePings(
  file: PingFile,
  partners: PingPartner[],
  _date: Date = new Date(),
  o: { allowEveryone?: boolean; groups?: string[] } = {},
): PartPing[] {
  const groups = o.groups ?? (file.group ? [file.group] : []);
  const allow = o.allowEveryone !== false;
  const list = [...asList(file.settings?.exclude), ...asList(file.exclude)] as ExcludeRule[];
  const out: PartPing[] = [];
  file.parts.forEach((part, i) => {
    const id = String(part.id ?? i + 1);
    const own: Obj = { ...part.look, ...(part.ping !== undefined && { ping: part.ping }) };
    const pingOverrides =
      part.pingOverrides ?? own.pingOverrides ?? file.settings?.pingOverrides ?? file.pingOverrides;
    for (const p of partners) {
      const roles: PingRole[] =
        p.roles ??
        (p.roleIds ?? []).map((rid, k) => ({
          name: k ? `main${k + 1}` : "main",
          id: rid,
          default: true,
        }));
      const res: PartPing = {
        part: id,
        partnerId: p.id,
        partner: p.name,
        sent: true,
        roles: [],
        here: false,
        everyone: false,
        lacking: [],
        blocked: [],
        excluded: [],
      };
      const partRules = leftOut(p, groups, list, `part:${id}`);
      const pingRules = leftOut(p, groups, list, "ping");
      res.excluded = [...new Set([...partRules, ...pingRules])];
      res.sent = !partRules.length;
      if (!res.sent || pingRules.length) {
        out.push(res);
        continue;
      }
      const override = asList(pingOverrides).find((x) => {
        const m = x as Obj;
        return (
          m &&
          (m.group || m.partner || m.server || m.tag) &&
          hit(m.group, groups) &&
          hit(m.partner, [p.id, p.key, p.name]) &&
          hit(m.server, [p.server ?? p.serverKey, p.serverId, p.serverName]) &&
          (m.tag === undefined || !!p.tags?.some((t) => low(t) === low(String(m.tag))))
        );
      }) as Obj | undefined;
      const spec = override ? specOf(override.ping) : specOf(own.ping ?? file.settings?.ping);
      const add = (r: PingRole, via: string) => {
        if (r.mention) {
          if (!allow) res.blocked.push({ role: via, mention: r.mention });
          else res[r.mention] = true;
        } else
          for (const id of r.ids?.length ? r.ids : r.id ? [r.id] : [])
            if (!res.roles.some((x) => x.id === id))
              res.roles.push({
                name: r.name,
                id,
                status: p.roleCheck?.[id]?.status ?? r.status ?? "ok",
                ...(p.roleCheck?.[id]?.name && { discordName: p.roleCheck[id].name }),
              });
      };
      // "default": the default roles, and the partner's @here / @everyone flags
      const defaults = (): PingRole[] => [
        ...roles.filter((r) => r.default !== false),
        ...(["here", "everyone"] as const)
          .filter(
            (m) =>
              p[m === "here" ? "pingHere" : "pingEveryone"] && !roles.some((r) => r.mention === m),
          )
          .map((m) => ({ name: m, mention: m })),
      ];
      if (spec === "none") {
        // nobody
      } else if (!spec) {
        for (const r of defaults()) add(r, r.name);
      } else
        for (const entry of spec) {
          const names = entry.split("|").map((n) => n.trim());
          const own = (n: string) => roles.some((r) => r.name === n);
          const found = names.find((n) =>
            n === "here" || n === "everyone"
              ? allow
              : n === "default" && !own(n)
                ? defaults().length > 0
                : own(n),
          );
          if (!found) res.lacking.push(entry);
          else if (found === "here" || found === "everyone") res[found] = true;
          else if (found === "default" && !own(found)) for (const r of defaults()) add(r, r.name);
          else add(roles.find((r) => r.name === found) as PingRole, found);
        }
      out.push(res);
    }
  });
  return out;
}

/** The plan's WARN text for a role that is @everyone / @here where that is not allowed. */
export const blockedText = (partner: string, b: { role: string; mention: Mention }) =>
  `${partner} ${b.role} is @${b.mention} but @${b.mention} is not allowed`;

const WHY: Record<string, string> = {
  not_in_server: "is not a role of that server",
  deleted: "was deleted in Discord",
  not_mentionable: "exists but cannot be pinged by a webhook",
  unknown: "could not be checked",
};
/** The plan's WARN text for a role that cannot ping; starts with ROLE (the plan marks it `role_problem`). */
export const roleProblemText = (
  partner: string,
  r: { name: string; id: string; status: string; discordName?: string },
) =>
  `ROLE ${partner} ${r.name} ${r.id}${r.discordName ? ` (@${r.discordName})` : ""} ${WHY[r.status] ?? r.status}`;

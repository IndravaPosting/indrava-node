// What would stop or spoil a send, found without sending: `plan`, and the check every send starts with.
import { type Caller, op } from "./broadcast-call.ts";
import { codeLines, codesAt, planJson, type Suggested, suggestCodes } from "./broadcast-codes.ts";
import { broadcastMessages, emptyValues } from "./broadcast-file.ts";
import {
  blockedText,
  type PingPartner,
  resolvePings,
  roleProblemText,
  ruleText,
} from "./broadcast-pings.ts";
import {
  type BroadcastHost,
  type PreparedBroadcast,
  prepareBroadcast,
} from "./broadcast-prepare.ts";
import type { Manifest, Part } from "./broadcast-types.ts";
import { isCard, postBody } from "./broadcast-wire.ts";
import { fillIn } from "./codes-live.ts";
import { PINGS } from "./role-check.ts";
import { themeFiles, themeProblems } from "./themes.ts";

export type Problem = { message: string; severity?: string; code?: string; part?: number };
export type Server = {
  serverName: string;
  picked: string[];
  skipped: { partnerKey: string; reason: string }[];
};
/** Who one part pings at one partner, by role name (the plan's `--json` `pings`). */
export type PartPings = {
  part: string;
  partnerId: string;
  partner: string;
  roles: { name: string; id: string; status: string; discordName?: string }[];
  here: boolean;
  everyone: boolean;
};
type Dry = {
  servers: Server[];
  refused: string[];
  pings?: Omit<PartPings, "part">[];
  warnings?: string[];
};
/** Whose pings the last partner check confirmed, and whose role it could not check (and why). */
export type PingCheck = {
  verified: { partnerId: string; name: string }[];
  unverified: { partnerId: string; name: string; roles: string[]; why: string }[];
};
export type BroadcastCheck = {
  servers: Server[];
  pingCheck?: PingCheck;
  /** per part and partner, when the file sets `ping` or `pingOverrides` */
  pings: PartPings[];
  codes: Suggested[];
  problems: Problem[];
  /** the problems that stop the send: `severity` "error" (or none) */
  errors: Problem[];
};

export const NO_WAY_BACK =
  "Discord never turns a sent card back into a classic message: keep layout: card (or blocks), or unsend and send again";
const isError = (p: Problem) => (p.severity ?? "error") === "error";

/** One dry run per part: a part's own `ping` is the only thing that differs between them. */
function dryRuns(client: Caller, m: PreparedBroadcast["m"], groupId: string, test: boolean) {
  const top = m.settings as { ping?: unknown; pingOverrides?: unknown; exclude?: unknown };
  const asks =
    top.ping !== undefined ||
    top.pingOverrides !== undefined ||
    top.exclude !== undefined ||
    m.parts.some((p) => p.look.ping !== undefined);
  return (asks ? m.parts : m.parts.slice(0, 1)).map((p) =>
    op<Dry>(client, "broadcasts.preview", {
      dryRun: true,
      groupId,
      ...(test && { audience: "test" }),
      ...(asks && {
        ping: p.look.ping ?? top.ping,
        ...(top.pingOverrides !== undefined && { pingOverrides: top.pingOverrides }),
        ...(top.exclude !== undefined && { exclude: top.exclude }),
      }),
    }),
  );
}

/** Everything that would stop or spoil the send: the parts, then each edit and reply as it would be. */
export async function checkBroadcast(
  client: Caller,
  { m, base, files, group, to }: PreparedBroadcast,
  // when each server's message goes out (a campaign: its start, a held server its release):
  // "send", {mon}{dd} and the window resolve against it; else now
  when: { sendAt?: Date; sendAtOf?: Record<string, Date> } = {},
): Promise<BroadcastCheck> {
  const versionsOf = (f: Manifest, at: string) => [
    ...f.edits.map((e) => ({
      where: `${at}edit ${e.id}: `,
      parts: f.parts.map((p, i) => (i === e.part ? { ...e.change, delay: p.delay } : p)),
    })),
    ...f.replies.map((r) => ({ where: `${at}reply ${r.id}: `, parts: [r.message] })),
  ];
  const themed = themeFiles(base);
  // every theme goes through the same check as the one picked: any of them may be the one sent
  const versions: { where: string; parts: Part[] }[] = [
    { where: "", parts: m.parts },
    ...versionsOf(m, ""),
    ...themed.flatMap(([n, f]) => [
      { where: `theme ${n}: `, parts: f.parts },
      ...versionsOf(f, `theme ${n}: `),
    ]),
  ];
  const emoji = broadcastMessages(m).some(({ part }) =>
    /\{emoji:|<a?:\w+:\d+>/.test(JSON.stringify([part.text, part.embeds, part.buttons, part.look])),
  );
  const dry = dryRuns(client, m, group.id, to.test);
  const [partners, workspace, ...rest] = await Promise.all([
    op<(PingPartner & { key: string; externalEmoji?: string })[]>(
      client,
      "broadcasts.partners.list",
    ),
    op<{ allowEveryone?: boolean }>(client, "broadcasts.settings.get"),
    ...dry,
    ...versions.map((v) =>
      op<Problem[] | { problems: Problem[] }>(
        client,
        "posts.validate",
        postBody(m, v.parts, to, files),
      ),
    ),
  ]);
  const plans = rest.slice(0, dry.length) as Dry[];
  const answers = rest.slice(dry.length) as (Problem[] | { problems: Problem[] })[];
  const plan = plans[0] as Dry;
  const { rows, warns, left, uncoded } = pingsOf(m, plan, partners, group, workspace.allowEveryone);
  const found = answers.flatMap((a, i) =>
    (Array.isArray(a) ? a : a.problems).map((p) => ({
      ...p,
      message: `${versions[i]?.where}${p.part === undefined || i ? "" : `part ${m.parts[p.part]?.id}: `}${p.message}${p.code === "first_live_needs_confirm" ? " (in the file: settings: { confirm: true })" : ""}`,
    })),
  );
  // an unchanged part says the same in every edit
  const seen = new Set<string>();
  const problems = found.filter((p) => {
    const key = p.message.replace(/^(theme [^:]+: )?(edit|reply|part) [^:]+: /, "");
    return seen.has(key) ? false : !!seen.add(key);
  });
  // a ping the file asks for: the names the plan could not find, a role that is gone, a double ping
  const warned = new Set(plans.flatMap((d) => d.warnings ?? []));
  problems.push(...[...warned].map((message) => ({ message, severity: "warn" })));
  problems.push(...emptyValues(m).map((message) => ({ message, severity: "error" })));
  problems.push(
    ...themeProblems(base, base.themes).map((message) => ({ message, severity: "error" })),
  );
  problems.push(
    ...plan.refused.map((name) => ({
      message: `a test send would reach the live partner ${name}: mark it as a test partner or take it out of the group`,
      severity: "error",
    })),
  );
  problems.push(
    ...m.edits
      .filter((e) => isCard(m.parts[e.part] as Part) && !isCard(e.change))
      .map((e) => ({ message: `edit ${e.id}: ${NO_WAY_BACK}`, severity: "error" })),
  );
  problems.push(
    ...warns.map((message) => ({
      message,
      severity: "warn",
      ...(message.startsWith("ROLE ") && { code: "role_problem" }),
    })),
  );
  const picked = new Set(plan.servers.flatMap((s) => s.picked).filter((k) => !left.has(k)));
  if (!picked.size)
    problems.push({
      message: `${group.name} reaches no partner: each one is left out, or the group is empty`,
      severity: "error",
    });
  for (const [state, what] of [
    [
      "no",
      "do not show custom emoji: {emoji:name|fallback} shows its fallback, a pasted one its name",
    ],
    [
      "unknown",
      "may not show custom emoji (not known yet: indrava broadcasts check --group <id> learns it where the bot is in the server): write {emoji:name|fallback}",
    ],
  ] as const) {
    const keys = (emoji ? partners : []).filter(
      (p) => picked.has(p.key) && p.externalEmoji === state,
    );
    if (keys.length)
      problems.push({
        message: `${keys.length} partner(s) ${what} (${keys.map((p) => p.key).join(", ")})`,
        severity: "info",
      });
  }
  // each server's code, window and discount as the file would mint them (nothing is minted)
  const codes = withoutLeftOut(
    await codesAt((at) => suggestCodes(client, m, group.id, to.test, undefined, at), when),
    uncoded,
  );
  problems.push(...codeLines(codes).problems);
  problems.push(
    ...[...fileLinkProblems(m, codes, themed)].map((message) => ({ message, severity: "error" })),
  );
  const pings =
    rows ??
    plans.flatMap((d, i) =>
      (d.pings ?? []).map((x) => ({ part: m.parts[i]?.id ?? String(i), ...x })),
    );
  const servers = plan.servers.map((s) => ({ ...s, picked: s.picked.filter((k) => !left.has(k)) }));
  // without them every webhook posts under its own default name and picture: said, never a stop
  const lacks = [group.username === null && "username", group.avatarUrl === null && "avatar"];
  if (lacks.some(Boolean))
    problems.push({
      message: `${group.name} has no ${lacks.filter(Boolean).join(" and no ")}: each webhook posts under its own default`,
      severity: "warn",
      code: "group_no_identity",
    });
  return {
    servers,
    pings,
    pingCheck: pingCheckOf(pings, partners),
    codes,
    problems,
    errors: problems.filter(isError),
  };
}

/**
 * Per partner the file pings: verified when the last partner check confirmed every pinged role;
 * unverified when a role was never checked or its check could not tell. A role the check found
 * broken is neither (it has its own ROLE warning).
 */
export function pingCheckOf(pings: PartPings[], partners: PingPartner[] = []): PingCheck {
  const out: PingCheck = { verified: [], unverified: [] };
  for (const id of new Set(pings.map((x) => x.partnerId))) {
    const mine = pings.filter((x) => x.partnerId === id);
    const name = mine[0]?.partner ?? id;
    const known = partners.find((p) => p.id === id)?.roleCheck ?? {};
    const roles = mine.flatMap((x) => x.roles);
    const open = roles.filter((r) => !known[r.id] || known[r.id]?.status === "unknown");
    if (open.length)
      out.unverified.push({
        partnerId: id,
        name,
        roles: [...new Set(open.map((r) => r.name))],
        why: open.map((r) => known[r.id]?.why).find(Boolean) ?? "never checked",
      });
    // a partner that pings nobody has nothing to verify
    else if (
      roles.every((r) => PINGS.includes(known[r.id]?.status as string)) &&
      mine.some((x) => x.roles.length || x.here || x.everyone)
    )
      out.verified.push({ partnerId: id, name });
  }
  return out;
}

/** `PINGS verified 12 partners, could not verify 2: A, B (why)`; nothing when nobody is pinged. */
export function pingCheckLine(c: PingCheck | undefined): string[] {
  const [v, u] = [c?.verified.length ?? 0, c?.unverified ?? []];
  if (!v && !u.length) return [];
  const why = [...new Set(u.map((x) => x.why))].join("; ");
  return [
    `PINGS verified ${v} partner${v === 1 ? "" : "s"}${u.length ? `, could not verify ${u.length}: ${u.map((x) => x.name).join(", ")} (${why})` : ""}`,
  ];
}

const NO_PINGS = {
  rows: undefined as PartPings[] | undefined,
  warns: [] as string[],
  left: new Set<string>(),
  uncoded: new Set<string>(),
};

/**
 * Who each part pings and who is left out, by the SDK's own `resolvePings` (the server's rules):
 * the pings and exclusions as WARN lines, and the partner keys the post does not reach or mint for.
 */
function pingsOf(
  m: PreparedBroadcast["m"],
  plan: Dry,
  partners: (PingPartner & { key: string })[],
  group: { id: string; name: string; allowPartnerPingEveryone?: boolean },
  allowEveryone?: boolean,
) {
  const keys = new Set(plan.servers.flatMap((s) => s.picked));
  const picked = partners.filter((p) => keys.has(p.key));
  const settings = m.settings as { ping?: unknown; pingOverrides?: unknown; exclude?: unknown };
  const mentions = picked.some(
    (p) =>
      p.roles?.some((r) => r.mention) ||
      p.pingHere ||
      p.pingEveryone ||
      Object.keys(p.roleCheck ?? {}).length > 0,
  );
  const asks =
    settings.ping !== undefined ||
    settings.pingOverrides !== undefined ||
    settings.exclude !== undefined ||
    m.parts.some((p) => p.look.ping !== undefined || p.look.pingOverrides !== undefined);
  if (!asks && !mentions) return NO_PINGS;
  const all = resolvePings(m, picked, new Date(), {
    allowEveryone: allowEveryone !== false && group.allowPartnerPingEveryone !== false,
    groups: [group.id, group.name],
  });
  const left = new Set<string>();
  const uncoded = new Set<string>();
  const warns = new Set<string>();
  for (const x of all) {
    const key = picked.find((p) => p.id === x.partnerId)?.key as string;
    for (const b of x.blocked) warns.add(blockedText(x.partner, b));
    for (const r of x.roles)
      if (!PINGS.includes(r.status)) warns.add(roleProblemText(x.partner, r));
    for (const r of x.excluded)
      warns.add(`EXCLUDE ${x.partner} from ${r.from} (${r.source ?? "file"}: ${ruleText(r)})`);
    if (x.excluded.some((r) => r.from === "post" || r.from === "codes")) uncoded.add(key);
  }
  // a partner every part skips (from post) is not reached at all
  for (const p of picked)
    if (all.filter((x) => x.partnerId === p.id).every((x) => !x.sent)) left.add(p.key);
  for (const k of left) uncoded.add(k);
  return { rows: all.filter((x) => x.sent), warns: [...warns], left, uncoded };
}

/** Code suggestions without the partners left out of the post or of its codes. */
function withoutLeftOut(list: Suggested[], left: Set<string>): Suggested[] {
  if (!left.size) return list;
  return list.flatMap((s) => {
    if (!s.partnerKeys) return [s];
    const keep = s.partnerKeys.filter((k) => !left.has(k));
    return keep.length ? [{ ...s, partnerKeys: keep }] : [];
  });
}

export type BroadcastPlan = {
  prepared: PreparedBroadcast;
  check: BroadcastCheck;
  /** no error stops the send */
  ready: boolean;
  /** What `plan --json` prints. */
  json: Record<string, unknown>;
  /** 0 when ready; otherwise `failCode`: 2 for `plan`, 1 for a `send` that stopped. */
  exitCode: 0 | 1 | 2;
};

/** The plan of a prepared file: the check, and its `--json` form. `failCode`: the exit code when it is not ready. */
export function planOf(
  prepared: PreparedBroadcast,
  check: BroadcastCheck,
  failCode: 1 | 2 = 2,
): BroadcastPlan {
  const { m, group, to, files } = prepared;
  return {
    prepared,
    check,
    ready: !check.errors.length,
    json: {
      ready: !check.errors.length,
      test: to.test,
      group: group.name,
      theme: prepared.theme,
      themes: Object.keys(m.themes ?? {}),
      // planJson's codes and problems are the ones the JSON shows
      ...check,
      ...planJson(check, m.parts, (m.codes as { codePattern?: string } | undefined)?.codePattern),
      files,
    },
    exitCode: check.errors.length ? failCode : 0,
  };
}

/** `indrava broadcast plan`: the file checked against the account, nothing sent. */
export async function planBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  options: { test?: boolean; vars?: Record<string, string>; at?: Date; theme?: string } = {},
): Promise<BroadcastPlan> {
  const prepared = await prepareBroadcast(client, host, file, options);
  return planOf(prepared, await checkBroadcast(client, prepared));
}

const WEB = /^https?:\/\/\S+$/i;
/** Where an address sits: its part, and the card block or button it is in. */
type Place = { block?: number; button?: string };
const placed = (id: string, w: Place) =>
  `part ${id}${w.block ? ` block ${w.block}` : ""}${w.button ? ` button "${w.button}"` : ""}`;

/** Every link address in a part: markdown `[x](address)` in any text, and every `url` field. */
function addresses(part: Part) {
  const out: (Place & { where: string; raw: string })[] = [];
  const walk = (v: unknown, at: Place, key = "") => {
    if (typeof v === "string") {
      if (key === "url") out.push({ where: "button", raw: v, ...at });
      else
        for (const m of v.matchAll(/\]\(([^)\s]*)\)/g))
          out.push({ where: "link", raw: m[1] ?? "", ...at });
    } else if (Array.isArray(v)) for (const x of v) walk(x, at, key);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const here =
        typeof o.url === "string" && typeof o.label === "string" ? { ...at, button: o.label } : at;
      for (const [k, x] of Object.entries(o)) walk(x, here, k === "url" ? "url" : "");
    }
  };
  walk({ ...part, look: { ...part.look, blocks: undefined } }, {});
  for (const [i, b] of ((part.look?.blocks as unknown[] | undefined) ?? []).entries())
    walk(b, { block: i + 1 });
  return out;
}

/**
 * A link or button whose address is `{code.url}` (alone or within) renders empty or not http(s) for
 * a server whose code has no url: Discord refuses the whole message, so the plan stops it, naming
 * the part (and block or button), the partner and the variable.
 */
export function codeLinkProblems(parts: Part[], codes: Suggested[]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    if (!JSON.stringify(part).includes("{code.url")) continue;
    const found = addresses(part).filter((a) => a.raw.includes("{code.url"));
    const spots = found.length ? found.map((a) => placed(part.id, a)) : [`part ${part.id}`];
    for (const s of codes) {
      if (!s.code || (s.url && WEB.test(s.url))) continue;
      const who = s.partnerKeys?.join(", ") || s.serverKey || "a server";
      for (const spot of new Set(spots))
        out.push(
          `${spot}: {code.url} ${s.url ? `is not http(s) (${s.url})` : "renders empty"} for partner ${who}: the code source answered no url and has no fallbackUrl, so Discord would refuse the message`,
        );
    }
  }
  return out;
}

/**
 * A link or button address made of the file's own `{value.x}` that renders empty or not http(s)
 * (`[Claim it]({value.no_such_link|})`): Discord refuses the message or shows a dead link. An
 * address with a variable the file cannot know (partner, code, server) is judged at send.
 */
export function valueLinkProblems(parts: Part[], values: Record<string, unknown> = {}): string[] {
  const vars = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [`value.${k}`, String(v)]),
  );
  const out: string[] = [];
  for (const part of parts)
    for (const a of addresses(part)) {
      const names = [...a.raw.matchAll(/\{([\w.]+)/g)].map((m) => m[1] as string);
      if (names.some((n) => !n.startsWith("value."))) continue;
      const shown = fillIn(a.raw, vars).trim();
      // a fixed address (attachment://, mailto:) is the author's own choice: only a rendered one is judged
      if (WEB.test(shown) || (!names.length && shown)) continue;
      const v = names.length ? ` (${names.map((n) => `{${n}}`).join(", ")})` : "";
      out.push(
        `${placed(part.id, a)}: ${a.where} address ${shown ? `is not http(s) (${shown})` : "renders empty"}${v}: Discord would refuse the message`,
      );
    }
  return out;
}

/** The plan's link errors for a whole file: every message it can send (parts, edits, replies), and each theme's version of them. */
export function fileLinkProblems(
  m: Manifest,
  codes: Suggested[],
  themes: [string, Manifest][] = [],
): string[] {
  const of = (f: Manifest) => {
    const all = [...f.parts, ...f.edits.map((e) => e.change), ...f.replies.map((r) => r.message)];
    return [...codeLinkProblems(all, codes), ...valueLinkProblems(all, f.values)];
  };
  const plain = of(m);
  return [
    ...plain,
    ...themes.flatMap(([n, f]) =>
      of(f)
        .filter((x) => !plain.includes(x))
        .map((x) => `theme ${n}: ${x}`),
    ),
  ];
}

// The codes of a broadcast file in `plan` and `preview`: asked of the API, nothing is minted.
import { type Caller, op } from "./broadcast-call.ts";
import type { Manifest } from "./broadcast-types.ts";
import { InputError } from "./errors.ts";
import { splitBraces } from "./pattern.ts";

type Problem =
  | { message?: string; code?: string; server?: string; level?: "error" | "warn" }
  | string;
type Provider = { id: string; name: string; duplicates: string[] };
export type Suggested = {
  serverKey: string;
  partnerKeys?: string[];
  code: string | null;
  window?: { startsAt?: string; endsAt?: string | null; expiresAt?: string | null };
  discount?: { type: string; value: number; currency?: string } | null;
  problems?: Problem[];
  /** the override that matched this server, e.g. `group:Crossly VIP` */
  override?: string | null;
  /** a minted test code's link and deal (preview --mint) */
  url?: string | null;
  deal?: string | null;
  /** the provider metadata as rendered for this server */
  metadata?: Record<string, string>;
  /** the zone the window's times are in */
  timezone?: string;
  /** a failed mint would show the program's fallback code */
  fallback?: boolean;
  variables?: Record<string, string>;
  /** the code source the file's name resolved to (the same on every row) */
  provider?: Provider;
  /** a campaign's late wave: the code is made when the server is released, as of that time */
  mintedAtRelease?: boolean;
};

/** What each server's code would be, for a send now (no provider is called). */
export async function suggestCodes(
  client: Caller,
  m: Manifest,
  groupId: string,
  test: boolean,
  partnerIds?: string[],
  sendAt: Date = new Date(),
): Promise<Suggested[]> {
  if (!m.codes) return [];
  const r = await op<Suggested[] | { servers: Suggested[] }>(client, "broadcasts.codes.suggest", {
    groupId,
    codes: m.codes,
    fileName: m.name,
    sendAt: sendAt.toISOString(),
    test,
    ...(partnerIds && { partnerIds }),
  });
  return Array.isArray(r) ? r : r.servers;
}

const say = (p: Problem) => (typeof p === "string" ? p : (p.message ?? p.code ?? "problem"));
const deal = (d: Suggested["discount"]) =>
  !d ? "" : d.type === "percent" ? `${d.value}%` : `${d.currency === "EUR" ? "€" : "$"}${d.value}`;

/**
 * Each server's code as of its own send: `sendAt` for most, `sendAtOf[serverKey]` for one sent
 * later (a campaign's late wave). One ask per distinct time.
 */
export async function codesAt(
  suggest: (at?: Date) => Promise<Suggested[]>,
  when: { sendAt?: Date; sendAtOf?: Record<string, Date> } = {},
): Promise<Suggested[]> {
  const first = await suggest(when.sendAt);
  const later = new Map<number, Suggested[]>();
  for (const at of Object.values(when.sendAtOf ?? {}))
    if (!later.has(+at)) later.set(+at, await suggest(at));
  // a hold names a server by its key or name; a code row by its server key, or `partner:<key>`
  // with its partners' keys: any of them, in any case, is the same server
  const names = (s: Suggested) =>
    [s.serverKey, s.serverKey.replace(/^partner:/, ""), ...(s.partnerKeys ?? [])].map((k) =>
      k.toLowerCase(),
    );
  const atOf = new Map(
    Object.entries(when.sendAtOf ?? {}).map(([k, v]) => [k.toLowerCase(), v] as const),
  );
  return first.map((s) => {
    const at = names(s)
      .map((k) => atOf.get(k))
      .find(Boolean);
    const own = at && later.get(+at)?.find((x) => x.serverKey === s.serverKey);
    return own ? { ...own, mintedAtRelease: true } : s;
  });
}

/** An instant as the clock reads in `zone` ("2026-12-22T18:00"); without a zone, UTC with "Z". */
export function clockIn(iso: string, zone?: string | null): string {
  if (!zone) return `${iso.slice(0, 16)}Z`;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** The plan's lines for the codes; a problem is an error (it stops the send) unless the API calls it a warning. */
export function codeLines(list: Suggested[]) {
  const level = (p: Problem) => (typeof p !== "string" && p.level === "warn" ? "warn" : "error");
  const problems = list.flatMap((s) =>
    (s.problems ?? []).map((p) => ({
      message: `codes, ${s.serverKey}: ${say(p)}`,
      severity: level(p),
    })),
  );
  const prov = list[0]?.provider;
  if (prov?.duplicates.length)
    problems.push({
      message: `codes: ${prov.duplicates.length + 1} code sources are named "${prov.name}" (${prov.id}, ${prov.duplicates.join(", ")}): ${prov.id} is used; give one a new name or use its id in the file`,
      severity: "warn",
    });
  const lines = list
    .map((s) =>
      [
        "CODE",
        s.serverKey,
        s.code ?? "(none)",
        `${s.window?.startsAt ? clockIn(s.window.startsAt, s.timezone) : "now"} to ${s.window?.endsAt ? clockIn(s.window.endsAt, s.timezone) : "never"}${s.timezone ? ` ${s.timezone}` : ""}`,
        s.window?.expiresAt ? `expires ${clockIn(s.window.expiresAt, s.timezone)}` : "",
        deal(s.discount),
        s.fallback ? "FALLBACK" : "",
        s.override ? `override ${s.override}` : "",
        s.mintedAtRelease ? "minted at release" : "",
      ]
        .filter(Boolean)
        .join("\t"),
    )
    .flatMap((line, i) => [
      line,
      ...Object.entries(list[i]?.metadata ?? {}).map(([k, v]) => `  ${k}\t${v}`),
    ]);
  return { lines: prov ? [`PROVIDER\t${prov.name}\t${prov.id}`, ...lines] : lines, problems };
}

/** `plan --json`: the whole plan, every problem as {level, code, partner, part, message}. */
export function planJson(
  c: {
    servers: { picked: string[] }[];
    codes: Suggested[];
    problems: { message: string; severity?: string; code?: string; part?: number }[];
  },
  parts: { id: string }[],
  pattern?: string,
) {
  return {
    parts: parts.map((p) => p.id),
    partners: c.codes.flatMap((s) =>
      (s.partnerKeys ?? []).map((key) => ({ key, server: s.serverKey, values: s.variables ?? {} })),
    ),
    codes: c.codes.map((s) => ({
      server: s.serverKey,
      suggested: s.code,
      pattern: pattern ?? null,
      variables: s.variables,
      override: s.override ?? null,
      metadata: s.metadata ?? {},
      window: { ...s.window, zone: s.timezone },
      discount: s.discount,
      fallback: !!s.fallback,
    })),
    problems: c.problems.map((p) => ({
      level: p.severity ?? "error",
      code: p.code ?? null,
      partner:
        c.codes.find((s) => p.message.startsWith(`codes, ${s.serverKey}:`))?.partnerKeys?.[0] ??
        null,
      part: p.part === undefined ? null : p.part,
      message: p.message,
    })),
  };
}

/**
 * `send --open`: each sent message's jump link; `first` is the one to open (with the system's
 * opener: that is the caller's to do). Empty when the Discord server is not learnt yet.
 */
export function jumpLinks(
  sends: { partIndex: number; partnerName: string | null; jumpUrl?: string | null }[],
) {
  const links = sends
    .filter((x) => x.jumpUrl)
    .map((x) => ({
      part: x.partIndex + 1,
      partner: x.partnerName ?? "",
      url: x.jumpUrl as string,
    }));
  return { first: links[0]?.url, links };
}

/** The partner's server in a preview; with --test --mint it has a real test code, link and deal from the provider. */
export async function previewCode(
  client: Caller,
  r: { m: Manifest; group: { id: string }; to: { test: boolean } },
  partnerId: string,
  cmd: { mint: boolean; test: boolean },
): Promise<Suggested | undefined> {
  const [planned] = await suggestCodes(client, r.m, r.group.id, cmd.test, [partnerId]);
  if (!cmd.mint) return planned;
  if (!cmd.test || !r.m.codes) throw new InputError("--mint needs --test and a file with codes");
  const made = await op<
    { serverKey: string | null; code: string | null; url: string | null; deal: string | null }[]
  >(client, "broadcasts.codes.previewMint", {
    codes: r.m.codes,
    groupId: r.group.id,
    fileName: r.m.name,
    partnerIds: [partnerId],
  });
  const x = made.find((c) => c.serverKey === (planned?.serverKey ?? null)) ?? made[0];
  if (!x?.code)
    throw new InputError(
      "The code source made no test code: `indrava codes provider-test` shows why",
    );
  return { ...(planned as Suggested), code: x.code, url: x.url, deal: x.deal };
}

/** A part as one partner's server would see it: {code}, {code|X}, {code.discount} and {code.endsAt:R} filled in. */
export function fillCode<T>(value: T, s: Suggested | undefined): T {
  if (!s?.code) return value;
  const end = s.window?.endsAt ? new Date(s.window.endsAt) : undefined;
  const known: Record<string, string | undefined> = {
    code: s.code,
    "code.discount": deal(s.discount) || undefined,
    "code.url": s.url ?? undefined,
    "code.deal": s.deal ?? undefined,
    "code.endsAt": end?.toISOString(),
  };
  const text = splitBraces(JSON.stringify(value))
    .map((t) => {
      if (typeof t === "string") return t;
      const m = /^(code(?:\.\w+)?)(?::([tTdDfFsSR]))?(?:\|[^"]*)?$/.exec(t.expr);
      const v = m && known[m[1] as string];
      if (!m || !v) return `{${t.expr}}`;
      const out = m[2] && end ? `<t:${Math.floor(+end / 1000)}:${m[2]}>` : v;
      return JSON.stringify(out).slice(1, -1);
    })
    .join("");
  return JSON.parse(text) as T;
}

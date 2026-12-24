// Discount-code helpers over the broadcast API: the pattern tester, a server's or group's code
// word, many servers' words at once, and one post's codes as a table. Each answer holds the raw
// `data` and the `lines` the CLI prints; `code` is the exit code a script should use (1 = refused).
import { InputError } from "./errors.ts";
import type { Api } from "./operations.ts";
import { byShortId } from "./short-id.ts";

export type CodesAnswer = { data: unknown; lines: string[]; code?: number };
type Group = { id: string; name: string };

/** One post's codes, a server to a line, with the partner's key and revenue in money. */
export async function postCodesTable(client: Api, postId: string): Promise<CodesAnswer> {
  const [post, partners] = await Promise.all([
    client.broadcasts.codes.post({ postId }),
    client.broadcasts.partners.list().catch(() => []),
  ]);
  const key = new Map(partners.map((x) => [x.id, x.key]));
  const rows = post.codes.map((c) => [
    c.serverKey ?? "-",
    (c.partnerId && key.get(c.partnerId)) || c.partnerId || "-",
    c.group ?? "-",
    c.code ?? "-",
    c.state,
    c.window.endsAt.slice(0, 16),
    String(c.redemptions),
    c.revenue === null ? "-" : `${(c.revenue / 100).toFixed(2)} ${c.currency ?? ""}`.trim(),
  ]);
  return {
    data: post.codes,
    lines: [
      ["server", "partner", "group", "code", "state", "ends", "redemptions", "revenue"],
      ...rows,
    ].map((r) => r.join("\t")),
  };
}

/** The one group an id or a name (any case) points at; throws an InputError listing the names otherwise. */
export async function groupNamed(client: Api, name: string): Promise<Group> {
  const groups = await client.broadcasts.groups.list();
  const exact = groups.filter((g) => g.id === name || g.name.toLowerCase() === name.toLowerCase());
  const found = exact.length ? exact : byShortId(groups, name, "group");
  if (found.length !== 1)
    throw new InputError(
      found.length
        ? `Several groups are named ${name}: use the id`
        : `No group named ${name} (groups: ${groups.map((g) => g.name).join(", ")})`,
    );
  return found[0] as Group;
}

/** Sets (or, with null, clears) a Discord server's code word. */
export async function setServerCode(
  client: Api,
  serverKey: string,
  code: string | null,
): Promise<CodesAnswer> {
  await client.broadcasts.servers.update({ serverKey, codePrefix: code });
  return {
    data: { server: serverKey, code },
    lines: [`${serverKey}: ${code ? `code ${code}` : "code cleared"}`],
  };
}

/** Sets (or clears) a group's code word; `name` is the group's name or id. */
export async function setGroupCode(
  client: Api,
  name: string,
  code: string | null,
): Promise<CodesAnswer> {
  const g = await groupNamed(client, name);
  await client.broadcasts.groups.patch({ id: g.id, codePrefix: code });
  return {
    data: { group: g.name, code },
    lines: [`${g.name}: ${code ? `code ${code}` : "code cleared"}`],
  };
}

export type PatternOptions = {
  server?: string;
  group?: string;
  partner?: string;
  file?: string;
  at?: string;
  timezone?: string;
};

/** Tries a code pattern; `code` is 1 when it has a problem or does not fit the provider's limits. */
export async function tryPattern(
  client: Api,
  pattern: string,
  o: PatternOptions = {},
): Promise<CodesAnswer> {
  const r = (await client.broadcasts.codes.pattern({
    pattern,
    ...(o.server && { serverKey: o.server }),
    ...(o.group && { groupId: (await groupNamed(client, o.group)).id }),
    ...(o.partner && { partnerKey: o.partner }),
    ...(o.file && { fileName: o.file }),
    ...(o.at && { at: o.at }),
    ...(o.timezone && { timezone: o.timezone }),
  })) as {
    code: string;
    variables: Record<string, string>;
    problem?: string;
    verdict?: { ok: boolean; length: number; maxLength: number; charset: string };
  };
  if (r.problem) return { data: r, lines: [`ERROR\t${r.problem}`], code: 1 };
  return {
    data: r,
    lines: [
      r.code,
      ...Object.entries(r.variables).map(([k, x]) => `  {${k}}\t${x}`),
      ...(r.verdict
        ? [
            `${r.verdict.ok ? "OK" : "TOO LONG"}\t${r.verdict.length} of ${r.verdict.maxLength} characters, ${r.verdict.charset}`,
          ]
        : []),
    ],
    ...(r.verdict && !r.verdict.ok && { code: 1 }),
  };
}

/** The code word rule the API enforces too: A-Z and 0-9, 1 to 12 characters. */
export const CODE_MAX = 12;
export const CODE_WORD = /^[A-Z0-9]{1,12}$/;
export function codeWordProblem(code: string): string | null {
  if (code.length > CODE_MAX) return `longer than ${CODE_MAX} characters`;
  return CODE_WORD.test(code) ? null : "only letters A-Z and digits 0-9 (1 to 12 characters)";
}

export type ServerCode = { serverKey: string; codePrefix: string | null };

/** `serverKey,code` lines (a `serverKey` header and blank lines are skipped; `none` clears). `label` names the file in the error. */
export function parseServerCodes(text: string, label = "the CSV"): ServerCode[] {
  const codes = text
    .split(/\r?\n/)
    .map((l) => l.split(",").map((x) => x.trim()))
    .filter((c) => c[0] && c[1] && c[0].toLowerCase() !== "serverkey")
    .map((c) => ({
      serverKey: c[0] as string,
      codePrefix: /^none$/i.test(c[1] as string) ? null : (c[1] as string).toUpperCase(),
    }));
  if (!codes.length) throw new InputError(`${label} has no "serverKey,code" lines`);
  return codes;
}

export type ServerCodesOptions = {
  /** the expression rendered per server, or the explicit list (parseServerCodes) */
  from?: string;
  codes?: ServerCode[];
  /** limit the render to one group's servers: its name or id */
  group?: string;
  /** render only; nothing is saved */
  dryRun?: boolean;
  /** with `from`: leave servers that already have a code word alone */
  onlyMissing?: boolean;
  /** per-server exceptions (serverKey -> CODE, null clears), applied over the render in the same call */
  set?: Record<string, string | null>;
};

/** Old -> new code word for each server; saved only without `dryRun`, and only when none is refused. */
export async function setServerCodes(client: Api, o: ServerCodesOptions): Promise<CodesAnswer> {
  const groups = o.group ? await client.broadcasts.groups.list() : [];
  const g = o.group
    ? (groups.find((x) => x.id === o.group || x.name.toLowerCase() === o.group?.toLowerCase()) ??
      byShortId(groups, o.group, "group")[0])
    : undefined;
  if (o.group && !g) throw new InputError(`No group named ${o.group}`);
  const sets = Object.entries(o.set ?? {});
  const explicit =
    o.codes ??
    (o.from ? undefined : sets.map(([serverKey, codePrefix]) => ({ serverKey, codePrefix })));
  const rendered = await client.broadcasts.servers.renderCodes({
    ...(explicit ? { codes: explicit } : { expression: o.from as string }),
    ...(g && { groupId: g.id }),
  });
  const unknown = sets.filter(([k]) => !rendered.some((r) => r.serverKey === k)).map(([k]) => k);
  if (unknown.length) throw new InputError(`--set: no such server ${unknown.join(", ")}`);
  const rows = rendered.map((r) => {
    const own = o.set && Object.hasOwn(o.set, r.serverKey);
    if (own)
      return {
        ...r,
        new: o.set?.[r.serverKey] ?? null,
        problem: null,
        clash: null,
        unchanged: r.old === (o.set?.[r.serverKey] ?? null),
      };
    if (o.onlyMissing && r.old)
      return { ...r, new: r.old, problem: null, clash: null, unchanged: true, kept: true };
    return r;
  });
  // the API's own rule, per row, and one word per server
  const seen = new Map<string, string>();
  const checked = rows.map((r) => {
    let problem = r.problem;
    if (r.new && !problem) {
      problem = codeWordProblem(r.new) ? `${r.new}: ${codeWordProblem(r.new)}` : null;
      const twin = seen.get(r.new);
      if (!problem && twin && twin !== r.serverKey) problem = `${r.new}: also the word of ${twin}`;
      seen.set(r.new, twin ?? r.serverKey);
    }
    return { ...r, problem };
  });
  const bad = (r: (typeof checked)[number]) =>
    !!r.problem ||
    !!r.clash ||
    (!!o.from && !r.new && !(o.set && Object.hasOwn(o.set, r.serverKey)));
  const refused = checked.filter(bad);
  const lines = checked.map(
    (r) =>
      `${r.serverKey}\t${r.old ?? "(none)"} -> ${r.new ?? "(none)"}${r.unchanged ? "\t(same)" : ""}${r.problem ? `\tERROR ${r.problem}` : ""}${r.clash ? `\tERROR duplicate: ${r.clash}` : ""}`,
  );
  const todo = checked
    .filter((r) => !r.unchanged)
    .map((r) => ({ serverKey: r.serverKey, codePrefix: r.new }));
  const report = (saved: boolean) =>
    checked.map((r) => ({
      serverKey: r.serverKey,
      serverName: r.name,
      old: r.old,
      new: r.new,
      status: bad(r) ? "error" : r.unchanged ? "same" : saved ? "saved" : "would change",
      error: r.problem ?? (r.clash ? `duplicate: ${r.clash}` : bad(r) ? "no code rendered" : null),
    }));
  if (refused.length)
    return {
      data: report(false),
      lines: [...lines, `${refused.length} refused: nothing saved`],
      code: 1,
    };
  if (o.dryRun)
    return {
      data: report(false),
      lines: [...lines, `${checked.length} servers, nothing saved (add --yes)`],
    };
  if (todo.length) await client.broadcasts.servers.bulkUpdate({ codes: todo });
  return { data: report(true), lines: [...lines, `${todo.length} code words saved`] };
}

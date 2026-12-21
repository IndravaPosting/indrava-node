// Named roles and server code words as calls: idempotent `ensure`, the partner check with its
// per-role answers, and the bulk code word edit with the CLI's --json rows.
import { setServerCodes } from "./codes.ts";
import { InputError } from "./errors.ts";
import { waitForJob } from "./jobs.ts";
import type { Api, Output } from "./operations.ts";
import { checkRole, type PartnerRole } from "./partner-roles.ts";

const q = encodeURIComponent;
type Req = { request<T>(method: string, path: string, body?: unknown): Promise<T> };
type Role = { name: string; id: string; default?: boolean; label?: string };

/**
 * Makes sure the partner has the named role as given; a call only when it differs. `partner` is
 * its id (`partners.list` gives it). Answers the roles after, and whether anything changed.
 */
export async function ensureRole(
  client: Api & Req,
  partner: { id: string; roles?: PartnerRole[] } | string,
  role: Role,
): Promise<{ changed: boolean; roles: PartnerRole[] }> {
  checkRole(role.name, role.id);
  const id = typeof partner === "string" ? partner : partner.id;
  const roles =
    typeof partner === "string" || !partner.roles
      ? ((await client.broadcasts.partners.list()).find((p) => p.id === id)?.roles ?? null)
      : partner.roles;
  if (!roles) throw new InputError(`No partner ${id}`);
  const have = roles.find((r) => r.name === role.name);
  if (
    have &&
    have.id === role.id &&
    (role.default === undefined || (have.default !== false) === role.default) &&
    (role.label === undefined || have.label === role.label)
  )
    return { changed: false, roles };
  const r = await client.request<{ roles: PartnerRole[] }>(
    "PUT",
    `/broadcasts/partners/${q(id)}/roles/${q(role.name)}`,
    {
      id: role.id,
      ...(role.default !== undefined && { default: role.default }),
      ...(role.label && { label: role.label }),
    },
  );
  return { changed: true, roles: r.roles };
}

export type RoleCheck = {
  partnerId: string;
  partner: string;
  ok: boolean;
  /** each named role: ok | missing | not_mentionable | unknown (the bot is not in that server) */
  roles: { name: string; id: string; status: string }[];
};
type CheckRow = Extract<Output<"broadcasts.partners.check">, unknown[]>[number];

/**
 * Runs the partner check (nothing is posted) and answers each partner's roles with their status.
 * Without `partnerIds` it checks every partner as a background job and waits for it.
 */
export async function checkRoles(
  client: Api,
  partnerIds?: string[],
  o: { timeout?: number; signal?: AbortSignal } = {},
): Promise<RoleCheck[]> {
  let rows: CheckRow[] = [];
  if (partnerIds) {
    for (let i = 0; i < partnerIds.length; i += 100) {
      const got = await client.broadcasts.partners.check({ ids: partnerIds.slice(i, i + 100) });
      rows.push(...(got as CheckRow[]));
    }
  } else {
    const started = await client.broadcasts.partners.check({});
    const done = await waitForJob<{ results: CheckRow[] | null }>(
      client,
      (started as { jobId: string }).jobId,
      { kind: "partners.check", ...o },
    );
    rows = done.results ?? [];
  }
  return rows.map((r) => ({
    partnerId: r.id,
    partner: r.name,
    ok: r.ok,
    roles: r.roles ?? [],
  }));
}

/**
 * Code words of many servers at once: `from` is the expression rendered per server, `only:
 * "missing"` leaves servers that have one alone, `set` are per-server exceptions (null clears).
 * `dryRun` saves nothing. The rows are the CLI's `--json` ones: serverKey, serverName, old, new,
 * status (saved | same | would change | error) and error. Nothing is saved while any row is an error.
 */
export async function setCodes(
  client: Api,
  o: { from?: string; only?: "missing"; set?: Record<string, string | null>; group?: string },
  opts: { dryRun?: boolean } = {},
) {
  const r = await setServerCodes(client, {
    from: o.from,
    onlyMissing: o.only === "missing",
    set: o.set,
    group: o.group,
    dryRun: opts.dryRun,
  });
  return r.data as {
    serverKey: string;
    serverName: string;
    old: string | null;
    new: string | null;
    status: "saved" | "same" | "would change" | "error";
    error: string | null;
  }[];
}

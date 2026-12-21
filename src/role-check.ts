// Is a partner's role real, in that server, and pingable? `POST /broadcasts/partners/check` with
// roles: true answers each partner row with `roles` (the server does the asking of Discord).
import type { Client } from "./index.ts";

export type RoleStatus =
  | "ok"
  | "not_in_server"
  | "deleted"
  | "not_mentionable"
  | "everyone"
  | "here"
  | "unknown";
export type RoleCheck = {
  name: string;
  id?: string;
  status: RoleStatus;
  discordName?: string;
  color?: number | string;
  why?: string;
  via?: string;
};
export type PartnerRoleCheck = { id: string; key?: string; name: string; roles: RoleCheck[] };

/** Statuses that ping as written; anything else is a plan warning. */
export const PINGS = ["ok", "everyone", "here"];

/** Asks the server to check every named role of the partners; `probe` lets it use the silent webhook probe. */
export async function verifyRoles(
  client: Pick<Client, "request">,
  partnerIds: string[],
  o: { probe?: boolean } = {},
): Promise<PartnerRoleCheck[]> {
  const rows = await client.request<PartnerRoleCheck[] | { partners: PartnerRoleCheck[] }>(
    "POST",
    "/broadcasts/partners/check",
    { ids: partnerIds, roles: true, probe: !!o.probe },
  );
  return Array.isArray(rows) ? rows : rows.partners;
}

type Planned = {
  check: { problems: { severity?: string; code?: string }[]; errors: unknown[] };
  ready: boolean;
  json: Record<string, unknown>;
  exitCode: 0 | 1 | 2;
};
/** `plan --strict`: a role that cannot ping stops the send (its WARNs become errors, exit 2). */
export function strictRoles<T extends Planned>(p: T): T {
  const problems = p.check.problems.map((x) =>
    x.code === "role_problem" ? { ...x, severity: "error" } : x,
  );
  const errors = problems.filter((x) => (x.severity ?? "error") === "error");
  return {
    ...p,
    check: { ...p.check, problems, errors },
    ready: !errors.length,
    exitCode: errors.length ? 2 : 0,
    json: { ...p.json, ready: !errors.length, problems, errors },
  };
}

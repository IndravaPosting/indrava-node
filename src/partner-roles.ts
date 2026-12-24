// indrava partners roles: a partner's named roles (list, set, remove, import, from-variable),
// with the lines the CLI prints. Calls by path, so it needs no generated table entry.
import { InputError } from "./errors.ts";
import { parseCsv } from "./import.ts";
import type { Client } from "./index.ts";
import { byShortId } from "./short-id.ts";

type Api = Pick<Client, "request">;
export type PartnerRole = {
  name: string;
  /** a Discord role id; a role that pings @everyone or @here has `mention` instead */
  id?: string;
  /** every id, when the name holds several */
  ids?: string[];
  mention?: "everyone" | "here";
  default?: boolean;
  label?: string;
  status?: string;
};
type PartnerRow = { id: string; key?: string; name: string; roles: PartnerRole[] };
export type RolesAnswer = { data: unknown; lines: string[] };

const NAME = /^[a-z0-9_-]{1,32}$/;
const ID = /^\d{1,25}$/;
const q = encodeURIComponent;

/** The partner a word names: its id, key or exact name (several of one name is ambiguous). */
export function pickPartner(rows: PartnerRow[], ref: string): PartnerRow {
  const same = (a?: string) => !!a && a.toLowerCase() === ref.toLowerCase();
  const whole = rows.filter((r) => r.id === ref || same(r.key));
  const found = whole.length ? whole : byShortId(rows, ref, "partner");
  const list = found.length ? found : rows.filter((r) => same(r.name));
  if (list.length === 1) return list[0] as PartnerRow;
  throw new InputError(
    list.length
      ? `"${ref}" names ${list.length} partners; use an id or key`
      : `No partner matches "${ref}"`,
  );
}

const partners = (client: Api) => client.request<PartnerRow[]>("GET", "/broadcasts/partners");

/** Role ids written together: separated by space, comma or semicolon. */
const idList = (id: string) => id.split(/[\s,;]+/).filter(Boolean);

export function checkRole(name: string, id?: string) {
  if (!NAME.test(name)) throw new InputError(`Role name "${name}": a-z, 0-9, _ and -, up to 32`);
  for (const i of id === undefined ? [] : idList(id).length ? idList(id) : [id])
    if (!ID.test(i)) throw new InputError(`Role id "${i}" is not a Discord id`);
}

const MENTION = /^@?(everyone|here)$/i;
/** roles.csv's id column: a Discord id, or "everyone" / "here" for a role that pings those. */
const roleBody = (id: string) => {
  const m = MENTION.exec(id);
  if (m) return { mention: (m[1] as string).toLowerCase() };
  const ids = idList(id);
  return ids.length > 1 ? { ids } : { id };
};

const line = (r: PartnerRole) =>
  `${r.name}\t${r.mention ? `@${r.mention}` : (r.ids ?? [r.id]).join(" ")}\t${r.default === false ? "" : "default"}\t${r.label ?? ""}\t${r.status ?? ""}`;

export async function listRoles(client: Api, partner: string): Promise<RolesAnswer> {
  const p = pickPartner(await partners(client), partner);
  return {
    data: p.roles,
    lines: p.roles.length ? p.roles.map(line) : [`${p.name} has no named roles`],
  };
}

export async function setRole(
  client: Api,
  partner: string,
  name: string,
  id: string | string[] | { mention: "everyone" | "here" },
  o: { default?: boolean; label?: string } = {},
): Promise<RolesAnswer> {
  const mention = typeof id === "string" || Array.isArray(id) ? undefined : id.mention;
  const ids = Array.isArray(id) ? id : typeof id === "string" ? [id] : [];
  if (mention && mention !== "everyone" && mention !== "here")
    throw new InputError(`mention is "everyone" or "here"`);
  checkRole(name, ids.length ? ids.join(" ") : undefined);
  const p = pickPartner(await partners(client), partner);
  const r = await client.request<{ roles: PartnerRole[] }>(
    "PUT",
    `/broadcasts/partners/${q(p.id)}/roles/${q(name)}`,
    {
      ...(mention ? { mention } : roleBody(ids.join(" "))),
      ...(o.default !== undefined && { default: o.default }),
      ...(o.label && { label: o.label }),
    },
  );
  return {
    data: r,
    lines: [`${p.name}: ${name} = ${mention ? `@${mention}` : idList(ids.join(" ")).join(" ")}`],
  };
}

export async function removeRole(client: Api, partner: string, name: string): Promise<RolesAnswer> {
  checkRole(name);
  const p = pickPartner(await partners(client), partner);
  const r = await client.request<{ roles: PartnerRole[] }>(
    "DELETE",
    `/broadcasts/partners/${q(p.id)}/roles/${q(name)}`,
  );
  return { data: r, lines: [`${p.name}: removed ${name}`] };
}

/** The rows of a roles.csv (partner,name,id,default,label), checked before anything is sent. */
export function parseRolesCsv(text: string) {
  const [head = [], ...body] = parseCsv(text.replace(/^﻿/, ""));
  const col = (n: string) => head.map((h) => h.trim().toLowerCase()).indexOf(n);
  const [pc = -1, nc = -1, ic = -1, dc = -1, lc = -1] = [
    "partner",
    "name",
    "id",
    "default",
    "label",
  ].map(col);
  if (pc < 0 || nc < 0 || ic < 0)
    throw new InputError("roles.csv needs the columns partner, name, id");
  return body
    .filter((c) => c.some((x) => x.trim()))
    .map((c, i) => {
      const at = `row ${i + 2}`;
      const [partner, name, id] = [pc, nc, ic].map((k) => (c[k as number] ?? "").trim()) as [
        string,
        string,
        string,
      ];
      if (!partner) throw new InputError(`${at}: no partner`);
      try {
        checkRole(name, MENTION.test(id) ? undefined : id);
      } catch (e) {
        throw new InputError(`${at}: ${(e as Error).message}`);
      }
      const d = dc >= 0 ? (c[dc] ?? "").trim().toLowerCase() : "";
      const label = lc >= 0 ? (c[lc] ?? "").trim() : "";
      return {
        partner,
        name,
        id,
        ...(d && { default: /^(1|true|yes|y|on)$/.test(d) }),
        ...(label && { label }),
      };
    });
}

/** Sets every role of a roles.csv; every row is checked, and every partner found, before the first call. */
export async function importRoles(client: Api, text: string): Promise<RolesAnswer> {
  const rows = parseRolesCsv(text);
  const all = await partners(client);
  const jobs = rows.map((r) => ({ ...r, p: pickPartner(all, r.partner) }));
  for (const j of jobs)
    await client.request("PUT", `/broadcasts/partners/${q(j.p.id)}/roles/${q(j.name)}`, {
      ...roleBody(j.id),
      ...(j.default !== undefined && { default: j.default }),
      ...(j.label && { label: j.label }),
    });
  return { data: { set: jobs.length }, lines: [`Set ${jobs.length} roles`] };
}

/** Makes the role `name` of every partner from its variable (role_groupbuy holds the id). */
export async function rolesFromVariable(
  client: Api,
  variable: string,
  name: string,
  o: { default?: boolean; removeVariable?: boolean } = {},
): Promise<RolesAnswer> {
  checkRole(name);
  const r = await client.request<{ set: string[]; skipped: string[] }>(
    "POST",
    "/broadcasts/partners/roles/from-variable",
    {
      variable,
      name,
      default: o.default ?? false,
      ...(o.removeVariable && { removeVariable: true }),
    },
  );
  const names = new Map(
    (await partners(client)).map((p) => [p.id, p.key ? `${p.name} (${p.key})` : p.name]),
  );
  return {
    data: r,
    lines: [
      `Set ${name} on ${r.set.length} partners${o.removeVariable ? `, removed ${variable}` : ""}`,
      ...r.set.map((id) => `  ${names.get(id) ?? id}`),
      ...(r.skipped.length ? [`${r.skipped.length} had no ${variable}`] : []),
    ],
  };
}

// `--only`: a broadcast file sent to named partners of its group, not the whole group.
import { type Caller, op } from "./broadcast-call.ts";
import {
  type BroadcastCheck,
  type BroadcastPlan,
  checkBroadcast,
  planOf,
} from "./broadcast-plan.ts";
import {
  type BroadcastHost,
  type PreparedBroadcast,
  prepareBroadcast,
} from "./broadcast-prepare.ts";
import { InputError } from "./errors.ts";
import { byShortId } from "./short-id.ts";

type Named = {
  id: string;
  key: string;
  name: string;
  serverKey?: string | null;
  serverName?: string | null;
};

/**
 * The partners `words` name among those the send reaches: a partner's id, key or name, or a
 * server's key or name (every partner of it). A word that names nobody, or partners of several
 * servers by name, is refused by name.
 */
export function pickOnly(reached: Named[], words: string[], group: string): Named[] {
  const out = new Map<string, Named>();
  for (const w of words) {
    const lw = w.toLowerCase();
    const whole = reached.filter((p) => p.id === w || p.key === w);
    const exact = whole.length ? whole : byShortId(reached, w, "partner");
    const server = reached.filter((p) => p.serverKey?.toLowerCase() === lw);
    const named = reached.filter(
      (p) => p.name.toLowerCase() === lw || p.serverName?.toLowerCase() === lw,
    );
    const hit = exact.length ? exact : server.length ? server : named;
    if (!hit.length)
      throw new InputError(
        `--only ${w}: no partner or server ${group} would send to has that id, key or name (plan lists the keys)`,
      );
    if (hit === named && new Set(hit.map((p) => p.serverKey ?? p.id)).size > 1)
      throw new InputError(
        `--only ${w}: several partners have that name (${hit.map((p) => p.key).join(", ")}): use a key`,
      );
    for (const p of hit) out.set(p.id, p);
  }
  return [...out.values()];
}

/** The check narrowed to the named partners: servers, pings and codes show exactly them. */
export async function checkOnly(
  client: Caller,
  r: PreparedBroadcast,
  check: BroadcastCheck,
  words: string[],
): Promise<{ check: BroadcastCheck; partnerIds: string[] }> {
  const reached = new Set(check.servers.flatMap((s) => s.picked));
  const all = await op<Named[]>(client, "broadcasts.partners.list");
  const only = pickOnly(
    all.filter((p) => reached.has(p.key)),
    words,
    r.group.name,
  );
  const keys = new Set(only.map((p) => p.key));
  const ids = new Set(only.map((p) => p.id));
  const servers = new Set(only.flatMap((p) => [p.serverKey ?? "", `partner:${p.key}`]));
  return {
    partnerIds: [...ids],
    check: {
      ...check,
      servers: check.servers
        .map((s) => ({ ...s, picked: s.picked.filter((k) => keys.has(k)), skipped: [] }))
        .filter((s) => s.picked.length),
      pings: check.pings.filter((x) => ids.has(x.partnerId)),
      codes: check.codes.flatMap((c) => {
        if (!c.partnerKeys) return servers.has(c.serverKey) ? [c] : [];
        const mine = c.partnerKeys.filter((k) => keys.has(k));
        return mine.length ? [{ ...c, partnerKeys: mine }] : [];
      }),
    },
  };
}

/** `indrava broadcast plan --only a b`: the plan of a send to those partners alone. */
export async function planBroadcastOnly(
  client: Caller,
  host: BroadcastHost,
  file: string,
  options: Parameters<typeof prepareBroadcast>[3] & { only: string[] },
): Promise<BroadcastPlan> {
  const prepared = await prepareBroadcast(client, host, file, options);
  const { check } = await checkOnly(
    client,
    prepared,
    await checkBroadcast(client, prepared),
    options.only,
  );
  return planOf(prepared, check);
}

// A post's codes as a caller wants them: the newest usable code of a server, and the fallback
// code a send gives a partner when minting failed. `fallbackOf` is the send's own code path:
// the worker (core's broadcast-file-mint.ts) calls it, so a preview and a send never differ.
import type { FileCodes, Obj } from "./broadcast-types.ts";
import type { Api, Output } from "./operations.ts";
import { splitBraces } from "./pattern.ts";

/** The states of a code that a message can still show (the others ended or never got a word). */
export const LIVE_CODE_STATES: readonly string[] = ["minted", "bound", "active", "expiring"];

/** `{value.x|DEFAULT}` and `{partner.key}` filled; what is unknown becomes its default or nothing. */
export function fillIn(text: string, vars: Record<string, string>): string {
  return splitBraces(text)
    .map((t) => {
      if (typeof t === "string") return t;
      const m = /^([\w.]+)(?:\|(.*))?$/s.exec(t.expr);
      return m ? (vars[m[1] as string] ?? fillIn(m[2] ?? "", vars)) : `{${t.expr}}`;
    })
    .join("");
}

/** The provider's `fallbackUrl` for a code (null when it has none): the link of a fallback code. */
export const fallbackUrl = (link: string | undefined, code: string) =>
  link ? link.replace(/\{code\}/g, encodeURIComponent(code)) : null;

/** The variables a fallback text may use: `{value.x}`, `{var.x}`, `{partner.key}`, `{server.key}`, `{group.name}`. */
export function fallbackVars(
  partner: { key: string; variables?: Obj | null },
  at: { serverKey?: string | null; group?: string | null } = {},
): Record<string, string> {
  return {
    ...Object.fromEntries(
      Object.entries(partner.variables ?? {}).flatMap(([k, v]) =>
        v == null ? [] : [[`value.${k}`, String(v)] as const, [`var.${k}`, String(v)] as const],
      ),
    ),
    "partner.key": partner.key,
    "server.key": at.serverKey ?? "",
    "group.name": at.group ?? "",
  };
}

export type Fallback = { code: string; url: string | null; deal: string | null };

/**
 * What a partner gets when the code could not be minted, by the file's `codes.mint`: null
 * unless `onFailure` is `use_fallback` and `fallback` / `fallbackCode` renders to a word.
 * `providerFallbackUrl` is the provider's `fallbackUrl` setting (`{code}` in it is filled).
 */
export function fallbackOf(
  partner: { key: string; variables?: Obj | null },
  fileCodes: Pick<FileCodes, "mint" | "discount">,
  at: {
    serverKey?: string | null;
    group?: string | null;
    providerFallbackUrl?: string;
  } = {},
): Fallback | null {
  const { onFailure, fallback, fallbackCode, fallbackDeal } = fileCodes.mint ?? {};
  const tpl = fallback ?? fallbackCode;
  const vars = fallbackVars(partner, at);
  const code = onFailure === "use_fallback" && tpl ? fillIn(tpl, vars).trim() : "";
  if (!code) return null;
  return {
    code,
    url: fallbackUrl(at.providerFallbackUrl, code),
    deal: (fallbackDeal && fillIn(fallbackDeal, vars).trim()) || fileCodes.discount?.note || null,
  };
}

type PostCode = Output<"broadcasts.codes.post">["codes"][number];

/**
 * The newest usable code of one server of a post (`live: true`: only a state a message can
 * still show, see LIVE_CODE_STATES), by `mintedAt`; null when it has none. `partnerId` narrows it to what that partner got.
 */
export async function codesForPost(
  client: Api,
  o: { postId: string; serverKey: string; partnerId?: string; live?: boolean },
): Promise<PostCode | null> {
  const { codes } = await client.broadcasts.codes.post({ postId: o.postId });
  const at = (c: PostCode) => Date.parse(c.mintedAt ?? c.window.startsAt) || 0;
  const found = codes
    .filter(
      (c) =>
        c.code &&
        c.serverKey === o.serverKey &&
        (!o.partnerId || c.partnerId === o.partnerId) &&
        (!o.live || LIVE_CODE_STATES.includes(c.state)),
    )
    .sort((a, b) => at(b) - at(a));
  return found[0] ?? null;
}

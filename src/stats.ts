// What one broadcast post did, per partner and part: sends, clicks, pings and codes.
import { sends as sentRows } from "./live.ts";
import type { Api } from "./operations.ts";

export type PartStats = {
  partIndex: number;
  sent: boolean;
  status: string;
  clicks: number;
  /** the roles (and here / everyone) the message pinged */
  pinged: string[];
  pingedActual?: { roles: string[]; everyone: boolean };
  /** saved role ids Discord did not resolve */
  pingMismatch?: string[];
  jumpUrl: string | null;
};
export type PartnerStats = {
  partnerId: string;
  partnerKey: string | null;
  partnerName: string | null;
  serverKey: string | null;
  parts: PartStats[];
  clicks: number;
  /** distinct roles pinged in any part */
  pinged: string[];
  /** codes minted for this partner's server, and how many times they were redeemed */
  codesMinted: number;
  redeemed: number;
};
export type PostStats = {
  postId: string;
  partners: PartnerStats[];
  sent: number;
  clicks: number;
  codesMinted: number;
  redeemed: number;
};

/**
 * `sends` and `codes` of a post, joined per partner. A code is counted for the partner it
 * records as its first recipient (`partnerId`): a server's other partners share its numbers.
 */
export async function postStats(client: Api, postId: string): Promise<PostStats> {
  const [sends, post] = await Promise.all([
    sentRows(client, postId),
    client.broadcasts.codes.post({ postId }),
  ]);
  const by = new Map<string, PartnerStats>();
  for (const s of sends) {
    const row = by.get(s.partnerId) ?? {
      partnerId: s.partnerId,
      partnerKey: s.partnerKey,
      partnerName: s.partnerName,
      serverKey: s.serverKey,
      parts: [],
      clicks: 0,
      pinged: [],
      codesMinted: 0,
      redeemed: 0,
    };
    row.parts.push({
      partIndex: s.partIndex,
      sent: s.status === "sent",
      status: s.status,
      clicks: s.clicks,
      pinged: s.pinged,
      ...(s.pingedActual && { pingedActual: s.pingedActual }),
      ...(s.pingMismatch && { pingMismatch: s.pingMismatch }),
      jumpUrl: s.jumpUrl,
    });
    row.clicks += s.clicks;
    row.pinged = [...new Set([...row.pinged, ...s.pinged])];
    by.set(s.partnerId, row);
  }
  for (const c of post.codes) {
    const row = c.partnerId ? by.get(c.partnerId) : undefined;
    if (!row || !c.code) continue;
    row.codesMinted += 1;
    row.redeemed += c.redemptions;
  }
  const partners = [...by.values()].map((p) => ({
    ...p,
    parts: p.parts.sort((a, b) => a.partIndex - b.partIndex),
  }));
  const sum = (f: (p: PartnerStats) => number) => partners.reduce((n, p) => n + f(p), 0);
  return {
    postId,
    partners,
    sent: sum((p) => p.parts.filter((x) => x.sent).length),
    clicks: sum((p) => p.clicks),
    codesMinted: sum((p) => p.codesMinted),
    redeemed: sum((p) => p.redeemed),
  };
}

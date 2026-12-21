// A partner as it should look in your own pages: its brand if it set one, else its Discord server.
import type { Output } from "./operations.ts";

/**
 * A broadcast partner as `partners.list` answers it; `roles` are typed (`name`, `id`, `default`,
 * `label`, and `status`: ok | missing | not_mentionable | unknown, learnt by the partner check).
 * `guildId` and `channelId` are null until the partner check has read them: null means "not
 * checked yet", never "has none".
 */
export type Partner = Output<"broadcasts.partners.list">[number];

export type PartnerBrand = {
  logoUrl: string | null;
  displayName: string;
  /** "#rrggbb" */
  color: string | null;
  website: string | null;
  /** where the look came from: the partner's own brand, its Discord server, or neither (the bare name) */
  source: "brand" | "server" | null;
};

const hex = (n: number | null | undefined) =>
  typeof n === "number" ? `#${(n & 0xffffff).toString(16).padStart(6, "0")}` : null;

/** Logo, name and colour of a partner: its brand wins, the Discord server fills what is missing. */
export function partnerBrand(
  p: Pick<
    Partner,
    | "name"
    | "brandLogoUrl"
    | "brandDisplayName"
    | "brandColor"
    | "brandWebsite"
    | "serverIconUrl"
    | "serverName"
    | "serverColor"
  >,
): PartnerBrand {
  const brand = !!(p.brandLogoUrl || p.brandDisplayName || p.brandColor != null);
  const server = !!(p.serverIconUrl || p.serverName || p.serverColor != null);
  return {
    logoUrl: p.brandLogoUrl || p.serverIconUrl || null,
    displayName: p.brandDisplayName || p.serverName || p.name,
    color: hex(p.brandColor ?? p.serverColor),
    website: p.brandWebsite || null,
    source: brand ? "brand" : server ? "server" : null,
  };
}

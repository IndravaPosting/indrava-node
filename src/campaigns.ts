// Campaigns (a broadcast file + when + who + rules + live state), servers' holds, the calendar and
// notification subscriptions, as hand calls on `client.request` until operations.ts is generated from the API.
// `client.campaign.x(...)` (singular: `client.campaigns` stays the post campaigns). `client.notifications` keeps its generated operations.

import type { CampaignBlock } from "./campaign-block.ts";

export {
  type CampaignBlock,
  type CampaignHold,
  checkCampaign,
  RELATIVE_AT,
} from "./campaign-block.ts";
export { parseWhen } from "./natural-date.ts";

type Req = {
  request<T>(method: string, path: string, body?: unknown): Promise<T>;
  call(id: string, input?: unknown, opts?: unknown): Promise<unknown>;
};
type Obj = Record<string, unknown>;
const q = encodeURIComponent;
const withQuery = (path: string, query: Obj = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined) p.set(k, String(v));
  return p.size ? `${path}?${p}` : path;
};

export type CampaignState =
  | "draft"
  | "scheduled"
  | "awaiting_confirmation"
  | "sending"
  | "live"
  | "ending"
  | "ended"
  | "cancelled"
  | "held";
/** Every write takes `dryRun`: the plan, nothing changed. */
export type CampaignWrite = { dryRun?: boolean };
/** `POST /campaigns`: `at` is a time with an offset (the CLI turns words into one); `config` is the run's settings (`campaignConfig(block)`). */
export type CampaignInput = CampaignWrite & {
  file: Obj;
  name: string;
  at: string;
  tz?: string;
  config?: Obj;
  /** a test campaign: runs for real on test partners only, marked TEST */
  test?: boolean;
  /** a broadcast file prepared as `broadcast send` posts it (`postBody`): the campaign sends that, held servers later as waves of their own */
  post?: Obj;
  clientId?: string | null;
};
export type CampaignRow = {
  id: string;
  name: string;
  state: CampaignState;
  sendAt?: string;
  endsAt?: string;
  timezone?: string;
} & Obj;
export type HoldInput = CampaignWrite & {
  until?: string | null;
  reason?: string;
  onRelease?: "send" | "skip" | "ask";
};
/** `action`: start, late-wave:<server>, edit:<id>, reply:<id> or end. */
export type Decision = CampaignWrite & {
  action?: string;
  excludeServers?: string[];
  reason?: string;
};
/** `PATCH /campaigns/{id}`: only the fields given change; `version` (from status or export) makes a stale edit a 409. */
export type CampaignEdit = CampaignWrite & {
  version?: number;
  /** change it even when a send is due within the freeze window */
  force?: boolean;
  at?: string;
  /** move only the start; holds, confirmations and edits stay where they are */
  onlyStart?: boolean;
  tz?: string;
  /** null: no end */
  endsAt?: string | null;
  name?: string;
  theme?: string;
  spread?: { minutes: number; order?: string } | null;
  confirm?: {
    before: unknown;
    lead?: string;
    timeout?: string;
    onTimeout?: string;
    /** who may answer: member ids or emails */
    by?: string[];
  } | null;
  /** replaces every hold */
  holds?: CampaignEditHold[];
  /** new holds, or changes to those servers' holds */
  holdsAdd?: CampaignEditHold[];
  holdsRemove?: string[];
  serversAdd?: string[];
  serversRemove?: string[];
  /** replaces the servers left out of the campaign (no hold, nothing to release); before the send only */
  exclude?: string[];
  excludeAdd?: string[];
  /** back in: out of `exclude`, and into `only` when there is one */
  include?: string[];
  /** replaces the only-list; empty: the whole group again */
  only?: string[];
  file?: Obj;
  post?: Obj;
  /** "discord:<x>", "email:<x>", "webhook:<x>" or "push" */
  notify?: string[];
};
export type CampaignEditHold = {
  server: string;
  /** null: until released by hand */
  until?: string | null;
  onRelease?: "send" | "skip" | "ask";
  reason?: string;
};
/** A server `exclude` or `only` leaves out of a campaign: it has no row, hold or release. */
export type CampaignExcluded = {
  serverKey: string;
  name: string;
  reason: "excluded_by_campaign";
  partners?: { id: string; key: string; name: string }[];
};
/** Who a group posts as; null: each webhook's own name or picture. */
export type CampaignIdentity = {
  groupId: string;
  group: string;
  username: string | null;
  avatarUrl: string | null;
  test: boolean;
};
/** `group_no_identity`, `test_identity_differs`: said, never a refusal. */
export type CampaignWarning = { code: string; message: string };
/** For the roles the file pings: whose the last partner check confirmed, and whose it could not. */
export type CampaignPingCheck = {
  verified: { partnerId: string; name: string }[];
  unverified: { partnerId: string; name: string; roles: string[]; why: string }[];
};
/** What `create` with `dryRun` answers beside the times (also `edit`'s dry-run `plan`, without identity and pingCheck). */
export type CampaignDryRun = Obj & {
  dryRun: true;
  exclude: { server: string; name: string }[];
  only: { server: string; name: string }[];
  excluded: CampaignExcluded[];
  identity: CampaignIdentity[];
  warnings: CampaignWarning[];
  pingCheck: CampaignPingCheck;
};
/** `status`'s `pingMismatches`: a server whose message pinged something else than asked. */
export type CampaignPingMismatch = {
  serverKey: string;
  name: string;
  expected: string[];
  actual: string[];
};
/** Exactly who a release or unhold messages: the released servers and their partners. */
export type CampaignSentTo = {
  serverKey: string;
  name: string;
  partners: { id: string; key: string; name: string }[];
}[];
/**
 * What the wave of a release, unhold or add sends, the same on a dry run and for real.
 * `willSend`: one entry per message target (after the start: also any other server of the campaign
 * that is planned and due then). `skipped`: who is left out and why (`already_has_it`: the
 * partner's server has the campaign's message and never gets it twice; `disabled`,
 * `invalid_webhook`, ...).
 *
 * After the first send (API of 2026-12-23 on): one message per server per campaign, kept by the
 * database. `alreadyHasIt` lists the servers that have it; no release, unhold, resume, move,
 * update or add sends them another. Only `again` (exact server keys) sends a second copy.
 */
export type CampaignWave = {
  willSend: {
    serverKey: string;
    serverName: string;
    partnerId: string;
    partnerKey: string;
    partnerName: string;
    /** how many parts the post it gets has */
    parts: number;
  }[];
  skipped: { serverKey: string; partnerId: string; partnerName: string; reason: string }[];
  /** servers that have the campaign's message: never sent it again */
  alreadyHasIt?: {
    serverKey: string;
    serverName: string;
    partnerId: string;
    partnerName: string;
    reason: "already_has_it";
  }[];
  /** the campaign has sent (or queued) its message somewhere */
  hasSent?: boolean;
  /** with `again`: each second copy, per partner and part */
  again?: (Obj & { serverKey: string; postId: string; partnerId: string; partIndex: number })[];
  /** replies whose time has passed: a late server does not get them */
  skippedPast?: { kind: "reply"; ref: string; at: string }[];
};
/** A server a wave call did nothing with. `serverKey` and `reason` repeat `server` and `why`. */
export type CampaignRefused = {
  server: string;
  why: string;
  serverKey?: string;
  partnerId?: string | null;
  reason?: string;
};
/** `now`: the servers send at once. `again`: these server keys (1 to 25, exact) get a SECOND copy. */
/** `at` (add only): the added servers are held until then, then sent. */
export type CampaignWaveInput = CampaignWrite & { now?: boolean; again?: string[]; at?: string };
export type CampaignRelease = Partial<CampaignWave> & {
  /** only on a dry run: nothing changed */
  dryRun?: true;
  released?: string[];
  sentTo: CampaignSentTo;
  refused: CampaignRefused[];
};
export type CampaignDiff = Partial<CampaignWave> & {
  dryRun: boolean;
  version: number;
  /** `unhold`: who gets the message because of it */
  sentTo?: CampaignSentTo;
  diff: { field: string; server?: string; old: unknown; new: unknown }[];
  refused?: { field: string; server?: string; why: string }[];
  campaign?: CampaignRow;
  /** on a dry run: the plan after the change, as `create`'s dry-run answer */
  plan?: Obj;
};
/** One saved state of a campaign: who changed which fields, and when. */
export type CampaignVersion = { version: number; at: string; by?: string; fields: string[] };
export type Subscribe = {
  /** a campaign id, or "all" */
  campaign: string;
  /** "discord:<name or webhook>", "slack:", "teams:", "webhook:<url>", "email:<address>" or "push" */
  to: string;
  events?: string[];
  digest?: "none" | "hourly";
};

const KEEP =
  "exclude only confirm spread timeline themeAt onProblem onBlocked onNewPartner freezeMinutes".split(
    " ",
  );
/**
 * The `config` of `campaign.create` from a file's `campaign` block: the block's `hold` becomes
 * the server's `holds`, `endsAt` (with `at`) its `lengthHours`; `at`, `tz`, `name` and `notify`
 * are not settings (the create call and `notifications.subscribe` take them).
 */
export function campaignConfig(block: CampaignBlock = {}, startsAt?: Date): Obj {
  const out: Obj = {};
  for (const k of KEEP) if ((block as Obj)[k] !== undefined) out[k] = (block as Obj)[k];
  const sp = block.spread;
  if (sp) out.spread = { minutes: sp.minutes, ...(sp.order && { order: sp.order }) };
  if (block.hold?.length) out.holds = block.hold;
  if (block.endsAt === null || block.endsAt === "none") out.lengthHours = null;
  else if (block.endsAt && startsAt)
    out.lengthHours = Math.max(1, Math.ceil((+new Date(block.endsAt) - +startsAt) / 3_600_000));
  return out;
}

/** The id or name of a campaign goes in the path. */
const at = (id: string, tail = "") => `/campaigns/${q(id)}${tail}`;

export function campaignApi(get: () => Req) {
  const r = <T = Obj>(m: string, path: string, body?: unknown) => get().request<T>(m, path, body);
  const post = (id: string, tail: string, body: Obj = {}) => r("POST", at(id, tail), body);
  const old = (id: string) => (input?: unknown, opts?: unknown) => get().call(id, input, opts);
  const own = {
    create: (input: CampaignInput) => r<CampaignRow>("POST", "/campaigns", input),
    /** Re-plans from a new file; the answer says what changes for sent and not-yet-sent servers. Refused near a send unless `force`. */
    update: (id: string, input: CampaignWrite & { file: Obj; force?: boolean }) =>
      r("PUT", at(id), input),
    status: (id: string) => r("GET", at(id, "/status")),
    timeline: (id: string) => r("GET", at(id, "/timeline")),
    logs: (id: string, o: { limit?: number } = {}) => r("GET", withQuery(at(id, "/logs"), o)),
    /** What a new file would change; saves nothing. */
    diff: (id: string, file: Obj) => post(id, "/diff", { file }),
    /** The campaign as `create`'s input (name, at, tz, test, file, config, post): edit it and create again. */
    export: (id: string) => r<CampaignInput & { version?: number }>("GET", at(id, "/export")),
    /** Holds, confirmations and edits move with the start unless `onlyStart`. */
    move: (
      id: string,
      when: string,
      o: CampaignWrite & { endsAt?: string; onlyStart?: boolean } = {},
    ) => post(id, "/move", { ...o, at: when }),
    edit: (id: string, input: CampaignEdit) => r<CampaignDiff>("PATCH", at(id), input),
    /** Every saved version, oldest first. */
    versions: (id: string) => r<CampaignVersion[]>("GET", at(id, "/versions")),
    /** Back to the settings of an earlier version (a new version); what already went out stays. */
    restore: (id: string, version: number, o: CampaignWrite = {}) =>
      post(id, `/versions/${version}/restore`, o) as Promise<CampaignDiff>,
    unhold: (id: string, names: string[], o: CampaignWrite = {}) =>
      post(id, "/unhold", { ...o, servers: names }) as Promise<CampaignDiff>,
    /** A copy of a test campaign as a live one at `at`. */
    promote: (id: string, o: CampaignWrite & { at: string; name?: string; tz?: string }) =>
      post(id, "/promote", o),
    pause: (id: string, o: CampaignWrite = {}) => post(id, "/pause", o),
    resume: (id: string, o: CampaignWrite = {}) => post(id, "/resume", o),
    cancel: (id: string, o: CampaignWrite & { deleteMessages?: boolean } = {}) =>
      post(id, "/cancel", o),
    undoEdit: (id: string, edit: string, o: CampaignWrite = {}) =>
      post(id, `/edits/${q(edit)}/undo`, o),
    clone: (id: string, o: CampaignWrite & { at: string; name?: string; tz?: string }) =>
      post(id, "/clone", o),
    simulate: (id: string, o: { from?: string; to?: string } = {}) =>
      r("GET", withQuery(at(id, "/simulate"), o)),
    /** A read-only status link (state, next action, counts) to hand to someone without a login. */
    share: (id: string) => post(id, "/share"),
    /** The live status links (ids and dates; the address is shown once, when made). */
    shares: (id: string) => r("GET", at(id, "/shares")),
    /** Withdraws one status link, or every one with `"all"`. */
    unshare: (id: string, shareId = "all") => r("DELETE", at(id, `/share/${q(shareId)}`)),
    hold: (id: string, names: string[], o: HoldInput = {}) =>
      post(id, "/hold", { ...o, servers: names }),
    release: (id: string, names: string[], o: CampaignWaveInput = {}) =>
      post(id, "/release", { ...o, servers: names }) as Promise<CampaignRelease>,
    /** `now`: the added servers send at once and follow the first post's pending edits and replies. */
    add: (id: string, names: string[], o: CampaignWaveInput = {}) =>
      post(id, "/servers", { ...o, servers: names }) as Promise<
        Obj & Partial<CampaignWave> & { dryRun?: true; refused?: CampaignRefused[] }
      >,
    remove: (id: string, names: string[], o: CampaignWrite = {}) =>
      post(id, "/servers/remove", { ...o, servers: names }),
    confirm: (id: string, o: Decision = {}) => post(id, "/confirm", o),
    reject: (id: string, o: Decision = {}) => post(id, "/reject", o),
    snooze: (id: string, minutes = 30, o: Decision = {}) => post(id, "/snooze", { ...o, minutes }),
  };
  // a name this file does not define is still the generated operation of that name (post campaigns, notification feed, ...)
  const merged = <T extends object>(ns: string, mine: T): T =>
    new Proxy(mine, {
      get: (t, k) =>
        typeof k !== "string" || k === "then" || k in t ? Reflect.get(t, k) : old(`${ns}.${k}`),
    });
  return {
    campaign: {
      ...own,
      list: (o: { state?: string; from?: string; to?: string; limit?: number } = {}) =>
        r<CampaignRow[]>("GET", withQuery("/campaigns/runs", o)),
    },
    servers: {
      /** A hold on a server across campaigns: `until` is a time, `reason` shows in plans. */
      hold: (server: string, o: HoldInput = {}) => r("POST", "/servers/holds", { ...o, server }),
      release: (server: string, o: CampaignWrite = {}) =>
        r("POST", "/servers/holds/release", { ...o, server }),
      holds: () => r<Obj[]>("GET", "/servers/holds"),
      find: (query: string) => r<Obj[]>("GET", withQuery("/servers/find", { q: query })),
    },
    calendar: {
      list: (o: { days?: number; from?: string; server?: string } = {}) =>
        r<Obj>("GET", withQuery("/calendar", o)),
      /** The campaigns' steps as the text of an .ics file (`{ ics }`). */
      ics: (o: { days?: number; from?: string } = {}) =>
        r<{ ics: string }>("GET", withQuery("/calendar/ics", o)),
    },
    notifications: merged("notifications", {
      subscribe: (o: Subscribe) => r<{ id: string }>("POST", "/notifications/campaigns", o),
      list: () => r<Obj[]>("GET", "/notifications/campaigns"),
      remove: (id: string) => r("DELETE", `/notifications/campaigns/${q(id)}`),
    }),
  };
}

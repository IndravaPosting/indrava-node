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
export type CampaignDiff = {
  dryRun: boolean;
  version: number;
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

const KEEP = "confirm spread timeline themeAt onProblem onBlocked onNewPartner freezeMinutes".split(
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
    release: (id: string, names: string[], o: CampaignWrite & { now?: boolean } = {}) =>
      post(id, "/release", { ...o, servers: names }),
    add: (id: string, names: string[], o: CampaignWrite = {}) =>
      post(id, "/servers", { ...o, servers: names }),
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

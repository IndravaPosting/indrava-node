// A sent broadcast post's timeline: an end, named stages (edits and a reply each), the call that
// runs a stage with each server's data, and reopen. A timeline has its own small file:
//   ends: 2026-12-31T20:00:00Z
//   stages:
//     ended:   { at: end, edits: [{ patch: { buttons: [{ index: 0, disabled: true }] } }] }
//     winners: { at: end+1h, reply: { text: "Winner: {value.winner|soon}", noWinner: "No winner" } }
import { InputError } from "./errors.ts";

/** What these functions need of a client: `createClient(...)` fits. */
export type StageCaller = {
  // biome-ignore lint/suspicious/noExplicitAny: a Client's request is overloaded; these functions name paths as text
  request(method: any, path?: any, body?: any): Promise<any>;
};

export type StageServer = {
  server: string;
  partnerId: string;
  /** done, queued, retrying, would_send, skipped_no_entry, skipped_dead_webhook, skipped_message_gone, skipped_superseded or failed */
  status: string;
  noWinner?: boolean;
  error?: string;
  /** Discord's own error code */
  code?: number;
  /** a dry run: the reply as this server would get it, and the variables left empty */
  text?: string;
  missing?: string[];
};
export type StageCounts = {
  done: number;
  skipped: { dead_webhook: number; message_gone: number; superseded: number; no_entry: number };
  failed: number;
  retrying: number;
  queued: number;
  wouldSend: number;
};
/** `pending`: a reply or an edit is still owed. */
export type StageOverall = "waiting" | "pending" | "done" | "done_with_skips" | "failed";
export type TimelineStage = {
  at: string;
  resolvedAt: string | null;
  state: "waiting" | "done";
  overall: StageOverall;
  overdue: boolean;
  waitsForData: boolean;
  ranAt?: string;
  editRows: { id: string; mark: string; at: string; status: string; error: string | null }[];
  replyPosts: { id: string; status: string }[];
  servers: StageServer[];
  counts: StageCounts;
  /** "32 done, 3 skipped (1 dead webhook, 1 message gone, 1 superseded)" */
  summary: string;
};
export type Timeline = {
  postId: string;
  endsAt: string | null;
  stages: Record<string, TimelineStage>;
  /** a campaign's late servers have a post of their own: its servers are in each stage here */
  latePosts?: string[];
  kept?: string[];
  dryRun?: boolean;
};
export type StageAnswer = {
  dryRun: boolean;
  stage: string;
  alreadyRan: boolean;
  ranAt?: string;
  edits: Record<string, unknown>[];
  servers: StageServer[];
  counts: StageCounts;
  overall: StageOverall;
  summary: string;
};
export type StageData = {
  perServer?: Record<string, { vars?: Record<string, string> }>;
  noWinner?: string;
};

const at = (post: string) => `/broadcasts/posts/${encodeURIComponent(post)}`;
const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** A parsed timeline file (`ends`, `stages`) as the body of `setTimeline`. */
export function timelineBody(file: unknown): { endsAt?: string | null; stages: object } {
  if (!isObj(file) || !isObj(file.stages))
    throw new InputError("A timeline file has `stages` (and `ends`): see the help page");
  const extra = Object.keys(file).filter((k) => !["ends", "endsAt", "stages"].includes(k));
  if (extra.length) throw new InputError(`A timeline file has no "${extra[0]}": ends, stages`);
  const ends = file.ends ?? file.endsAt;
  return {
    ...(ends !== undefined && {
      endsAt: ends === null ? null : ends instanceof Date ? ends.toISOString() : String(ends),
    }),
    stages: file.stages,
  };
}

/** A parsed stage data file as the body of `runStage`: `{ perServer }`, or the bare map of server keys. */
export function stageData(file: unknown): StageData {
  if (!isObj(file))
    throw new InputError("A stage file is an object: { perServer: { <key>: { vars } } }");
  const per = isObj(file.perServer) ? file.perServer : "noWinner" in file ? undefined : file;
  const perServer =
    per &&
    Object.fromEntries(
      Object.entries(per).map(([key, v]) => {
        if (!isObj(v)) throw new InputError(`"${key}" needs an object: { vars: { … } }`);
        // `{ winner: "Ada" }` is read as that server's vars
        const vars = isObj(v.vars) ? v.vars : v;
        return [
          key,
          { vars: Object.fromEntries(Object.entries(vars).map(([k, x]) => [k, String(x)])) },
        ];
      }),
    );
  return {
    ...(perServer && { perServer }),
    ...(typeof file.noWinner === "string" && { noWinner: file.noWinner }),
  };
}

export const getTimeline = (client: StageCaller, post: string): Promise<Timeline> =>
  client.request("GET", `${at(post)}/timeline`);

/** Saves the whole timeline: pending edits and replies move or are rewritten, never doubled. */
export const setTimeline = (
  client: StageCaller,
  post: string,
  body: { endsAt?: string | null; stages: object; dryRun?: boolean },
): Promise<Timeline> => client.request("PUT", `${at(post)}/timeline`, body);

/** A new end: every waiting stage moves with it. */
export const moveTimeline = (
  client: StageCaller,
  post: string,
  endsAt: string | null,
  dryRun?: boolean,
): Promise<Timeline> =>
  client.request("PATCH", `${at(post)}/timeline`, { endsAt, ...(dryRun && { dryRun }) });

/** Runs a stage once; a second call answers the first one's result with `alreadyRan`. */
export const runStage = (
  client: StageCaller,
  post: string,
  name: string,
  body: StageData & { dryRun?: boolean } = {},
): Promise<StageAnswer> =>
  client.request("POST", `${at(post)}/stages/${encodeURIComponent(name)}`, body);

const OWED = ["queued", "retrying"];
/** A stage with a reply or an edit still on its way (also read from an API older than `overall`). */
export const stagePending = (s: Pick<TimelineStage, "servers"> & { overall?: string }) =>
  s.overall === "pending" || s.servers.some((x) => OWED.includes(x.status));

/** The longest `waitForStage` waits, in seconds. */
export const STAGE_WAIT_MAX = 600;

/**
 * Reads the timeline until every server of the stage has a final state, or `seconds` (60 by
 * default, 600 at most) are up: `timedOut` then, with the stage as it stands.
 */
export async function waitForStage(
  client: StageCaller,
  post: string,
  name: string,
  o: { seconds?: number; everyMs?: number; sleep?: (ms: number) => Promise<unknown> } = {},
): Promise<TimelineStage & { timedOut: boolean }> {
  const sleep = o.sleep ?? ((ms: number) => new Promise((done) => setTimeout(done, ms)));
  const every = o.everyMs ?? 2000;
  const until = Date.now() + Math.min(Math.max(o.seconds ?? 60, 0), STAGE_WAIT_MAX) * 1000;
  for (;;) {
    const stage = (await getTimeline(client, post)).stages[name];
    if (!stage) throw new InputError(`This post's timeline has no stage "${name}"`);
    if (!stagePending(stage)) return { ...stage, timedOut: false };
    if (Date.now() + every > until) return { ...stage, timedOut: true };
    await sleep(every);
  }
}

/** Undoes the stages' edits, sets every stage waiting and schedules from the new end. */
export const reopenStages = (
  client: StageCaller,
  post: string,
  endsAt: string,
  dryRun?: boolean,
): Promise<
  Timeline & { restore: Record<string, unknown>; cancelled: number; repliesKept: string[] }
> => client.request("POST", `${at(post)}/stages/reopen`, { endsAt, ...(dryRun && { dryRun }) });

/** One line per stage, then one per server of a stage that answered: what a terminal shows. */
export const timelineLines = (t: Timeline): string[] => [
  `ENDS\t${t.endsAt ?? "none"}`,
  ...Object.entries(t.stages).flatMap(([name, s]) => [
    `STAGE\t${name}\t${s.overall ?? s.state}\t${s.resolvedAt ?? s.at}\t${
      s.state === "waiting" && s.overdue ? "past: run it with `broadcast stage`" : s.summary
    }`,
    ...s.editRows.map(
      (e) => `  EDIT\t${e.mark}\t${e.status}\t${e.at}${e.error ? `\t${e.error}` : ""}`,
    ),
    ...stageLines(s.servers),
  ]),
  ...(t.kept?.length ? [`KEPT\t${t.kept.join(", ")}\talready done: reopen to run again`] : []),
];
export const stageLines = (servers: StageServer[]): string[] =>
  servers.map((x) =>
    [`  ${x.server}`, x.status, x.code ? `Discord ${x.code}` : "", x.text ?? x.error ?? ""]
      .filter(Boolean)
      .join("\t"),
  );

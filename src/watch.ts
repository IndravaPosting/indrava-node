// Waiting for a post: polls it, says each status change, and ends with an outcome. Differs from
// `client.waitUntilSettled` by looking at every target, naming what waits, and not throwing on a timeout.
import { pause } from "./retry.ts";

export type WatchTarget = {
  id: string;
  channelId: string;
  status: string;
  error?: string | null;
  remoteUrl?: string | null;
  provider?: string;
  /** why an unsettled channel waits (a quota, a rate limit) and when it tries again */
  pending?: { reason: string; since?: string; retryAt?: string; resetsAt?: string } | null;
  /** what each part sent and became: [0] the post, then its first comment or replies */
  /** a published target may still have later parts to send (API from 2026-12-20) */
  delivery?: { partsTotal: number; partsSent: number; done: boolean };
  sentParts?: { partIndex: number; kind: string; url: string | null }[];
  /** a TikTok upload waiting in the inbox: the caption to paste there, links and UTM included */
  inboxCaption?: string | null;
  settings?: Record<string, unknown>;
};
export type WatchPost = {
  id: string;
  status: string;
  scheduledAt?: string | null;
  draftProblem?: unknown;
  targets: WatchTarget[];
};
export type WatchChange = {
  postId: string;
  targetId?: string;
  channelId?: string;
  status: string;
  error?: string;
  remoteUrl?: string;
  reason?: string;
  partsSent?: number;
  partsTotal?: number;
};
export type WatchOptions = {
  /** settled: every channel is done; accepted: the post was taken (scheduled, a draft, awaiting approval) */
  until: "settled" | "accepted";
  /** keep waiting while a channel waits in the platform's inbox */
  inbox: boolean;
  /** seconds */
  timeout: number;
  /** first pause in ms, growing to 10 s */
  interval?: number;
};
/** 0 every channel published (or the post accepted), 1 something failed, 2 timed out. */
export type WatchOutcome = {
  post: WatchPost;
  code: 0 | 1 | 2;
  note?: string;
  /** on timeout: targets per status ("waiting" for the unsettled), and why each unsettled one waits */
  summary?: Record<string, number>;
  waiting?: { channelId: string; provider?: string; reason?: string; retryAt?: string }[];
};

const OPEN = ["pending", "publishing"];

/** Not finished: it has not published, or it has and later parts are still to go out. */
const open = (t: WatchTarget) =>
  OPEN.includes(t.status) || (t.status === "published" && t.delivery?.done === false);

function verdict(post: WatchPost, o: WatchOptions): Omit<WatchOutcome, "post"> | undefined {
  // a draft with a problem: its `mediaAsync` files could not be fetched
  if (post.status === "draft" && post.draftProblem)
    return { code: 1, note: "Its files could not be fetched: it is a draft again" };
  if (post.status === "media_pending") return undefined;
  if (post.status === "failed") return { code: 1 };
  if (o.until === "accepted") return { code: post.status === "partial" ? 1 : 0 };
  if (post.status === "pending_approval") return { code: 1, note: "It waits for approval" };
  if (post.status === "draft") return { code: 1, note: "It is a draft" };
  const left = post.targets.filter((t) => open(t) || (o.inbox && t.status === "waiting_in_inbox"));
  if (left.length || (!post.targets.length && post.status !== "published")) return undefined;
  const failed = post.targets.some((t) => t.status === "failed");
  const inbox = post.targets.some((t) => t.status === "waiting_in_inbox");
  return {
    code: failed ? 1 : 0,
    ...(inbox && {
      note: "Waiting in the platform's inbox: finish it there (--wait-inbox keeps waiting)",
    }),
  };
}

/** Polls `get` until the post settles, calling `emit` for each status that changed. */
export async function watchPost(
  get: () => Promise<WatchPost>,
  o: WatchOptions,
  emit: (c: WatchChange) => void,
): Promise<WatchOutcome> {
  const until = Date.now() + o.timeout * 1000;
  const seen = new Map<string, string>();
  for (let wait = o.interval ?? 2000; ; wait = Math.min(wait * 1.5, 10_000)) {
    const post = await get();
    if (seen.get("") !== post.status) emit({ postId: post.id, status: post.status });
    seen.set("", post.status);
    for (const t of post.targets) {
      // a line only when the status or the reason it waits changes, not every poll
      const many = (t.delivery?.partsTotal ?? 1) > 1 ? t.delivery : undefined;
      const key = `${t.status}\0${t.pending?.reason ?? ""}\0${many?.partsSent ?? ""}`;
      if (seen.get(t.id) === key) continue;
      seen.set(t.id, key);
      emit({
        postId: post.id,
        targetId: t.id,
        channelId: t.channelId,
        status: t.status,
        ...(t.error && { error: t.error }),
        ...(t.remoteUrl && { remoteUrl: t.remoteUrl }),
        ...(t.pending?.reason && { reason: t.pending.reason }),
        ...(many && { partsSent: many.partsSent, partsTotal: many.partsTotal }),
      });
    }
    const done = verdict(post, o);
    if (done) return { post, ...done };
    if (Date.now() + wait > until) return timedOut(post, o.timeout);
    await pause(wait);
  }
}

/** `Timed out after 840 s: 7 published, 1 waiting (youtube: quota, retry 08:00Z)` */
export function timedOut(post: WatchPost, timeout: number): WatchOutcome {
  const summary: Record<string, number> = {};
  const waiting: NonNullable<WatchOutcome["waiting"]> = [];
  for (const t of post.targets) {
    const left = open(t);
    const key = left ? "waiting" : t.status;
    summary[key] = (summary[key] ?? 0) + 1;
    if (!left) continue;
    const retryAt = t.pending?.retryAt ?? t.pending?.resetsAt;
    waiting.push({
      channelId: t.channelId,
      ...(t.provider && { provider: t.provider }),
      ...(t.pending?.reason && { reason: t.pending.reason }),
      ...(retryAt && { retryAt }),
    });
  }
  const why = waiting.map((w) => {
    const time = w.retryAt && `retry ${new Date(w.retryAt).toISOString().slice(11, 16)}Z`;
    return `${w.provider ?? w.channelId}: ${[w.reason ?? "pending", time].filter(Boolean).join(", ")}`;
  });
  const counts = Object.entries(summary).map(([k, n]) => `${n} ${k}`);
  const head = `Timed out after ${timeout} s`;
  return {
    post,
    code: 2,
    note: `${head}${counts.length ? `: ${counts.join(", ")}` : ""}${why.length ? ` (${why.join("; ")})` : ""}`,
    summary,
    waiting,
  };
}

type ShortLink = { channelId: string | null; url: string; shortUrl?: string };

/** --wait --json: per target where it went, its first comment, its inbox caption and short links. */
export function finalSummary(post: WatchPost, links: ShortLink[]) {
  return post.targets.map((t) => ({
    channelId: t.channelId,
    status: t.status,
    remoteUrl: t.remoteUrl ?? null,
    ...(t.delivery && { partsSent: t.delivery.partsSent, partsTotal: t.delivery.partsTotal }),
    firstCommentUrl: t.sentParts?.find((p) => p.partIndex === 1)?.url ?? null,
    inboxCaption: t.inboxCaption ?? null,
    shortLinks: links
      .filter((l) => l.channelId === t.channelId)
      .map((l) => ({ url: l.url, short: l.shortUrl ?? null })),
  }));
}

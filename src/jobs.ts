// One way to wait for a background job, whichever route reports it.
import { InputError } from "./errors.ts";
import type { Api } from "./operations.ts";
import { pause } from "./retry.ts";

type Answer = { state?: string; status?: string; total?: number; error?: string | null };
/** The routes that report a job by id. Each answers `state` (created, active, completed, failed) or `status` (queued, running, done, failed, unavailable). */
const READERS = {
  "partners.check": (c: Api, id: string) => c.broadcasts.partners.checkResult({ jobId: id }),
  "partners.refresh": (c: Api, id: string) => c.broadcasts.partners.refreshResult({ jobId: id }),
  "webhooks.check": (c: Api, id: string) => c.broadcasts.webhooks.checkResult({ jobId: id }),
  media: (c: Api, id: string) => c.mediaJobs.job({ id }),
};
export type JobKind = keyof typeof READERS;
export type JobProgress = {
  kind: JobKind;
  state: "pending" | "running" | "done" | "failed";
  total?: number;
};
export type WaitForJobOptions = {
  /** which route reports it; left out, each is tried until one knows the id */
  kind?: JobKind;
  /** ms before it throws (default 10 minutes) */
  timeout?: number;
  interval?: number;
  signal?: AbortSignal;
  onProgress?: (p: JobProgress) => void;
};

const phase = (a: Answer): JobProgress["state"] => {
  const s = a.state ?? a.status;
  return s === "completed" || s === "done"
    ? "done"
    : s === "failed" || s === "unavailable"
      ? "failed"
      : s === "active" || s === "running"
        ? "running"
        : "pending";
};

/** Polls until the job is done and answers what its route did (`results`, `resultMediaId`); throws when it failed or `timeout` passes. */
export async function waitForJob<T = Answer>(
  client: Api,
  jobId: string,
  o: WaitForJobOptions = {},
): Promise<T> {
  const until = Date.now() + (o.timeout ?? 600_000);
  let kind = o.kind;
  for (let wait = o.interval ?? 1000; ; wait = Math.min(wait * 1.5, 10_000)) {
    let a: Answer | undefined;
    for (const k of kind ? [kind] : (Object.keys(READERS) as JobKind[])) {
      try {
        a = (await READERS[k](client, jobId)) as Answer;
        kind = k;
        break;
      } catch (e) {
        // unknown to this route: try the next one
        const status = (e as { status?: number }).status;
        if (kind || (status !== 404 && status !== 400)) throw e;
      }
    }
    if (!a || !kind) throw new InputError(`No job ${jobId}`);
    const state = phase(a);
    o.onProgress?.({ kind, state, total: a.total });
    if (state === "done") return a as T;
    if (state === "failed")
      throw new InputError(`Job ${jobId} failed${a.error ? `: ${a.error}` : ""}`);
    if (Date.now() + wait > until) throw new Error(`Timed out waiting for job ${jobId}`);
    await pause(wait, o.signal);
  }
}

import { expect, test } from "vitest";
import { stagePending, type TimelineStage, waitForStage } from "./broadcast-stages.ts";

const stage = (overall: TimelineStage["overall"], statuses: string[]): TimelineStage => ({
  at: "end",
  resolvedAt: null,
  state: "done",
  overall,
  overdue: false,
  waitsForData: true,
  editRows: [],
  replyPosts: [],
  servers: statuses.map((status, i) => ({ server: `s${i}`, partnerId: `p${i}`, status })),
  counts: {
    done: 0,
    skipped: { dead_webhook: 0, message_gone: 0, superseded: 0, no_entry: 0 },
    failed: 0,
    retrying: 0,
    queued: 0,
    wouldSend: 0,
  },
  summary: "",
});
const client = (answers: TimelineStage[]) => {
  const calls: string[] = [];
  return {
    calls,
    request: async (method: string, path: string) => {
      calls.push(`${method} ${path}`);
      return { postId: "p", endsAt: null, stages: { winners: answers.shift() ?? answers[0] } };
    },
  };
};

test("a stage is pending while a reply is queued or retrying", () => {
  expect(stagePending(stage("pending", ["done", "queued"]))).toBe(true);
  expect(stagePending(stage("done_with_skips", ["done", "skipped_dead_webhook"]))).toBe(false);
  // an API older than `overall`
  expect(stagePending({ servers: [{ server: "s", partnerId: "p", status: "retrying" }] })).toBe(
    true,
  );
});

test("waitForStage reads the timeline until every server is final", async () => {
  const c = client([
    stage("pending", ["queued", "queued"]),
    stage("pending", ["done", "retrying"]),
    stage("failed", ["done", "failed"]),
  ]);
  const slept: number[] = [];
  const out = await waitForStage(c, "p", "winners", {
    seconds: 60,
    everyMs: 10,
    sleep: async (ms) => void slept.push(ms),
  });
  expect(out).toMatchObject({ overall: "failed", timedOut: false });
  expect(c.calls).toEqual(Array(3).fill("GET /broadcasts/posts/p/timeline"));
  expect(slept).toEqual([10, 10]);
});

test("waitForStage gives up when the time is over and says so", async () => {
  const c = client([stage("pending", ["queued"])]);
  const out = await waitForStage(c, "p", "winners", { seconds: 0, sleep: async () => {} });
  expect(out).toMatchObject({ overall: "pending", timedOut: true });
  expect(c.calls).toHaveLength(1);
  await expect(waitForStage(c, "p", "nope", { seconds: 0 })).rejects.toThrow('no stage "nope"');
});

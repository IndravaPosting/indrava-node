import { dirname, extname, isAbsolute, resolve } from "node:path";
import { expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { loadBroadcastFile } from "./broadcast-file.ts";
import { whenOf } from "./broadcast-later.ts";
import { applyBroadcast, diffLines, diffSent } from "./broadcast-live.ts";

const hostOf = (text: string) => ({
  read: () => text,
  parse,
  stringify,
  resolve,
  dirname,
  isAbsolute,
  extname,
  home: "/h",
  isFile: () => true,
  upload: async () => "",
});

const HEAD = `
name: drop
group: Allies
ends: "2099-01-10T18:00:00Z"
parts:
  - id: a
    text: Hello
    buttons: [{ label: Join, url: "https://x.test" }]
`;
const MAP = `${HEAD}
edits:
  ended: { at: "{ends}", patch: { text: Ended } }
  soon: { at: end-1d, patch: { text: Last day } }
  fresh: { at: "2099-01-05T00:00:00Z", patch: { text: Fresh } }
  again: { at: "2099-01-06T00:00:00Z", patch: { text: Again } }
  third: { at: "2099-01-07T00:00:00Z", patch: { text: Third } }
  same: { at: "2099-01-08T00:00:00Z", patch: { text: Same } }
replies:
  winners: { at: end+30m, text: Winners }
  late: { at: "2020-01-01T00:00:00Z", text: Too late }
`;
const LIST = `${HEAD}
edits:
  - { id: ended, at: "{ends}", patch: { text: Ended } }
  - { id: soon, at: end-1d, patch: { text: Last day } }
  - { id: fresh, at: "2099-01-05T00:00:00Z", patch: { text: Fresh } }
  - { id: again, at: "2099-01-06T00:00:00Z", patch: { text: Again } }
  - { id: third, at: "2099-01-07T00:00:00Z", patch: { text: Third } }
  - { id: same, at: "2099-01-08T00:00:00Z", patch: { text: Same } }
replies:
  - { id: winners, at: end+30m, text: Winners }
  - { id: late, at: "2020-01-01T00:00:00Z", text: Too late }
`;

test("a named map and a list with ids are the same file; names are checked and unique", () => {
  const map = loadBroadcastFile(hostOf(MAP), "f.yaml");
  const list = loadBroadcastFile(hostOf(LIST), "f.yaml");
  expect(map.edits).toEqual(list.edits);
  expect(map.replies).toEqual(list.replies);
  expect(map.ends).toBe("2099-01-10T18:00:00.000Z");
  expect(map.edits[0]).toMatchObject({ id: "ended", at: "2099-01-10T18:00:00.000Z" });
  expect(map.edits[1]?.at).toBe("end-1d");
  // --var ends=... moves {ends} and "end" together
  const moved = loadBroadcastFile(hostOf(MAP), "f.yaml", { ends: "2099-02-01T00:00:00Z" });
  expect([moved.ends, moved.edits[0]?.at]).toEqual([
    "2099-02-01T00:00:00.000Z",
    "2099-02-01T00:00:00.000Z",
  ]);
  expect(() =>
    loadBroadcastFile(hostOf(`${HEAD}edits:\n  "Not OK": { patch: { text: x } }\n`), "f.yaml"),
  ).toThrow('edit "Not OK": a name is');
  expect(() =>
    loadBroadcastFile(
      hostOf(
        `${HEAD}edits:\n  - { id: x, patch: { text: a } }\n  - { id: x, patch: { text: b } }\n`,
      ),
      "f.yaml",
    ),
  ).toThrow("Two edits are named x");
});

test("a time counts from the send or from the file's end", () => {
  const ctx = { sentAt: "2099-01-01T00:00:00Z", ends: "2099-01-10T18:00:00Z" };
  expect(whenOf("+7d", ctx)?.toISOString()).toBe("2099-01-08T00:00:00.000Z");
  expect(whenOf("end", ctx)?.toISOString()).toBe("2099-01-10T18:00:00.000Z");
  expect(whenOf("end+30m", ctx)?.toISOString()).toBe("2099-01-10T18:30:00.000Z");
  expect(whenOf("end", { sentAt: ctx.sentAt })).toBeUndefined();
});

const POST = {
  id: "post_1",
  status: "published",
  createdAt: "2026-12-20T00:00:00.000Z",
  parts: [{ text: "Hello", mediaIds: [] as string[] }],
  targets: [
    {
      channelId: "ch1",
      settings: {
        partSettings: [{ id: "a", buttons: [{ label: "Join", url: "https://x.test" }] }],
      },
    },
  ],
};
const change = (text: string, mark?: string) => ({
  partIndex: 0,
  parts: [{ text }],
  embeds: [],
  buttons: [{ label: "Join", url: "https://x.test" }],
  ...(mark && { mark }),
  prev: [{ text: "Hello" }],
});
const row = (id: string, at: string, c: object, status = "pending") => ({
  id,
  at,
  status,
  change: c,
});
const EDITS = [
  // the end moved by a day
  row("e-ended", "2099-01-09T18:00:00.000Z", change("Ended", "file-edit:ended")),
  // the same time, other words
  row("e-soon", "2099-01-09T18:00:00.000Z", change("Old words", "file-edit:soon")),
  // an older version marked it by position (the third entry)
  row("e-fresh", "2099-01-05T00:00:00.000Z", change("Fresh", "file-edit:2")),
  row("e-again", "2099-01-06T00:00:00.000Z", change("Again", "file-edit:again"), "done"),
  row("e-same", "2099-01-08T00:00:00.000Z", change("Same", "file-edit:same")),
  row("e-gone", "2099-01-03T00:00:00.000Z", change("Bye", "file-edit:gone")),
  row("e-hand", "2099-02-01T00:00:00.000Z", change("By hand")),
];
const reply = (id: string, text: string, settings: object, scheduledAt: string | null) => ({
  id,
  status: scheduledAt ? "scheduled" : "published",
  scheduledAt,
  createdAt: "2026-12-21T00:00:00.000Z",
  parts: [{ text, mediaIds: [] }],
  targets: [{ channelId: "ch1", settings }],
});
const REPLIES = [
  reply(
    "r-winners",
    "Winners",
    {
      replyToPostId: "post_1",
      replyPartIndex: 0,
      campaignMark: "file-reply:winners",
      partSettings: [{ id: "winners" }],
    },
    "2099-01-09T18:30:00.000Z",
  ),
  reply("r-other", "Another post's reply", { replyToPostId: "post_9" }, "2099-01-01T00:00:00.000Z"),
];

function account(post: object = POST, edits: object[] = EDITS, replies: object[] = REPLIES) {
  const calls: { id: string; input: Record<string, unknown> }[] = [];
  const answers: Record<string, unknown> = {
    "broadcasts.groups.list": [{ id: "g1", name: "Allies", channelId: "ch1", test: false }],
    "posts.get": post,
    "broadcasts.live.scheduledEdits.list": edits,
    "posts.list": replies,
    "broadcasts.posts.editAll": [],
    "posts.save": { id: "r-new" },
  };
  return {
    calls,
    writes: () => calls.filter((c) => !/\.(list|get)$/.test(c.id)),
    call: async (id: string, input: Record<string, unknown> = {}) => {
      calls.push({ id, input });
      return answers[id] ?? {};
    },
  };
}

test("the plan matches scheduled edits and replies to the file by name; diff changes nothing", async () => {
  const a = account();
  const d = await diffSent(a, hostOf(MAP), "f.yaml", "post_1");
  expect(d.changes).toEqual([]);
  expect(d.later.map((x) => [x.kind, x.name ?? x.id, x.action])).toEqual([
    ["edit", "ended", "move"],
    ["edit", "soon", "rewrite"],
    ["edit", "fresh", "adopt"],
    ["edit", "again", "ran"],
    ["edit", "third", "create"],
    ["edit", "same", "unchanged"],
    ["edit", "gone", "cancel"],
    ["edit", "e-hand", "foreign"],
    ["reply", "winners", "move"],
    ["reply", "late", "past"],
  ]);
  expect(a.writes()).toEqual([]);
  const lines = diffLines(d);
  expect(lines).toContain("edit ended\tmove\t2099-01-09T18:00:00.000Z -> 2099-01-10T18:00:00.000Z");
  expect(lines.find((l) => l.startsWith("reply late"))).toContain("send it with broadcast reply");
  expect(lines.find((l) => l.startsWith("edit e-hand"))).toContain("not from the file");
});

test("apply shows the plan first, writes it by name and never sends a message", async () => {
  const a = account();
  const seen: string[] = [];
  const r = await applyBroadcast(a, hostOf(MAP), "f.yaml", "post_1", {
    show: (lines) => void seen.push(`shown ${lines.length} at ${a.writes().length} writes`),
    confirm: async () => void seen.push("asked"),
  });
  expect(seen).toEqual(["shown 10 at 0 writes", "asked"]);
  expect(r.applied).toBe(true);
  const sent = a
    .writes()
    .map((c) => [c.id, c.input.id ?? c.input.mark, c.input.at ?? c.input.scheduledAt]);
  expect(sent).toEqual([
    ["broadcasts.live.scheduledEdits.update", "e-ended", "2099-01-10T18:00:00.000Z"],
    ["broadcasts.live.scheduledEdits.update", "e-soon", "2099-01-09T18:00:00.000Z"],
    ["broadcasts.live.scheduledEdits.update", "e-fresh", "2099-01-05T00:00:00.000Z"],
    ["broadcasts.live.scheduledEdits.create", "file-edit:third", "2099-01-07T00:00:00.000Z"],
    ["broadcasts.live.scheduledEdits.cancel", "e-gone", undefined],
    ["posts.save", "r-winners", "2099-01-10T18:30:00.000Z"],
  ]);
  // the legacy mark becomes the name; the rewrite carries the file's words
  const by = (id: string) => a.writes().find((c) => c.input.id === id)?.input;
  expect(by("e-fresh")?.mark).toBe("file-edit:fresh");
  expect(by("e-soon")?.parts).toEqual([{ text: "Last day" }]);
  // every post saved is scheduled for a time ahead: nothing goes out now, the past reply not at all
  for (const c of a.writes().filter((x) => x.id === "posts.save")) {
    expect(c.input.action).toBe("schedule");
    expect(+new Date(String(c.input.scheduledAt))).toBeGreaterThan(Date.now());
  }
  expect(JSON.stringify(a.writes())).not.toContain("Too late");
});

test("--dry-run stops after the plan; a campaign's post keeps its edits and replies", async () => {
  const a = account();
  const dry = await applyBroadcast(a, hostOf(MAP), "f.yaml", "post_1", { dryRun: true });
  expect(dry.applied).toBe(false);
  expect(a.writes()).toEqual([]);
  const c = account({ ...POST, source: "broadcast_run" });
  const r = await applyBroadcast(c, hostOf(MAP), "f.yaml", "post_1");
  expect(r.later.map((x) => x.action)).toEqual(["campaign"]);
  expect(c.calls.map((x) => x.id)).not.toContain("broadcasts.live.scheduledEdits.list");
  expect(c.writes()).toEqual([]);
});

test("a change that would delete a message and send it again is refused unless allowed", async () => {
  const card = `
name: drop
group: Allies
parts:
  - id: a
    text: Hello
    media: m1
    layout: card
`;
  const classic = {
    ...POST,
    parts: [{ text: "Hello", mediaIds: ["m1"] }],
    targets: [{ channelId: "ch1", settings: {} }],
  };
  const a = account(classic, [], []);
  await expect(applyBroadcast(a, hostOf(card), "f.yaml", "post_1")).rejects.toThrow(
    /^part a: .*--allow-replace/,
  );
  expect(a.writes()).toEqual([]);
  const ok = await applyBroadcast(a, hostOf(card), "f.yaml", "post_1", { allowReplace: true });
  expect(ok.applied).toBe(true);
  expect(a.writes().map((c) => c.id)).toEqual(["broadcasts.posts.editAll"]);
});

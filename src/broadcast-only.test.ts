import { dirname, extname, isAbsolute, resolve } from "node:path";
import { expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { resendBroadcast, unsendBroadcast } from "./broadcast-live.ts";
import { pickOnly, planBroadcastOnly } from "./broadcast-only.ts";
import { sendBroadcast } from "./broadcast-send.ts";

const partners = [
  { id: "p1", key: "acme", name: "Acme", serverKey: "srv1", serverName: "Acme HQ" },
  { id: "p2", key: "acme2", name: "Acme deals", serverKey: "srv1", serverName: "Acme HQ" },
  { id: "p3", key: "bolt", name: "Bolt", serverKey: "srv2", serverName: "Bolt" },
  { id: "p4", key: "bolt2", name: "Bolt", serverKey: "srv3", serverName: "Other" },
];

test("--only takes ids, keys, names and server keys; an unknown or ambiguous word is refused by name", () => {
  const ids = (words: string[]) => pickOnly(partners, words, "Allies").map((p) => p.id);
  expect(ids(["p3", "acme"])).toEqual(["p3", "p1"]);
  expect(ids(["srv1"])).toEqual(["p1", "p2"]);
  expect(ids(["acme hq", "ACME"])).toEqual(["p1", "p2"]);
  expect(() => ids(["nobody"])).toThrow("--only nobody: no partner or server");
  expect(() => ids(["bolt"])).not.toThrow();
  expect(() => ids(["Bolt "])).toThrow("--only Bolt : no partner");
  expect(() =>
    pickOnly(
      partners.map((p) => ({ ...p, key: `k${p.id}` })),
      ["Bolt"],
      "Allies",
    ),
  ).toThrow("several partners have that name (kp3, kp4)");
});

const FILE = `
name: drop
group: Allies
codes: { provider: Codes }
parts:
  - id: a
    text: "Hello {code}"
`;
const host = {
  read: () => FILE,
  parse,
  stringify,
  resolve,
  dirname,
  isAbsolute,
  extname,
  home: "/h",
  isFile: () => true,
  upload: async () => "",
};
/** An account with one group of the four partners; `calls` keeps every operation. */
function account() {
  const calls: { id: string; input: Record<string, unknown> }[] = [];
  const answers: Record<string, unknown> = {
    "broadcasts.groups.list": [{ id: "g1", name: "Allies", channelId: "ch1", test: false }],
    "broadcasts.partners.list": partners,
    "broadcasts.settings.get": {},
    "broadcasts.preview": {
      servers: [
        { serverName: "Acme HQ", picked: ["acme", "acme2"], skipped: [] },
        { serverName: "Bolt", picked: ["bolt"], skipped: [] },
      ],
      refused: [],
    },
    "posts.validate": [],
    "broadcasts.codes.suggest": [
      { serverKey: "srv1", partnerKeys: ["acme", "acme2"], code: "ACME10" },
      { serverKey: "srv2", partnerKeys: ["bolt"], code: "BOLT10" },
    ],
    "posts.save": { id: "post_1" },
    "broadcasts.sends.list": [],
    "broadcasts.live.scheduledEdits.list": [],
  };
  return {
    calls,
    call: async (id: string, input: Record<string, unknown> = {}) => {
      calls.push({ id, input });
      return answers[id];
    },
  };
}

test("plan --only shows exactly the named partners and their codes", async () => {
  const p = await planBroadcastOnly(account(), host, "f.yaml", { only: ["bolt"] });
  expect(p.check.servers).toEqual([{ serverName: "Bolt", picked: ["bolt"], skipped: [] }]);
  expect(p.check.codes.map((c) => c.code)).toEqual(["BOLT10"]);
  const one = await planBroadcastOnly(account(), host, "f.yaml", { only: ["acme2"] });
  expect(one.check.servers.flatMap((s) => s.picked)).toEqual(["acme2"]);
  expect(one.check.codes).toMatchObject([{ code: "ACME10", partnerKeys: ["acme2"] }]);
  await expect(planBroadcastOnly(account(), host, "f.yaml", { only: ["bolt2"] })).rejects.toThrow(
    "--only bolt2",
  );
});

test("send --only names its partners on the post, so the server sends and mints for them alone", async () => {
  const a = account();
  const asked: string[] = [];
  const s = await sendBroadcast(a, host, "f.yaml", {
    only: ["Bolt", "acme"],
    confirm: async (q) => void asked.push(q),
    follow: async () => ({ lines: [], code: 0 }),
  });
  expect(s.sent).toBe(true);
  expect(asked[0]).toContain("2 real partners");
  const saved = a.calls.find((c) => c.id === "posts.save")?.input as {
    targets: { settings: { partners?: string } }[];
  };
  expect(saved.targets[0]?.settings.partners).toBe("p3,p1");
  // without --only the post names nobody: the whole group
  const b = account();
  await sendBroadcast(b, host, "f.yaml", { follow: async () => ({ lines: [], code: 0 }) });
  const whole = b.calls.find((c) => c.id === "posts.save")?.input as typeof saved;
  expect(whole.targets[0]?.settings.partners).toBeUndefined();
});

test("unsend takes several partners; resend counts parts from 1 and fails on a refusal", async () => {
  const calls: { id: string; input: unknown }[] = [];
  const client = {
    call: async (id: string, input: unknown) => {
      calls.push({ id, input });
      return id === "broadcasts.posts.deleteAll"
        ? [{ partnerId: "p1", partIndex: 0, status: "deleted" }]
        : {
            dryRun: false,
            willSend: [],
            sent: [{ partnerId: "p1", partIndex: 1, status: "sent" }],
            refused: [{ partnerId: "p2", partIndex: 1, status: "skipped", reason: "already_sent" }],
          };
    },
  };
  await unsendBroadcast(client, "post_1", { partners: ["acme", "bolt", "p3"] });
  expect(calls[0]).toEqual({
    id: "broadcasts.posts.deleteAll",
    input: { postId: "post_1", partnerIds: ["acme", "bolt", "p3"] },
  });
  const r = await resendBroadcast(client, "post_1", {
    partners: ["acme"],
    parts: [2],
    force: true,
  });
  expect(calls[1]).toEqual({
    id: "broadcasts.posts.resend",
    input: { postId: "post_1", partnerIds: ["acme"], parts: [1], force: true },
  });
  expect(r.exitCode).toBe(1);
});

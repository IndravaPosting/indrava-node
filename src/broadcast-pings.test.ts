import { dirname, extname, isAbsolute, resolve } from "node:path";
import { expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { type FileHost, loadBroadcastFile } from "./broadcast-file.ts";
import { checkExclude, resolvePings } from "./broadcast-pings.ts";
import { setRole } from "./partner-roles.ts";

const kenji = {
  id: "p1",
  key: "kenji",
  name: "Kenji",
  roles: [{ name: "main", mention: "everyone" as const }],
};
const carbon = { id: "p2", key: "carbon", name: "Carbon Proxies", roles: [] };
const file = {
  group: "g",
  settings: {},
  parts: [{ id: "giveaway", look: { ping: ["giveaway|main"] } }],
};

test("a role chain reaches a mention role; a partner without roles pings nobody", () => {
  const [k, c] = resolvePings(file, [kenji, carbon]);
  expect(k).toMatchObject({ everyone: true, roles: [], blocked: [] });
  expect(c).toMatchObject({ everyone: false, here: false, roles: [], lacking: ["giveaway|main"] });
});

test("@everyone not allowed: blocked and nobody is pinged", () => {
  const [k] = resolvePings(file, [kenji], new Date(), { allowEveryone: false });
  expect(k).toMatchObject({ everyone: false, blocked: [{ role: "main", mention: "everyone" }] });
});

test("exclusions: post leaves the partner out, ping keeps it but pings nobody", () => {
  const rule = (from: string) => ({
    settings: { exclude: [{ partner: "p1", from }] },
    parts: file.parts,
  });
  expect(resolvePings(rule("post"), [kenji])[0]).toMatchObject({ sent: false });
  expect(resolvePings(rule("ping"), [kenji])[0]).toMatchObject({ sent: true, everyone: false });
});

test("exclude is checked: one matcher, valid from, an existing part", () => {
  const o = { partIds: ["a"] };
  expect(checkExclude([{ partner: "x" }], "p", { ...o, part: "a" })).toEqual([
    { partner: "x", from: "part:a", source: "file" },
  ]);
  expect(() => checkExclude([{ partner: "x", tag: "y", from: "post" }], "f", o)).toThrow(
    /exactly one/,
  );
  expect(() => checkExclude([{ partner: "x", from: "later" }], "f", o)).toThrow(/from/);
  expect(() => checkExclude([{ partner: "x", from: "part:z" }], "f", o)).toThrow(/names no part/);
});

test("a file takes exclude and pingOverrides at file and part level", () => {
  const f = {
    name: "n",
    group: "g",
    exclude: [{ partner: "p1", from: "post" }],
    pingOverrides: [{ tag: "vip", ping: "none" }],
    parts: [
      {
        id: "a",
        text: "x",
        exclude: [{ partner: "p2" }],
        pingOverrides: [{ server: "s", ping: ["main"] }],
      },
    ],
  };
  const host: FileHost = {
    read: (path) =>
      JSON.stringify(path.endsWith("bad.json") ? { ...f, pingOverrides: [{ ping: "none" }] } : f),
    parse,
    stringify,
    resolve,
    dirname,
    isAbsolute,
    extname,
    home: "/home/u",
  };
  expect(loadBroadcastFile(host, "/w/f.json").parts).toHaveLength(1);
  expect(() => loadBroadcastFile(host, "/w/bad.json")).toThrow(/needs one of/);
});

test("a role that pings everyone is set with mention", async () => {
  const calls: unknown[] = [];
  const client = {
    request: async (m: string, path: string, body?: unknown) => {
      calls.push([m, path, body]);
      return m === "GET" ? [{ id: "p1", name: "Kenji", roles: [] }] : { roles: [] };
    },
  };
  await setRole(client as never, "p1", "main", { mention: "everyone" }, { default: true });
  expect(calls[1]).toEqual([
    "PUT",
    "/broadcasts/partners/p1/roles/main",
    { mention: "everyone", default: true },
  ]);
});

test("a name with several ids pings all of them; `default` in a chain is every default role", () => {
  const both = ["1009309618264080474", "1009309615609094224"];
  const multi = {
    id: "p3",
    name: "Carbon",
    roles: [
      { name: "main", ids: both, default: true },
      { name: "giveaway", id: "3", default: false },
    ],
  };
  const ids = (ping: string[]) =>
    resolvePings({ parts: [{ id: "a", look: { ping } }] }, [multi])[0]?.roles.map((r) => r.id);
  expect(ids(["giveaway|main"])).toEqual(["3"]);
  expect(ids(["main"])).toEqual(both);
  expect(ids(["giveaway|default"])).toEqual(["3"]);
  expect(ids(["default"])).toEqual(both);
});

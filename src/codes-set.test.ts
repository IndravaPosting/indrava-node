import { expect, test, vi } from "vitest";
import { codeWordProblem, setServerCodes } from "./codes.ts";
import type { Api } from "./operations.ts";

const row = (serverKey: string, old: string | null, n: string | null) => ({
  serverKey,
  name: serverKey,
  old,
  new: n,
  problem: null,
  clash: null,
  unchanged: old === n,
});
const fake = (rows: ReturnType<typeof row>[]) => {
  const bulkUpdate = vi.fn(async () => ({ updated: 0 }));
  const client = {
    broadcasts: {
      servers: { renderCodes: async () => rows, bulkUpdate },
      groups: { list: async () => [] },
    },
  } as unknown as Api;
  return { client, bulkUpdate };
};

test("the code word rule", () => {
  expect(codeWordProblem("PIGEONPROXIES")).toBe("longer than 12 characters");
  expect(codeWordProblem("A-B")).toMatch(/only letters/);
  expect(codeWordProblem("ACTIFY")).toBeNull();
});

test("a 13-character row fails the dry run on its own line, nothing is saved", async () => {
  const { client, bulkUpdate } = fake([
    row("a", null, "ACTIFY"),
    row("43bbqv7zrz", null, "PIGEONPROXIES"),
  ]);
  const r = await setServerCodes(client, { codes: [], dryRun: false });
  expect(r.code).toBe(1);
  expect(r.lines.find((l) => l.startsWith("43bbqv7zrz"))).toContain(
    "PIGEONPROXIES: longer than 12",
  );
  expect(bulkUpdate).not.toHaveBeenCalled();
});

test("--csv --yes saves with bulkUpdate; --only-missing and --set apply", async () => {
  const { client, bulkUpdate } = fake([
    row("a", null, "AA"),
    row("b", "OLD", "BB"),
    row("c", null, "CC"),
  ]);
  const r = await setServerCodes(client, {
    from: "x",
    onlyMissing: true,
    set: { c: "ZZ" },
    dryRun: false,
  });
  expect(bulkUpdate).toHaveBeenCalledWith({
    codes: [
      { serverKey: "a", codePrefix: "AA" },
      { serverKey: "c", codePrefix: "ZZ" },
    ],
  });
  expect(r.data).toMatchObject([
    { status: "saved" },
    { status: "same" },
    { status: "saved", new: "ZZ" },
  ]);
});

import { expect, test } from "vitest";
import { clockIn, codeLines, codesAt, suggestCodes } from "./broadcast-codes.ts";

test("code windows print the clock of their zone, never UTC labelled with the zone", () => {
  expect(clockIn("2026-12-22T23:00:00.000Z", "America/New_York")).toBe("2026-12-22T18:00");
  expect(clockIn("2026-12-22T23:00:00.000Z")).toBe("2026-12-22T23:00Z");
  const { lines } = codeLines([
    {
      serverKey: "flipflip",
      code: "FLIPFLIPDEC26",
      timezone: "America/New_York",
      window: { startsAt: "2026-12-26T15:00:00.000Z", endsAt: "2027-01-25T15:00:00.000Z" },
      discount: { type: "percent", value: 20 },
    } as never,
  ]);
  expect(lines[0]).toBe(
    "CODE\tflipflip\tFLIPFLIPDEC26\t2026-12-26T10:00 to 2027-01-25T10:00 America/New_York\t20%",
  );
});

test("codes are asked as of the given send time, not now", async () => {
  const asked: Record<string, unknown>[] = [];
  const client = {
    call: async (_: unknown, input: Record<string, unknown>) => (asked.push(input), []),
  };
  await suggestCodes(
    client,
    { codes: {}, name: "x" } as never,
    "g1",
    false,
    undefined,
    new Date("2026-12-26T15:00:00Z"),
  );
  expect(asked[0]?.sendAt).toBe("2026-12-26T15:00:00.000Z");
});

test("a server sent in a late wave gets its code as of its release, the others as of the start", async () => {
  const start = new Date("2026-12-22T23:00:00Z");
  const release = new Date("2026-12-26T15:00:00Z");
  const day = (at?: Date) => (at === release ? "DEC26" : "DEC22");
  const asked: (Date | undefined)[] = [];
  const got = await codesAt(
    async (at) => {
      asked.push(at);
      return ["checkouts", "flipflip"].map((k) => ({
        serverKey: k,
        code: `${k.toUpperCase()}${day(at)}`,
      })) as never;
    },
    { sendAt: start, sendAtOf: { flipflip: release } },
  );
  expect(got.map((s) => s.code)).toEqual(["CHECKOUTSDEC22", "FLIPFLIPDEC26"]);
  expect(codeLines(got).lines[1]).toContain("minted at release");
  expect(asked).toEqual([start, release]);
});

test("a hold named by the server's name or partner key finds its code row", async () => {
  const release = new Date("2026-12-26T15:00:00Z");
  const got = await codesAt(
    async (at) =>
      [
        {
          serverKey: "partner:flipflip",
          partnerKeys: ["flipflip"],
          code: at === release ? "FLIPFLIPDEC26" : "FLIPFLIPDEC22",
        },
      ] as never,
    { sendAt: new Date("2026-12-22T23:00:00Z"), sendAtOf: { FlipFlip: release } },
  );
  expect(got[0]?.code).toBe("FLIPFLIPDEC26");
});

import { expect, test } from "vitest";
import { file } from "./file-builder.ts";

const base = () =>
  file({ name: "Xmas", group: "Partners" }).part("promo", { text: "Hi {server.name}" });
const errors = (f: ReturnType<typeof base>) => f.validate().filter((p) => p.level === "error");

test("a full campaign block, relative edit times and a hold with until are accepted", () => {
  const f = base()
    .campaign({
      name: "xmas-gb",
      at: "2026-12-22 18:00",
      endsAt: "+3d",
      tz: "America/New_York",
      hold: [{ server: "FlipFlip", until: "dec 26 10am", onRelease: "send", reason: "hiatus" }],
      confirm: { before: ["start", "late-waves"], lead: "1h", timeout: "30m", onTimeout: "hold" },
      notify: ["discord:ops"],
      spread: { minutes: 10, order: "biggest-first" },
      timeline: "campaign",
      themeAt: "send",
      onProblem: "hold",
      freezeMinutes: 15,
    })
    .exclude({ server: "wonderful", from: "post", until: "2026-12-26T15:00:00Z", onRelease: "ask" })
    .edit("a", { at: "+7d", patch: { text: "a" } })
    .edit("b", { at: "end", patch: { text: "b" } })
    .reply("r", { at: "end+30m", text: "r" });
  expect(errors(f)).toEqual([]);
  expect(f.build().edits?.map((e) => e.at)).toEqual(["+7d", "end"]);
  expect(f.build().exclude?.[0]).toMatchObject({ until: "2026-12-26T15:00:00Z", onRelease: "ask" });
});

test.each([
  [{ onProblem: "explode" }, /onProblem/],
  [{ hold: [{ until: "dec 26 10am" }] }, /needs a server/],
  [{ hold: [{ server: "x", onRelease: "maybe" }] }, /onRelease/],
  [{ confirm: { lead: "soon" } }, /duration/],
  [{ confirm: { before: ["lunch"] } }, /confirm.before/],
  [{ at: "whenever" }, /Not a time/],
  [{ nope: 1 }, /unknown nope/],
])("refuses campaign %j", (block, re) => {
  const f = base().campaign(block as never);
  expect(f.validate()[0]?.message).toMatch(re);
});

test("an edit time that is neither absolute nor relative is refused", () => {
  const f = base().edit("a", { at: "soon", patch: { text: "a" } });
  expect(f.validate()[0]?.message).toMatch(/no time with an offset/);
});

test("campaignConfig maps the block to the server's config", async () => {
  const { campaignConfig } = await import("./campaigns.ts");
  const c = campaignConfig(
    {
      hold: [{ server: "a" }],
      spread: { minutes: 5 },
      endsAt: "2026-12-26T00:00:00Z",
      notify: ["push"],
      name: "x",
    },
    new Date("2026-12-24T00:00:00Z"),
  );
  expect(c).toEqual({ holds: [{ server: "a" }], spread: { minutes: 5 }, lengthHours: 48 });
});

import { expect, test } from "vitest";
import {
  fileTime,
  holidayOf,
  problemsOf,
  renderCodePattern,
  renderMetadata,
  renderPattern,
  seasonOf,
} from "./pattern.ts";

const at = new Date("2026-12-20T15:00:00Z");
const base = { at, timezone: "America/New_York", server: { key: "wolves", code: "WOLVES" } };
const code = (p: string, extra = {}, opts = {}) =>
  renderPattern(p, { ...base, ...extra }, opts).code;

test("date variables, season and the old run.* names", () => {
  expect(code("{server.code}{season}{yy}")).toBe("WOLVESWINTER26");
  expect(code("{year}{mm}{mon}{dd}{quarter}{weekday}")).toBe("202612DEC20Q4SUN");
  expect(code("{run.mmyy}{run.year}")).toBe("12262026");
  expect(code("{season}", { season: "Drop" })).toBe("DROP");
});

test("modifiers, code-safe text and defaults", () => {
  const g = { group: { name: "Wolves Proxies" } };
  expect(code("{group.name|initials}", g)).toBe("WP");
  expect(code("{group.name|first:3}", g)).toBe("WOL");
  expect(code("{group.name|lower}", g)).toBe("wolvesproxies");
  expect(code("{group.name|slug}", g, { charset: "-" })).toBe("WOLVES-PROXIES");
  expect(code("{client.name|default:ACME}X")).toBe("ACMEX");
  expect(code("A-B_C", {}, { charset: "-" })).toBe("A-BC");
});

test("rand and hash use the safe alphabet; hash is stable", () => {
  expect(code("{rand:8}")).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  const h = (seed: string) => code("{hash:6}", { hashSeed: seed });
  expect(h("a")).toBe(h("a"));
  expect(h("a")).not.toBe(h("b"));
  expect(code("{seq:3}", { seq: 7 })).toBe("007");
});

test("too long cuts names, never rand; errors carry bad_pattern", () => {
  const s = { server: { key: "k", code: "ABCDEFGHIJKL" } };
  expect(code("{server.code}{rand:4}", s, { maxLength: 8 })).toMatch(/^[A-Z]{4}[A-HJ-NP-Z2-9]{4}$/);
  for (const p of ["{nope}", "--", "{rand:40}", "{year|wat}"])
    expect(() => code(p)).toThrow(expect.objectContaining({ code: "bad_pattern" }));
});

test("problemsOf: no server code, too long, two servers with one code", () => {
  const s = (key: string, c?: string) => ({ ...base, server: { key, code: c } });
  expect(problemsOf("{server.code}", [s("a", "X"), s("b", "X")]).map((p) => p.code)).toEqual([
    "same_code",
  ]);
  expect(problemsOf("{server.code}", [s("a")]).map((p) => p.code)).toContain("no_server_code");
  expect(problemsOf("{server.code}", [s("a", "ABCDEF")], { maxLength: 3 })[0]?.code).toBe(
    "too_long",
  );
});

test("seasons and holidays: defaults and the workspace calendar", () => {
  expect(seasonOf(new Date("2026-04-02T12:00:00Z"), "UTC")).toBe("SPRING");
  const calendar = { seasons: [{ name: "BLACKFRIDAY", from: "11-20", to: "01-02" }] };
  expect(seasonOf(at, "UTC", calendar)).toBe("BLACKFRIDAY");
  expect(holidayOf(new Date("2026-11-26T15:00:00Z"), "UTC")).toBe("Thanksgiving");
  expect(holidayOf(at, "UTC")).toBe("");
  const own = { holidays: [{ holiday: "TURKEYDAY", rule: "4th thursday of november" }] };
  expect(holidayOf(new Date("2026-11-26T15:00:00Z"), "UTC", own)).toBe("TURKEYDAY");
});

test("fileTime expressions", () => {
  const send = new Date("2026-12-20T15:00:00Z");
  const t = (e: string) => fileTime(e, send, "UTC")?.toISOString();
  expect(t("send")).toBe("2026-12-20T15:00:00.000Z");
  expect(t("send + 30d")).toBe("2027-01-19T15:00:00.000Z");
  expect(t("send - 90m")).toBe("2026-12-20T13:30:00.000Z");
  expect(t("endOfDay(send + 7d)")).toBe("2026-12-27T23:59:59.000Z");
  expect(t("endOfMonth(send)")).toBe("2026-12-31T23:59:59.000Z");
  expect(t("endOfWeek(send)")).toBe("2026-12-20T23:59:59.000Z");
  expect(t("2026-12-25T10:00:00")).toBe("2026-12-25T10:00:00.000Z");
  expect(fileTime("never", send, "UTC")).toBeNull();
  expect(() => fileTime("tomorrow-ish", send, "UTC")).toThrow(/not a time/);
});

test("metadata: words stay, variables render, empty and unknown become empty, roles drop when empty", () => {
  const ctx = { ...base, values: { tier: "gold", code_roles: "" } };
  expect(
    renderMetadata(
      { note: "Winter {server.code} {value.tier|none} {value.nope} {value.nope|20}", x: "{bogus}" },
      ctx,
    ),
  ).toEqual({ note: "Winter WOLVES gold  20", x: "" });
  expect(renderMetadata({ discord_role_ids: "{value.code_roles}" }, ctx)).toEqual({});
  expect(renderMetadata({}, ctx, "111,222")).toEqual({ discord_role_ids: "111,222" });
});

test("replace, trimEnd and stripDigits; also in metadata text", () => {
  const v = { values: { coupon_code: "CROSSLY20" } };
  expect(code("{value.coupon_code|replace:20$:}", v)).toBe("CROSSLY");
  expect(code("{value.coupon_code|replace:LY:}", v)).toBe("CROSS20");
  expect(code("{value.coupon_code|trimEnd:2}", v)).toBe("CROSSLY");
  expect(code("{value.coupon_code|stripDigits}", v)).toBe("CROSSLY");
  expect(() => code("{value.coupon_code|replace:(:}", v)).toThrow();
  expect(renderMetadata({ a: "{value.coupon_code|trimEnd:2}" }, { ...base, ...v })).toEqual({
    a: "CROSSLY",
  });
});

test("a server without a code word is a warning with the word it would use", () => {
  const named = { ...base, server: { key: "a", name: "Wolf Pack!" } };
  expect(problemsOf("{server.code}", [named])).toEqual([
    expect.objectContaining({
      code: "no_server_code",
      level: "warn",
      message: expect.stringContaining("WOLFPACK"),
    }),
  ]);
});

test("renderCodePattern defaults the time and zone", () => {
  expect(
    renderCodePattern("{server.code}{yy}", { server: { key: "w", code: "WOLVES" }, at }).code,
  ).toBe("WOLVES26");
  expect(renderCodePattern("A{rand:6}").code).toMatch(/^A[A-HJ-NP-Z2-9]{6}$/);
});

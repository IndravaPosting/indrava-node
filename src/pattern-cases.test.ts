// One table for every `{var|mod}` form: the same tokenizer renders rules, patterns and text.
import { describe, expect, it } from "vitest";
import { renderPattern, renderText, splitBraces } from "./pattern.ts";

const at = new Date("2026-01-15T12:00:00Z");
const ctx = (values: Record<string, string>, name = "Pigeon Proxies") => ({
  at,
  timezone: "UTC",
  server: { key: "s1", name },
  values,
});
const RULE = "{value.coupon_code|replace:20$:|default:{server.name|slug|max:12}}";

describe("pattern cases", () => {
  it.each([
    [RULE, { coupon_code: "ACTIFY20" }, "ACTIFY"],
    [RULE, {}, "PIGEONPROXIE"],
    ["{value.a|{value.b|NONE}}", {}, "NONE"],
    ["{value.a|{value.b|NONE}}", { b: "BEE" }, "BEE"],
    ["{value.a|{value.b|NONE}}", { a: "AY" }, "AY"],
    ["X{value.a|default:{value.b|{server.name|initials}}}", {}, "XPP"],
  ])("renders %s with %j as %s", (pattern, values, code) => {
    expect(renderPattern(pattern, ctx(values)).code).toBe(code);
  });

  it("renders nested fallbacks in text", () => {
    expect(renderText("{value.a|{value.b|NONE}}!", ctx({}))).toBe("NONE!");
    expect(renderText("{value.a|20}", ctx({}))).toBe("20");
  });

  it("max counts characters in text, code characters in a code", () => {
    const c = ctx({}, "Pigeon Proxies");
    expect(renderText("{server.name|slug|max:8}", c)).toBe("pigeon-p");
    expect(renderPattern("{server.name|slug|max:8}", c).code).toBe("PIGEONPR");
  });

  it("points an error at its expression", () => {
    expect(() => renderPattern("A{value.a|bogus}", ctx({}))).toThrow(/bogus.*\{value\.a\|bogus\}/);
    expect(() => renderPattern("A{value.a|default:{x", ctx({}))).toThrow(/Unclosed \{/);
  });

  it("keeps a nested brace inside its expression", () => {
    expect(splitBraces("a{x|d:{y|z}}b")).toEqual(["a", { expr: "x|d:{y|z}" }, "b"]);
  });
});

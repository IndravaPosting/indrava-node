import { dirname, extname, isAbsolute, resolve } from "node:path";
import { expect, test } from "vitest";
import { parse, stringify } from "yaml";
import { type FileHost, loadBroadcastFile } from "./broadcast-file.ts";
import { usedTheme } from "./broadcast-live.ts";
import { validateBroadcastFile } from "./broadcast-validate.ts";
import {
  applyTheme,
  pickTheme,
  resolveTheme,
  themeAt,
  themeProblems,
  wireThemes,
} from "./themes.ts";

const calendar = {
  seasons: [
    { name: "Christmas", from: "12-01", to: "01-06" },
    { name: "Summer", from: "06-01", to: "08-31" },
  ],
  holidays: [{ holiday: "Halloween", date: "10-31" }],
};
const names = ["christmas", "halloween", "summer"];
const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

test("a season may cross New Year; outside it nothing matches; a holiday beats a season", () => {
  expect(themeAt(calendar, day("2026-12-20"), "UTC", names)).toBe("christmas");
  expect(themeAt(calendar, day("2027-01-03"), "UTC", names)).toBe("christmas");
  expect(themeAt(calendar, day("2027-01-10"), "UTC", names)).toBeNull();
  expect(themeAt(calendar, day("2026-10-31"), "UTC", names)).toBe("halloween");
  const both = { ...calendar, holidays: [{ holiday: "Halloween", date: "12-24" }] };
  expect(themeAt(both, day("2026-12-24"), "UTC", names)).toBe("halloween");
});

test("the local day decides, in the workspace zone", () => {
  // 23:30 UTC on Nov 30 is already Dec 1 in Berlin
  const at = new Date("2026-11-30T23:30:00Z");
  expect(themeAt(calendar, at, "UTC", names)).toBeNull();
  expect(themeAt(calendar, at, "Europe/Berlin", names)).toBe("christmas");
});

test("pickTheme: none, a fixed name, auto, and an unknown name", () => {
  const d = day("2026-12-20");
  expect(pickTheme("none", names, calendar, d, "UTC")).toBeNull();
  expect(pickTheme("summer", names, calendar, d, "UTC")).toBe("summer");
  expect(pickTheme(undefined, names, calendar, d, "UTC")).toBe("christmas");
  expect(() => pickTheme("easter", names, calendar, d, "UTC")).toThrow("No theme named easter");
});

const host: FileHost = {
  read: () => "",
  parse,
  stringify,
  resolve,
  dirname,
  isAbsolute,
  extname,
  home: "/h",
};
const load = (text: string) => loadBroadcastFile({ ...host, read: () => text }, "f.yaml");
const FILE = (base = "Win a license") => `
name: n
group: g
themes:
  christmas:
    parts:
      giveaway:
        text: "Merry {theme} giveaway"
        embed: { color: 14423100, "fields[0]": { name: Gift, value: Socks } }
        buttons: [null, { label: Snow, url: "https://x.net/snow" }]
parts:
  - id: giveaway
    text: ${base}
    embed: { title: Giveaway, color: 1, fields: [{ name: Prize, value: License }] }
    buttons:
      - { label: Join, url: "https://x.net/j" }
`;

test("a theme changes only its keys; a change to the base flows through", () => {
  const m = load(FILE());
  const out = resolveTheme(m, day("2026-12-20"), calendar);
  const p = out.file.parts[0];
  expect(out.theme).toBe("christmas");
  expect(p?.text).toBe("Merry christmas giveaway");
  expect(p?.embeds[0]).toMatchObject({ title: "Giveaway", color: 14423100 });
  expect(((p?.embeds[0] ?? {}).fields as unknown[])[0]).toEqual({ name: "Gift", value: "Socks" });
  expect(p?.buttons.map((b) => b.label)).toEqual(["Join", "Snow"]);
  // base text edited: the theme's own text still wins, but a key it leaves out follows the base
  const m2 = load(FILE().replace("title: Giveaway", "title: Raffle"));
  expect(applyTheme(m2, m2.themes?.christmas as never).parts[0]?.embeds[0]?.title).toBe("Raffle");
  // out of season: plain, `{theme}` is empty
  const plain = resolveTheme(m, day("2027-01-10"), calendar);
  expect(plain.theme).toBeNull();
  expect(plain.file.parts[0]?.text).toBe("Win a license");
});

test("themeProblems names a part, embed, field or button the base lacks", () => {
  const bad = load(`
name: n
group: g
theme: easter
themes:
  a: { parts: { nope: { text: x } } }
  b: { parts: { main: { embeds: [null, null, { color: 1 }], buttons: [null, { remove: true }] } } }
parts: [{ id: main, text: hi, embed: { title: t } }]
`);
  expect(themeProblems(bad, bad.themes)).toEqual([
    "theme: easter is not one of the file's themes (a, b)",
    "theme a: part nope: no such part (parts: main)",
    "theme b: part main: embed 3 names an embed, field or button the part does not have",
  ]);
  expect(
    validateBroadcastFile(
      JSON.parse(
        JSON.stringify(
          parse(
            "name: n\ngroup: g\nparts: [{id: a, text: x}]\nthemes: { t: { parts: { zz: { text: y } } } }\n",
          ),
        ),
      ),
    ).map((p) => p.message),
  ).toEqual(["theme t: part zz: no such part (parts: a)"]);
});

test("the wire carries only what a theme changes, by part index", () => {
  const m = load(FILE());
  const w = wireThemes(m, { media: {}, pictures: {} });
  expect(Object.keys(w)).toEqual(["christmas"]);
  expect(
    (w.christmas as { parts: Record<string, { text: string; settings: Record<string, unknown> }> })
      .parts["0"]?.text,
  ).toBe("Merry {theme} giveaway");
  expect(
    Object.keys(
      (w.christmas as { parts: Record<string, { settings: object }> }).parts["0"]?.settings ?? {},
    ),
  ).toEqual(["embeds", "buttons"]);
});

test("an edit goes on top of the themed part: its keys win, the rest is the theme's", () => {
  const m = load(`${FILE()}
edits:
  - id: late
    part: giveaway
    patch: { text: "Ended: {theme}", embed: { title: Over } }
`);
  const out = resolveTheme(m, day("2026-12-20"), calendar).file.edits[0]?.change;
  expect(out?.text).toBe("Ended: christmas");
  // the edit's title wins, the theme's colour and button stay
  expect(out?.embeds[0]).toMatchObject({ title: "Over", color: 14423100 });
  expect(out?.buttons.map((b) => b.label)).toEqual(["Join", "Snow"]);
  // an edit that leaves the text alone keeps the theme's
  const m2 = load(`${FILE()}
edits:
  - { id: late, part: giveaway, patch: { embed: { title: Over } } }
`);
  expect(resolveTheme(m2, day("2026-12-20"), calendar).file.edits[0]?.change.text).toBe(
    "Merry christmas giveaway",
  );
});

test("unknown variables in a theme are reported, the base's own are not repeated", () => {
  const f = {
    name: "n",
    group: "g",
    parts: [{ id: "a", text: "{typo_base}" }],
    themes: { xmas: { parts: { a: { text: "Hi {typo_theme} {theme}" } } } },
  };
  const msgs = validateBroadcastFile(f).map((p) => p.message);
  expect(msgs.some((x) => x.startsWith("theme xmas: part a: {typo_theme}"))).toBe(true);
  expect(msgs.filter((x) => x.includes("{typo_base}"))).toHaveLength(1);
  expect(msgs.some((x) => x.includes("{theme}"))).toBe(false);
});

test("a sent post's recorded theme is the one diff, apply, edit and reply read the file in", () => {
  const h = { ...host, read: () => FILE(), isFile: () => true, upload: async () => "" };
  const post = (theme?: string | null, used?: string) =>
    ({
      id: "p",
      theme,
      targets: [{ channelId: "c", settings: { themeUsed: used } }],
      parts: [],
    }) as never;
  expect(usedTheme(post("christmas"), "f.yaml", h)).toBe("christmas");
  expect(usedTheme(post(undefined, "Christmas"), "f.yaml", h)).toBe("christmas");
  // never themed, or a theme the file no longer has: the base
  expect(usedTheme(post(null), "f.yaml", h)).toBe("none");
  expect(usedTheme(post("easter"), "f.yaml", h)).toBe("none");
});

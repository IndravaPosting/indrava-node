// Seasonal variants of a broadcast: a theme is a patch on the base message, picked by the send
// day's season or holiday. Pure: the server and the CLI call the same functions, so a client can
// show what the server will send. Needs the global Temporal (as pattern.ts does).
import { type Caller, op } from "./broadcast-call.ts";
import { type FileHost, fillVars, loadBroadcastFile, unknownVariables } from "./broadcast-file.ts";
import type { Manifest, Obj, Part, PartPatch, ThemePatch } from "./broadcast-types.ts";
import { stableJson, wirePart } from "./broadcast-wire.ts";
import { InputError } from "./errors.ts";
import { type CodeCalendar, holidayOf, seasonOf } from "./pattern.ts";

/** The workspace's seasons and holidays: the one code patterns use. */
export type ThemeCalendar = CodeCalendar;

const p2 = (n: number) => String(n).padStart(2, "0");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The first of `names` that is a holiday or season of `at`'s local day in `timezone` (a theme is
 * named like one). A holiday beats a season; a season may cross New Year. Names match in any case.
 */
export function themeAt(
  calendar: ThemeCalendar | undefined,
  at: Date,
  timezone: string,
  names: string[],
): string | null {
  const find = (n: string) => (n ? (names.find((x) => same(x, n)) ?? null) : null);
  const held = find(holidayOf(at, timezone, calendar));
  if (held) return held;
  const z = Temporal.Instant.fromEpochMilliseconds(at.getTime()).toZonedDateTimeISO(timezone);
  const day = `${p2(z.month)}-${p2(z.day)}`;
  for (const s of calendar?.seasons ?? []) {
    const inside = s.from <= s.to ? day >= s.from && day <= s.to : day >= s.from || day <= s.to;
    const hit = inside && find(s.name);
    if (hit) return hit;
  }
  // shortcut: one holiday per day (the first of the calendar), when two themes can share a day: list holidays by priority
  return find(seasonOf(at, timezone, calendar));
}

/** "none": no theme; a name: that theme (an error when the file has none by it); "auto" or nothing: the day's. */
export function pickTheme(
  choice: string | undefined,
  names: string[],
  calendar: ThemeCalendar | undefined,
  at: Date,
  timezone: string,
): string | null {
  if (choice === "none") return null;
  if (!choice || choice === "auto") return themeAt(calendar, at, timezone, names);
  const named = names.find((n) => same(n, choice));
  if (!named)
    throw new InputError(
      `No theme named ${choice}${names.length ? ` (themes: ${names.join(", ")})` : " (the file has no themes)"}`,
    );
  return named;
}

const NOT_THERE = "names an embed, field or button the part does not have";

/** `set` merged into the embed; a key `fields[i]` replaces that one field. */
function mergeEmbed(base: Obj, set: Obj): Obj {
  const e = { ...base };
  for (const [k, v] of Object.entries(set)) {
    const f = /^fields\[(\d+)\]$/.exec(k);
    if (!f) e[k] = v;
    else {
      const fields = [...((e.fields as unknown[]) ?? [])];
      if (Number(f[1]) > fields.length) throw new InputError(`fields[${f[1]}] ${NOT_THERE}`);
      fields[Number(f[1])] = v;
      e.fields = fields;
    }
  }
  return e;
}

/** One part with a theme's patch on it; what the patch leaves out stays. */
export function patchPart(base: Part, p: PartPatch): Part {
  const embeds = [...base.embeds];
  (p.embeds ?? []).forEach((set, i) => {
    if (!set) return;
    if (i > embeds.length) throw new InputError(`embed ${i + 1} ${NOT_THERE}`);
    embeds[i] = mergeEmbed(embeds[i] ?? {}, set);
  });
  const list: (Part["buttons"][number] | null)[] = [...base.buttons];
  (p.buttons ?? []).forEach((b, i) => {
    if (!b) return;
    const was = list[i];
    if (i > list.length || (!was && b.remove)) throw new InputError(`button ${i + 1} ${NOT_THERE}`);
    if (b.remove) list[i] = null;
    else if (!was && !(b.label && b.url))
      throw new InputError(`button ${i + 1} is new: it needs a label and a url`);
    else
      list[i] = {
        ...was,
        ...Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)),
      } as Part["buttons"][number];
  });
  const look = { ...base.look, ...p.look };
  return {
    ...base,
    text: p.text ?? base.text,
    media: p.media ?? base.media,
    // a card's blocks stand instead of embeds
    embeds: p.look?.blocks !== undefined ? [] : embeds,
    buttons: list.filter((b) => b !== null),
    look,
  };
}

/**
 * An edit's change on a themed part: the edit's own keys (those it changed from the base part)
 * win, every other key is the theme's. Embeds merge by index and key, buttons by index.
 */
function editOnTheme(base: Part, themed: Part, change: Part): Part {
  const edited = (a: unknown, b: unknown) => stableJson(a) !== stableJson(b);
  const cards = edited(change.look.blocks, base.look.blocks);
  const embeds = cards
    ? change.embeds
    : edited(themed.look.blocks, base.look.blocks)
      ? themed.embeds
      : Array.from({ length: Math.max(themed.embeds.length, change.embeds.length) }, (_, i) => {
          const [t, b, c] = [themed.embeds[i], base.embeds[i], change.embeds[i]];
          if (!c) return t;
          if (!t || !b) return c;
          return {
            ...t,
            ...Object.fromEntries(Object.entries(c).filter(([k, v]) => edited(v, b[k]))),
          };
        }).filter((e) => e !== undefined);
  const buttons = Array.from(
    { length: Math.max(themed.buttons.length, change.buttons.length) },
    (_, i) => (edited(change.buttons[i], base.buttons[i]) ? change.buttons[i] : themed.buttons[i]),
  ).filter((b) => b !== undefined);
  const look = {
    ...themed.look,
    ...Object.fromEntries(
      Object.entries(change.look).filter(([k, v]) => edited(v, base.look[k as keyof Part["look"]])),
    ),
  };
  return {
    ...change,
    text: edited(change.text, base.text) ? change.text : themed.text,
    media: edited(change.media, base.media) ? change.media : themed.media,
    embeds,
    buttons,
    look,
  };
}

/**
 * The base with a theme on it: parts by id, `settings` merged over the file's. The base stays the
 * one source, so a change to it flows into every theme except the keys the theme sets.
 */
export function applyTheme<T extends { parts: Part[]; settings?: Obj; edits?: Manifest["edits"] }>(
  base: T,
  patch: ThemePatch,
): T {
  const of = (p: Part | undefined) => (p && patch.parts ? patch.parts[p.id] : undefined);
  return {
    ...base,
    parts: base.parts.map((p) => {
      const t = of(p);
      return t ? patchPart(p, t) : p;
    }),
    ...(patch.settings && { settings: { ...base.settings, ...patch.settings } }),
    // an edit goes on top of the themed part: it wins for the keys it sets
    ...(base.edits && {
      edits: base.edits.map((e) => {
        const [from, t] = [base.parts[e.part], of(base.parts[e.part])];
        return from && t ? { ...e, change: editOnTheme(from, patchPart(from, t), e.change) } : e;
      }),
    }),
  };
}

/** What `{theme}` is filled with. */
export const themeVars = (theme: string | null) => ({ theme: theme ?? "" });

/**
 * The file as it goes out on `at`: the theme picked by its `theme` choice (or `choice`), merged
 * in, `{theme}` filled. `theme` is its name, or null when none applies.
 */
export function resolveTheme<T extends Manifest>(
  file: T,
  at: Date,
  calendar?: ThemeCalendar,
  timezone = "UTC",
  choice?: string,
): { theme: string | null; file: T } {
  const names = Object.keys(file.themes ?? {});
  const theme = pickTheme(choice ?? file.theme, names, calendar, at, timezone);
  const patch = theme ? file.themes?.[theme] : undefined;
  return { theme, file: fillVars(patch ? applyTheme(file, patch) : file, themeVars(theme)) };
}

/** Each theme's version of the file (named, `{theme}` filled); none while a theme does not fit its base. */
export function themeFiles<T extends Manifest>(file: T): [string, T][] {
  if (themeProblems(file, file.themes).length) return [];
  return Object.keys(file.themes ?? {}).map((n) => [
    n,
    resolveTheme(file, new Date(0), undefined, "UTC", n).file,
  ]);
}

/** `{name}` in a theme's text, embeds or buttons that Indrava does not fill (the base's own are left to the base). */
export function themeVariableProblems(file: Manifest): string[] {
  const known = new Set(unknownVariables(file));
  return themeFiles(file).flatMap(([n, f]) =>
    unknownVariables(f)
      .filter((x) => !known.has(x))
      .map((x) => `theme ${n}: ${x}`),
  );
}

/** What stops a theme: a choice or a part, embed, field or button the base does not have. */
export function themeProblems(
  file: Pick<Manifest, "parts" | "theme">,
  themes: Record<string, ThemePatch> = {},
): string[] {
  const out: string[] = [];
  const choice = file.theme;
  if (
    choice &&
    choice !== "auto" &&
    choice !== "none" &&
    !Object.keys(themes).some((n) => same(n, choice))
  )
    out.push(
      `theme: ${choice} is not one of the file's themes (${Object.keys(themes).join(", ") || "none"})`,
    );
  for (const [name, t] of Object.entries(themes))
    for (const [id, patch] of Object.entries(t.parts ?? {})) {
      const base = file.parts.find((p) => p.id === id);
      const at = `theme ${name}: part ${id}`;
      if (!base) {
        out.push(`${at}: no such part (parts: ${file.parts.map((p) => p.id).join(", ")})`);
        continue;
      }
      try {
        patchPart(base, patch);
      } catch (e) {
        out.push(`${at}: ${(e as Error).message}`);
      }
    }
  return out;
}

/**
 * The themes as the API takes them in the post's settings: per theme, only what differs from the
 * base, by part index (`text`, `mediaIds`, and `settings` laid over that part's own), so the server
 * merges without knowing the file. `files` maps local paths to uploaded ones.
 */
export function wireThemes(base: Manifest, files: Parameters<typeof wirePart>[1]) {
  return Object.fromEntries(
    Object.entries(base.themes ?? {}).map(([name, patch]) => {
      const out = applyTheme(base, patch);
      const parts = Object.fromEntries(
        out.parts.flatMap((p, i) => {
          const was = wirePart(base.parts[i] as Part, files);
          const now = wirePart(p, files);
          const own = Object.fromEntries(
            [...new Set([...Object.keys(was.own), ...Object.keys(now.own)])].flatMap((k) => {
              const a = (now.own as Obj)[k];
              return stableJson(a ?? null) === stableJson((was.own as Obj)[k] ?? null)
                ? []
                : [[k, a ?? (Array.isArray((was.own as Obj)[k]) ? [] : null)]];
            }),
          );
          const diff = {
            ...(now.part.text !== was.part.text && { text: now.part.text }),
            ...(stableJson(now.part.mediaIds) !== stableJson(was.part.mediaIds) && {
              mediaIds: now.part.mediaIds,
            }),
            ...(Object.keys(own).length && { settings: own }),
          };
          return Object.keys(diff).length ? [[String(i), diff]] : [];
        }),
      );
      return [
        name,
        {
          ...(Object.keys(parts).length && { parts }),
          ...(patch.settings && { settings: patch.settings }),
        },
      ];
    }),
  );
}

/** The dates each theme covers in a year, from the calendar (for `indrava broadcast themes`). */
export function themeDates(
  names: string[],
  calendar: ThemeCalendar | undefined,
  year: number,
  timezone = "UTC",
): Record<string, string[]> {
  const out: Record<string, string[]> = Object.fromEntries(names.map((n) => [n, []]));
  let day = Temporal.PlainDate.from({ year, month: 1, day: 1 });
  const last: Record<string, string> = {};
  for (; day.year === year; day = day.add({ days: 1 })) {
    const at = new Date(
      day.toZonedDateTime({ timeZone: timezone, plainTime: "12:00" }).epochMilliseconds,
    );
    const n = themeAt(calendar, at, timezone, names);
    if (!n) continue;
    const list = out[n] as string[];
    // a run of days is one range: "2026-12-01..2026-12-26"
    const prev = list.length ? (list[list.length - 1] as string) : "";
    if (last[n] && day.subtract({ days: 1 }).toString() === last[n])
      list[list.length - 1] = `${prev.split("..")[0]}..${day}`;
    else list.push(day.toString());
    last[n] = day.toString();
  }
  return out;
}

/** `indrava broadcast themes`: each theme of the file, the parts it patches and the dates the workspace calendar gives it in `year`. */
export async function listThemes(
  client: Caller,
  host: FileHost,
  file: string,
  options: { vars?: Record<string, string>; year?: number } = {},
) {
  const m = loadBroadcastFile(host, file, options.vars);
  const names = Object.keys(m.themes ?? {});
  const [{ timezone }, calendar] = await Promise.all([
    op<{ timezone: string }>(client, "settings.get"),
    op<ThemeCalendar>(client, "broadcasts.codes.seasons", {}),
  ]);
  const year = options.year ?? Temporal.Now.plainDateISO(timezone).year;
  const dates = themeDates(names, calendar, year, timezone);
  return {
    timezone,
    year,
    choice: m.theme ?? "auto",
    themes: names.map((name) => ({
      name,
      parts: Object.keys(m.themes?.[name]?.parts ?? {}),
      dates: dates[name] ?? [],
    })),
  };
}

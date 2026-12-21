// "tomorrow 6pm", "dec 22 6pm", "next monday 9am", "+2d", "2026-12-22 18:00", or an ISO time with an offset,
// as a Date. Wall clocks are read in `tz` by resolveAt (a skipped hour is refused, a repeated one is the first).
import { InputError } from "./errors.ts";
import { hasOffset, resolveAt } from "./when.ts";

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAYS = "monday tuesday wednesday thursday friday saturday sunday".split(" ");
const MS = { s: 1000, m: 60_000, h: 3_600_000 };

/** `Date` for `text` ("+2d" and friends count from `now`). Throws an InputError naming what is wrong. */
export function parseWhen(text: string, o: { tz: string; now?: Date }): Date {
  const raw = text.trim();
  const s = raw.toLowerCase().replace(/\s+/g, " ");
  const now = o.now ?? new Date();
  const zoned = () => Temporal.Instant.fromEpochMilliseconds(+now).toZonedDateTimeISO(o.tz);
  if (hasOffset(raw)) return new Date(resolveAt({ at: raw }, o.tz));
  const rel = /^\+(\d+)([smhdw])$/.exec(s);
  if (rel) {
    const n = Number(rel[1]);
    // days and weeks keep the wall clock across a clock change; hours and minutes are exact
    if (rel[2] === "d" || rel[2] === "w")
      return new Date(zoned().add({ days: rel[2] === "w" ? n * 7 : n }).epochMilliseconds);
    return new Date(+now + n * MS[rel[2] as "s" | "m" | "h"]);
  }
  // a wall clock as written, no words: 2026-12-22 18:00
  if (/^\d{4}-\d\d-\d\d[ t]\d{1,2}:\d\d(:\d\d)?$/.test(s))
    return new Date(resolveAt({ at: s }, o.tz));
  const bad = () =>
    new InputError(
      `Not a time: ${text} (try "tomorrow 6pm", "dec 22 6pm", "next monday 9am", "+2d" or 2026-12-22 18:00)`,
    );
  // the time of day is the last word: 6pm, 6:30pm, 18:00
  const t = /(?:^| )(\d{1,2})(?::(\d\d))?\s?(am|pm)?$/.exec(s);
  if (!t || (t[3] === undefined && t[2] === undefined)) throw bad();
  let hour = Number(t[1]);
  const minute = Number(t[2] ?? 0);
  if (t[3]) {
    if (hour < 1 || hour > 12) throw bad();
    hour = (hour % 12) + (t[3] === "pm" ? 12 : 0);
  }
  if (hour > 23 || minute > 59) throw bad();
  const day = s.slice(0, t.index).trim();
  const today = zoned().toPlainDate();
  let date: Temporal.PlainDate | undefined;
  if (day === "today") date = today;
  else if (day === "tomorrow") date = today.add({ days: 1 });
  else {
    const wd = /^(?:next )?([a-z]+)$/.exec(day);
    const di = wd
      ? DAYS.findIndex((d) => d === wd[1] || (wd[1]?.length === 3 && d.startsWith(wd[1])))
      : -1;
    if (di >= 0) date = today.add({ days: ((di + 1 - today.dayOfWeek + 6) % 7) + 1 });
    else {
      const md = /^([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(day);
      const mi = md ? MONTHS.indexOf((md[1] as string).slice(0, 3)) : -1;
      if (!md || mi < 0) throw bad();
      try {
        date = Temporal.PlainDate.from(
          { year: Number(md[3] ?? today.year), month: mi + 1, day: Number(md[2]) },
          { overflow: "reject" },
        );
      } catch {
        throw bad();
      }
      // "dec 22" said after dec 22 means next year
      if (!md[3] && Temporal.PlainDate.compare(date, today) < 0) date = date.add({ years: 1 });
    }
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return new Date(resolveAt({ at: `${date.toString()}T${pad(hour)}:${pad(minute)}` }, o.tz));
}

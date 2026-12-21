import { expect, test } from "vitest";
import { parseWhen } from "./natural-date.ts";

const tz = "America/New_York";
const now = new Date("2026-12-21T15:00:00Z"); // Monday 10:00 in New York
const at = (t: string, o = {}) => parseWhen(t, { tz, now, ...o }).toISOString();

test.each([
  ["tomorrow 6pm", "2026-12-22T23:00:00.000Z"],
  ["Tomorrow 6:30 PM", "2026-12-22T23:30:00.000Z"],
  ["today 9am", "2026-12-21T14:00:00.000Z"],
  ["dec 22 6pm", "2026-12-22T23:00:00.000Z"],
  ["dec 26 10am", "2026-12-26T15:00:00.000Z"],
  ["December 26th 10am", "2026-12-26T15:00:00.000Z"],
  ["dec 1 9am", "2027-12-01T14:00:00.000Z"], // already past this year: next year
  ["2026-12-22 18:00", "2026-12-22T23:00:00.000Z"],
  ["next monday 9am", "2026-12-28T14:00:00.000Z"],
  ["friday 18:00", "2026-12-25T23:00:00.000Z"],
  ["+2d", "2026-12-23T15:00:00.000Z"],
  ["+30m", "2026-12-21T15:30:00.000Z"],
  ["+1w", "2026-12-28T15:00:00.000Z"],
  ["2026-12-22T18:00:00-05:00", "2026-12-22T23:00:00.000Z"],
])("%s", (text, iso) => expect(at(text)).toBe(iso));

test("daylight saving: +1d keeps the wall clock, +24h does not exist as a word, a skipped hour is refused", () => {
  const eve = new Date("2027-03-13T15:00:00Z"); // Saturday 10:00 EST, clocks spring forward overnight
  expect(parseWhen("+1d", { tz, now: eve }).toISOString()).toBe("2027-03-14T14:00:00.000Z");
  expect(parseWhen("+12h", { tz, now: eve }).toISOString()).toBe("2027-03-14T03:00:00.000Z");
  expect(() => parseWhen("2027-03-14 02:30", { tz, now })).toThrow(/does not exist/);
  expect(parseWhen("2027-03-14 03:30", { tz, now }).toISOString()).toBe("2027-03-14T07:30:00.000Z");
});

test.each(["", "tomorrow", "6pm sometime", "dec 32 6pm", "noon", "tomorrow 13pm", "+2x"])(
  "refuses %j",
  (t) => expect(() => parseWhen(t, { tz, now })).toThrow(/Not a time|is not a time/),
);

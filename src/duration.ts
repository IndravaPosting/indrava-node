import { InputError } from "./errors.ts";

/** "7d", "12h", "30m", "90s" or plain seconds, as a number of seconds. */
export function seconds(text: string): number {
  const m = /^(\d+)([smhd]?)$/.exec(text.trim());
  if (!m) throw new InputError(`Not a duration: ${text} (e.g. 7d, 12h, 30m)`);
  return (
    Number(m[1]) * { "": 1, s: 1, m: 60, h: 3600, d: 86_400 }[m[2] as "" | "s" | "m" | "h" | "d"]
  );
}

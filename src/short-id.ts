import { InputError } from "./errors.ts";

/**
 * The row whose id starts with `word`, when the word reads like the short id tables print
 * (8 or more characters of an id). Several is refused, naming them: never the first.
 */
export function byShortId<T extends { id: string; name?: string }>(
  rows: T[],
  word: string,
  what: string,
): T[] {
  if (!/^[0-9a-f]{8}[0-9a-f-]*$/i.test(word)) return [];
  const found = rows.filter((r) => r.id.startsWith(word.toLowerCase()));
  if (found.length > 1)
    throw new InputError(
      `"${word}" starts ${found.length} ${what} ids; give more of the id:\n${found.map((r) => `${r.id} ${r.name ?? ""}`.trimEnd()).join("\n")}`,
    );
  return found;
}

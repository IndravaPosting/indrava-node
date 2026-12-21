import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FILE_KEYS } from "./broadcast-file.ts";

// The validator's key lists are the schema; the types must name every key it accepts.
const types = readFileSync(new URL("./broadcast-types.ts", import.meta.url), "utf8");

describe("broadcast file types", () => {
  for (const [level, keys] of Object.entries(FILE_KEYS))
    it(`names every ${level} key`, () => {
      const missing = keys.filter((k) => !new RegExp(`\\b${k}\\??:`).test(types));
      expect(missing).toEqual([]);
    });
});

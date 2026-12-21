import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { VERSION } from "./index.ts";

// the User-Agent carries VERSION; the bundle has no package.json to read, so the two must agree
test("VERSION is the package's version", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  expect(VERSION).toBe(pkg.version);
});

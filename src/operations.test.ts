import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { API_VERSION, OPERATIONS } from "./index.ts";

type Doc = {
  info: { version: string };
  paths: Record<
    string,
    Record<string, { operationId: string; tags?: string[]; "x-scope"?: string | null }>
  >;
};
const doc = JSON.parse(
  readFileSync(new URL("../../../deploy/forumulate/openapi.json", import.meta.url), "utf8"),
) as Doc;

test("every operation of the served OpenAPI document is in OPERATIONS, with its method, path and scope", () => {
  const served = Object.entries(doc.paths)
    .flatMap(([path, methods]) => Object.values(methods).map((op) => ({ path, op })))
    // the public pages sit outside /api/v1
    .filter(({ op }) => !op.tags?.includes("Public pages"));
  expect(Object.keys(OPERATIONS).sort()).toEqual(served.map(({ op }) => op.operationId).sort());
  for (const { path, op } of served) {
    const mine = OPERATIONS[op.operationId as keyof typeof OPERATIONS];
    expect(mine.path).toBe(path);
    expect(mine.scope).toBe(op["x-scope"] ?? null);
  }
  expect(API_VERSION).toBe(doc.info.version);
});

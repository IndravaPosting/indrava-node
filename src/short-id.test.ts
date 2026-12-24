import { expect, test } from "vitest";
import { byShortId } from "./short-id.ts";

const rows = [
  { id: "0401e9a6-1111-4111-8111-111111111111", name: "One" },
  { id: "0401e9a6-2222-4222-8222-222222222222", name: "Two" },
  { id: "c401e9a6-1111-4111-8111-111111111111", name: "Three" },
];

test("a short id names its one row, a word or seven characters none, two rows are refused by name", () => {
  expect(byShortId(rows, "C401E9A6", "partner")).toEqual([rows[2]]);
  expect(byShortId(rows, "0401e9a6-2", "partner")).toEqual([rows[1]]);
  expect(byShortId(rows, "c401e9a", "partner")).toEqual([]);
  expect(byShortId(rows, "deadbeefk9", "partner")).toEqual([]);
  expect(() => byShortId(rows, "0401e9a6", "partner")).toThrow(
    /starts 2 partner ids[\s\S]*One[\s\S]*Two/,
  );
});

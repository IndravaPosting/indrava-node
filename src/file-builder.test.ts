import { expect, test } from "vitest";
import { file } from "./file-builder.ts";

test("the builder makes the file a YAML would parse to and validates it offline", () => {
  const f = file({ name: "Sale", group: "Partners", vars: { sale: "winter" } })
    .part("promo", { text: "The {sale} sale for {server.name}", ping: "none" })
    .edit("last", { at: "2027-01-10T09:00:00Z", part: "promo", patch: { text: "Last day" } });
  expect(f.build()).toMatchObject({
    name: "Sale",
    parts: [{ id: "promo", ping: "none" }],
    edits: [{ id: "last", part: "promo" }],
  });
  expect(f.validate().filter((p) => p.level === "error")).toEqual([]);
  expect(f.build()).not.toBe(f.build());
});

test("a mistyped variable is a compile error, and the validator also reports it", () => {
  const f = file({ name: "Sale", group: "Partners", vars: { sale: "winter" } });
  // @ts-expect-error {sael} is neither a var of the file nor a name Indrava fills in
  f.part("promo", { text: "The {sael} sale" });
  expect(f.validate().length).toBeGreaterThan(0);
});

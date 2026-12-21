import { expect, test } from "vitest";
import { importRoles, parseRolesCsv, pickPartner } from "./partner-roles.ts";

test("roles.csv rows are checked", () => {
  expect(parseRolesCsv("partner,name,id,default,label\nacme,groupbuy,123,yes,Group\n")).toEqual([
    { partner: "acme", name: "groupbuy", id: "123", default: true, label: "Group" },
  ]);
  expect(() => parseRolesCsv("partner,name,id\nacme,Bad Name,1\n")).toThrow(/row 2/);
});

test("a partner is found by id, key or name; two of one name is ambiguous", () => {
  const rows = [
    { id: "a", key: "k1", name: "Acme", roles: [] },
    { id: "b", key: "k2", name: "Acme", roles: [] },
  ];
  expect(pickPartner(rows, "k2").id).toBe("b");
  expect(() => pickPartner(rows, "acme")).toThrow(/2 partners/);
});

test("import sets nothing when a partner is unknown", async () => {
  const calls: string[] = [];
  const client = {
    request: async (m: string, path: string) => {
      calls.push(`${m} ${path}`);
      return [{ id: "a", name: "Acme", roles: [] }];
    },
  };
  await expect(importRoles(client as never, "partner,name,id\nnobody,x,1\n")).rejects.toThrow(
    /No partner/,
  );
  expect(calls).toEqual(["GET /broadcasts/partners"]);
});

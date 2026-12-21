import { describe, expect, it } from "vitest";
import { resolvePings, strictRoles, verifyRoles } from "./index.ts";

describe("role check", () => {
  it("verifyRoles posts ids, roles and probe", async () => {
    const calls: unknown[][] = [];
    const rows = await verifyRoles(
      {
        request: (async (...a: unknown[]) => (
          calls.push(a), [{ id: "p", name: "P", roles: [] }]
        )) as never,
      },
      ["p"],
      { probe: true },
    );
    expect(calls[0]).toEqual([
      "POST",
      "/broadcasts/partners/check",
      { ids: ["p"], roles: true, probe: true },
    ]);
    expect(rows).toHaveLength(1);
  });

  it("resolvePings carries status and name; strict makes the warn an error", () => {
    const [x] = resolvePings({ parts: [{ id: 1 }] }, [
      {
        id: "p",
        name: "Cyclone",
        roles: [{ name: "main", id: "1" }],
        roleCheck: { "1": { status: "not_in_server", name: "Members" } },
      },
    ]);
    expect(x?.roles[0]).toMatchObject({ status: "not_in_server", discordName: "Members" });
    const plan = strictRoles({
      check: { problems: [{ severity: "warn", code: "role_problem" }], errors: [] },
      ready: true,
      json: {},
      exitCode: 0 as 0 | 1 | 2,
    });
    expect(plan.exitCode).toBe(2);
    expect(plan.ready).toBe(false);
  });
});

import { expect, test } from "vitest";
import { codeLinkProblems } from "./broadcast-plan.ts";
import type { Part } from "./broadcast-types.ts";

const part = {
  id: "giveaway",
  text: "[Claim it]({code.url}) exclusive: {code.deal}",
} as unknown as Part;

test("an empty {code.url} stops the plan, naming the part, partner and variable", () => {
  const [p] = codeLinkProblems(
    [part],
    [{ code: "X1", url: null, partnerKeys: ["actify"] } as never],
  );
  expect(p).toMatch(/part giveaway: \{code\.url\} renders empty for partner actify/);
});

test("a code with a web link passes; a part without {code.url} is not judged", () => {
  expect(
    codeLinkProblems([part], [{ code: "X1", url: "https://crossly.net/?promo=X1" } as never]),
  ).toEqual([]);
  expect(
    codeLinkProblems([{ id: "p", text: "hi" } as unknown as Part], [{ code: "X1" } as never]),
  ).toEqual([]);
});

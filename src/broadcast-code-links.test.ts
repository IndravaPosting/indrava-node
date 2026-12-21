import { expect, test } from "vitest";
import { codeLinkProblems, fileLinkProblems, valueLinkProblems } from "./broadcast-plan.ts";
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

test("a link or button from a {value.x} that renders empty stops the plan, naming the variable", () => {
  const p = {
    id: "card",
    text: "[Claim it]({value.no_such_link|})",
    buttons: [{ label: "Go", url: "{value.shop}" }],
  } as unknown as Part;
  const out = valueLinkProblems([p], { shop: "https://crossly.net" });
  expect(out).toEqual([
    "part card: link address renders empty ({value.no_such_link}): Discord would refuse the message",
  ]);
  expect(valueLinkProblems([{ id: "x", text: "[a]({partner.link})" } as unknown as Part])).toEqual(
    [],
  );
});

test("the plan's file check: a NOTAURL or empty {value.x} link fails, a real https one passes", () => {
  const file = (text: string) =>
    ({
      parts: [{ id: "card", text, media: [], embeds: [], buttons: [], look: {} }],
      edits: [],
      replies: [],
      values: { shop: "https://crossly.net/shop" },
    }) as never;
  expect(fileLinkProblems(file("[Claim it]({value.coupon_code|NOTAURL})"), [])).toEqual([
    "part card: link address is not http(s) (NOTAURL) ({value.coupon_code}): Discord would refuse the message",
  ]);
  expect(fileLinkProblems(file("[Claim it]({value.no_such_link|})"), [])[0]).toMatch(
    /renders empty \(\{value\.no_such_link\}\)/,
  );
  expect(fileLinkProblems(file("[Shop]({value.shop})"), [])).toEqual([]);
});

test("a link in a card block or a button names the block and the button", () => {
  const p = {
    id: "card",
    text: "",
    look: {
      blocks: [
        { text: "hi" },
        { section: { accessory: { button: { label: "Go", url: "{value.nope|}" } } } },
      ],
    },
  } as unknown as Part;
  expect(valueLinkProblems([p])[0]).toMatch(
    /^part card block 2 button "Go": button address renders empty/,
  );
  const b = {
    id: "card",
    text: "x",
    buttons: [{ label: "Buy", url: "{code.url}" }],
  } as unknown as Part;
  expect(
    codeLinkProblems([b], [{ code: "X1", url: null, partnerKeys: ["actify"] } as never])[0],
  ).toMatch(/^part card button "Buy": \{code\.url\} renders empty for partner actify/);
});

test("the plan checks each theme's version of the parts", () => {
  const part = (text: string) => ({
    id: "card",
    text,
    media: [],
    embeds: [],
    buttons: [],
    look: {},
  });
  const m = { parts: [part("[a](https://x.net)")], edits: [], replies: [], values: {} };
  const themed = { ...m, parts: [part("[a]({value.gone|})")] };
  expect(fileLinkProblems(m as never, [], [["xmas", themed as never]])).toEqual([
    "theme xmas: part card: link address renders empty ({value.gone}): Discord would refuse the message",
  ]);
});

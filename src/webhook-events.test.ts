import { expect, test } from "vitest";
import { WEBHOOK_EVENT_TYPES, type WebhookEvent } from "./webhook-events.ts";

test("code.redeemed narrows to its payload", () => {
  const ev = {
    id: "e",
    type: "code.redeemed",
    timestamp: "",
    organization_id: "o",
    data: { codeId: "c", runId: null, serverKey: null, redemptions: 1, code: "A" },
  } as WebhookEvent;
  if (ev.type === "code.redeemed") expect(ev.data.code).toBe("A");
  expect(WEBHOOK_EVENT_TYPES).toContain("code.redeemed");
});

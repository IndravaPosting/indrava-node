import { expect, test } from "vitest";
import { campaignApi } from "./campaigns.ts";

const seen: string[] = [];
const api = campaignApi(() => ({
  request: (async (m: string, p: string) => {
    seen.push(`${m} ${p}`);
    return {};
  }) as never,
  call: async () => ({}),
}));

test("every verb calls the path of its route", async () => {
  const c = api.campaign;
  await c.create({ file: {}, name: "x", at: "t" });
  await c.update("a b", { file: {} });
  await c.diff("x", {});
  await c.list({ state: "live" });
  await c.status("x");
  await c.timeline("x");
  await c.logs("x", { limit: 5 });
  await c.export("x");
  await c.move("x", "t");
  await c.pause("x");
  await c.resume("x");
  await c.cancel("x");
  await c.hold("x", ["s"]);
  await c.release("x", ["s"]);
  await c.add("x", ["s"]);
  await c.remove("x", ["s"]);
  await c.confirm("x");
  await c.reject("x");
  await c.snooze("x");
  await api.servers.hold("s");
  await api.servers.release("s");
  await api.servers.holds();
  await api.servers.find("big");
  await api.calendar.list({ days: 7 });
  await api.notifications.subscribe({ campaign: "all", to: "push" });
  await api.notifications.list();
  await api.notifications.remove("n1");
  expect(seen).toEqual([
    "POST /campaigns",
    "PUT /campaigns/a%20b",
    "POST /campaigns/x/diff",
    "GET /campaigns/runs?state=live",
    "GET /campaigns/x/status",
    "GET /campaigns/x/timeline",
    "GET /campaigns/x/logs?limit=5",
    "GET /campaigns/x/export",
    "POST /campaigns/x/move",
    "POST /campaigns/x/pause",
    "POST /campaigns/x/resume",
    "POST /campaigns/x/cancel",
    "POST /campaigns/x/hold",
    "POST /campaigns/x/release",
    "POST /campaigns/x/servers",
    "POST /campaigns/x/servers/remove",
    "POST /campaigns/x/confirm",
    "POST /campaigns/x/reject",
    "POST /campaigns/x/snooze",
    "POST /servers/holds",
    "POST /servers/holds/release",
    "GET /servers/holds",
    "GET /servers/find?q=big",
    "GET /calendar?days=7",
    "POST /notifications/campaigns",
    "GET /notifications/campaigns",
    "DELETE /notifications/campaigns/n1",
  ]);
});

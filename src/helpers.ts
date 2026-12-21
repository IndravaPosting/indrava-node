// The namespaces of the client built on the operations: codes, live, roles, servers, stats
// and waitForJob. `get` gives the client when one is called (it is built after these).
import { campaignApi } from "./campaigns.ts";
import { codesForPost, fallbackOf } from "./codes-live.ts";
import { type WaitForJobOptions, waitForJob } from "./jobs.ts";
import { closeAt, reply, sends, setValues } from "./live.ts";
import type { Api } from "./operations.ts";
import { checkRoles, ensureRole, setCodes } from "./roles-helpers.ts";
import { postStats } from "./stats.ts";

type Rest<F> = F extends (c: never, ...a: infer A) => infer R ? (...a: A) => R : never;
type Req = { request<T>(method: string, path: string, body?: unknown): Promise<T> };

export function helpers(get: () => Api & Req) {
  const camp = campaignApi(get as never);
  return {
    campaign: camp.campaign,
    calendar: camp.calendar,
    notifications: camp.notifications,
    /** The newest usable code of a server of a post (`live: true`: one a message can still show), or null. `fallbackOf` renders what a send gives when minting failed. */
    codes: {
      forPost: ((o) => codesForPost(get(), o)) as Rest<typeof codesForPost>,
      fallbackOf,
    },
    /** A sent broadcast: `setValues`, `closeAt` (idempotent), `reply`, `sends`. */
    live: {
      setValues: ((...a) => setValues(get(), ...a)) as Rest<typeof setValues>,
      closeAt: ((...a) => closeAt(get(), ...a)) as Rest<typeof closeAt>,
      reply: ((...a) => reply(get(), ...a)) as Rest<typeof reply>,
      sends: ((id) => sends(get(), id)) as Rest<typeof sends>,
    },
    roles: {
      ensure: ((...a) => ensureRole(get(), ...a)) as Rest<typeof ensureRole>,
      check: ((...a) => checkRoles(get(), ...a)) as Rest<typeof checkRoles>,
    },
    servers: {
      ...camp.servers,
      setCodes: ((...a) => setCodes(get(), ...a)) as Rest<typeof setCodes>,
    },
    stats: { post: ((id) => postStats(get(), id)) as Rest<typeof postStats> },
    /** Waits for a background job (partner check, invite lookup, webhook check, media edit) by its id. */
    waitForJob: <T>(jobId: string, o?: WaitForJobOptions) => waitForJob<T>(get(), jobId, o),
  };
}
export type Helpers = ReturnType<typeof helpers>;

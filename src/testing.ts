/**
 * For your own tests: a client that answers from handlers and never touches the network, one
 * example answer per operation, and the signatures Indrava puts on what it sends you.
 */
import type { Client } from "./index.ts";
import {
  type CallOptions,
  type Input,
  OPERATIONS,
  type OperationId,
  type Output,
} from "./operations.ts";

export { FIXTURES } from "./fixtures.ts";
export { signCodeProviderRequest, signWebhook } from "./sign.ts";

/** An answer, or a function that gives one from the call's input. */
export type Handlers = {
  [K in OperationId]?:
    | Output<K>
    | ((input: Input<K>, options?: CallOptions) => Output<K> | Promise<Output<K>>);
};
export type MockCall = { id: string; input: unknown; options?: CallOptions };
export type MockClient = Client & {
  /** Every call, in order: an operation id, or `"GET /path"` for `request`. */
  calls: MockCall[];
};

const HELPERS = [
  "upload",
  "uploadFile",
  "waitForMedia",
  "waitUntilSettled",
  "resolveChannels",
  "watchPost",
] as const;

/**
 * A client typed like `createClient`'s. `client.posts.get({ id })`, `client.call(...)`, `pages` and
 * `request` run the handler of that operation; an operation without one throws, naming it. The
 * helpers that do more than one call (`upload`, `watchPost`, ...) throw too unless `helpers` gives
 * them; `importUrl`, `waitForMedia` and `waitUntilSettled` fall back to `media.importUrl`,
 * `media.get` and `posts.get`.
 */
export function createMockClient(
  handlers: Handlers,
  helpers: Partial<Pick<Client, (typeof HELPERS)[number]>> = {},
): MockClient {
  const calls: MockCall[] = [];
  const call = async (id: string, input?: unknown, options?: CallOptions) => {
    if (!(id in OPERATIONS)) throw new TypeError(`Unknown operation: ${id}`);
    calls.push({ id, input, options });
    const handler = (handlers as Record<string, unknown>)[id];
    if (handler === undefined)
      throw new Error(
        `createMockClient: no handler for "${id}". Pass { "${id}": <answer or function> }.`,
      );
    return typeof handler === "function" ? handler(input, options) : handler;
  };
  const client: Record<string, unknown> = {
    calls,
    call,
    async *pages(id: string, input: { limit?: number } = {}) {
      // like the real client: the cursor is the id of the last item, until a page comes short
      let cursor: string | undefined;
      for (;;) {
        const page = (await call(id, { ...input, ...(cursor && { cursor }) })) as { id: string }[];
        yield* page;
        if (!page.length || input.limit === undefined || page.length < input.limit) return;
        cursor = page.at(-1)?.id;
      }
    },
    async request(method: string, path: string, body?: unknown) {
      const url = new URL(path, "http://x");
      // the operation whose path fits with the fewest `{params}`: /posts/calendar before /posts/{id}
      const hits = Object.entries(OPERATIONS)
        .filter(([, op]) => op.method === method.toUpperCase())
        .map(([id, op]) => {
          const names: string[] = [];
          const re = op.path.replace(/\{(\w+)\}/g, (_, n: string) => (names.push(n), "([^/]+)"));
          const m = new RegExp(`^${re}$`).exec(url.pathname);
          return m && { id, names, values: m.slice(1).map(decodeURIComponent) };
        })
        .filter((h) => h !== null)
        .sort((x, y) => x.names.length - y.names.length);
      const hit = hits[0];
      if (!hit) throw new Error(`createMockClient: no operation for ${method} ${path}`);
      const fromPath = Object.fromEntries(hit.names.map((n, i) => [n, hit.values[i]]));
      const fromBody = typeof body === "string" ? JSON.parse(body) : body;
      return call(hit.id, {
        ...Object.fromEntries(url.searchParams),
        ...fromPath,
        ...(fromBody as object),
      });
    },
    importUrl: (url: string, options?: object) => call("media.importUrl", { url, ...options }),
    waitForMedia: (id: string) => call("media.get", { id }),
    waitUntilSettled: (id: string) => call("posts.get", { id }),
    ...Object.fromEntries(
      HELPERS.map((name) => [
        name,
        helpers[name] ??
          (() =>
            Promise.reject(
              new Error(`createMockClient: ${name} is not mocked: pass it as the second argument.`),
            )),
      ]),
    ),
  };
  for (const id of Object.keys(OPERATIONS)) {
    const names = id.split(".");
    let node = client;
    for (const name of names.slice(0, -1)) {
      node[name] ??= {};
      node = node[name] as Record<string, unknown>;
    }
    node[names.at(-1) as string] = (input?: unknown, options?: CallOptions) =>
      call(id, input, options);
  }
  return client as unknown as MockClient;
}

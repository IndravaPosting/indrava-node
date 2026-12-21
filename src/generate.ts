/**
 * Writes `operations.ts` from the API's OpenAPI document: one entry per operation with where
 * each input field goes, and the input and output types. Run by scripts/api-docs.ts, which
 * also fails `--check` when the file is stale; never edit the output by hand.
 */
type Schema = {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  items?: Schema;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  not?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
};
type Operation = {
  operationId: string;
  tags?: string[];
  summary?: string;
  deprecated?: boolean;
  /** set by scripts/api-docs.ts: the scope the route needs, null for any valid credential or none */
  "x-scope"?: string | null;
  parameters?: { name: string; in: string; required?: boolean; schema?: Schema }[];
  requestBody?: { required?: boolean; content?: Record<string, { schema?: Schema }> };
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
};
export type OpenApi = {
  info?: { version?: string };
  /** set by scripts/api-docs.ts: the stable `data.reason.code` values */
  "x-reason-codes"?: string[];
  paths: Record<string, Record<string, Operation>>;
};

const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

/** A JSON Schema as a TypeScript type. What it cannot say becomes `unknown`, never a guess. */
export function typeOf(s: Schema | undefined): string {
  if (!s) return "unknown";
  if (s.const !== undefined) return JSON.stringify(s.const);
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(" | ") || "never";
  const any = s.anyOf ?? s.oneOf;
  if (any) {
    // `not: {}` is how the generator writes "or nothing at all"
    const parts = [...new Set(any.map((p) => (p.not ? "undefined" : typeOf(p))))];
    return parts.includes("unknown") ? "unknown" : parts.join(" | ");
  }
  if (s.allOf) return s.allOf.map((p) => `(${typeOf(p)})`).join(" & ");
  if (Array.isArray(s.type)) return s.type.map((type) => typeOf({ ...s, type })).join(" | ");
  switch (s.type) {
    case "string":
      return "string";
    case "number":
    case "integer":
      return "number";
    case "boolean":
      return "boolean";
    case "null":
      return "null";
    case "array":
      return `(${typeOf(s.items)})[]`;
    case "object": {
      const fields = Object.entries(s.properties ?? {}).map(
        ([name, p]) => `${key(name)}${s.required?.includes(name) ? "" : "?"}: ${typeOf(p)}`,
      );
      const extra = s.additionalProperties
        ? `Record<string, ${s.additionalProperties === true ? "unknown" : typeOf(s.additionalProperties)}>`
        : "";
      // named fields and extra keys of another type cannot share one index signature
      if (fields.length && extra) return `({ ${fields.join("; ")} } & ${extra})`;
      return fields.length ? `{ ${fields.join("; ")} }` : extra || "Record<string, unknown>";
    }
    default:
      return "unknown";
  }
}

type Tree = { [name: string]: Tree | string };

export function generate(doc: OpenApi): string {
  const table: string[] = [];
  const types: string[] = [];
  const pagedIds: string[] = [];
  const tree: Tree = {};
  const operations = Object.entries(doc.paths)
    .flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, op]) => ({ path, method, op })),
    )
    // public pages sit at the API root, outside /api/v1: not for the client
    .filter(({ op }) => !op.tags?.includes("Public pages"))
    .sort((a, b) => a.op.operationId.localeCompare(b.op.operationId));
  for (const { path, method, op } of operations) {
    const id = op.operationId;
    const parameters = op.parameters ?? [];
    const query = parameters.filter((p) => p.in === "query").map((p) => p.name);
    // lists page by `cursor` (the id of the last item) or by `offset`
    const paged =
      method === "get" && query.includes("cursor")
        ? "cursor"
        : method === "get" && query.includes("offset")
          ? "offset"
          : "";
    if (paged) pagedIds.push(JSON.stringify(id));
    table.push(
      `  ${JSON.stringify(id)}: { method: ${JSON.stringify(method.toUpperCase())}, path: ${JSON.stringify(path)}, scope: ${JSON.stringify(op["x-scope"] ?? null)}, query: ${JSON.stringify(query)}, summary: ${JSON.stringify(op.summary ?? "")}${paged ? `, paged: ${JSON.stringify(paged)}` : ""}${op.deprecated ? ", deprecated: true" : ""} },`,
    );
    const body = op.requestBody?.content?.["application/json"]?.schema;
    const fields = parameters.map(
      (p) => `${key(p.name)}${p.required ? "" : "?"}: ${typeOf(p.schema)}`,
    );
    const input = [fields.length ? `{ ${fields.join("; ")} }` : "", body ? typeOf(body) : ""]
      .filter(Boolean)
      .map((t) => `(${t})`)
      .join(" & ");
    // optional when nothing in it is required
    const optional = !parameters.some((p) => p.required) && !op.requestBody?.required;
    const output = typeOf(op.responses?.["200"]?.content?.["application/json"]?.schema);
    types.push(
      `  /** ${(op.summary ?? id).replaceAll("*/", "")}${op.deprecated ? "\n   * @deprecated see the API reference for its replacement" : ""} */\n  ${JSON.stringify(id)}: { input: ${input || "undefined"}${input && optional ? " | undefined" : ""}; output: ${output} };`,
    );
    let node = tree;
    const names = id.split(".");
    for (const name of names.slice(0, -1)) {
      node[name] ??= {};
      node = node[name] as Tree;
    }
    node[names.at(-1) as string] = id;
  }
  const print = (node: Tree, indent: string): string =>
    `{\n${Object.entries(node)
      .map(
        ([name, value]) =>
          `${indent}  ${key(name)}: ${typeof value === "string" ? `Call<${JSON.stringify(value)}>` : print(value, `${indent}  `)};`,
      )
      .join("\n")}\n${indent}}`;
  return `// Generated by scripts/api-docs.ts from the API's OpenAPI document. Do not edit by hand.
// biome-ignore-all format: generated
// biome-ignore-all lint: generated

/** The OpenAPI document's version: the API's, not the package's. */
export const API_VERSION = ${JSON.stringify(String(doc.info?.version ?? ""))};

/** Where each operation lives, the scope it needs (null: any valid credential, or none), and which of its input fields travel in the query string. */
export const OPERATIONS = {
${table.join("\n")}
} as const;

/** \`a[]=1&b[c]=2\`: the bracket form the API reads arrays and objects from in a query string. */
function query(params: URLSearchParams, name: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (value instanceof Date) params.append(name, value.toISOString());
  else if (Array.isArray(value)) for (const item of value) query(params, \`\${name}[]\`, item);
  else if (typeof value === "object")
    for (const [k, v] of Object.entries(value)) query(params, \`\${name}[\${k}]\`, v);
  else params.append(name, String(value));
}

/** The HTTP request of an operation: method, path under \`/api/v1\` with its query, and JSON body. */
export function buildRequest(
  id: OperationId,
  input: Record<string, unknown> = {},
): { method: string; path: string; body?: string } {
  const op = OPERATIONS[id];
  if (!op) throw new TypeError(\`Unknown operation: \${id}\`);
  const rest = { ...input };
  const path = op.path.replace(/\\{(\\w+)\\}/g, (_, name: string) => {
    const value = rest[name];
    if (value === undefined || value === null || value === "")
      throw new TypeError(\`\${id} needs \${name}\`);
    delete rest[name];
    return encodeURIComponent(String(value));
  });
  const params = new URLSearchParams();
  const body: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(rest)) {
    if ((op.query as readonly string[]).includes(name)) query(params, name, value);
    else if (value !== undefined) body[name] = value;
  }
  const search = params.size ? \`?\${params}\` : "";
  return {
    method: op.method,
    path: \`\${path}\${search}\`,
    ...(op.method !== "GET" && Object.keys(body).length && { body: JSON.stringify(body) }),
  };
}

export type Operations = {
${types.join("\n")}
};

export type OperationId = keyof Operations;
export type Input<K extends OperationId> = Operations[K]["input"];
export type Output<K extends OperationId> = Operations[K]["output"];
/** The \`data.reason.code\` values the API gives, a stable code per refusal. */
export type ReasonCode = ${(doc["x-reason-codes"] ?? []).map((c) => JSON.stringify(c)).join(" | ") || "string"};
/** Lists that page: by \`cursor\` or by \`limit\` and \`offset\`. */
export type PagedId = ${pagedIds.join(" | ") || "never"};
export type CallOptions = {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Sent as \`Idempotency-Key\`; makes a write safe to retry. Honoured by posts.save and members.invite. */
  idempotencyKey?: string;
  /** Anything (a trace id, a feature name): handed back to \`onRequest\`, \`onResponse\` and \`onRetry\` for this call. */
  context?: unknown;
  /** Milliseconds before the call fails with code TIMEOUT. */
  timeout?: number;
  /** Overrides the client's retry policy for this call; false turns it off. */
  retry?: { on?: ("429" | "5xx" | "network")[]; max?: number; backoff?: number } | false;
};
export type Call<K extends OperationId> = undefined extends Input<K>
  ? (input?: Input<K>, options?: CallOptions) => Promise<Output<K>>
  : (input: Input<K>, options?: CallOptions) => Promise<Output<K>>;

/** The operations as methods: \`client.posts.list({ limit: 20 })\`. */
export type Api = ${print(tree, "")};
`;
}

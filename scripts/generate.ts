/**
 * Builds `src/operations.ts` from the API's OpenAPI document: one entry per operation with where
 * each input field goes, and the input and output types. Run `npm run generate`; never edit the
 * output by hand.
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
  description?: string;
};
type Operation = {
  operationId: string;
  summary?: string;
  parameters?: { name: string; in: string; required?: boolean; schema?: Schema }[];
  requestBody?: { required?: boolean; content?: Record<string, { schema?: Schema }> };
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
};
export type OpenApi = {
  paths: Record<string, Record<string, Operation>>;
  webhooks?: Record<string, unknown>;
  components?: { schemas?: Record<string, Schema> };
};

/** `x_credits.low` -> `XCreditsLow`, the name the spec gives its schemas. */
const pascal = (type: string) =>
  type
    .split(/[._]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

/** One payload type and one envelope per webhook event, and their union. */
function webhookTypes(doc: OpenApi): string {
  const types = Object.keys(doc.webhooks ?? {}).sort();
  if (!types.length) return "";
  const schemas = doc.components?.schemas ?? {};
  const each = types.map((type) => {
    const name = pascal(type);
    const about = (schemas[`${name}Event`]?.description ?? type).replaceAll("*/", "");
    return `/** ${about} */\nexport type ${name}Data = ${typeOf(schemas[`${name}Data`])};\n/** ${about} */\nexport type ${name}Event = WebhookEnvelope<${JSON.stringify(type)}, ${name}Data>;`;
  });
  return `
/** Every event type a webhook can deliver. */
export const WEBHOOK_EVENT_TYPES = ${JSON.stringify(types)} as const;
export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

/** What every webhook delivers: \`data\` is the event's own payload. */
export type WebhookEnvelope<T extends WebhookEventType, D> = {
  id: string;
  type: T;
  /** ISO 8601 */
  timestamp: string;
  organization_id: string;
  data: D;
};

${each.join("\n")}

/** Any webhook event; narrow it with \`switch (event.type)\`. */
export type WebhookEvent =
${types.map((t) => `  | ${pascal(t)}Event`).join("\n")};
`;
}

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
  const tree: Tree = {};
  const operations = Object.entries(doc.paths)
    .flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, op]) => ({ path, method, op })),
    )
    .sort((a, b) => a.op.operationId.localeCompare(b.op.operationId));
  for (const { path, method, op } of operations) {
    const id = op.operationId;
    const parameters = op.parameters ?? [];
    const query = parameters.filter((p) => p.in === "query").map((p) => p.name);
    table.push(
      `  ${JSON.stringify(id)}: { method: ${JSON.stringify(method.toUpperCase())}, path: ${JSON.stringify(path)}, query: ${JSON.stringify(query)}, summary: ${JSON.stringify(op.summary ?? "")} },`,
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
      `  /** ${(op.summary ?? id).replaceAll("*/", "")} */\n  ${JSON.stringify(id)}: { input: ${input || "undefined"}${input && optional ? " | undefined" : ""}; output: ${output} };`,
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
  return `// Generated from openapi.json by scripts/regenerate.ts (npm run generate). Do not edit by hand.

/** Where each operation lives, and which of its input fields travel in the query string. */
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
export type CallOptions = { signal?: AbortSignal; headers?: Record<string, string> };
export type Call<K extends OperationId> = undefined extends Input<K>
  ? (input?: Input<K>, options?: CallOptions) => Promise<Output<K>>
  : (input: Input<K>, options?: CallOptions) => Promise<Output<K>>;

/** The operations as methods: \`client.posts.list({ limit: 20 })\`. */
export type Api = ${print(tree, "")};
${webhookTypes(doc)}`;
}

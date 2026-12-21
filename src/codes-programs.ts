// Saved code programs and the provider test, with the lines the CLI prints.
import type { CodesAnswer } from "./codes.ts";
import { InputError } from "./errors.ts";
import type { Api } from "./operations.ts";

/** The saved programs, a name and its provider to a line. */
export async function listPrograms(client: Api): Promise<CodesAnswer> {
  const rows = await client.broadcasts.codes.programs();
  return {
    data: rows,
    lines: rows.length
      ? rows.map((r) => `${r.name}\t${(r.program as { provider?: string }).provider ?? ""}`)
      : ["No saved code programs"],
  };
}

export async function getProgram(client: Api, name: string): Promise<CodesAnswer> {
  const r = await client.broadcasts.codes.programGet({ name });
  return { data: r, lines: [JSON.stringify(r.program, null, 2)] };
}

/** Saves a parsed program (YAML or JSON read by the caller); a whole broadcast file is welcome: its `codes` key is the program. `label` names the file in the error. */
export async function saveProgram(
  client: Api,
  name: string,
  body: unknown,
  label = "the program",
): Promise<CodesAnswer> {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new InputError(`${label} must hold one codes object`);
  const codes = (body as { codes?: unknown }).codes ?? body;
  const r = await client.broadcasts.codes.programSet({ ...(codes as object), name });
  return { data: r, lines: [`Saved ${name}`] };
}

export async function deleteProgram(client: Api, name: string): Promise<CodesAnswer> {
  await client.broadcasts.codes.programDelete({ name });
  return { data: { ok: true }, lines: [`Deleted ${name}`] };
}

type Step = { body?: unknown; answer?: unknown; error?: { code: string; message: string } };
const show = (label: string, s: Step) => [
  `${label}\t${s.error ? `FAILED ${s.error.code}: ${s.error.message}` : "ok"}`,
  ...(s.body ? [`  body\t${JSON.stringify(s.body)}`] : []),
  ...(s.answer ? [`  answer\t${JSON.stringify(s.answer)}`] : []),
];

/** Sends a code provider the exact mint a file's send would (a test code; nothing is stored). `code` is 1 when it failed. */
export async function providerTest(
  client: Api,
  input: {
    provider?: string;
    codes: Record<string, unknown>;
    groupId?: string;
    fileName: string;
    serverKey?: string;
  },
): Promise<CodesAnswer> {
  const r = await client.broadcasts.codes.providerTest(input);
  return {
    data: r,
    lines: [
      `server\t${r.serverKey ?? "(run)"}\t(a test code; nothing is stored)`,
      ...show("mint", r.mint),
      ...(r.deactivate ? show("deactivate", r.deactivate) : []),
    ],
    ...(r.mint.error || r.deactivate?.error ? { code: 1 } : {}),
  };
}

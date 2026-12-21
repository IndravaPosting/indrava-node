import {
  emptyValues,
  type FileHost,
  loadBroadcastFile,
  unknownVariables,
} from "./broadcast-file.ts";
import { fileTime, renderPattern } from "./pattern.ts";
import { themeProblems, themeVariableProblems } from "./themes.ts";

export type FileProblem = { message: string; level: "error" | "warn"; where?: string };

const NAME = "<file>";
// No disk: the file is given as a value, so a path another file would be read from is a problem.
const host: FileHost = {
  read: (p) => {
    throw new Error(`${p} cannot be read here`);
  },
  parse: (t) => JSON.parse(t),
  stringify: (v) => JSON.stringify(v),
  resolve: (...p) => p[p.length - 1] ?? "",
  dirname: () => "/",
  isAbsolute: (p) => p.startsWith("/"),
  extname: (p) => /\.[^./\\]+$/.exec(p)?.[0] ?? "",
  home: "/",
};

/**
 * Everything wrong with a broadcast file that can be told without the API: its shape, parts,
 * edits and replies, variables nothing fills, and the code pattern and window of `codes`.
 * Sync and offline; `error` would stop a send, `warn` would not. `vars` are the --var values.
 */
export function validateBroadcastFile(
  file: unknown,
  vars: Record<string, string> = {},
): FileProblem[] {
  let m: ReturnType<typeof loadBroadcastFile>;
  try {
    m = loadBroadcastFile({ ...host, read: () => JSON.stringify(file) }, NAME, vars);
  } catch (e) {
    return [{ message: (e as Error).message.replaceAll(`${NAME}: `, ""), level: "error" }];
  }
  const out: FileProblem[] = [
    ...emptyValues(m),
    ...unknownVariables(m),
    ...themeVariableProblems(m),
  ].map((message) => ({
    message,
    level: "warn",
  }));
  out.push(...themeProblems(m, m.themes).map((message) => ({ message, level: "error" as const })));
  const c = m.codes;
  if (!c) return out;
  const bad = (where: string, e: unknown) =>
    out.push({ where, message: e instanceof Error ? e.message : String(e), level: "error" });
  if (!c.discount?.type || c.discount.value === undefined)
    out.push({
      where: "codes",
      message: "codes needs a discount: a type and a value",
      level: "error",
    });
  if (!c.provider && !c.program)
    out.push({
      where: "codes",
      message: "codes needs a provider (or a saved program that names one)",
      level: "error",
    });
  if (c.codePattern) {
    try {
      renderPattern(c.codePattern, {
        at: new Date(),
        timezone: c.timezone ?? "UTC",
        server: { key: "server", code: "SERVER" },
        partner: { key: "partner", name: "Partner" },
        group: { name: m.group },
      });
    } catch (e) {
      bad("codes.codePattern", e);
    }
  }
  for (const k of ["startsAt", "endsAt", "expiresAt"] as const) {
    const expr = c.window?.[k];
    if (!expr) continue;
    try {
      fileTime(expr, new Date(), c.timezone ?? "UTC");
    } catch (e) {
      bad(`codes.window.${k}`, e);
    }
  }
  return out;
}

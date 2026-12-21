// A broadcast file made ready for the API: loaded, its group found, its local files uploaded.
import { type Caller, op } from "./broadcast-call.ts";
import { type FileHost, loadBroadcastFile, localFiles } from "./broadcast-file.ts";
import type { Manifest } from "./broadcast-types.ts";
import type { Files } from "./broadcast-wire.ts";
import { InputError } from "./errors.ts";

export type Group = { id: string; name: string; channelId: string | null; test: boolean };

/** A `FileHost` that can also check for and upload the files a broadcast names. */
export type BroadcastHost = FileHost & {
  /** Whether a local file exists and is a file. */
  isFile(path: string): boolean;
  /** Adds a local file to the media library (resumable, cached: as the caller likes); its media id. */
  upload(path: string): Promise<string>;
};

/** A file loaded and checked against the account: what every send, edit and check starts from. */
export type PreparedBroadcast = {
  m: Manifest;
  files: Files;
  group: Group & { channelId: string };
  to: { channelId: string; clientId?: string; test: boolean };
};

/** The group the file names; with `test` the test group, which can reach test partners only. */
export function groupFor(
  m: Manifest,
  groups: Group[],
  test: boolean,
): Group & { channelId: string } {
  const named = (name: string) => {
    const found = groups.filter(
      (g) => g.id === name || g.name.toLowerCase() === name.toLowerCase(),
    );
    if (found.length !== 1)
      throw new InputError(
        found.length
          ? `Several groups are named ${name}: use the id`
          : `No group named ${name} (groups: ${groups.map((g) => g.name).join(", ")})`,
      );
    return found[0] as Group;
  };
  let g: Group;
  if (!test) g = named(m.group);
  else if (m.testGroup) g = named(m.testGroup);
  else {
    const tests = groups.filter((x) => x.test);
    if (tests.length !== 1)
      throw new InputError(
        tests.length
          ? `Several test groups (${tests.map((x) => x.name).join(", ")}): name one as testGroup in the file`
          : "No test group: make a group with test on, or name one as testGroup in the file",
      );
    g = tests[0] as Group;
  }
  if (test && !g.test)
    throw new InputError(
      `${g.name} is not marked as a test group, so a test could reach real partners: run "indrava broadcasts groups patch ${g.id} --test true" first`,
    );
  if (!g.channelId) throw new InputError(`${g.name} has no channel to send through`);
  return g as Group & { channelId: string };
}

async function uploaded(client: Caller, host: BroadcastHost, m: Manifest): Promise<Files> {
  const { media, pictures } = localFiles(host, m);
  const gone = [...media, ...pictures].filter((f) => !host.isFile(f));
  if (gone.length) throw new InputError(`Missing files:\n${gone.map((f) => `  ${f}`).join("\n")}`);
  const out: Files = { media: {}, pictures: {} };
  // one after the other: the CLI's upload cache is one file
  for (const f of media) out.media[f] = await host.upload(f);
  for (const f of pictures) {
    const id = await host.upload(f);
    const { publicUrl } = await op<{ publicUrl?: string }>(client, "media.get", { id });
    if (!publicUrl) throw new InputError(`${f}: this API gives no lasting address for a picture`);
    out.pictures[f] = publicUrl;
  }
  return out;
}

/** `--client Crossly`: the id of the client by that name (any case). */
async function clientByName(client: Caller, name: string): Promise<string> {
  const list = await op<{ id: string; name: string }[]>(client, "clients.list");
  const found = list.filter((c) => c.name.toLowerCase() === name.toLowerCase());
  if (found.length !== 1)
    throw new InputError(
      found.length ? `Several clients are named ${name}` : `No client named ${name}`,
    );
  return (found[0] as { id: string }).id;
}

/** Loads the file, finds its group (`test`: the test group) and uploads the files it names. */
export async function prepareBroadcast(
  client: Caller,
  host: BroadcastHost,
  file: string,
  options: { test?: boolean; vars?: Record<string, string> } = {},
): Promise<PreparedBroadcast> {
  const test = options.test === true;
  const m = loadBroadcastFile(host, file, options.vars);
  const group = groupFor(m, await op<Group[]>(client, "broadcasts.groups.list"), test);
  const [files, clientId] = await Promise.all([
    uploaded(client, host, m),
    m.client ? clientByName(client, m.client) : undefined,
  ]);
  return {
    m,
    files,
    group,
    to: { channelId: group.channelId, test, ...(clientId && { clientId }) },
  };
}

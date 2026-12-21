// `client.broadcastFile`: with a `fileHost` a file is a path; without one (a browser, a server)
// it is an already-parsed object, kept in memory under a made-up name while the call runs.

import type { Caller } from "./broadcast-call.ts";
import { broadcastFile } from "./broadcast-client.ts";
import type { FileHost } from "./broadcast-file.ts";
import type { BroadcastHost } from "./broadcast-prepare.ts";
import type { BroadcastFile } from "./broadcast-types.ts";
import { InputError } from "./errors.ts";

export type FileHostOptions = FileHost & Pick<BroadcastHost, "isFile" | "upload">;
type Widen<F> = F extends (file: string, ...rest: infer R) => infer O
  ? (file: string | BroadcastFile, ...rest: R) => O
  : F;
export type BroadcastFileApi = {
  [K in keyof ReturnType<typeof broadcastFile>]: K extends
    | "plan"
    | "preview"
    | "send"
    | "diff"
    | "apply"
    | "edit"
    | "reply"
    ? Widen<ReturnType<typeof broadcastFile>[K]>
    : ReturnType<typeof broadcastFile>[K];
};

const none = (what: string) => () => {
  throw new InputError(
    `${what} needs a fileHost: pass one to createClient, or give the file as an object`,
  );
};

export function broadcastFiles(client: Caller, fileHost?: FileHostOptions): BroadcastFileApi {
  // shortcut: objects given inline stay in memory until the client is dropped, fine for a file's size
  const held = new Map<string, string>();
  let n = 0;
  const base: FileHostOptions = fileHost ?? {
    read: none("Reading a file"),
    parse: (text) => JSON.parse(text),
    stringify: (value) => JSON.stringify(value, null, 2),
    resolve: (...parts) => parts.join("/"),
    dirname: () => ".",
    isAbsolute: () => false,
    extname: (p) => p.slice(p.lastIndexOf(".")),
    home: "",
    isFile: () => false,
    upload: none("Uploading a local file"),
  };
  const host: BroadcastHost = {
    ...base,
    read: (p) => held.get(p) ?? base.read(p),
    resolve: (...parts) =>
      parts.length === 1 && held.has(parts[0] as string)
        ? (parts[0] as string)
        : base.resolve(...parts),
    parse: (text) => (fileHost ? base.parse(text) : JSON.parse(text)),
  };
  const api = broadcastFile(client, host);
  const take = (file: string | BroadcastFile) => {
    if (typeof file === "string") return file;
    const key = `inline-${++n}.json`;
    held.set(key, JSON.stringify(file));
    return key;
  };
  const wrap = <F extends (file: string, ...rest: never[]) => unknown>(f: F) =>
    ((file: string | BroadcastFile, ...rest: never[]) => f(take(file), ...rest)) as never;
  return {
    ...api,
    plan: wrap(api.plan),
    preview: wrap(api.preview),
    send: wrap(api.send),
    diff: wrap(api.diff),
    apply: wrap(api.apply),
    edit: wrap(api.edit),
    reply: wrap(api.reply),
  };
}

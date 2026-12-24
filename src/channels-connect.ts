// Connecting a channel: a one-provider invite link, an OAuth sign-in URL, or typed credential
// fields. `planConnect` checks the input against the provider's fields and names the one call to
// make; `connectChannel` makes it. Opening a browser is left to the caller.
import { InputError } from "./errors.ts";
import type { Api, Input, Output } from "./operations.ts";

export type ConnectOptions = {
  provider: string;
  /** an invite link for someone else to connect their account (no provider lookup) */
  invite?: boolean;
  /** the client the channel belongs to: an id (the invite's) */
  clientId?: string;
  /** invite lifetime in seconds */
  expiresIn?: number;
  /** with invite: the channel set the connected channel joins (an id) */
  addToSetId?: string;
  /** with invite: the channel whose post template the connected channel starts with (an id) */
  templateFromChannelId?: string;
  /** the provider's fields: credentials, or the app's keys for an OAuth sign-in */
  fields?: Record<string, string>;
};

export type ConnectPlan =
  | {
      kind: "invite";
      operation: "connections.inviteLink.create";
      input: Input<"connections.inviteLink.create">;
    }
  | { kind: "fields"; operation: "channels.connect"; input: Input<"channels.connect"> }
  | { kind: "oauth"; operation: "connections.start"; input: Input<"connections.start"> };

export type ConnectResult =
  | { kind: "invite"; data: Output<"connections.inviteLink.create"> }
  | { kind: "fields"; data: Output<"channels.connect"> }
  | { kind: "oauth"; data: Output<"connections.start"> };

/** The call that connects `provider`; throws an InputError naming the missing fields or the known providers. */
export async function planConnect(client: Api, o: ConnectOptions): Promise<ConnectPlan> {
  if (o.invite)
    return {
      kind: "invite",
      operation: "connections.inviteLink.create",
      input: {
        provider: o.provider,
        ...(o.clientId && { clientId: o.clientId }),
        ...(o.expiresIn && { expiresIn: o.expiresIn }),
        ...(o.addToSetId && { addToSetId: o.addToSetId }),
        ...(o.templateFromChannelId && { templateFromChannelId: o.templateFromChannelId }),
      },
    };
  const fields = o.fields ?? {};
  const providers = await client.channels.providers();
  const p = providers.find((x) => x.id === o.provider);
  if (!p)
    throw new InputError(
      `Unknown provider "${o.provider}"; one of: ${providers.map((x) => x.id).join(", ")}`,
    );
  const wanted = (p.connect === "oauth" ? p.oauthFields : p.connectFields) ?? [];
  if (wanted.some((f) => !f.optional && !(f.key in fields)))
    throw new InputError(
      [
        `${p.id} needs these fields (--field key=value):`,
        ...wanted.map((f) => `  ${f.key}\t${f.label}${f.optional ? " (optional)" : ""}`),
      ].join("\n"),
    );
  return p.connect === "fields"
    ? {
        kind: "fields",
        operation: "channels.connect",
        input: { provider: p.id, credentials: fields },
      }
    : { kind: "oauth", operation: "connections.start", input: { provider: p.id, fields } };
}

/** Makes the call of a plan. */
export async function connectChannel(client: Api, plan: ConnectPlan): Promise<ConnectResult> {
  switch (plan.kind) {
    case "invite":
      return { kind: "invite", data: await client.connections.inviteLink.create(plan.input) };
    case "fields":
      return { kind: "fields", data: await client.channels.connect(plan.input) };
    case "oauth":
      return { kind: "oauth", data: await client.connections.start(plan.input) };
  }
}

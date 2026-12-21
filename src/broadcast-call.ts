/** What the broadcast functions need of a client: `createClient(...)` fits. */
export type Caller = {
  // biome-ignore lint/suspicious/noExplicitAny: a Client's call is typed per operation; these functions name operations as text
  call(id: any, input?: any, options?: any): Promise<any>;
};

/** One operation, its answer typed by the caller. */
export const op = <T>(client: Caller, id: string, input?: Record<string, unknown>): Promise<T> =>
  client.call(id, input) as Promise<T>;

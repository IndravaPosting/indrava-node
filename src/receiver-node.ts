// A plain node:http handler. Reads the raw body itself, or takes one already read as a Buffer
// (`req.rawBody`, or `req.body` behind `express.raw()`). Types are structural: no framework imported.
import { createReceiver, type ReceiverOptions } from "./receiver.ts";

type Req = AsyncIterable<Uint8Array> & {
  headers: Record<string, string | string[] | undefined>;
  rawBody?: string | Uint8Array;
  body?: unknown;
};
type Res = {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(body?: string): unknown;
};

export function toNodeHandler(options: ReceiverOptions) {
  const receive = createReceiver(options);
  return async (req: Req, res: Res) => {
    let raw =
      req.rawBody ??
      (req.body instanceof Uint8Array || typeof req.body === "string" ? req.body : undefined);
    if (raw === undefined) {
      if (req.body !== undefined) {
        res.statusCode = 500;
        return res.end(
          "A JSON body parser ran before this route: mount it before it, or use express.raw()",
        );
      }
      const parts: Uint8Array[] = [];
      for await (const part of req) parts.push(part);
      raw = Buffer.concat(parts);
    }
    const out = await receive(raw, req.headers);
    res.statusCode = out.status;
    for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
    res.end(out.body);
  };
}

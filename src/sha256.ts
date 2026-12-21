// Synchronous SHA-256: web crypto is async only and node:crypto is not in browsers.
const prime = (i: number) => {
  let n = 2;
  for (let c = 0; c <= i; n++)
    if (Array.from({ length: n - 2 }, (_, d) => d + 2).every((d) => n % d)) c++;
  return n - 1;
};
const K = Uint32Array.from({ length: 64 }, (_, i) =>
  Math.floor((Math.cbrt(prime(i)) % 1) * 2 ** 32),
);
const H0 = Uint32Array.from({ length: 8 }, (_, i) =>
  Math.floor((Math.sqrt(prime(i)) % 1) * 2 ** 32),
);
const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** The 32 bytes of the SHA-256 of a UTF-8 string or of bytes. */
export function sha256(input: string | Uint8Array): Uint8Array {
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const total = (((data.length + 9 + 63) >> 6) << 6) as number;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(total - 8, Math.floor((data.length * 8) / 2 ** 32));
  view.setUint32(total - 4, (data.length * 8) >>> 0);
  const h = Uint32Array.from(H0);
  const w = new Uint32Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15] as number;
      const b = w[i - 2] as number;
      w[i] =
        ((w[i - 16] as number) +
          (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) +
          (w[i - 7] as number) +
          (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) >>>
        0;
    }
    let [a, b, c, d, e, f, g, hh] = h as unknown as number[] as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < 64; i++) {
      const t1 =
        (hh +
          (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) +
          ((e & f) ^ (~e & g)) +
          (K[i] as number) +
          (w[i] as number)) >>>
        0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => {
      h[i] = ((h[i] as number) + v) >>> 0;
    });
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  h.forEach((v, i) => {
    ov.setUint32(i * 4, v);
  });
  return out;
}

/** HMAC-SHA256, synchronous. */
export function hmacSha256(key: string, message: string): Uint8Array {
  const raw = new TextEncoder().encode(key);
  const k: Uint8Array = raw.length > 64 ? sha256(raw) : raw;
  const pad = (x: number) => Uint8Array.from({ length: 64 }, (_, i) => (k[i] ?? 0) ^ x);
  const m = new TextEncoder().encode(message);
  const inner = new Uint8Array(64 + m.length);
  inner.set(pad(0x36));
  inner.set(m, 64);
  const outer = new Uint8Array(96);
  outer.set(pad(0x5c));
  outer.set(sha256(inner), 64);
  return sha256(outer);
}
export const hex = (b: Uint8Array) =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

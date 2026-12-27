/** The prepared body: points, joints, swelling and six heads, made once by tools/body.mjs so that no phone has to work them out. */
export interface PartInfo { key: string; deep: boolean; /** First point and how many, first corner and how many. */ v: number; vn: number; i: number; in: number; lo: [number, number, number]; hi: [number, number, number] }
export interface HeadPart { key: string; /** Its own color, light and dark theme. */ tint: [string, string]; v: number; vn: number; i: number; in: number }
export interface BodyHead { parts: HeadPart[]; v: number; vn: number; i: number; in: number; top: number; mid: number; depth: number; brow: number; ring: number[] }
export interface BodyData { at: [number, number, number]; h: number; v: number; i: number; vBody: number; iBody: number; parts: PartInfo[]; heads: BodyHead[]; organs: OrganInfo[]; opos: Int16Array; onor: Int16Array; oidx: Uint16Array; pos: Int16Array; nor: Int16Array; puff: Uint16Array; paint: Uint16Array; idx: Uint16Array; bone: Uint8Array; pull: Uint8Array }
export interface OrganInfo { name: string; v: number; vn: number; i: number; in: number }
/** Organs are stored at half size, because a windpipe is longer than 1. */
export const ORGAN = 2;
/** Metres in one full step of `puff`. */
export const PUFF = 0.03;
export function readBody(buf: ArrayBuffer): BodyData {
  const n = new DataView(buf).getUint32(0, true), bytes = new Uint8Array(buf, 4, n); let txt = ''; for (let i = 0; i < n; i += 4096) txt += String.fromCharCode(...bytes.subarray(i, Math.min(n, i + 4096)));
  const h = JSON.parse(txt); let at = Math.ceil((4 + n) / 4) * 4; const two = (k: number) => { const s = at; at += k * 2; return s; }, one = (k: number) => { const s = at; at += k; return s; };
  return { ...h, pos: new Int16Array(buf, two(h.v * 3), h.v * 3), nor: new Int16Array(buf, two(h.v * 3), h.v * 3), puff: new Uint16Array(buf, two(h.vBody), h.vBody), paint: new Uint16Array(buf, two((h.v - h.vBody) * 3), (h.v - h.vBody) * 3), idx: new Uint16Array(buf, two(h.i), h.i), opos: new Int16Array(buf, two(h.ov * 3), h.ov * 3), onor: new Int16Array(buf, two(h.ov * 3), h.ov * 3), oidx: new Uint16Array(buf, two(h.oi), h.oi), bone: new Uint8Array(buf, one(h.v * 4), h.v * 4), pull: new Uint8Array(buf, one(h.v * 4), h.v * 4) };
}
/** The body with one of the heads on it, as one piece. Corner numbers count from the first point. */
export interface Whole { data: BodyData; head: BodyHead; parts: (PartInfo | HeadPart)[]; count: number; pos: Int16Array; nor: Int16Array; bone: Uint8Array; pull: Uint8Array; idx: Uint32Array | Uint16Array }
export function withHead(d: BodyData, tier: number): Whole {
  const head = d.heads[Math.min(d.heads.length - 1, Math.max(0, Math.round(tier) || 0))], count = d.vBody + head.vn, shift = head.v - d.vBody, turn = head.i - d.iBody;
  const join = <T extends Int16Array | Uint8Array>(a: T, k: number): T => { const o = new (a.constructor as new (n: number) => T)(count * k); o.set(a.subarray(0, d.vBody * k)); o.set(a.subarray(head.v * k, (head.v + head.vn) * k), d.vBody * k); return o; };
  const parts = [...d.parts, ...head.parts.map(p => ({ ...p, v: p.v - shift, i: p.i - turn }))], idx = new (count > 65535 ? Uint32Array : Uint16Array)(d.iBody + head.in);
  for (const p of parts) { const from = p.i >= d.iBody ? p.i + turn : p.i; for (let k = 0; k < p.in; k++) idx[p.i + k] = d.idx[from + k] + p.v; }
  return { data: d, head, parts, count, pos: join(d.pos, 3), nor: join(d.nor, 3), bone: join(d.bone, 4), pull: join(d.pull, 4), idx };
}

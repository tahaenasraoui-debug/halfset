/** Turns the source model into the one file the app loads. Everything a phone would otherwise work out at every start is worked out here once:
 *  fewer triangles, which bones pull each point, how far it swells, and the six animal heads. Run through tools/body.mjs. */
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'meshoptimizer';
import { ORGAN, type BodyHead, type HeadPart, type PartInfo } from '../../src/ui/bodyFile';
import { belly, SWELL } from './belly';
import { parseGlb } from './glb';
import { animalHead, LOOKS } from './headShape';
import { halfBrain, lowBrain, lung, stomach, windpipe } from './organs';
import { weigh } from './weigh';

interface Raw { key: string; pos: number[]; nor: number[]; col: number[] | null; idx: number[]; at: THREE.Vector3; geo: THREE.BufferGeometry }
export async function make(glb: ArrayBuffer, keep: number, error: number): Promise<{ bytes: Uint8Array; note: string }> {
  await M.ready; const parts = parseGlb(glb), inner = new THREE.Group(), root = new THREE.Group(); let before = 0;
  const meshes = parts.map(p => { const m = new THREE.Mesh(p.geo); p.matrix.decompose(m.position, m.quaternion, m.scale); if (p.key === 'rectus_abdominis') m.position.z += 0.014; /* sits behind the oblique sheath otherwise */ m.userData = { key: p.key, deep: p.deep }; inner.add(m); return m; });
  const box = new THREE.Box3().setFromObject(inner), at = box.getCenter(new THREE.Vector3()).negate(); inner.position.copy(at); root.add(inner); root.updateMatrixWorld(true);
  const heads = LOOKS.map((_, t) => { const own = meshes.map(m => m.geometry), h = animalHead(meshes, t); if (t < LOOKS.length - 1) meshes.forEach((m, i) => { m.geometry = own[i]; }); return h; }); // the cut in the body is the same for every head
  const v = new THREE.Vector3(), all: { pos: number[]; nor: number[]; bone: number[]; pull: number[]; puff: number[]; idx: number[] }[] = [], info: PartInfo[] = [];
  /** Takes the points still in use, in the space of the whole body. */
  const take = (geo: THREE.BufferGeometry, key: string, mw: THREE.Matrix4, share: number, err: number, swell: number, scale: number, col: Float32Array | null) => {
    const a = geo.attributes, n3 = new THREE.Matrix3().getNormalMatrix(mw); let ix = Uint32Array.from(geo.index?.array ?? Array.from({ length: a.position.count }, (_, i) => i)); before += ix.length / 3; if (!a.bone) weigh(geo, key);
    if (share < 1 && ix.length > 90) ix = M.simplifyWithAttributes(ix, Float32Array.from(a.position.array), 3, Float32Array.from(a.normal.array), 3, [0.4, 0.4, 0.4], null, Math.floor((ix.length * share) / 3) * 3, err)[0] as Uint32Array<ArrayBuffer>;
    const k = swell ? belly(a.position.array as Float32Array) : null, to = new Map<number, number>(), o = { pos: [] as number[], nor: [] as number[], bone: [] as number[], pull: [] as number[], puff: [] as number[], idx: [] as number[] }, paint: number[] = [];
    for (const i of ix) { let j = to.get(i); if (j === undefined) { j = to.size; to.set(i, j); v.fromBufferAttribute(a.position as THREE.BufferAttribute, i).applyMatrix4(mw); o.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal as THREE.BufferAttribute, i).applyMatrix3(n3).normalize(); o.nor.push(v.x, v.y, v.z); for (let q = 0; q < 4; q++) { o.bone.push(a.bone.getComponent(i, q)); o.pull.push(a.pull.getComponent(i, q)); } o.puff.push(k ? k[i] * swell * scale : 0); if (col) paint.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); } o.idx.push(j); }
    return { o, paint };
  };
  let V = 0, I = 0; const add = (o: (typeof all)[0]) => { const p = { v: V, vn: o.pos.length / 3, i: I, in: o.idx.length }; V += p.vn; I += p.in; all.push(o); return p; };
  const edge = (o: (typeof all)[0]) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; o.pos.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); }); return { lo, hi } as { lo: [number, number, number]; hi: [number, number, number] }; };
  for (const m of meshes) { const { key, deep } = m.userData as { key: string; deep: boolean }, swell = SWELL.find(([x]) => x.test(key))?.[1] ?? 0; const { o } = take(m.geometry, key, m.matrixWorld, keep, error, swell, 1, null); if (!o.idx.length) continue; info.push({ key, deep, ...add(o), ...edge(o) }); }
  const vBody = V, iBody = I, out: BodyHead[] = [], paints: number[] = [];
  for (const h of heads) {
    const v0 = V, i0 = I, list: HeadPart[] = [], main = h[0], c = main.at, p = main.geo.attributes.position, N = 64, brow = c.y + 0.041, ring = new Array<number>(N).fill(0); let top = -9;
    // How far it reaches in 64 directions at brow height, for the bandana.
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + c.y, z = p.getZ(i); top = Math.max(top, y); if (Math.abs(y - brow) < 0.02) { const a = Math.atan2(z, x), k = ((Math.round((a / (Math.PI * 2)) * N) % N) + N) % N; for (const d of [-1, 0, 1]) ring[(k + d + N) % N] = Math.max(ring[(k + d + N) % N], Math.hypot(x, z)); } }
    for (const b of h) { const m = new THREE.Matrix4().makeTranslation(b.at.x, b.at.y, b.at.z), big = b.key === '_animal', { o, paint } = take(b.geo, b.key, m, big ? 0.6 : 0.5, big ? 0.004 : 0.02, 0, 1, (b.geo.attributes.color?.array as Float32Array) ?? null), at = add(o); list.push({ key: b.key, tint: b.tint, ...at }); paints.push(...(paint.length ? paint : new Array(at.vn * 3).fill(1))); }
    // The same animal bits share a tint, so they become one part.
    const merged: HeadPart[] = []; for (const x of list) { const l = merged[merged.length - 1]; if (l && l.key === x.key && l.tint.join() === x.tint.join()) { const add = l.vn, o = all[all.length - list.length + list.indexOf(x)]; o.idx = o.idx.map(i => i + add); l.vn += x.vn; l.in += x.in; } else merged.push({ ...x }); }
    out.push({ parts: merged, v: v0, vn: V - v0, i: i0, in: I - i0, top, mid: c.z, depth: 0.19, brow, ring: ring.map((_, i) => Math.round(((ring[(i + N - 1) % N] + ring[i] * 2 + ring[(i + 1) % N]) / 4 + 0.001) * 1e5) / 1e5) });
  }
  const inside: [string, THREE.BufferGeometry][] = [['lung', lung(1)], ['lung', lung(-1)], ...windpipe().map((g): [string, THREE.BufferGeometry] => ['pipe', g]), ['stomach', stomach()], ['half', halfBrain(1)], ['half', halfBrain(-1)], ...lowBrain().map((g): [string, THREE.BufferGeometry] => ['low', g])];
  let ov = 0, oi = 0; const organs = inside.map(([name, g]) => { const o = { name, v: ov, vn: g.attributes.position.count, i: oi, in: g.index!.count }; ov += o.vn; oi += o.in; return o; }), opos = new Int16Array(ov * 3), onor = new Int16Array(ov * 3), oidx = new Uint16Array(oi);
  organs.forEach((o, n) => { const g = inside[n][1], p = g.attributes.position.array, m = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { if (Math.abs(p[i]) > ORGAN) throw new Error('organ too large'); opos[o.v * 3 + i] = Math.round((p[i] / ORGAN) * 32767); onor[o.v * 3 + i] = Math.round(m[i] * 32767); } oidx.set(g.index!.array, o.i); });
  const S = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767), pos = new Int16Array(V * 3), nor = new Int16Array(V * 3), bone = new Uint8Array(V * 4), pull = new Uint8Array(V * 4), puff = new Uint16Array(vBody), idx = new Uint16Array(I), paint = Uint16Array.from(paints, x => Math.round(Math.min(1, x) * 65535)); let a = 0, b = 0;
  for (const o of all) {
    if (o.pos.length / 3 > 65535) throw new Error('part too large'); o.pos.forEach((x, i) => { if (Math.abs(x) > 1) throw new Error('outside the box'); pos[a * 3 + i] = S(x); }); o.nor.forEach((x, i) => { nor[a * 3 + i] = S(x); }); o.bone.forEach((x, i) => { bone[a * 4 + i] = x; });
    // Rounded so that the four always add up to exactly one.
    for (let i = 0; i < o.pull.length; i += 4) { const w = o.pull.slice(i, i + 4).map(x => Math.round(x * 255)); w[w.indexOf(Math.max(...w))] += 255 - w.reduce((x, y) => x + y, 0); pull.set(w, a * 4 + i); } o.puff.forEach((x, i) => { if (a + i < vBody) puff[a + i] = Math.round((x / 0.03) * 65535); }); idx.set(o.idx, b); a += o.pos.length / 3; b += o.idx.length;
  }
  const r5 = (x: number) => Math.round(x * 1e5) / 1e5, header = new TextEncoder().encode(JSON.stringify({ at: at.toArray(), h: r5(box.max.y - box.min.y), v: V, i: I, vBody, iBody, parts: info.map(p => ({ ...p, lo: p.lo.map(r5), hi: p.hi.map(r5) })), heads: out, organs, ov, oi })), blocks = [pos, nor, puff, paint, idx, opos, onor, oidx, bone, pull], start = Math.ceil((4 + header.length) / 4) * 4, bytes = new Uint8Array(start + blocks.reduce((s, x) => s + x.byteLength, 0)); new DataView(bytes.buffer).setUint32(0, header.length, true); bytes.set(header, 4); let q = start; for (const x of blocks) { bytes.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), q); q += x.byteLength; }
  const last = out[out.length - 1]; return { bytes, note: `${info.length} parts, ${Math.round(before)} triangles read, body ${iBody / 3} triangles and ${vBody} points, last head ${last.in / 3} triangles and ${last.vn} points, ${(bytes.length / 1e6).toFixed(2)} MB` };
}

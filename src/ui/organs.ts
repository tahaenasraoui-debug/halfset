import * as THREE from 'three';
/* Drawn from simple shapes, not scanned. They show progress, they are not an anatomy lesson. */
type P3 = [number, number, number];
/** Small bumps that need no table of random numbers, so every phone draws the same shape. */
const wave = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.4) * Math.sin(y * 1.9 + Math.sin(z * 2.1) * 1.4) * Math.sin(z * 1.8 + Math.sin(x * 2.2) * 1.4);
const shaped = (seg: number, rows: number, f: (n: THREE.Vector3) => THREE.Vector3) => { const g = new THREE.SphereGeometry(1, seg, rows), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const q = f(v); p.setXYZ(i, q.x, q.y, q.z); } g.deleteAttribute('uv'); weld(g); return g; };
/** A sphere has a seam and a pole with doubled points. Without this they show as a line of light. */
function weld(g: THREE.BufferGeometry) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, at = new Map<string, number[]>(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`, l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  for (const l of at.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i))); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); }
}
/** One lung, its flat side toward the middle. `side` is 1 for the one on the right of the screen. */
export function lung(side: 1 | -1): THREE.BufferGeometry {
  return shaped(72, 60, n => {
    const y = n.y, top = Math.max(0, y), low = Math.max(0, -y); let x = n.x * side, z = n.z;
    const wide = 0.62 * (1 - 0.42 * top ** 1.6) * (1 + 0.16 * low); // narrow at the top, wide on the diaphragm
    x = x > 0 ? x * wide : x * wide * 0.42; z *= 0.74 * (1 - 0.3 * top ** 2);
    let h = y * (y > 0 ? 1.06 : 0.92); if (y < -0.35) h += (1 - Math.min(1, Math.hypot(x - 0.1, z) / 0.7)) * 0.3; // hollow underneath
    if (side === 1 && y < 0.05 && x < 0.1) { const k = Math.min(1, (0.05 - y) * 1.6) * Math.max(0, z) * Math.min(1, (0.1 - x) * 5); x += k * 0.26; } // room for the heart
    const cut = Math.abs(h + 0.05 + (z - 0.1) * 0.75) , cut2 = side === -1 ? Math.abs(h - 0.22 + z * 0.12) + (z > 0 ? 0 : 1) : 1, dip = 1 - 0.085 * Math.exp(-((cut / 0.05) ** 2)) - 0.055 * Math.exp(-((cut2 / 0.04) ** 2));
    return new THREE.Vector3(x * dip * side, h, z * dip);
  });
}
const tube = (pts: P3[], r: (t: number) => number, seg = 40, around = 16) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, 1, around, false), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const m = c.getPointAt(i / seg), k = r(i / seg); for (let j = 0; j <= around; j++) { const q = i * (around + 1) + j; v.fromBufferAttribute(p, q).sub(m).multiplyScalar(k).add(m); p.setXYZ(q, v.x, v.y, v.z); } }
  g.deleteAttribute('uv'); weld(g); return g;
};
/** Windpipe with its two branches. */
export const windpipe = () => [tube([[0, 1.75, -0.1], [0, 1.2, -0.12], [0, 0.55, -0.12]], () => 0.105), tube([[0, 0.6, -0.12], [0.2, 0.38, -0.1], [0.46, 0.2, -0.05]], t => 0.085 - 0.03 * t, 14, 12), tube([[0, 0.6, -0.12], [-0.2, 0.36, -0.1], [-0.46, 0.2, -0.05]], t => 0.085 - 0.03 * t, 14, 12)];
/** A bean with a pipe at both ends. */
export const stomach = () => tube([[-0.12, 1.25, -0.1], [-0.08, 0.92, -0.06], [0.22, 0.78, 0], [0.5, 0.5, 0.05], [0.5, 0.02, 0.12], [0.22, -0.38, 0.17], [-0.22, -0.46, 0.17], [-0.58, -0.28, 0.1], [-0.8, -0.3, 0.02], [-0.92, -0.52, -0.02]], t => { const k = (a: number, b: number, w: number) => a * Math.exp(-(((t - b) / w) ** 2)); return 0.095 + k(0.3, 0.33, 0.13) + k(0.27, 0.52, 0.16) + k(0.12, 0.7, 0.1) + 0.02 * k(1, 0.98, 0.04); }, 72, 26);
/** Half a brain with folds. */
export function halfBrain(side: 1 | -1): THREE.BufferGeometry {
  return shaped(80, 60, n => {
    const x = n.x * side, f = wave(n.x * 5.2 + side * 3, n.y * 5.2, n.z * 5.2), fold = Math.abs(f) ** 0.55, r = 0.9 + 0.12 * fold;
    let X = (x > 0 ? x * 0.66 : x * 0.05) * r, Y = n.y * 0.72 * r, Z = n.z * r; if (n.y < 0) Y *= 0.72; if (n.y < -0.1 && n.z > 0.55) Y *= 0.7; X += 0.035;
    return new THREE.Vector3(X * side, Y, Z);
  });
}
export const lowBrain = () => [shaped(48, 32, n => { const r = 0.93 + 0.07 * Math.abs(Math.sin(n.y * 17)) ** 0.7; return new THREE.Vector3(n.x * 0.52 * r, n.y * 0.27 * r - 0.5, n.z * 0.36 * r - 0.55); }), tube([[0, -0.35, -0.2], [0, -0.7, -0.27], [0, -1.15, -0.34]], t => 0.15 - 0.05 * t, 14, 14)];
/** Points on the brain and the threads between neighbours. More of them light up with every good night. */
export function threads(count: number): { from: THREE.Vector3; to: THREE.Vector3 }[] {
  const pts: THREE.Vector3[] = []; for (let i = 0; i < 90; i++) { const y = 1 - (i / 89) * 1.45, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; const v = new THREE.Vector3(Math.cos(a) * r * 0.69, y * 0.75, Math.sin(a) * r * 1.03); if (v.y < 0) v.y *= 0.75; pts.push(v); }
  const all: { from: THREE.Vector3; to: THREE.Vector3; k: number }[] = []; pts.forEach((p, i) => { const near = pts.map((q, j) => ({ q, j, d: p.distanceTo(q) })).filter(x => x.j > i).sort((a, b) => a.d - b.d).slice(0, 2); near.forEach((x, m) => all.push({ from: p, to: x.q, k: (i * 37 + m * 53) % 101 })); });
  return all.sort((a, b) => a.k - b.k).slice(0, count);
}
/** A cloth band that follows the real shape of the head, with a knot and two tails at the back. `ring` holds how far the head reaches in each direction. */
export function bandana(ring: number[], y: number, tall: number, back: number): THREE.BufferGeometry[] {
  const N = ring.length, pos: number[] = [], idx: number[] = [], rows = 5;
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, r = ring[i % N]; for (let j = 0; j <= rows; j++) { const v = j / rows, bulge = Math.sin(v * Math.PI) * 0.0022, front = Math.max(0, Math.sin(a)); pos.push(Math.cos(a) * (r + 0.0035 + bulge), y + (v - 0.5) * tall + front * 0.012, Math.sin(a) * (r + 0.0035 + bulge)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < rows; j++) { const q = i * (rows + 1) + j; idx.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1); }
  const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); band.setIndex(idx); weld(band);
  const knot = new THREE.SphereGeometry(1, 14, 10); knot.scale(0.013, 0.011, 0.01); knot.translate(0, y, back - 0.007); knot.deleteAttribute('uv');
  const tail = (s: number) => { const p: number[] = [], id: number[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10, w = 0.006 + 0.012 * t, x = s * (0.006 + 0.026 * t), yy = y - 0.1 * t, z = back - 0.009 - 0.02 * Math.sin(t * 2.4) - 0.004 * Math.sin(t * 7); p.push(x - w, yy + s * 0.003 * t, z, x + w, yy - s * 0.003 * t, z - 0.004); } for (let i = 0; i < 10; i++) { const q = i * 2; id.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g; };
  return [band, knot, tail(1), tail(-1)];
}

import * as THREE from 'three';
/* The lungs, brain and stomach themselves are in the prepared body file. See tools/body/organs.ts. */
/** A sphere has a seam and a pole with doubled points. Without this they show as a line of light. */
export function weld(g: THREE.BufferGeometry) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, at = new Map<string, number[]>(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`, l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  for (const l of at.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i))); v.normalize(); for (const i of l) n.setXYZ(i, v.x, v.y, v.z); }
}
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

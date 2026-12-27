import * as THREE from 'three';
export interface Piece { geo: THREE.BufferGeometry; at: THREE.Vector3; key: string; /** Its own color, light and dark theme. */ tint: [string, string] }
type V3 = [number, number, number]; type Blob = [V3, V3];
/** Every head in order. The app starts with the cat and ends with the polar bear. */
interface Look { fur: string; face: string; /** Skull, cheeks, snout, chin: where, and how big, in metres from the middle of the head. */ blobs: Blob[]; snout: Blob; nose: V3; noseY: number; ink: string; ear: 'flop' | 'point' | 'round' | 'none'; earSize: number; inner: string; eye: V3; eyeX: number; rim?: string; whiskers?: string; stripes?: string; spots?: string }
const NECK: Blob = [[0, -0.076, -0.02], [0.068, 0.068, 0.068]], pair = (x: number, y: number, z: number, r: V3): Blob[] => [[[x, y, z], r], [[-x, y, z], r]];
export const LOOKS: Look[] = [
  { fur: '#E59A4B', face: '#FFF6EA', blobs: [[[0, 0.008, -0.012], [0.09, 0.084, 0.092]], ...pair(0.044, -0.03, 0.024, [0.052, 0.046, 0.054]), [[0, -0.034, 0.07], [0.034, 0.026, 0.036]], [[0, -0.052, 0.058], [0.028, 0.022, 0.036]]], snout: [[0, -0.052, 0.1], [0.056, 0.036, 0.06]], nose: [0.0095, 0.0068, 0.0065], noseY: -0.24, ink: '#D9737F', ear: 'point', earSize: 1, inner: '#F2B9AE', eye: [0.0125, 0.0145, 0.008], eyeX: 0.44, whiskers: '#FFFFFF', stripes: '#B96D28' },
  { fur: '#D49A5A', face: '#F6E8D2', blobs: [[[0, 0.012, -0.014], [0.082, 0.086, 0.094]], ...pair(0.036, -0.032, 0.02, [0.048, 0.044, 0.056]), [[0, -0.036, 0.092], [0.034, 0.03, 0.062]], [[0, -0.056, 0.07], [0.028, 0.022, 0.058]]], snout: [[0, -0.05, 0.12], [0.05, 0.05, 0.085]], nose: [0.0175, 0.0125, 0.012], noseY: -0.17, ink: '#231F1E', ear: 'flop', earSize: 1, inner: '#B87D42', eye: [0.0112, 0.0125, 0.008], eyeX: 0.4 },
  { fur: '#A9BAC4', face: '#E9EFF1', blobs: [[[0, 0.006, -0.012], [0.09, 0.084, 0.1]], ...pair(0.036, -0.026, 0.026, [0.054, 0.05, 0.056]), ...pair(0.017, -0.036, 0.074, [0.029, 0.025, 0.034]), [[0, -0.056, 0.058], [0.027, 0.02, 0.038]]], snout: [[0, -0.05, 0.1], [0.052, 0.038, 0.06]], nose: [0.0125, 0.0082, 0.008], noseY: -0.22, ink: '#23282B', ear: 'none', earSize: 1, inner: '#8FA1AC', eye: [0.0158, 0.0168, 0.009], eyeX: 0.46, whiskers: '#5C6A72', spots: '#6F828E' },
  { fur: '#3E393A', face: '#C09262', blobs: [[[0, 0.01, -0.012], [0.088, 0.088, 0.096]], ...pair(0.044, -0.034, 0.018, [0.052, 0.05, 0.056]), [[0, -0.034, 0.088], [0.037, 0.031, 0.054]], [[0, -0.056, 0.064], [0.031, 0.024, 0.05]]], snout: [[0, -0.046, 0.12], [0.046, 0.044, 0.07]], nose: [0.0165, 0.0115, 0.011], noseY: -0.18, ink: '#161415', ear: 'round', earSize: 1.02, inner: '#6E5A50', eye: [0.0095, 0.0108, 0.0075], eyeX: 0.38, rim: '#A9794C' },
  { fur: '#8C5B36', face: '#D0A67A', blobs: [[[0, 0.016, -0.012], [0.095, 0.092, 0.098]], ...pair(0.052, -0.034, 0.018, [0.058, 0.056, 0.058]), [[0, -0.038, 0.084], [0.043, 0.035, 0.05]], [[0, -0.06, 0.06], [0.036, 0.027, 0.048]]], snout: [[0, -0.05, 0.115], [0.052, 0.046, 0.066]], nose: [0.0175, 0.012, 0.011], noseY: -0.2, ink: '#1E1816', ear: 'round', earSize: 0.98, inner: '#B98F6B', eye: [0.0092, 0.0104, 0.0075], eyeX: 0.4 },
  { fur: '#FBF8F0', face: '#FBF8F0', blobs: [[[0, 0.012, -0.012], [0.092, 0.092, 0.1]], ...pair(0.046, -0.034, 0.02, [0.055, 0.052, 0.058]), [[0, -0.036, 0.088], [0.041, 0.033, 0.052]], [[0, -0.058, 0.062], [0.034, 0.026, 0.05]]], snout: [[0, -0.05, 0.12], [0.05, 0.045, 0.07]], nose: [0.0165, 0.0115, 0.011], noseY: -0.2, ink: '#202426', ear: 'round', earSize: 1, inner: '#E3BDB2', eye: [0.0098, 0.0112, 0.0075], eyeX: 0.4 },
];
/** Seal spots: where and how big. Mirrored left and right. */
const SPOTS = [[0.018, 0.078, 0.045, 0.013], [0.044, 0.066, 0.03, 0.01], [0.03, 0.09, 0.005, 0.014], [0.062, 0.055, -0.005, 0.015], [0.082, 0.03, 0.01, 0.01], [0.085, 0.012, -0.03, 0.016], [0.05, 0.078, -0.04, 0.015], [0.018, 0.088, -0.045, 0.013], [0.066, 0.045, -0.062, 0.014], [0.03, 0.055, -0.09, 0.017], [0.075, -0.015, -0.055, 0.013], [0.045, 0.012, -0.1, 0.015], [0.078, -0.045, -0.01, 0.012]];
const soft = 0.024, dim = (c: string, k: number) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`, both = (c: string): Piece['tint'] => [c, dim(c, 0.8)];
/** Takes the model's own head off and gives it an animal's: the model has no skin, so its face is eyeballs and teeth. Returns nothing when the head cannot be found. */
export function animalHead(meshes: THREE.Mesh[], tier: number): Piece[] {
  const L = LOOKS[Math.min(LOOKS.length - 1, Math.max(0, Math.round(tier) || 0))], BLOBS = [...L.blobs, NECK];
  const keyOf = (m: THREE.Mesh) => (m.userData as { key: string }).key, face = meshes.find(m => keyOf(m).includes('head_hands')); if (!face) return [];
  const v = new THREE.Vector3(), all: THREE.Vector3[] = [], p0 = face.geometry.attributes.position; let top = -Infinity;
  for (let i = 0; i < p0.count; i++) { v.fromBufferAttribute(p0, i).applyMatrix4(face.matrixWorld); if (Math.abs(v.x) < 0.13) { top = Math.max(top, v.y); all.push(v.clone()); } }
  const skull = all.filter(q => q.y > top - 0.11); if (skull.length < 30) return [];
  const field = (x: number, y: number, z: number) => { let d = 9; for (const [c, r] of BLOBS) { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2], k0 = Math.hypot(a, b, e), k1 = Math.hypot(a / r[0], b / r[1], e / r[2]) || 1, q = (k0 * (k0 - 1)) / k1, h = Math.max(0, soft - Math.abs(d - q)) / soft; d = Math.min(d, q) - h * h * soft * 0.25; } return d; };
  const skin = (x: number, y: number, z: number) => { let lo = 0.02, hi = 0.26; for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; if (field(x * m, y * m, z * m) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  const on = (x: number, y: number, z: number, out = 0) => { const q = new THREE.Vector3(x, y, z).normalize(); return q.multiplyScalar(skin(q.x, q.y, q.z) + out); };
  const ball = (at: THREE.Vector3, r: V3, turn: V3 = [0, 0, 0]) => { const g = new THREE.SphereGeometry(1, 22, 16); g.scale(...r); g.rotateX(turn[0]); g.rotateY(turn[1]); g.rotateZ(turn[2]); g.translate(at.x, at.y, at.z); return g; };
  const line = (q: THREE.Vector3[], r: number, n = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n, r, 6);
  const at = new THREE.Vector3(0, top - 0.1, (Math.min(...skull.map(q => q.z)) + Math.max(...skull.map(q => q.z))) / 2), U = 96, V = 64, pos = new Float32Array(U * V * 3), idx: number[] = [];
  for (let a = 0; a <= U / 2; a++) for (let b = 0; b < V; b++) { // half is worked out, the other half is its mirror
    const f = (a / U) * Math.PI * 2 - Math.PI / 2, g = (b / (V - 1)) * Math.PI, x = Math.cos(f) * Math.sin(g), y = Math.cos(g), z = Math.sin(f) * Math.sin(g), k = skin(x, y, z), i = (a * V + b) * 3, j = (((U - a) % U) * V + b) * 3;
    pos[i] = x * k; pos[i + 1] = pos[j + 1] = y * k; pos[i + 2] = pos[j + 2] = z * k; if (i !== j) pos[j] = -x * k;
  }
  for (let a = 0; a < U; a++) for (let b = 0; b < V - 1; b++) { const q = a * V + b, n = ((a + 1) % U) * V + b; idx.push(q, n, q + 1, n, n + 1, q + 1); }
  const geo = new THREE.BufferGeometry(), paint = new Float32Array(U * V * 3), fur = new THREE.Color(L.fur), pale = new THREE.Color(L.face), dark = new THREE.Color(L.stripes ?? L.spots ?? L.fur), c = new THREE.Color(), [sc, sr] = L.snout;
  for (let i = 0; i < U * V; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], d = Math.hypot((x - sc[0]) / sr[0], (y - sc[1]) / sr[1], (z - sc[2]) / sr[2]), k = Math.min(1, Math.max(0, (1.12 - d) / 0.24)); c.copy(fur).lerp(pale, k * k * (3 - 2 * k));
    if (L.stripes) { const top = z > 0.0 && y > 0.035 ? Math.max(0, Math.cos(x * 150)) ** 3 * Math.min(1, (y - 0.035) / 0.012) * (Math.abs(x) < 0.055 ? 1 : 0) : 0, side = Math.abs(x) > 0.062 && y < 0.03 && y > -0.06 ? Math.max(0, Math.cos((y + 0.012) * 190)) ** 3 * Math.min(1, (Math.abs(x) - 0.062) / 0.012) : 0; c.lerp(dark, Math.max(top, side) * 0.8); }
    if (L.spots) for (const [a, b, e, r] of SPOTS) { const q = 1 - Math.hypot(Math.abs(x) - a, y - b, z - e) / r; if (q > 0) c.lerp(dark, Math.min(1, q * 3) * 0.75); }
    c.toArray(paint, i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(paint, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const n = geo.attributes.normal; for (const [b, y] of [[0, 1], [V - 1, -1]]) for (let a = 0; a < U; a++) n.setXYZ(a * V + b, 0, y, 0);
  const out: Piece[] = [{ geo, at, key: '_animal', tint: ['#FFFFFF', '#DDDDDD'] }], add = (g: THREE.BufferGeometry, color: string) => out.push({ geo: g, at, key: '_animalbit', tint: both(color) });
  for (const s of [1, -1]) {
    const e = L.earSize;
    if (L.ear === 'round') { add(ball(on(s * 0.78, 0.86, -0.08, -0.002), [0.03 * e, 0.03 * e, 0.015], [0, 0, -s * 0.5]), L.fur); add(ball(on(s * 0.78, 0.86, -0.08, -0.001).add(new THREE.Vector3(0, 0, 0.0095)), [0.018 * e, 0.018 * e, 0.008], [0, 0, -s * 0.5]), L.inner); }
    if (L.ear === 'flop') { const g = ball(new THREE.Vector3(0, -0.034, 0), [0.029, 0.052, 0.012]); g.rotateY(s * 1.12); g.rotateZ(s * 0.3); const q = on(s * 0.86, 0.6, -0.02, 0.004); g.translate(q.x, q.y, q.z); add(g, L.inner); }
    if (L.ear === 'point') for (const [r, h, z, color] of [[0.031, 0.062, 0, L.fur], [0.02, 0.043, 0.0085, L.inner]] as const) { const g = new THREE.ConeGeometry(r, h, 28, 4); g.scale(1, 1, 0.42); g.translate(0, h * 0.28, 0); g.rotateZ(-s * 0.34); const q = on(s * 0.62, 0.92, -0.02, -0.008); g.translate(q.x, q.y, q.z + z); add(g, color); }
    const q = on(s * L.eyeX, 0.02, 1, -0.002); if (L.rim) add(ball(q.clone().add(new THREE.Vector3(0, 0, -0.0022)), [L.eye[0] * 1.42, L.eye[1] * 1.38, L.eye[2]]), L.rim); add(ball(q, L.eye), '#1C1D1F'); add(ball(q.clone().add(new THREE.Vector3(0.0028, 0.0042, L.eye[2] * 0.84)), [0.0029, 0.0029, 0.0022]), '#FFFFFF');
    add(line([0, 0.25, 0.5, 0.75, 1].map(k => on(s * 0.13 * k, -0.49 - 0.075 * Math.sin(k * Math.PI * 0.62), 1, 0.0006)), 0.0015, 14), '#1C1D1F');
    if (L.whiskers) for (const y of [-0.36, -0.45, -0.54]) { const w = on(s * 0.42, y, 1, -0.001); add(line([w, w.clone().add(new THREE.Vector3(s * 0.035, (y + 0.45) * -0.02 + 0.002, -0.004)), w.clone().add(new THREE.Vector3(s * 0.066, (y + 0.45) * 0.12 - 0.004, -0.016))], 0.0007), L.whiskers); }
  }
  add(ball(on(0, L.noseY, 1, -0.002), L.nose), L.ink); add(line([on(0, L.noseY - 0.07, 1, 0.0004), on(0, -0.38, 1, 0.0006), on(0, -0.49, 1, 0.0006)], 0.0013, 8), '#1C1D1F');
  // The sheet over the front of the neck goes too, so the neck muscles can be seen. A plain core behind them keeps it from being see-through.
  const core = new THREE.CylinderGeometry(0.036, 0.043, 0.2, 24, 1, true); core.rotateX(0.16); core.translate(0, -0.13, -0.026); out.push({ geo: core, at, key: '_animalneck', tint: ['#C9CDCB', '#4B5559'] });
  for (const m of meshes) {
    const tuck = m !== face, cut = tuck ? top - 0.19 : top - 0.315; if (!m.geometry.index || (tuck && !/skeleton|connective/.test(keyOf(m)))) continue; m.geometry = m.geometry.clone();
    const p = m.geometry.attributes.position, i0 = m.geometry.index!.array, keep: number[] = [], up: boolean[] = [], back = m.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) up.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y > cut && Math.abs(v.x) < (tuck ? 0.14 : 0.2));
    for (let i = 0; i < i0.length; i += 3) { const a = up[i0[i]], b = up[i0[i + 1]], d = up[i0[i + 2]]; if (tuck ? !(a && b && d) : !a && !b && !d) keep.push(i0[i], i0[i + 1], i0[i + 2]); }
    // Where bone is cut, its edge is tucked up inside the fur.
    if (tuck) for (const q of new Set(keep)) if (up[q]) { v.fromBufferAttribute(p, q).applyMatrix4(m.matrixWorld); v.set(v.x * 0.6, cut + 0.012, at.z + (v.z - at.z) * 0.6).applyMatrix4(back); p.setXYZ(q, v.x, v.y, v.z); }
    m.geometry.setIndex(keep);
  }
  return out;
}

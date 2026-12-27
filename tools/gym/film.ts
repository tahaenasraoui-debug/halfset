/** The film: one long walk through the gym. The camera rests in front of each animal while it trains, then moves on to the next. */
import * as THREE from 'three';
import type { Animal } from './animal';
import { CREDITS, LOOP, stations } from './lifts';
import type { World } from './render';
import { room } from './room';
type P3 = [number, number, number];
interface Key { name: string; pos: P3; look: P3; fov: number; lens: number; /** Pictures the camera needs to get here. */ go: number; via?: P3 }
export const WIDE: Key[] = [
  { name: 'open', pos: [0.12, 1.62, 8.6], look: [0.12, 1.02, -0.6], fov: 32, lens: 0.03, go: 0 },
  { name: 'cat', pos: [-2.55, 1.16, 3.95], look: [-3.42, 1.06, 1.15], fov: 31, lens: 0.035, go: 22 },
  { name: 'dog', pos: [-0.95, 1.12, 1.45], look: [-2.42, 1.0, -1.7], fov: 38, lens: 0.03, go: 20, via: [-1.6, 1.25, 3.0] },
  { name: 'seal', pos: [0.1, 1.24, 3.9], look: [-0.4, 1.05, 0.95], fov: 38, lens: 0.03, go: 22, via: [-0.9, 1.3, 2.9] },
  { name: 'black', pos: [0.0, 0.62, -0.35], look: [0.02, 1.62, -2.9], fov: 51, lens: 0.022, go: 24, via: [-2.2, 1.1, 0.25] },
  { name: 'brown', pos: [1.3, 0.9, -0.15], look: [2.16, 1.03, -1.85], fov: 50, lens: 0.026, go: 18, via: [0.8, 0.8, -0.35] },
  { name: 'polar', pos: [2.3, 0.74, 4.85], look: [2.42, 1.0, 0.92], fov: 35, lens: 0.034, go: 24, via: [1.28, 1.35, 1.6] },
];
export const TALL: Key[] = [
  { name: 'open', pos: [-1.05, 1.85, 8.3], look: [-1.12, 0.74, -0.6], fov: 55, lens: 0.02, go: 0 },
  { name: 'cat', pos: [-2.4, 1.2, 4.15], look: [-2.82, 0.6, 1.15], fov: 53, lens: 0.026, go: 22 },
  { name: 'dog', pos: [-1.0, 1.2, 1.7], look: [-1.86, 0.62, -1.7], fov: 56, lens: 0.022, go: 20, via: [-1.6, 1.3, 3.0] },
  { name: 'seal', pos: [-0.5, 1.4, 4.7], look: [0.33, 0.42, 0.95], fov: 54, lens: 0.022, go: 22, via: [-1.0, 1.4, 3.2] },
  { name: 'black', pos: [0.1, 0.85, -0.1], look: [0.62, 1.17, -2.9], fov: 68, lens: 0.016, go: 24, via: [-2.2, 1.2, 0.35] },
  { name: 'brown', pos: [1.1, 1.1, 0.62], look: [2.68, 0.66, -1.85], fov: 64, lens: 0.02, go: 18, via: [0.6, 1.0, 0.15] },
  { name: 'polar', pos: [2.45, 0.95, 5.2], look: [3.1, 0.5, 1.0], fov: 53, lens: 0.026, go: 24, via: [1.0, 1.6, 1.6] },
];
const PARTY: [Key, Key] = [{ name: 'party', pos: [0.05, 1.3, 8.0], look: [0.05, 1.06, 0.4], fov: 32, lens: 0.02, go: 0 }, { name: 'party', pos: [0.05, 1.75, 8.3], look: [0.05, 0.86, 0.4], fov: 53, lens: 0.014, go: 0 }];
/** Where each part of the film starts: the way there, then a loop of two seconds. */
export const plan = (tall: boolean) => { let at = 0; const parts = (tall ? TALL : WIDE).map(k => { const from = at, start = at + k.go; at = start + LOOP; return { name: k.name, from, start, end: at, k }; }); return { parts, main: at, length: at + LOOP }; };
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); }, v = (p: P3) => new THREE.Vector3(...p);
export function film(animals: Animal[], tall: boolean, aspect: number) {
  const F = plan(tall), cam = new THREE.PerspectiveCamera(30, aspect, 0.08, 60);
  /** One world for the training, one for the party at the end. The animals move between them. */
  const make = (party: boolean) => {
    const R = room(), S = stations(animals, R, party, tall), world: World = { scene: R.scene, walls: R.walls, set: t => {
      for (const s of S) s.play(party ? t - F.main : t); const w = ((t % LOOP) / LOOP) * Math.PI * 2, sway = new THREE.Vector3(Math.sin(w) * 0.008, Math.sin(w * 2 + 1) * 0.004, 0);
      let pos: THREE.Vector3, look: THREE.Vector3, fov: number, lens: number, no = 0, wide = 3.1, mid: THREE.Vector3;
      if (party) { const k = PARTY[tall ? 1 : 0]; pos = v(k.pos); look = v(k.look); fov = k.fov; lens = k.lens; mid = new THREE.Vector3(0.1, 1, 0.6); wide = 4.4; }
      else {
        no = F.parts.findIndex(p => t < p.end); if (no < 0) no = F.parts.length - 1; const p = F.parts[no], k = p.k, was = F.parts[no - 1]?.k, e = was ? smooth((t - p.from) / (p.start - p.from)) : 1;
        if (!was || e >= 1) { pos = v(k.pos); look = v(k.look); fov = k.fov; lens = k.lens; }
        else { const a = v(was.pos), b = v(k.pos), c = k.via ? v(k.via) : a.clone().lerp(b, 0.5); pos = a.multiplyScalar((1 - e) ** 2).addScaledVector(c, 2 * e * (1 - e)).addScaledVector(b, e * e); look = v(was.look).lerp(v(k.look), e); fov = THREE.MathUtils.lerp(was.fov, k.fov, e); lens = THREE.MathUtils.lerp(was.lens, k.lens, e); }
        const h = (i: number) => (i ? S[i - 1].home.clone().setY(1.1) : new THREE.Vector3(0.1, 1, -0.3)); mid = was ? h(no - 1).lerp(h(no), e) : h(0); wide = THREE.MathUtils.lerp(no - 1 <= 0 && was ? (no === 1 ? 5.2 : 3.1) : was ? 3.1 : 5.2, 3.1, was ? e : 0);
      }
      pos.add(sway); cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov = fov; const who = party ? new THREE.Vector3(0.1, 1.2, 0.7) : no ? S[no - 1].home.clone().setY(1.2) : new THREE.Vector3(0.1, 1.2, 0.6); return { cam, focus: who, lens, mid, wide };
    } };
    /** Where the working muscles of a station are in the picture, from 0 to 1. The page draws its lines to them. */
    const marks = (t: number) => { const s = world.set(t), no = F.parts.findIndex(p => t < p.end), out: Record<string, [number, number]> = {}; if (party || no < 1) return out; s.cam.updateMatrixWorld(); s.cam.updateProjectionMatrix(); const A = S[no - 1].animal; for (const m of Object.keys(Object.values(CREDITS)[no - 1])) { const p = A.mark(m, s.cam).project(s.cam); out[m] = [+(p.x / 2 + 0.5).toFixed(4), +(0.5 - p.y / 2).toFixed(4)]; } return out; };
    return { world, glowing: R.glowing, marks };
  };
  return { make, plan: F };
}

/** The film: a walk through the gym. The camera rests in front of each animal while it trains, then moves on to the next. Every rest and every walk is a clip of its own. */
import * as THREE from 'three';
import type { Animal } from './animal';
import { BEAT, CREDITS, LOOP, stations } from './lifts';
import type { World } from './render';
import { room } from './room';
type P3 = [number, number, number];
interface Key { name: string; pos: P3; look: P3; fov: number; lens: number; via?: P3 }
export const FPS = 60, WALK = 1; // seconds a walk takes
export const WIDE: Key[] = [
  { name: 'open', pos: [0.12, 1.62, 8.6], look: [0.12, 1.02, -0.6], fov: 32, lens: 0.03 },
  { name: 'cat', pos: [-2.55, 1.16, 3.95], look: [-3.42, 1.06, 1.15], fov: 31, lens: 0.035 },
  { name: 'dog', pos: [-0.95, 1.12, 1.45], look: [-2.42, 1.0, -1.7], fov: 38, lens: 0.03, via: [-1.6, 1.25, 3.0] },
  { name: 'seal', pos: [0.1, 1.24, 3.9], look: [-0.4, 1.05, 0.95], fov: 38, lens: 0.03, via: [-0.9, 1.3, 2.9] },
  { name: 'black', pos: [0.0, 0.62, -0.35], look: [0.02, 1.62, -2.9], fov: 51, lens: 0.022, via: [-2.2, 1.1, 0.25] },
  { name: 'brown', pos: [1.3, 0.9, -0.15], look: [2.16, 1.03, -1.85], fov: 50, lens: 0.026, via: [0.8, 0.8, -0.35] },
  { name: 'polar', pos: [2.3, 0.74, 4.85], look: [2.42, 1.0, 0.92], fov: 35, lens: 0.034, via: [1.28, 1.35, 1.6] },
];
export const TALL: Key[] = [
  { name: 'open', pos: [-1.05, 1.85, 8.3], look: [-1.12, 0.74, -0.6], fov: 55, lens: 0.02 },
  { name: 'cat', pos: [-2.4, 1.2, 4.15], look: [-2.82, 0.6, 1.15], fov: 53, lens: 0.026 },
  { name: 'dog', pos: [-1.0, 1.2, 1.7], look: [-1.86, 0.62, -1.7], fov: 56, lens: 0.022, via: [-1.6, 1.3, 3.0] },
  { name: 'seal', pos: [-0.5, 1.4, 4.7], look: [0.33, 0.42, 0.95], fov: 54, lens: 0.022, via: [-1.0, 1.4, 3.2] },
  { name: 'black', pos: [0.1, 0.85, -0.1], look: [0.62, 1.17, -2.9], fov: 68, lens: 0.016, via: [-2.2, 1.2, 0.35] },
  { name: 'brown', pos: [1.1, 1.1, 0.62], look: [2.68, 0.66, -1.85], fov: 64, lens: 0.02, via: [0.6, 1.0, 0.15] },
  { name: 'polar', pos: [2.45, 0.95, 5.2], look: [3.1, 0.5, 1.0], fov: 53, lens: 0.026, via: [1.0, 1.6, 1.6] },
];
const PARTY: [Key, Key] = [{ name: 'party', pos: [0.05, 1.3, 8.0], look: [0.05, 1.06, 0.4], fov: 32, lens: 0.02 }, { name: 'party', pos: [0.05, 1.75, 8.3], look: [0.05, 0.86, 0.4], fov: 53, lens: 0.014 }];
/** All clips: the loop of every stop, the walk to it from the stop before, the walk back, and the party. */
export const clips = (tall: boolean) => [...(tall ? TALL : WIDE).flatMap(({ name }, i) => [{ name, stop: i, frames: (LOOP / BEAT) * FPS, way: 0 }, ...(i ? [{ name: `${name}-way`, stop: i, frames: WALK * FPS, way: 1 }, { name: `${name}-back`, stop: i, frames: WALK * FPS, way: -1 }] : [])]), { name: 'party', stop: -1, frames: (LOOP / BEAT) * FPS, way: 0 }];
export type Clip = ReturnType<typeof clips>[number];
/** Quick to leave, soft to arrive. */
const ride = (x: number) => { x **= 0.86; return x * x * (3 - 2 * x); }, step = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, v = (p: P3) => new THREE.Vector3(...p);
export function film(animals: Animal[], tall: boolean, aspect: number) {
  const keys = tall ? TALL : WIDE, cam = new THREE.PerspectiveCamera(30, aspect, 0.08, 60), ahead = new THREE.Vector3();
  /** One world for the training, one for the party at the end. The animals move between them. */
  const make = (party: boolean) => {
    const R = room(), S = stations(animals, R, party, tall), at = (i: number) => (i ? S[i - 1].home.clone().setY(1.2) : new THREE.Vector3(0.1, 1.2, 0.6)), depth = (p: THREE.Vector3) => Math.max(1.4, p.sub(cam.position).dot(ahead));
    const world: World = { scene: R.scene, walls: R.walls, set: (c, frame) => {
      const s = frame / FPS, k = party ? PARTY[tall ? 1 : 0] : keys[c.stop], x = c.way ? s / WALK : 0, e = c.way > 0 ? ride(x) : 1 - ride(x), was = c.way ? keys[c.stop - 1] : k;
      // The animals never stop. A walk takes half a loop, so every second stop starts its loop in the middle.
      const t = (((party ? 0 : (c.stop - (c.way > 0 ? 1 : 0)) % 2) * LOOP) / 2 + s * BEAT) % LOOP, w = (t / LOOP) * Math.PI * 2; for (const a of S) a.play(t);
      const from = v(was.pos), to = v(k.pos), via = k.via ? v(k.via) : from.clone().lerp(to, 0.5), look = v(k.look);
      if (c.way) { cam.position.copy(from.multiplyScalar((1 - e) ** 2).addScaledVector(via, 2 * e * (1 - e)).addScaledVector(to, e * e)); look.copy(v(was.look).lerp(look, e)); } else cam.position.copy(to);
      cam.position.add(new THREE.Vector3(Math.sin(w) * 0.008, Math.sin(w * 2 + 1) * 0.004, 0)); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov = THREE.MathUtils.lerp(was.fov, k.fov, c.way ? e : 1); cam.updateMatrixWorld(); cam.getWorldDirection(ahead);
      // At a stop the room behind the animal is soft. While the camera moves everything is sharp.
      const open = c.way ? 1 - 0.96 * step(x / 0.22) * step((1 - x) / 0.3) : 1, here = depth(party ? new THREE.Vector3(0.1, 1.2, 0.7) : at(c.stop)), there = c.way ? depth(at(c.stop - 1)) : here;
      return { cam, focus: THREE.MathUtils.lerp(there, here, step((e - 0.3) / 0.4)), lens: THREE.MathUtils.lerp(was.lens, k.lens, c.way ? e : 1) * open, mid: new THREE.Vector3(0.1, 1, party ? 0.6 : -0.3), wide: party ? 4.4 : 5.2 };
    } };
    /** Where the working muscles of a stop are in the picture, from 0 to 1. The page draws its lines to them. */
    const marks = (c: Clip, frame: number) => { const s = world.set(c, frame), out: Record<string, [number, number]> = {}; s.cam.updateProjectionMatrix(); for (const m of Object.keys(Object.values(CREDITS)[c.stop - 1])) { const p = S[c.stop - 1].animal.mark(m, s.cam).project(s.cam); out[m] = [+(p.x / 2 + 0.5).toFixed(4), +(0.5 - p.y / 2).toFixed(4)]; } return out; };
    return { world, glowing: R.glowing, marks };
  };
  return { make, clips: clips(tall) };
}

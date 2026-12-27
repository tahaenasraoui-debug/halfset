import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../src/ui/bodyScene';
import { beatsOf, blend, DANCES, MOVES, ORDER, POSES, REST } from '../src/ui/moves';
import { Rig, weigh } from '../src/ui/rig';
const b = readFileSync('assets/model/body.glb'), parts = parseGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); for (const p of parts) weigh(p.geo, p.key);
const rig = new Rig(new THREE.Vector3(0, -0.86, 0)), v = new THREE.Vector3(), o = new THREE.Vector3();
/** Where every tenth point ends up. */
function each(f: (now: THREE.Vector3, key: string, was: THREE.Vector3) => void) { for (const p of parts) { const a = p.geo.attributes, e = p.key.includes('skeleton') ? 10 : 4; for (let i = 0; i < a.position.count; i += e) { o.fromBufferAttribute(a.position as THREE.BufferAttribute, i); o.y -= 0.86; const s = new THREE.Vector3(); for (let j = 0; j < 4; j++) { const w = a.pull.getComponent(i, j); if (w) s.addScaledVector(v.copy(o).applyMatrix4(rig.mats[a.bone.getComponent(i, j)]), w); } f(s, p.key, o); } } }
describe('his joints', () => {
  it('every point is held by bones that add up to one', () => { for (const p of parts) for (let i = 0; i < p.geo.attributes.pull.count; i++) { let s = 0; for (let j = 0; j < 4; j++) s += p.geo.attributes.pull.getComponent(i, j); expect(Math.abs(s - 1)).toBeLessThan(1e-4); } });
  // The model's own knee is a little crooked and ours is a straight hinge, so it may move by up to 2 cm.
  it('standing still changes almost nothing', () => { rig.set(REST); let far = 0; each((n, _, w) => { far = Math.max(far, n.distanceTo(w)); }); expect(far).toBeLessThan(0.02); });
  for (const m of MOVES) it(`${m.name}: no broken numbers, nothing under the floor, nothing flying off`, () => {
    for (let k = 0; k < beatsOf(m); k += 0.5) { rig.set(m.at(k)); let low = 9, far = 0; each(n => { low = Math.min(low, n.y); far = Math.max(far, Math.abs(n.x), Math.abs(n.z), n.y); }); expect(Number.isFinite(low + far)).toBe(true); expect(low + 0.86, `beat ${k}`).toBeGreaterThan(-0.05); expect(far, `beat ${k}`).toBeLessThan(1.35); }
  });
  it('a dance, then a pose, all of them, never twice in a row', () => { expect(new Set(ORDER).size).toBe(DANCES.length + POSES.length); ORDER.forEach((m, i) => expect(m).not.toBe(ORDER[(i + 1) % ORDER.length])); });
  it('blending starts and ends exactly on the two poses', () => { const [a, c] = [MOVES[0].at(1), MOVES[3].at(2)]; for (const [k, p] of [[0, a], [1, c]] as const) for (const [n, x] of Object.entries(blend(a, c, k))) expect(x).toBeCloseTo((p as Record<string, number>)[n] ?? 0, 9); });
});

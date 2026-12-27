import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readBody, withHead } from '../src/ui/bodyFile';
import { beatsOf, blend, DANCES, MOVES, ORDER, POSES, REST } from '../src/ui/moves';
import { Rig } from '../src/ui/rig';
const b = readFileSync('assets/model/body.bin'), data = readBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), whole = withHead(data, 5);
const rig = new Rig(new THREE.Vector3(...data.at)), v = new THREE.Vector3(), o = new THREE.Vector3();
/** Where every tenth point ends up. */
function each(f: (now: THREE.Vector3, key: string, was: THREE.Vector3) => void) { for (const p of whole.parts) for (let i = p.v; i < p.v + p.vn; i += 4) { o.fromArray(whole.pos, i * 3).divideScalar(32767); const s = new THREE.Vector3(); for (let j = 0; j < 4; j++) { const w = whole.pull[i * 4 + j] / 255; if (w) s.addScaledVector(v.copy(o).applyMatrix4(rig.mats[whole.bone[i * 4 + j]]), w); } f(s, p.key, o); } }
describe('his joints', () => {
  it('every point is held by bones that add up to one', () => { for (let i = 0; i < whole.pull.length; i += 4) expect(whole.pull[i] + whole.pull[i + 1] + whole.pull[i + 2] + whole.pull[i + 3]).toBe(255); });
  it('each head fits on the body and every corner is a real point', () => { data.heads.forEach((_, t) => { const w = withHead(data, t); expect(w.pos.length).toBe(w.count * 3); expect(w.head.ring.length).toBe(64); for (const p of w.parts) for (let i = p.i; i < p.i + p.in; i++) if (w.idx[i] < p.v || w.idx[i] >= p.v + p.vn) throw new Error(`${p.key} ${i}`); }); });
  it('is light enough for a slow phone', () => { expect(whole.idx.length / 3).toBeLessThan(70000); expect(b.length).toBeLessThan(3e6); });
  // The model's own knee is a little crooked and ours is a straight hinge, so it may move by up to 2 cm.
  it('standing still changes almost nothing', () => { rig.set(REST); let far = 0; each((n, _, w) => { far = Math.max(far, n.distanceTo(w)); }); expect(far).toBeLessThan(0.02); });
  for (const m of MOVES) it(`${m.name}: no broken numbers, nothing under the floor, nothing flying off`, () => {
    for (let k = 0; k < beatsOf(m); k += 0.5) { rig.set(m.at(k)); let low = 9, far = 0; each(n => { low = Math.min(low, n.y); far = Math.max(far, Math.abs(n.x), Math.abs(n.z), n.y); }); expect(Number.isFinite(low + far)).toBe(true); expect(low + 0.86, `beat ${k}`).toBeGreaterThan(-0.05); expect(far, `beat ${k}`).toBeLessThan(1.35); }
  });
  it('a dance, then a pose, all of them, never twice in a row', () => { expect(new Set(ORDER).size).toBe(DANCES.length + POSES.length); ORDER.forEach((m, i) => expect(m).not.toBe(ORDER[(i + 1) % ORDER.length])); });
  it('blending starts and ends exactly on the two poses', () => { const [a, c] = [MOVES[0].at(1), MOVES[3].at(2)]; for (const [k, p] of [[0, a], [1, c]] as const) for (const [n, x] of Object.entries(blend(a, c, k))) expect(x).toBeCloseTo((p as Record<string, number>)[n] ?? 0, 9); });
});

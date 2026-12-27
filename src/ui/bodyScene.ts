import * as THREE from 'three';
import { animalHead } from './headShape';
import type { Theme } from './theme';

export interface Part { key: string; deep: boolean; geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }
/** Small reader for this one file. The stock loader pulls in browser-only parts that break on phones. */
export function parseGlb(buf: ArrayBuffer): Part[] {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), bytes = new Uint8Array(buf, 20, jl);
  let txt = ''; for (let i = 0; i < jl; i += 4096) txt += String.fromCharCode(...bytes.subarray(i, Math.min(jl, i + 4096)));
  const j = JSON.parse(txt), bin = 20 + jl + 8;
  const acc = (i: number) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = a.count * (a.type === 'VEC3' ? 3 : 1), at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const C = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array;
    return new C(buf.slice(at, at + n * C.BYTES_PER_ELEMENT));
  };
  return j.nodes.filter((n: any) => n.mesh !== undefined).flatMap((n: any) => j.meshes[n.mesh].primitives.map((p: any) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3));
    geo.setIndex(new THREE.BufferAttribute(acc(p.indices) as Uint32Array, 1));
    const m = new THREE.Matrix4();
    if (n.matrix) m.fromArray(n.matrix); else m.compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
    return { key: n.extras?.key ?? `_${n.name.split('__')[0]}`, deep: n.extras?.layer === 'deep', geo, matrix: m };
  }));
}

/** Each animal's head, and the body with room for it, made once. */
const READY = new Map<number, { geos: THREE.BufferGeometry[]; head: ReturnType<typeof animalHead> }>();
export class BodyScene {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20); root = new THREE.Group();
  meshes: (THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> & { userData: { key: string; deep: boolean; tint?: [string, string] } })[] = [];
  /** Where the model's own zero point sits in the body. */
  at = new THREE.Vector3(); yaw = 0; target = 0; frame = 0; dead = false; h = 1.8;
  constructor(protected r: THREE.WebGLRenderer, parts: Part[], private after: () => void, tier = 0) {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7a8488, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(1.5, 2.5, 3); this.scene.add(key);
    const inner = new THREE.Group();
    for (const p of parts) { const m = new THREE.Mesh(p.geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })) as any; p.matrix.decompose(m.position, m.quaternion, m.scale); if (p.key === 'rectus_abdominis') m.position.z += 0.014; /* sits behind the oblique sheath otherwise */ m.userData = { key: p.key, deep: p.deep }; this.meshes.push(m); inner.add(m); }
    const box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
    inner.position.sub(c); this.at.copy(inner.position); this.h = box.max.y - box.min.y; this.root.add(inner); this.scene.add(this.root); this.root.updateMatrixWorld(true);
    let kit = READY.get(tier); if (kit && kit.geos.length === this.meshes.length) this.meshes.forEach((m, i) => { m.geometry = kit!.geos[i]; }); else { const head = animalHead(this.meshes, tier); kit = { head, geos: this.meshes.map(m => m.geometry) }; READY.set(tier, kit); }
    for (const b of kit.head) { const m = new THREE.Mesh(b.geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: !!b.geo.attributes.color })) as any; m.position.copy(b.at); m.userData = { key: b.key, deep: false, tint: b.tint }; this.meshes.push(m); this.root.add(m); }
  }
  size(w: number, h: number) { this.r.setSize(w, h, false); this.cam.aspect = w / h; const t = Math.tan((this.cam.fov * Math.PI) / 360); this.cam.position.z = Math.max(this.h / 2, (this.h * 0.52) / 2 / this.cam.aspect) / t * 1.06; this.cam.updateProjectionMatrix(); this.draw(); }
  /** heat: muscle key to 0..1. xray fades the outer layer so deep muscles can be seen. */
  paint(heat: Record<string, number>, t: Theme, xray: boolean) {
    const base = new THREE.Color(t.flesh), hot = new THREE.Color(t.hot), bone = new THREE.Color(t.dark ? '#7C888C' : '#E9EDEA');
    for (const m of this.meshes) {
      const { key, deep } = m.userData, v = heat[key] ?? 0, support = key[0] === '_', mat = m.material;
      m.visible = support || !deep || v > 0;
      mat.color.copy(support && key.includes('skeleton') ? bone : base).lerp(hot, v > 0 ? 0.22 + 0.78 * Math.min(1, v) : 0);
      if (m.userData.tint) mat.color.set(m.userData.tint[t.dark ? 1 : 0]);
      const fade = xray && v === 0 && !(support && key.includes('skeleton'));
      if (mat.transparent !== fade) { mat.transparent = fade; mat.needsUpdate = true; }
      mat.opacity = fade ? 0.16 : 1; mat.depthWrite = !fade; m.renderOrder = fade ? 2 : 1;
    }
    this.draw();
  }
  turn(to: number, now = false) { this.target = to; if (now) this.yaw = to; this.draw(); }
  draw = () => { if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.tick); };
  /** For a scene that moves by itself. True while it has not settled. */
  protected before(): boolean { return false; }
  protected done(_busy: boolean) {}
  private tick = () => {
    this.frame = 0; if (this.dead) return; const busy = this.before();
    const d = this.target - this.yaw; this.yaw = Math.abs(d) < 0.004 ? this.target : this.yaw + d * 0.2;
    this.root.rotation.y = this.yaw; this.r.render(this.scene, this.cam); this.after();
    if (busy || this.yaw !== this.target) this.draw(); this.done(busy || this.yaw !== this.target);
  };
  pick(x: number, y: number): string | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.cam);
    const hit = ray.intersectObjects(this.meshes.filter(m => m.visible && !m.material.transparent), false)[0];
    const k = hit?.object.userData.key as string | undefined; return k && k[0] !== '_' ? k : null;
  }
  free() { this.dead = true; if (this.frame) cancelAnimationFrame(this.frame); this.meshes.forEach(m => { m.material.dispose(); m.geometry.dispose(); }); /* Only lets go of the graphics memory. The shapes stay for next time. */ this.r.dispose(); }
}

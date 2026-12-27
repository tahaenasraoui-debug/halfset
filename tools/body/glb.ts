import * as THREE from 'three';
export interface Part { key: string; deep: boolean; geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }
/** Small reader for the source model. The app itself reads the prepared file that tools/body.mjs makes from it. */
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

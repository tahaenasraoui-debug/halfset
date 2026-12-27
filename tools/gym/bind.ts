/** The pose the furry bodies are built in: arms and legs apart, so nothing that should be apart grows together. Prints one matrix per bone. */
import * as THREE from 'three';
import { Rig, type Pose } from '../../src/ui/rig';
export const BIND: Pose = { La: 74, Ra: 74, Le: 12, Re: 12, Lu: 0.17, Ru: 0.17, Lo: 6, Ro: 6 };
const at = new THREE.Vector3(...(JSON.parse(process.argv[2]) as [number, number, number])), rig = new Rig(at); rig.set(BIND);
console.log(JSON.stringify(rig.mats.map(m => m.clone().transpose().elements)));

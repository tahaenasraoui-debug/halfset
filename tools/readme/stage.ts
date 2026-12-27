/** Draws the pictures in the README from the real 3D body. node tools/readme-art.mjs */
import * as THREE from 'three';
import { BANDS, FORMS } from '../../src/lib/growth';
import { parseGlb } from '../../src/ui/bodyScene';
import { LivingScene } from '../../src/ui/livingScene';
import { MOVES } from '../../src/ui/moves';
const DARK = { bg: '#0F1314', card: '#1A2022', ink: '#EDF1F0', mute: '#9CA8AC', line: '#30393C', edge: '#6C797E', hot: '#FF6B57', hotSoft: '#40211D', onInk: '#0F1314', flesh: '#5A666B', dark: true };
window.requestAnimationFrame = () => 1;
const CAST: [string, number, number, number, number][] = [['Slav squat', 0.5, 0.03, 0.25, -1], ['Disco', 2, 0.25, 0.1, 0], ['Noodle arms', 1.2, 0.45, 0, 1], ['Air guitar', 0.5, 0.65, -0.2, 2], ['Squat kicks', 0.5, 0.82, -0.35, 3], ['Double biceps', 0.5, 1, -0.1, 4]];
const W = 440, H = 560;
async function start() {
  await Promise.all(['C', 'B'].map(f => document.fonts.load(`40px ${f}`))); const file = await (await fetch('/assets/model/body.glb')).arrayBuffer(), gl = document.createElement('canvas'); gl.width = W * 2; gl.height = H * 2;
  const r = new THREE.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); const row = document.querySelector('#row')!;
  CAST.forEach(([name, beat, g, yaw, band], i) => {
    const s = new LivingScene(r, parseGlb(file), () => {}, i) as any; s.size(W * 2, H * 2); const part = { built: g, now: g }, keys = [...new Set<string>(s.meshes.map((m: any) => m.userData.key))];
    s.live({ muscles: Object.fromEntries(keys.map(k => [k, g])), body: g, lungs: part, brain: part, stomach: part, band: BANDS[band]?.color ?? null }, DARK, 'all', false); s.before(); s.strike(MOVES.find(m => m.name === name)!.at(beat)); s.root.rotation.y = yaw; s.r.render(s.scene, s.cam);
    const box = document.createElement('figure'), c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; c.getContext('2d')!.drawImage(gl, 0, 0); box.append(c, Object.assign(document.createElement('figcaption'), { textContent: FORMS[i].name })); row.append(box);
  });
}
Object.assign(window, { start });

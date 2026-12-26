/* Draws the small body pictures from the 3D model. Run after changing the model or the muscle list: node tools/muscle-art.mjs
   Every picture is a grey body plus one see-through layer per muscle, so the app can colour any mix of muscles. */
import { Buffer } from 'node:buffer'; import { createServer } from 'node:http'; import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import { chromium } from 'playwright-core';
const OUT = 'assets/muscles', ts = f => stripTypeScriptTypes(readFileSync(f, 'utf8').split('export class')[0]);
const html = `<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three'; import { parseGlb } from '/scene.js'; import { MUSCLES } from '/muscles.js';
const parts = parseGlb(await (await fetch('/assets/model/body.glb')).arrayBuffer()), r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0);
const scene = new THREE.Scene(), root = new THREE.Group(), inner = new THREE.Group(), meshes = []; scene.add(new THREE.HemisphereLight(0xffffff, 0x7a8488, 1.7)); const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(1.5, 2.5, 3); scene.add(sun);
for (const p of parts) { const m = new THREE.Mesh(p.geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); p.matrix.decompose(m.position, m.quaternion, m.scale); if (p.key === 'rectus_abdominis') m.position.z += 0.014; m.userData = { key: p.key, deep: p.deep }; meshes.push(m); inner.add(m); }
const box = new THREE.Box3().setFromObject(inner), H = box.max.y - box.min.y; inner.position.sub(box.getCenter(new THREE.Vector3())); root.add(inner); scene.add(root);
// centre height and half height as a share of the body, then width and height in pixels
const VIEWS = { front: [0, 0, .515, 216, 432], back: [1, 0, .515, 216, 432], fu: [0, .245, .235, 168, 168], bu: [1, .235, .235, 168, 168], fl: [0, -.21, .27, 168, 168], bl: [1, -.19, .27, 168, 168] };
const cam = new THREE.OrthographicCamera(), all = {};
const px = () => { const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; const x = c.getContext('2d'); x.drawImage(r.domElement, 0, 0); return [c, x, x.getImageData(0, 0, c.width, c.height)]; };
for (const [v, [back, cy, half, w, h]] of Object.entries(VIEWS)) {
  r.setPixelRatio(1); r.setSize(w, h); const hh = half * H, hw = hh * w / h; cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.near = .1; cam.far = 20; cam.position.set(0, cy * H, 5); cam.updateProjectionMatrix(); root.rotation.y = back ? Math.PI : 0;
  const base = (flesh, bone) => { for (const m of meshes) { const s = m.userData.key[0] === '_'; m.visible = s || !m.userData.deep; m.material.colorWrite = true; m.material.color.set(s && m.userData.key.includes('skeleton') ? bone : flesh); } r.render(scene, cam); return px()[0].toDataURL(); };
  all[v + '-light'] = base('#BFC8C9', '#E9EDEA'); all[v + '-dark'] = base('#465156', '#7C888C');
  for (const [id, d] of Object.entries(MUSCLES)) {
    for (const m of meshes) { const on = d.keys.includes(m.userData.key), own = meshes.some(x => d.keys.includes(x.userData.key) && x.userData.deep); m.visible = on || (!own && !m.userData.deep); m.material.colorWrite = on; m.material.color.set('#ffffff'); }
    r.render(scene, cam); const [c, x, img] = px(); let n = 0; for (let i = 0; i < img.data.length; i += 4) { const a = img.data[i + 3]; if (a > 40) n++; const l = img.data[i] / 255; img.data[i + 3] = a * (.5 + .5 * Math.min(1, l * 1.05)); img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; } x.putImageData(img, 0, 0);
    if (n > w * h * .0012) all[v + '-' + id] = [c.toDataURL(), n / (w * h)];
  }
}
window.done = all;
</script>`;
const files = { '/': [html, 'text/html'], '/scene.js': [ts('src/ui/bodyScene.ts'), 'text/javascript'], '/muscles.js': [ts('src/data/muscles.ts'), 'text/javascript'] };
const srv = createServer((q, s) => { const f = files[q.url]; try { s.writeHead(200, { 'content-type': f?.[1] ?? (q.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream') }); s.end(f?.[0] ?? readFileSync('.' + q.url)); } catch { s.end(); } }).listen(8140);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('page error', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto('http://localhost:8140/'); await p.waitForFunction('window.done', null, { timeout: 90000 }); const all = await p.evaluate('window.done'); await b.close(); srv.close();
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true }); const by = {};
for (const [k, x] of Object.entries(all)) { const [d, n] = [x].flat(), [v, ...id] = k.split('-'); writeFileSync(`${OUT}/${k}.png`, Buffer.from(d.split(',')[1], 'base64')); (by[v] ??= []).push([id.join('-'), n]); }
writeFileSync('src/data/muscleArt.ts', `/* Written by tools/muscle-art.mjs from the 3D model. Do not edit by hand. */\nimport type { Muscle } from './muscles';\nexport type View = ${Object.keys(by).map(v => `'${v}'`).join(' | ')};\n/** For each view: the grey body in both themes, then one layer per muscle. */\nexport const ART: Record<View, { light: number; dark: number; on: Partial<Record<Muscle, number>> }> = {\n${Object.entries(by).map(([v, xs]) => `  ${v}: { light: require('../../assets/muscles/${v}-light.png'), dark: require('../../assets/muscles/${v}-dark.png'), on: {\n${xs.filter(x => x[1]).map(([id]) => `    ${id}: require('../../assets/muscles/${v}-${id}.png'),`).join('\n')}\n  } },`).join('\n')}\n};\n`);
writeFileSync('src/data/muscleCover.ts', `/* Written by tools/muscle-art.mjs. The share of each picture that a muscle fills. */\nimport type { Muscle } from './muscles';\nimport type { View } from './muscleArt';\nexport const COVER: Record<View, Partial<Record<Muscle, number>>> = {\n${Object.entries(by).map(([v, xs]) => `  ${v}: { ${xs.filter(x => x[1]).map(([id, n]) => `${id}: ${n.toFixed(4)}`).join(', ')} },`).join('\n')}\n};\n`);
console.log(Object.keys(all).length, 'pictures', Object.fromEntries(Object.entries(by).map(([v, x]) => [v, x.length - 2])));

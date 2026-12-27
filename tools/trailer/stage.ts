/** One picture of the trailer for a given second. tools/trailer.mjs asks for them one by one, so nothing here depends on how fast the computer is. */
import * as THREE from 'three';
import { BANDS, FORMS } from '../../src/lib/growth';
import { readBody } from '../../src/ui/bodyFile';
import { LivingScene, type Focus } from '../../src/ui/livingScene';
import { blend, MOVES, REST } from '../../src/ui/moves';
import type { Pose } from '../../src/ui/rig';

const DARK = { bg: '#0F1314', card: '#1A2022', ink: '#EDF1F0', mute: '#9CA8AC', line: '#30393C', edge: '#6C797E', hot: '#FF6B57', hotSoft: '#40211D', onInk: '#0F1314', flesh: '#465156', dark: true }; // the app's dark theme
window.requestAnimationFrame = () => 1; let clock = 0; Date.now = () => 1.7e12 + clock;
const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, out = (x: number) => 1 - (1 - clamp(x)) ** 3, mix = (a: number, b: number, k: number) => a + (b - a) * k;
interface Bear { from: number; to: number; text: string; focus: Focus; grow: (k: number) => number; yaw: (k: number) => number; band?: (k: number) => string | null; organ?: (k: number) => number; small?: (k: number) => string }
interface Phone { from: number; to: number; text: string; shots: string[]; /** The first picture is read line by line and becomes the second one, with this text. */ read?: string }
const tierAt = (k: number) => { const g = ease(k * 1.08); return g < 0.1 ? 0 : g < 0.28 ? 1 : g < 0.46 ? 2 : g < 0.66 ? 3 : g < 0.88 ? 4 : 5; };
const BEAR: Bear[] = [
  { from: 0, to: 3, text: 'Everyone starts as a cat.', focus: 'all', grow: () => 0.03, yaw: k => mix(0.55, 0, ease(k)) },
  { from: 3, to: 9, text: 'Train every week and he grows.', focus: 'all', grow: k => mix(0.03, 1, ease(k * 1.08)), yaw: k => -0.45 * Math.sin(k * Math.PI * 2), small: k => `Week ${Math.max(1, Math.round(ease(k * 1.08) * 52))}, ${FORMS[tierAt(k)].name.toLowerCase()}` },
  { from: 9, to: 11.5, text: 'Run, and his lungs fill up.', focus: 'lungs', grow: () => 1, yaw: k => mix(0, 0.3, k), organ: k => mix(0.1, 1, ease(k * 1.4)) },
  { from: 11.5, to: 14, text: 'Sleep, and his brain lights up.', focus: 'brain', grow: () => 1, yaw: k => mix(0.2, 0.7, k), organ: k => mix(0.05, 1, ease(k * 1.4)) },
  { from: 14, to: 16.5, text: 'Eat enough, and his stomach glows.', focus: 'stomach', grow: () => 1, yaw: k => mix(0.25, -0.2, k), organ: k => mix(0.05, 1, ease(k * 1.4)) },
  { from: 16.5, to: 19, text: 'New skills, new bandana.', focus: 'band', grow: () => 1, yaw: k => mix(0.75, 0.3, ease(k)), band: k => BANDS[Math.min(BANDS.length - 1, Math.floor(k * BANDS.length))].color },
  { from: 19, to: 21, text: 'Oh, and he dances.', focus: 'all', grow: () => 1, yaw: k => mix(0.5, -0.1, k), band: () => BANDS[4].color },
  { from: 31, to: 34, text: 'Halfset', focus: 'all', grow: () => 1, yaw: k => mix(-0.6, 0.15, out(k)), band: () => BANDS[4].color, small: () => 'Free. No account. Works offline.' },
];
const PHONE: Phone[] = [
  { from: 21, to: 25, text: 'Screenshot your old program.', shots: ['old', 'f2'], read: 'Halfset types it in for you.' },
  { from: 25, to: 26.5, text: 'One tap per set.', shots: ['b1', 'b2'] }, { from: 26.5, to: 28, text: 'Skill trees, or your own path.', shots: ['skills'] },
  { from: 28, to: 29.5, text: 'GPS runs and maps without a signal.', shots: ['live', 'e1'] }, { from: 29.5, to: 31, text: '7,448 foods, all offline.', shots: ['food'] },
];
/** What he does and when, in seconds. Every start is on a beat. */
const SHOW: [number, string][] = [[0, ''], [1, 'Noodle arms'], [3, 'Disco'], [4, 'Running man'], [5, 'Chicken'], [6, 'Squat kicks'], [7, 'Floor slide'], [8, 'Air guitar'], [8.75, ''], [18.99, 'Slav squat'], [20, 'Squat kicks'], [30.9, 'Floss'], [32, 'Twist'], [33, 'Double biceps']];
const poseAt = (t: number): Pose => {
  if (t >= 16.5 && t < 18.9) { const b = t * 2, n = Math.abs(Math.sin(b * Math.PI / 2)); return { nx: 9 * n - 3, nz: 9 * Math.sin(b * Math.PI / 2), sz: -3 * Math.sin(b * Math.PI / 2) }; }
  const i = SHOW.findLastIndex(x => t >= x[0]), at = (j: number, when: number) => MOVES.find(m => m.name === SHOW[j]?.[1])?.at(when * 2) ?? REST, k = (t - SHOW[i][0]) / 0.3; return k < 1 && i > 0 && t < 30.8 || k < 1 && t > 31.5 ? blend(at(i - 1, t), at(i, t), k) : at(i, t);
};
const W = innerWidth, H = innerHeight, tall = H > W, el = (css: string, tag = 'div') => { const e = document.createElement(tag); e.style.cssText = 'position:absolute;' + css; document.body.append(e); return e; };
document.body.style.cssText = `margin:0;overflow:hidden;background:${DARK.bg};color:${DARK.ink};font-family:C`;
const canvas = el(tall ? 'left:0;bottom:60px;width:1080px;height:1400px' : 'right:40px;top:0;width:1000px;height:1080px', 'canvas') as HTMLCanvasElement; canvas.width = tall ? 1080 : 1000; canvas.height = tall ? 1400 : 1080;
const words = el(tall ? 'left:80px;right:80px;top:150px;font-size:118px;line-height:1.02' : 'left:120px;width:740px;top:50%;font-size:124px;line-height:1.02') as HTMLDivElement, small = el(`font-family:B;color:${DARK.mute};font-size:${tall ? 46 : 44}px;` + (tall ? 'left:84px;top:0' : 'left:124px;top:0'));
const phone = el(`width:${tall ? 640 : 456}px;height:${tall ? 1385 : 987}px;border-radius:${tall ? 62 : 46}px;border:10px solid #2A3236;box-sizing:border-box;overflow:hidden;background:#E7EBEA;` + (tall ? 'left:220px;top:470px' : 'right:310px;top:46px')), pics: Record<string, HTMLImageElement> = {};
const beam = document.createElement('div'); beam.style.cssText = `position:absolute;left:0;right:0;height:220px;background:linear-gradient(transparent, #FF6B5766);border-bottom:6px solid #FF6B57`; phone.append(beam);
let s: any, all: any[] = [], keys: string[] = [], last = '';
async function start() {
  // Pictures go under the beam, results above what they came from.
  for (const n of new Set(PHONE.flatMap(p => p.shots))) { const i = new Image(); i.src = `/shots/${n}.png`; await i.decode(); i.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top'; phone.insertBefore(i, beam); pics[n] = i; }
  await Promise.all(['C', 'B'].map(f => document.fonts.load(`40px ${f}`)));
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0);
  const file = await (await fetch('/assets/model/body.bin')).arrayBuffer(); all = FORMS.map((_, i) => new LivingScene(r, readBody(file), () => {}, i)); all.forEach(x => x.size(canvas.width, canvas.height)); s = all[5]; keys = s.keys;
}
function draw(t: number) {
  clock = t * 1000; const b = BEAR.find(x => t >= x.from && t < x.to), p = PHONE.find(x => t >= x.from && t < x.to), c = (b ?? p)!, k = (t - c.from) / (c.to - c.from), half = (c.to - c.from) / 2, turned = !!p?.read && t - c.from >= half, since = t - c.from, left = c.to - t, show = (c.from ? out(since / 0.35) : 1) * (c.to < 34 ? clamp(left / 0.16) : 1);
  words.style.setProperty('text-wrap', 'balance'); const said = turned ? since - half : since; words.textContent = turned ? p!.read! : c.text; words.style.opacity = String(p?.read ? out(said / 0.35) * clamp((turned ? left : half - since) / 0.16) : show); const shift = (1 - out(said / 0.35)) * 26; words.style.fontSize = c.text === 'Halfset' ? (tall ? '210px' : '230px') : tall ? '118px' : '124px'; words.style.transform = `translateY(calc(${tall ? '0px' : '-50%'} + ${c.from ? shift : 0}px))`;
  const sub = b?.small?.(k) ?? ''; small.textContent = sub; small.style.opacity = String(show); const box = words.getBoundingClientRect(); small.style.top = `${box.bottom + 22}px`;
  canvas.style.visibility = b ? 'visible' : 'hidden'; phone.style.visibility = p ? 'visible' : 'hidden';
  if (p) { phone.style.transform = `translateY(${(1 - out(since / 0.45)) * 160}px)`; phone.style.opacity = String(show); const on = p.shots[Math.min(p.shots.length - 1, Math.floor(k * p.shots.length))]; for (const [n, i] of Object.entries(pics)) i.style.visibility = n === on ? 'inherit' : 'hidden'; }
  if (p) {
    // The beam goes down the old program, then the real result of reading it wipes in behind it.
    const y = p.read ? (since - 0.7) / 1.2 : -1, seen = p.read ? out((since - half) / 0.45) : 1; beam.style.visibility = y > 0 && y < 1 && !turned ? 'inherit' : 'hidden'; beam.style.top = `calc(${mix(8, 62, ease(y))}% - 220px)`;
    for (const i of Object.values(pics)) i.style.clipPath = 'none'; if (p.read) { pics[p.shots[0]].style.visibility = seen < 1 ? 'inherit' : 'hidden'; pics[p.shots[1]].style.visibility = turned ? 'inherit' : 'hidden'; pics[p.shots[1]].style.clipPath = `inset(0 0 ${(1 - seen) * 100}% 0)`; }
  } else beam.style.visibility = 'hidden';
  if (!b) return;
  const g = b.grow(k), v = b.organ?.(k) ?? 1, band = b.band?.(k) ?? null, at = BEAR.indexOf(b), was = BEAR[at - 1], tier = at === 0 ? 0 : at === 1 ? tierAt(k) : 5, id = [g, v, band, b.focus, tier].join(); s = all[tier];
  if (id !== last) { last = id; const part = { built: v, now: v }; s.live({ muscles: Object.fromEntries(keys.map(x => [x, g])), body: g, lungs: part, brain: part, stomach: part, band }, DARK, b.focus, false); }
  const to = s.spots[b.focus], from = at === 0 ? s.spots.band : was && b.from < 19 ? s.spots[was.focus] : to, z = at === 0 ? ease((since - 0.7) / 1.9) : ease(since / 0.8), near = at === 0 ? z < 0.98 : b.focus !== 'all'; canvas.style.maskImage = near ? `linear-gradient(${tall ? 'to bottom' : 'to right'}, transparent, #000 14%, #000 88%, transparent)` : 'none'; const zoom = at === 0 ? from.zoom * (to.zoom / from.zoom) ** z : mix(from.zoom, to.zoom, z);
  // The opening pulls back with the head as the fixed point, so it never leaves the picture.
  s.aim = { zoom, y: at === 0 ? from.y - ((from.y - to.y) * to.zoom * z) / zoom : mix(from.y, to.y, z) }; s.eye = { ...s.aim };
  s.before(); s.strike(poseAt(t)); s.root.rotation.y = b.yaw(k); s.r.render(s.scene, s.cam); canvas.style.opacity = String(b.from >= 19 ? out(since / 0.4) : 1);
}
Object.assign(window, { start, draw });

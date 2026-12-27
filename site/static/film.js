// The gym film on the homepage. At every animal the picture loops. In between, the camera walks as far as you scroll.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], here = new URL('.', import.meta.url), stamp = new URL(import.meta.url).search; // the stamp keeps old and new parts of the film apart
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), PAUSE = 0.12, STEP = 1 + PAUSE; // in screen heights: the rest at a stop, and rest plus walk
const calm = matchMedia('(prefers-reduced-motion: reduce)'), upright = matchMedia('(max-aspect-ratio: 5/6)'), thrifty = navigator.connection?.saveData === true;
const DOT = 'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIwAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEAAgAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAK21kYXQSAAoIGAA2iAgQNCAyFRrHh4XhzDDDAoAAAJA1jjx+iCme8A==';
const reads = createImageBitmap(new Blob([Uint8Array.from(atob(DOT), c => c.charCodeAt(0))], { type: 'image/avif' })).then(() => true, () => false);

/** The pictures of one shape, wide or upright. They come in packs, and only the few that are needed are kept unpacked. */
class Film {
  packs = {}; coming = {}; tried = {}; ready = new Map(); busy = new Set(); stills = {}; /** What is on the screen now. */ shown = {};
  constructor(shape, changed) { this.at = new URL(`film/${shape}/`, here); this.changed = changed; this.max = shape === 'tall' ? 10 : 16; this.plan = fetch(new URL(`film.json${stamp}`, this.at)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { this.gone = true; return { w: shape === 'tall' ? 720 : 1600, h: shape === 'tall' ? 1280 : 900, parts: [], marks: [] }; }).then(p => { this.p = p; this.size = Object.fromEntries(p.parts.flatMap(x => [[x.name, x.loop], [`${x.name}-way`, x.way]])); changed(); }); }
  load(key) {
    if (!this.p || this.packs[key] || this.coming[key] || !this.size[key] || performance.now() < (this.tried[key] ?? 0)) return;
    this.coming[key] = fetch(new URL(`${key}.bin${stamp}`, this.at)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { let o = 0; this.packs[key] = this.size[key].map(n => new Blob([new Uint8Array(b, (o += n) - n, n)], { type: 'image/avif' })); this.changed(); }).catch(() => { this.tried[key] = performance.now() + 3000; }).finally(() => { delete this.coming[key]; });
  }
  /** Unpacks these pictures, the first ones first, and forgets the ones that are far away. */
  want(list) {
    for (const [key, i] of list) { const id = `${key}:${i}`; if (this.busy.size > 2) break; if (this.ready.has(id) || this.busy.has(id) || !this.packs[key]?.[i]) continue; this.busy.add(id); createImageBitmap(this.packs[key][i]).then(b => { this.ready.set(id, b); this.changed(); }, () => {}).finally(() => this.busy.delete(id)); }
    if (this.ready.size > this.max) { const keep = new Set(list.map(x => x.join(':'))); for (const [id, b] of this.ready) { if (this.ready.size <= this.max) break; if (!keep.has(id) && id !== this.shown.walk && id !== this.shown.party) { b.close(); this.ready.delete(id); } } }
  }
  /** This picture, or the closest one of the same pack that is ready. */
  near(key, i, reach) { for (let d = 0; d <= reach; d++) for (const k of d ? [i - d, i + d] : [i]) { const b = this.ready.get(`${key}:${k}`); if (b) return [b, k]; } return null; }
  still(name) { const s = this.stills[name] ??= Object.assign(new Image(), { onload: this.changed, src: new URL(`${name}.webp`, this.at) }); return s.complete && s.naturalWidth ? s : null; }
}
const films = {}; let wake = () => {}; const film = () => films[upright.matches ? 'tall' : 'wide'] ??= new Film(upright.matches ? 'tall' : 'wide', () => wake());
const canDraw = async () => !calm.matches && !thrifty && await reads;

/* The walk through the gym. */
const walk = $('.walk'), view = $('.view'), canvas = $('.film canvas'), c = canvas.getContext('2d', { alpha: false }), stops = $$('.stop'), names = stops.map(s => s.dataset.who), faces = $$('.way a'), wires = $('.wires'), last = stops.length - 1;
let H = 1, top = 0, seen = true, moves = false, held = false, at = 0, goal = 0, dir = 1, phase = 0, then = 0, frame = 0, drawn = '', ghost = null, ghostAt = 0, ghostFor = 1, touched = 0, shownStop = 0, points = null, glide = 0, finger = false;
const measure = () => { H = view.offsetHeight; top = walk.getBoundingClientRect().top + scrollY; const f = film(); if (f.p) { canvas.width = f.p.w; canvas.height = f.p.h; } drawn = ''; points = null; wake(); };
/** How far the walk is: whole numbers are stops. */
const where = () => { const u = Math.max(0, scrollY - top) / H / STEP, a = Math.floor(u); return Math.min(last, a + clamp(((u - a) * STEP - PAUSE), 0, 1)); }, place = i => top + (i ? i * STEP + PAUSE / 2 : 0) * H;
// The camera was filmed with a very soft start and stop. Under a finger it has to answer sooner.
const quint = x => x * x * x * (x * (x * 6 - 15) + 10), soft = x => x * x * (3 - 2 * x), even = f => { let a = 0, b = 1; const y = 0.35 * f + 0.65 * soft(f); for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (quint(m) < y) a = m; else b = m; } return (a + b) / 2; };

/** Keeps what is on the screen, to fade from it into the next picture. */
const keep = (now, long) => { if (!canvas.classList.contains('on')) return; ghost ??= document.createElement('canvas'); ghost.width = canvas.width / 2; ghost.height = canvas.height / 2; ghost.getContext('2d').drawImage(canvas, 0, 0, ghost.width, ghost.height); ghostAt = now; ghostFor = long; };
const over = now => { if (!ghost) return; const k = 1 - (now - ghostAt) / ghostFor; if (k > 0) { c.globalAlpha = k; c.drawImage(ghost, 0, 0, canvas.width, canvas.height); c.globalAlpha = 1; } else ghost = null; };

function draw(now) {
  const f = film(); if (!f.p) return false; if (canvas.width !== f.p.w) { canvas.width = f.p.w; canvas.height = f.p.h; }
  const w = f.p.w, h = f.p.h, near = Math.round(at), still = Math.abs(at - near) < 0.004;
  if (!moves || f.gone) { // Still pictures: with reduced motion, to save data, or in a browser that cannot read the film.
    const n = Math.round(goal), s = f.still(names[n]); if (!s || drawn === `still:${n}`) return false; c.drawImage(s, 0, 0, w, h); drawn = `still:${n}`; canvas.classList.add('on'); return false; }
  let key = names[near], i = Math.floor(phase) % 36, list;
  if (still) list = [0, 1, 2, 3].map(d => [key, (i + d) % 36]).concat([[`${names[near + 1]}-way`, 1], [`${names[near + 1]}-way`, 2]]);
  else { const a = Math.floor(at), way = `${names[a + 1]}-way`, n = f.size[way].length, d = goal >= at ? 1 : -1; i = Math.round(even(at - a) * n); key = way; if (i >= n) { key = names[a + 1]; i = 0; } list = [[key, i]]; for (let k = 1; k < 7; k++) { const j = i + d * k; list.push(j >= n ? [names[a + 1], j - n] : j < 0 ? [names[a], 36 + j] : [way, j]); } }
  // What will be needed next: this stop, the way on and the stop after it, then the way back.
  const a = still ? near : Math.floor(at); for (const k of still ? [names[near], `${names[near + 1]}-way`, names[near + 1], `${names[near]}-way`] : [`${names[a + 1]}-way`, names[a + 1], names[a]]) { if (f.packs[k] || !f.size[k]) continue; f.load(k); if (still) break; }
  f.want(list); const hit = f.near(key, i, still ? 2 : 6);
  if (!hit) { if (f.packs[key]) return false; // unpacking takes a moment, the picture before stays
    const from = f.still(names[a]), to = f.still(names[Math.min(last, a + 1)]); if (!from || !to) return false; // not downloaded yet: a slanted wipe from one still picture to the next
    const k = at - a; c.drawImage(from, 0, 0, w, h); if (k > 0.002) { const x = w * (1.2 - 1.4 * soft(k)), s = h * 0.18; c.save(); c.beginPath(); c.moveTo(x + s, 0); c.lineTo(w * 1.5, 0); c.lineTo(w * 1.5, h); c.lineTo(x - s, h); c.clip(); c.drawImage(to, 0, 0, w, h); c.restore(); } over(now); drawn = ''; canvas.classList.add('on'); return !!ghost; }
  const id = `${key}:${hit[1]}`; if (id === drawn && !ghost) return false;
  const was = f.shown.walk; if (!ghost && drawn && was && !still && !was.includes('-way') && key.includes('-way')) keep(now, 170); // leaving a loop halfway
  c.drawImage(hit[0], 0, 0, w, h); over(now);
  drawn = id; f.shown.walk = id; canvas.classList.add('on'); if (still) wire(f, near, hit[1]); return !!ghost;
}

/** Thin lines from the tags to the muscles that work. */
function wire(f, n, i) {
  const m = f.p.marks[n - 1]; if (!m || upright.matches || innerWidth < 1000) { if (points !== null) { wires.replaceChildren(); points = null; } return; }
  if (points?.n !== n) { const v = view.getBoundingClientRect(); points = { n, w: v.width, h: v.height, tags: $$('.tags li[data-m]', stops[n]).map(li => { const r = li.getBoundingClientRect(); return { m: li.dataset.m, x: r.left - v.left, y: r.top - v.top + r.height / 2 }; }) }; wires.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`); wires.innerHTML = '<path class="under"/><path class="over"/><path class="ends"/>'; }
  const k = Math.max(points.w / f.p.w, points.h / f.p.h), ox = (points.w - f.p.w * k) / 2, oy = (points.h - f.p.h * k) / 4; let d = '', e = '';
  for (const t of points.tags) { const [x, y] = m[t.m]?.[i] ?? []; if (x === undefined) continue; const px = (x * f.p.w * k + ox).toFixed(1), py = (y * f.p.h * k + oy).toFixed(1); d += `M${t.x - 2} ${t.y}h-18L${px} ${py}`; e += `M${px} ${py}h.01`; }
  wires.children[0].setAttribute('d', d); wires.children[1].setAttribute('d', d); wires.children[2].setAttribute('d', e);
}

function show(n) {
  shownStop = n; stops.forEach((s, i) => s.classList.toggle('on', i === n)); view.classList.toggle('open', n === 0 || (n < 0 && at < 0.5)); const k = Math.round(goal); faces.forEach((a, i) => { if (i === k - 1) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
function run(now) {
  frame = 0; const dt = Math.min(100, now - then); then = now; goal = where(); if (moves && Math.abs(goal - at) > 1.4) { keep(now, 380); at = goal; } at += moves ? (goal - at) * (1 - Math.exp(-dt / 65)) : goal - at; if (Math.abs(goal - at) < 0.002) at = goal;
  const near = Math.round(at), still = Math.abs(at - near) < 0.004, rest = held || now - touched > 60000; if (!still) phase = 0; else if (!rest && moves && film().packs[names[near]]) phase += dt * 0.018;
  const n = Math.abs(at - near) < 0.14 || !moves ? Math.round(moves ? at : goal) : -1, k = Math.round(goal); if (n !== shownStop || run.k !== k) { run.k = k; if (n >= 0 && n !== shownStop) points = null; show(n); } wires.classList.toggle('on', n > 0 && still && moves);
  const more = draw(now); if (seen && !document.hidden && (more || at !== goal || (moves && still && !rest))) frame = requestAnimationFrame(run);
}
wake = () => { if (!frame && seen) { then = performance.now() - 16; frame = requestAnimationFrame(run); } party?.wake(); };

/** When the scroll ends between two stops, the page walks on to the next one by itself. */
const stop = () => { cancelAnimationFrame(glide); glide = 0; };
function settle() { if (finger || calm.matches || glide) return; const s = where(), a = Math.floor(s), k = s - a; if (!k || s >= last) return; go(dir > 0 ? (k > 0.03 ? a + 1 : a) : (k < 0.97 ? a : a + 1)); }
function go(i) { stop(); const from = scrollY, way = place(i) - from, long = Math.min(1500, 320 + 620 * Math.abs(way) / H); if (calm.matches || Math.abs(way) > H * 2.6) { scrollTo({ top: place(i), behavior: 'instant' }); return; } let t0 = 0; const move = now => { t0 ||= now; const k = Math.min(1, (now - t0) / long); scrollTo({ top: from + way * (1 - (1 - k) ** 3 * (1 + 0.6 * k)), behavior: 'instant' }); glide = k < 1 ? requestAnimationFrame(move) : 0; }; glide = requestAnimationFrame(move); }
let quiet = 0, before = scrollY; const alive = () => { const slept = performance.now() - touched > 60000; touched = performance.now(); if (slept) wake(); };
addEventListener('scroll', () => { const y = scrollY; if (y !== before) dir = y > before ? 1 : -1; before = y; touched = performance.now(); if (seen) wake(); clearTimeout(quiet); if (!glide) quiet = setTimeout(settle, 150); }, { passive: true });
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { stop(); alive(); }, { passive: true }); addEventListener('pointermove', alive, { passive: true });
addEventListener('touchstart', () => { finger = true; }, { passive: true }); for (const e of ['touchend', 'touchcancel']) addEventListener(e, x => { finger = x.touches.length > 0; clearTimeout(quiet); quiet = setTimeout(settle, 150); }, { passive: true });
const jump = h => { const i = stops.findIndex(s => s.id === h); if (i < 0) return false; go(i); return true; };
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && jump(a.hash.slice(1))) { e.preventDefault(); history.replaceState(null, '', a.hash); } });
stops[0].addEventListener('focusin', () => { if (where() > 0) go(0); });
const hold = $('.hold'), mark = () => { hold.setAttribute('aria-label', held ? 'Play the film' : 'Pause the film'); hold.classList.toggle('off', held); }; hold.addEventListener('click', () => { held = !held; mark(); wake(); });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(walk); document.addEventListener('visibilitychange', wake);

/* The party at the end: one loop, only while it is on the screen. */
const party = (() => {
  const box = $('.party'), cv = $('canvas', box), g = cv.getContext('2d', { alpha: false }); let on = false, close = false, raf = 0, t0 = 0, done = -1;
  const tick = now => { raf = 0; const f = film(); if (!on || !moves || !f.p) return; if (cv.width !== f.p.w) { cv.width = f.p.w; cv.height = f.p.h; } t0 ||= now; const i = held ? Math.max(0, done) : Math.floor((now - t0) * 0.018) % 36; if (i !== done) { f.want([0, 1, 2, 3].map(d => ['party', (i + d) % 36])); const hit = f.near('party', i, 2); if (hit) { g.drawImage(hit[0], 0, 0, f.p.w, f.p.h); f.shown.party = `party:${hit[1]}`; done = i; cv.classList.add('on'); } } if (!held) raf = requestAnimationFrame(tick); };
  const me = { wake() { if (close && moves) film().load('party'); if (on && !raf) raf = requestAnimationFrame(tick); } };
  new IntersectionObserver(([e]) => { close = e.isIntersecting; me.wake(); }, { rootMargin: '120% 0px' }).observe(box); new IntersectionObserver(([e]) => { on = e.isIntersecting; me.wake(); }).observe(box); return me;
})();

const setup = async () => { measure(); moves = await canDraw(); document.documentElement.classList.toggle('calm', calm.matches); hold.hidden = !moves; await film().plan; measure(); }; calm.addEventListener('change', setup); upright.addEventListener('change', () => { canvas.classList.remove('on'); ghost = null; setup(); });
addEventListener('resize', measure); mark(); touched = performance.now(); await setup(); at = goal = where(); if (location.hash) jump(location.hash.slice(1)); wake();

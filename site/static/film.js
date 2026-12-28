// The gym film on the homepage. In front of every animal a clip of two seconds repeats. When the page moves on, the camera walks to the next animal, and that walk is a clip too.
// They are real videos, so the device plays them with its own video chip. This file only decides which clip lies on top.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], here = new URL('.', import.meta.url), stamp = new URL(import.meta.url).search; // the stamp keeps old and new parts of the film apart
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), now = () => performance.now(), PAUSE = 0.12, STEP = 1 + PAUSE, HURRY = 1.7; // STEP: from one animal to the next, in screen heights
const calm = matchMedia('(prefers-reduced-motion: reduce)'), upright = matchMedia('(max-aspect-ratio: 5/6)'), thrifty = navigator.connection?.saveData === true;
const walk = $('.walk'), view = $('.view'), stops = $$('.stop'), names = stops.map(s => s.dataset.who), faces = $$('.way a'), wires = $('.wires'), hold = $('.hold'), feast = $('.party'), last = stops.length - 1;
let moves = false, held = false, awake = true, seen = true; // moves: this browser shows the film at all, held: the pause button

/** The clips of one shape, wide or upright. A clip is loaded whole before it plays, so it never gets stuck halfway. */
class Film {
  url = {}; coming = new Set(); wait = {}; again = {}; stills = {}; plan = null;
  constructor(shape) { this.at = new URL(`film/${shape}/`, here); const ask = () => fetch(new URL(`film.json${stamp}`, this.at)).then(r => r.json()).then(p => { this.plan = p; }).then(() => { next(); revel(); }, () => { setTimeout(ask, 5000); }); ask(); }
  /** Loads what is missing from this list, the first ones first and never more than two at once. */
  load(list) {
    for (const n of list) { if (this.url[n] || this.coming.has(n) || now() < (this.again[n] ?? 0)) continue; if (this.coming.size > 1) return;
      this.coming.add(n); fetch(new URL(`${n}.mp4${stamp}`, this.at)).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => { this.url[n] = URL.createObjectURL(b); }, () => { const w = this.wait[n] = (this.wait[n] ?? 2000) * 2; this.again[n] = now() + w; setTimeout(next, w + 50); }).finally(() => { this.coming.delete(n); next(); revel(); }); }
  }
  /** The first picture of a clip, for when the film may not or cannot play. */
  still(n) { return this.stills[n] ??= (async () => { const i = new Image(); i.alt = ''; i.src = new URL(`${n}.webp${stamp}`, this.at); try { await i.decode(); } catch { delete this.stills[n]; return null; } return i; })(); }
}
const films = {}, film = () => films[upright.matches ? 'tall' : 'wide'] ??= new Film(upright.matches ? 'tall' : 'wide');

/** A pile of clips. Every clip that may be needed soon has a player of its own, and the newest lies on top. */
class Pile {
  made = new Map(); soon = null; armed = null; high = 1; lead = 0.04; // soon: started, but without a picture yet, armed: its successor is set, lead: how much earlier a clip has to start, in seconds
  constructor(box, needed, changed) { this.box = box; this.first = this.top = $('img', box); this.needed = needed; this.changed = changed; }
  /** The player of a clip, or nothing while the clip is not loaded. A plus sign stands for the second player of the same clip. */
  clip(n) {
    if (this.made.has(n)) return this.made.get(n); const { plan, url } = film(), src = url[n.replace('+', '')]; if (!src || !plan) return null; const v = document.createElement('video');
    for (const a of ['muted', 'playsinline', 'disablepictureinpicture', 'disableremoteplayback']) v.setAttribute(a, ''); v.muted = true; v.preload = 'auto'; v.tabIndex = -1; v.dataset.clip = n; v.over = plan.over; v.src = src; this.box.append(v); this.made.set(n, v); return v;
  }
  /** Seconds until the end. After it, every clip runs on into the first pictures of the one that follows, so the two can change places while they play in step. */
  left(v) { return v.duration - v.over - v.currentTime; }
  /** Starts a clip from its first picture, still below the others, and calls back as soon as that picture is there. A later start replaces this one. */
  start(v, ready) {
    this.soon = v; if (this.top !== v) v.style.zIndex = 0; v.classList.add('on'); if (v.currentTime > 0) v.currentTime = 0; const t0 = now();
    const once = () => { if (this.soon !== v) return; this.soon = null; const late = this.top.localName === 'video' ? -this.left(this.top) - v.currentTime : 1; if (Math.abs(late) < 0.15) this.lead = clamp(this.lead + late / 2, 0, 0.12); ready(); }; // not in step: next time a bit earlier or later
    v.play()?.catch(e => { if (this.soon !== v || e.name === 'AbortError') return; this.soon = null; refused(e.name); });
    v.requestVideoFrameCallback?.(once); const look = () => { if (this.soon !== v) return; if (v.currentTime > 0.03 || now() - t0 > 800) once(); else requestAnimationFrame(look); }; requestAnimationFrame(look);
  }
  lay(el) { if (!el.isConnected) this.box.append(el); el.style.zIndex = ++this.high; el.classList.add('on'); this.top = el; this.armed = null; }
  /** Blends the first picture of a walk into the loop it leaves. The camera stands at the same place in both, so the room stays sharp and only the animals glide from one pose into the other. As soon as that has begun, `go` sets the camera off. */
  melt(v, go) { this.soon = null; this.lay(v); const a = v.animate({ opacity: [0, 1] }, { duration: 70 }); a.ready.then(go, () => {}); a.finished.then(() => this.tidy(v), () => {}); }
  /** Puts a layer on top: at once, with a fade, or with a slanted wipe towards where the page goes. */
  async raise(el, how = 'now', d = 1) {
    this.lay(el); const full = 'polygon(0% 0%, 118% 0%, 100% 100%, -18% 100%)', edge = d > 0 ? 'polygon(118% 0%, 118% 0%, 100% 100%, 100% 100%)' : 'polygon(0% 0%, 0% 0%, -18% 100%, -18% 100%)';
    await (how === 'now' ? new Promise(r => { setTimeout(r, 90); }) : el.animate(how === 'fade' ? { opacity: [0, 1] } : { clipPath: [edge, full] }, how === 'fade' ? { duration: 200, easing: 'ease-out' } : { duration: 460, easing: 'cubic-bezier(.65,0,.15,1)' }).finished.catch(() => {})); this.tidy(el);
  }
  /** Once the new layer is really there, the others go. */
  tidy(el) {
    if (this.top !== el) return; if (this.soon === el) { requestAnimationFrame(() => this.tidy(el)); return; }
    // Only the clips around the camera keep a player, a cheap phone has just a few of them. The others go back to their first picture and wait there.
    const keep = this.needed(); for (const x of [...this.box.children]) { if (x === el || x === this.soon || x.localName === 'picture') continue; const k = x.dataset.clip; if (x.localName === 'img') x.remove(); else if (this.made.get(k) !== x || !keep.includes(k)) { if (this.made.get(k) === x) this.made.delete(k); this.drop(x); } else if (x.classList.contains('on')) { x.classList.remove('on'); x.pause(); x.currentTime = 0; } }
  }
  drop(v) { v.onended = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  /** Whether a clip that repeats is on top, and not a walk or a still picture. */
  get loops() { return this.top.localName === 'video' && !this.top.dataset.clip.includes('-'); }
  /** Shows this clip again and again. */
  repeat(n) { const v = this.clip(n), t = this.top; if (!v) return; if (t === v || t === this.made.get(`${n}+`)) { if (this.armed !== t) this.relay(t, n); } else if (this.soon !== v) this.start(v, () => { this.raise(v); this.changed(); }); }
  /** A video that starts over stands still for a moment. So there are two players, and at the end of one the other one takes over. */
  relay(v, n) {
    this.armed = v; const w = this.clip(v.dataset.clip === n ? `${n}+` : n), over = () => { if (this.top === v && !this.soon) this.start(w, () => { this.raise(w); this.changed(); }); }; v.onended = over;
    const wait = () => { if (this.top !== v || v.ended) return; const left = this.left(v); if (v.paused) v.addEventListener('play', wait, { once: true }); else if (left > 0.3) setTimeout(wait, left * 1000 - 200); else if (left > this.lead) requestAnimationFrame(wait); else over(); }; wait();
  }
  power(on) { const v = this.top; if (!this.loops) return; if (on && v.paused) v.play()?.catch(() => {}); else if (!on && !v.paused) v.pause(); }
  /** Forgets all players. What is on top stays until something new is there, or goes at once. */
  reset(empty) { if (empty) { for (const v of $$('video', this.box)) this.drop(v); this.top = this.first; } this.made = new Map(); this.soon = this.armed = null; }
}
/** A phone that saves its battery does not play by itself: still pictures, until someone presses play. A device that cannot play this film at all only gets the pictures. */
const refused = why => { going = null; to = -1; if (why === 'NotAllowedError') { held = true; mark(); } else { moves = false; hold.hidden = true; } next(); };

/* The camera. */
let cur = 0, to = -1, want = 0, going = null, turn = 0; // cur: where it stands, to: where it walks (-1 while it stands), want: where the page is, going: the clip of the walk
const pile = new Pile($('.clips', view), () => { const n = to < 0 ? cur : to; return [names[n], `${names[n]}+`, names[cur], `${names[n + 1]}-way`, `${names[n]}-back`]; }, () => rest()), power = () => pile.power(seen && awake && !held && !document.hidden); // it repeats only while someone is there to see it
/** Takes the camera one step closer to where the page wants it. Runs whenever something changed. */
function next() {
  const f = film(), n = to < 0 ? cur : to; if (moves && seen) f.load([names[n], n < last && `${names[n + 1]}-way`, names[n + 1], n > 0 && `${names[n]}-back`, names[n - 1]].filter(Boolean));
  if (to >= 0) { if (going) going.playbackRate = want === to ? 1 : HURRY; return; } if (want === cur) { rest(); return; }
  const d = Math.sign(want - cur), v = moves && !held && Math.abs(want - cur) < 3 && pile.clip(d > 0 ? `${names[cur + 1]}-way` : `${names[cur]}-back`); if (v) step(cur + d, v); else cut(want, d);
}
/** At a stop: the clip of this animal repeats, and the ways on and back are ready to go. A phone only prepares the one in the direction it came from last. */
function rest() {
  if (cur < last && !film().url[`${names[cur + 1]}-way`]) film().still(names[cur + 1]); if (!moves || to >= 0) return; const few = upright.matches; if (cur < last && (dir > 0 || !few || !cur)) pile.clip(`${names[cur + 1]}-way`); if (cur && (dir < 0 || !few || cur === last)) pile.clip(`${names[cur]}-back`);
  if (!held) pile.repeat(names[cur]); power(); if (pile.loops) trace(pile.top);
}
/** One walk. Its clip begins with the first picture of the stop it leaves and ends right before the first picture of the next one. */
function step(n, v) {
  const middle = pile.loops && pile.top.currentTime > 0.07 && Math.abs(pile.left(pile.top)) > 0.07, prompt = middle && v.readyState > 1 && !v.seeking && !v.currentTime; to = n; going = v; v.playbackRate = want === n ? 1 : HURRY; show(-1);
  const run = () => going === v && pile.start(v, () => {
    if (!prompt) pile.raise(v); pile.clip(names[n]); const t0 = now(); let said = false;
    const follow = () => { if (going !== v) return; const left = pile.left(v); if (!said && want === n && left < 0.42) { said = true; show(n); }
      if (!v.ended && left > pile.lead * v.playbackRate && now() - t0 < 4000) { requestAnimationFrame(follow); return; } cur = n; to = -1; going = null; pushed(); if (want === n && !said) show(n); next(); }; requestAnimationFrame(follow);
  }); if (prompt) pile.melt(v, run); else run(); // at the start or the end of a loop the poses are the same, so there the walk just takes over in step
}
/** Straight to a stop: it is further away, or its walk is not loaded or not wanted. */
async function cut(n, d) {
  const my = ++turn, v = moves && !held && pile.clip(names[n]); to = n; going = null; show(-1);
  const lay = async el => { cur = n; show(n); await pile.raise(el, calm.matches ? 'now' : held ? 'fade' : 'wipe', d); if (my === turn) { to = -1; next(); } }; if (v) { pile.start(v, () => lay(v)); return; }
  const s = await film().still(names[n]); if (my !== turn) return; if (s && want === n) lay(s); else { to = -1; if (want === n) { cur = n; show(n); } next(); }
}
function show(n) { stops.forEach((s, i) => s.classList.toggle('on', i === n)); view.classList.toggle('open', (to < 0 ? cur : to) === 0); wires.classList.remove('on'); points = lines = null; }
const zoomed = () => visualViewport?.scale > 1.01, grip = () => { view.style.touchAction = want > 0 && want < last && !zoomed() ? 'pan-x pinch-zoom' : ''; }; // between the first and the last animal a finger never scrolls the page itself
const point = () => { grip(); faces.forEach((a, i) => { if (i === want - 1) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };

/* Thin lines from the tags to the muscles that work, where there is room for them. They follow every picture of the clip. */
let points = null, lines = null;
function trace(v) {
  const p = film().plan, m = p?.marks[cur - 1]; if (lines === v || !m || !Object.keys(m).length || !wires.getClientRects().length) return; lines = v;
  const each = (_, about) => { if (lines !== v) return; wire(p, m, (about?.mediaTime ?? v.currentTime) * p.fps); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(each); else requestAnimationFrame(each); }; each();
}
function wire(p, m, at) {
  if (!points) { const v = view.getBoundingClientRect(); points = { w: v.width, h: v.height, tags: $$('.tags li[data-m]', stops[cur]).map(li => { const r = li.getBoundingClientRect(); return { m: li.dataset.m, x: r.left - v.left, y: r.top - v.top + r.height / 2 }; }) }; wires.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`); wires.innerHTML = '<path class="under"/><path class="over"/><path class="ends"/>'; wires.classList.add('on'); }
  const k = Math.max(points.w / p.w, points.h / p.h), ox = (points.w - p.w * k) / 2, oy = (points.h - p.h * k) / 4, i = Math.floor(at), f = at - i; let d = '', e = '';
  for (const t of points.tags) { const l = m[t.m]; if (!l) continue; const a = l[i % l.length], b = l[(i + 1) % l.length], px = ((a[0] + (b[0] - a[0]) * f) * p.w * k + ox).toFixed(1), py = ((a[1] + (b[1] - a[1]) * f) * p.h * k + oy).toFixed(1); d += `M${t.x - 2} ${t.y}h-18L${px} ${py}`; e += `M${px} ${py}h.01`; }
  wires.children[0].setAttribute('d', d); wires.children[1].setAttribute('d', d); wires.children[2].setAttribute('d', e);
}

/* The page. The picture stays in place while the page scrolls through the walk, so the scroll position only stands for an animal. The camera sets off at the first push, and once it is quiet the page is put exactly at that animal, which nobody sees. */
let H = 1, W = 0, top = 0, room = 0, dir = 1, before = scrollY, quiet = 0, led = -1, kept = -1, later = 0, hand = null, touched = 0, nap = 0; // led: the page was put at this stop, kept: it stays there while the window changes
const place = i => top + (i ? i * STEP + PAUSE / 2 : 0) * H, inside = y => y - top <= room + 2;
/** The stop a position belongs to. A small push towards the next one is enough. */
const aim = (y, d) => { let a = 0; while (a < last && place(a + 1) <= y + 1) a++; const push = Math.max(26, H * 0.03); return a === last ? last : a + (d > 0 ? y - place(a) > push : place(a + 1) - y <= push); };
// One flick of the wheel or the touchpad is one animal, although it may roll on for a second. Whoever keeps pushing keeps walking.
// Inside the walk the page itself does not scroll for this. A slow computer would scroll late, and then one push could count twice.
let from = 0, since = 0, rolled = -1e9, speed = 0, low = 0, sum = 0, way = 1, own = false, coast = false; // from: where this push began, speed: of the wheel in pixels a second, low: the slowest it was since, sum: how far it went, way: up or down, own: the walk takes this push, coast: the page rolls from it instead
const pinned = () => scrollY <= place(last) + 2 && !zoomed(), free = d => (d > 0 ? want < last : want > 0);
function wheel(e, mine) {
  const by = e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) ? 0 : e.deltaY * (e.deltaMode === 1 ? 32 : 1); if (!by) return; const t = now(), d = Math.sign(by), s = speed * Math.exp((rolled - t) / 120) + Math.abs(by) * 8.3;
  if (t - rolled > 140 || d !== way || (t - since > 300 && s > low * 1.8 + 250)) { from = to >= 0 && d === Math.sign(to - cur) && !(going?.currentTime > going?.duration / 2) ? cur : want; since = t; sum = 0; own = mine && e.cancelable && pinned() && free(d); }
  low = t - since < 300 ? s : Math.min(low, s); speed = s; rolled = t; way = d;
  if (!own) { coast = true; if (inside(scrollY)) heading(scrollY + by, d); calmer(); return; }
  e.preventDefault(); const was = sum; sum += by; const far = Math.max(26, H * 0.03); if (Math.abs(was) < far && Math.abs(sum) >= far) { const n = clamp(from + d, 0, last); if (n !== want) go(n); }
}
for (const x of [view, $('.bar')]) x.addEventListener('wheel', e => wheel(e, true), { passive: false }); addEventListener('wheel', e => { if (!e.target.closest?.('.view,.bar')) wheel(e, false); }, { passive: true });
/** The end of a walk while somebody still pushes: on to the next animal, and after the last one the page scrolls. */
const pushed = () => { const t = now(); if (t - rolled > 160 || speed < 500 || want !== cur) return; since = t; from = cur; if (!own) { if (led < 0) heading(); } else if (free(way)) { want = cur + way; point(); put(want); } else own = false; };
// The same for the keys that scroll.
addEventListener('keydown', e => {
  const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key]; if (!d || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !pinned() || !free(d) || e.target.closest?.('button,input,select,textarea,video,summary')) return;
  e.preventDefault(); if (!e.repeat || to < 0) go(want + d);
});
function heading(y = scrollY, d = dir) { const n = aim(y, d), w = inside(y) && coast && Math.abs(n - from) < 3 ? clamp(n, from - 1, from + 1) : n; if (d > 0 ? w > want : w < want) { want = w; point(); next(); } }
const put = n => { const y = place(n); if (Math.abs(y - scrollY) > 1) { led = n; scrollTo({ top: y, behavior: 'instant' }); } }, go = n => { want = from = n; point(); put(n); next(); };
function settle() { if (hand || kept >= 0) return; if (view.offsetWidth !== W) { resized(); calmer(); return; } const mine = led >= 0, y = scrollY; led = -1; heading(); coast = false; if (!mine && inside(y) && (want < last || y < place(last)) && Math.abs(y - place(want)) > 2) put(want); }
const calmer = () => { clearTimeout(quiet); quiet = setTimeout(settle, 140); }, alive = () => { const t = now(); if (awake && t - touched < 1000) return; touched = t; clearTimeout(nap); nap = setTimeout(() => { awake = false; power(); }, 60000); if (!awake) { awake = true; power(); } };
addEventListener('scroll', () => { const y = scrollY; if (led >= 0 && Math.abs(y - place(led)) > 2) led = -1; if (y !== before) dir = y > before ? 1 : -1; before = y; alive(); if (led < 0 && kept < 0 && view.offsetWidth === W) heading(); calmer(); }, { passive: true }); // while the window turns, browsers move the page by themselves, and that is not a push
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { led = kept = -1; if (e === 'touchstart') { from = want; coast = true; } alive(); }, { passive: true, capture: true }); addEventListener('pointermove', alive, { passive: true });
// A finger: one swipe, one animal. Before the first and after the last animal the page scrolls as always, and so does a page that was zoomed in.
view.addEventListener('touchstart', e => { const t = e.touches[0]; hand = { x: t.clientX, y: t.clientY, own: e.touches.length > 1 || zoomed() ? false : null, done: false }; }, { passive: true });
view.addEventListener('touchmove', e => {
  if (!hand || hand.own === false) return; const t = e.touches[0], x = hand.x - t.clientX, y = hand.y - t.clientY; if (hand.own === null) { if (Math.hypot(x, y) < 2) return; hand.own = Math.abs(y) > Math.abs(x) && inside(scrollY) && (y > 0 ? want < last : want > 0); if (!hand.own) return; }
  if (e.cancelable) e.preventDefault(); if (!hand.done && Math.abs(y) > 18) { hand.done = true; go(clamp(want + Math.sign(y), 0, last)); }
}, { passive: false });
for (const e of ['touchend', 'touchcancel']) view.addEventListener(e, x => { if (!x.touches.length) { hand = null; calmer(); } }, { passive: true });
const find = h => stops.findIndex(s => s.id && `#${s.id}` === h);
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'), i = a ? find(a.hash) : -1; if (i >= 0) { e.preventDefault(); go(i); history.replaceState(null, '', a.hash); } });
stops[0].addEventListener('focusin', () => { if (want > 0) go(0); });
const mark = () => { hold.setAttribute('aria-label', held ? 'Play the film' : 'Pause the film'); hold.classList.toggle('off', held); }; hold.addEventListener('click', () => { held = !held; mark(); power(); next(); revel(); });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; power(); if (seen) next(); }).observe(walk); for (const [t, e] of [[document, 'visibilitychange'], [window, 'pageshow']]) t.addEventListener(e, () => { power(); revel(); });

/* The party at the end: one clip, only while it is on the screen. */
let close = false, there = false; const party = new Pile($('.clips', feast), () => ['party', 'party+'], () => revel());
function revel() { if (!close || !moves) return; film().load(['party']); const on = there && !held && !document.hidden; if (on) party.repeat('party'); party.power(on); }
new IntersectionObserver(([e]) => { close = e.isIntersecting; revel(); }, { rootMargin: '120% 0px' }).observe(feast); new IntersectionObserver(([e]) => { there = e.isIntersecting; revel(); }).observe(feast);

const measure = () => { H = view.offsetHeight; W = view.offsetWidth; top = walk.getBoundingClientRect().top + scrollY; room = walk.offsetHeight - H; points = null; };
/** A phone that turned or a window of another size: the same animal stays. Some browsers move the page once more afterwards, so it is put back again. */
function resized() { const h = H, n = kept >= 0 ? kept : !hand && inside(before) ? want : -1; measure(); if (n < 0 || (h === H && kept < 0)) return; kept = n; put(n); clearTimeout(later); later = setTimeout(() => { if (kept !== n) return; put(n); kept = -1; calmer(); }, 400); }
/** Begins at the stop where the page is, with the clips of this shape. */
async function setup() {
  moves = !calm.matches && !thrifty && !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.64002a"'); document.documentElement.classList.toggle('calm', calm.matches); hold.hidden = !moves; measure();
  const my = ++turn; pile.reset(); party.reset(true); going = null; to = -1; cur = want = from = kept >= 0 ? kept : aim(scrollY, 1); point(); show(cur); next(); revel(); if (cur || pile.top !== pile.first) { const s = await film().still(names[cur]); if (s && my === turn && to < 0 && pile.top !== pile.made.get(names[cur])) pile.raise(s); }
}
visualViewport?.addEventListener('resize', grip); calm.addEventListener('change', setup); upright.addEventListener('change', () => { resized(); setup(); }); addEventListener('resize', resized);
mark(); alive(); measure(); { const i = find(location.hash); if (i > 0) put(i); } setup(); calmer();

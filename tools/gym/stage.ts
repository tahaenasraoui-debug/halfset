/** What the browser runs: loads the animals, then draws whatever tools/gym.mjs asks for. */
import { Animal } from './animal';
import { film } from './film';
import { Picture } from './render';
let pic: Picture, f: ReturnType<typeof film>, now = -1;
Object.assign(window, {
  async start(w: number, h: number, tall: boolean) { const files = await Promise.all([0, 1, 2, 3, 4, 5].map(async i => new Animal(await (await fetch(`/animal-${i}.bin`)).arrayBuffer(), i))); f = film(files, tall, w / h); pic = new Picture(document.getElementById('c') as HTMLCanvasElement, w, h); return { length: f.plan.length, main: f.plan.main, parts: f.plan.parts.map(({ name, from, start, end }) => ({ name, from, start, end })) }; },
  /** The muscles in every picture of the six stops. */
  anchors() { const m = f.make(false).marks; return f.plan.parts.slice(1).map(p => { const all = Array.from({ length: p.end - p.start }, (_, i) => m(p.start + i)); return Object.fromEntries(Object.keys(all[0]).map(k => [k, all.map(a => a[k])])); }); },
  async shoot(t: number, suns: number, skies: number, name: string) { const party = t >= f.plan.main ? 1 : 0; if (party !== now) { now = party; const m = f.make(!!party); pic.use(m.world, m.glowing); } pic.draw(t, suns, skies, party || f.plan.parts.some(p => t >= p.start && t < p.end) ? 0.5 : 0.32); await fetch(`/${name}`, { method: 'POST', body: pic.pixels() }); },
});

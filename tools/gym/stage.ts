/** What the browser runs: loads the animals, then draws whatever tools/gym.mjs asks for. */
import { Animal } from './animal';
import { film } from './film';
import { Picture } from './render';
let pic: Picture, f: ReturnType<typeof film>, now = -1;
Object.assign(window, {
  async start(w: number, h: number, tall: boolean) { const files = await Promise.all([0, 1, 2, 3, 4, 5].map(async i => new Animal(await (await fetch(`/animal-${i}.bin`)).arrayBuffer(), i))); f = film(files, tall, w / h); pic = new Picture(document.getElementById('c') as HTMLCanvasElement, w, h); return f.clips; },
  /** The muscles in every picture of the six stops. */
  anchors() { const m = f.make(false).marks; return f.clips.filter(c => c.stop > 0 && !c.way).map(c => { const all = Array.from({ length: c.frames }, (_, i) => m(c, i)); return Object.fromEntries(Object.keys(all[0]).map(k => [k, all.map(a => a[k])])); }); },
  /** Draws these pictures of a clip and sends them on. Sending is slower than drawing, so a few are on their way at once. */
  async shoot(name: string, frames: number[], suns: number, skies: number) { const c = f.clips.find(x => x.name === name)!, party = c.stop < 0 ? 1 : 0; if (party !== now) { now = party; const m = f.make(!!party); pic.use(m.world, m.glowing); } const sent: Promise<unknown>[] = []; for (const i of frames) { pic.draw(c, i, suns, skies); sent.push(fetch(`/${name}/${i}`, { method: 'POST', body: pic.pixels() })); if (sent.length > 4) await sent.shift(); else await new Promise(r => { setTimeout(r); }); } await Promise.all(sent); },
});

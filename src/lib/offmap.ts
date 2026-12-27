/** Street maps saved on the phone. OpenFreeMap allows up to 3,000 tiles and 50 MB for each area someone chooses to download, four files at a time. */
export interface Area { id: string; name: string; lat: number; lon: number; /** Length of each side. */ km: number; at: number; bytes: number; done: boolean; /** The outer edge did not fit. */ cut?: true; /** The map edition, so a download that stopped goes on with the same one. */ tiles: string }
export interface Tile { z: number; x: number; y: number }
export const CAP = { tiles: 3000, bytes: 50e6 }, ZOOM = { min: 8, max: 14 }, HOST = 'https://tiles.openfreemap.org';
export const SIZES = [5, 10, 20, 40];
const clampLat = (x: number) => Math.max(-85, Math.min(85, x)), wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
export function boxOf({ lat, lon, km }: Pick<Area, 'lat' | 'lon' | 'km'>): { w: number; s: number; e: number; n: number } {
  const dy = km / 2 / 111.195, dx = dy / Math.max(0.05, Math.cos((lat * Math.PI) / 180)); return { w: lon - dx, e: lon + dx, s: clampLat(lat - dy), n: clampLat(lat + dy) };
}
export const inside = (a: Pick<Area, 'lat' | 'lon' | 'km'>, p: { lat: number; lon: number }) => { const b = boxOf(a), lon = a.lon + wrap(p.lon - a.lon); return p.lat >= b.s && p.lat <= b.n && lon >= b.w && lon <= b.e; };
const tx = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z, ty = (lat: number, z: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z; };
/** Far views first, then from the middle outward, so whatever fits is the part that matters. */
export function tilesFor(a: Pick<Area, 'lat' | 'lon' | 'km'>): Tile[] {
  const b = boxOf(a), out: (Tile & { d: number })[] = [];
  for (let z = ZOOM.min; z <= ZOOM.max; z++) {
    const n = 2 ** z, cx = tx(a.lon, z) - 0.5, cy = ty(a.lat, z) - 0.5;
    for (let x = Math.floor(tx(b.w, z)); x <= Math.floor(tx(b.e, z)); x++) for (let y = Math.max(0, Math.floor(ty(b.n, z))); y <= Math.min(n - 1, Math.floor(ty(b.s, z))); y++) out.push({ z, x: ((x % n) + n) % n, y, d: z < 13 ? z : 100 + Math.max(Math.abs(x - cx), Math.abs(y - cy)) * 2 ** (ZOOM.max - z) });
  }
  return out.sort((p, q) => p.d - q.d).slice(0, CAP.tiles).map(({ z, x, y }) => ({ z, x, y }));
}
export const tileName = (t: Tile) => `${t.z}-${t.x}-${t.y}.pbf`;
/** Zoom at which `km` fills `px` on the screen. */
export const zoomFor = (lat: number, km: number, px: number) => Math.log2((78271.517 * Math.cos((lat * Math.PI) / 180) * px) / (km * 1000));

/* Letters for Latin, Greek, Cyrillic, Hebrew, Arabic and Vietnamese names, plus dashes and quotes. Chinese, Japanese and Korean are drawn by the phone. */
export const RANGES = [0, 256, 512, 768, 1024, 1280, 1536, 7680, 7936, 8192, 64256, 64512, 65024].map(x => `${x}-${x + 255}`);
const FONTS: Record<string, string> = { 'Noto Sans Regular': 'regular', 'Noto Sans Italic': 'italic', 'Noto Sans Bold': 'bold' };
export interface Io { /** Null when the server has no such file. Throws without a connection. */ get(url: string): Promise<Uint8Array | null>; write(path: string, data: Uint8Array): void; /** Bytes on the phone, or -1. */ size(path: string): number }
const text = (b: Uint8Array | null) => { if (!b) throw new Error('missing'); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return decodeURIComponent(s.replace(/[%\u0080-\u00ff]/g, c => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)); };

async function each<X>(xs: X[], f: (x: X) => Promise<boolean | void>) {
  let i = 0, stop = false; const run = async () => { while (!stop && i < xs.length) if ((await f(xs[i++])) === false) stop = true; };
  try { await Promise.all([run(), run(), run(), run()]); } catch (e) { stop = true; throw e; }
}
const retry = async (io: Io, url: string) => { for (let k = 0; ; k++) try { return await io.get(url); } catch (e) { if (k >= 2) throw e; await new Promise(r => setTimeout(r, 400 * (k + 1))); } };
/** Style, letters and icons, shared by all areas. */
async function shared(io: Io) {
  for (const [name, file] of [['positron', 'light'], ['dark', 'dark']]) {
    if (io.size(`shared/${file}.json`) > 0) continue;
    const raw = await retry(io, `${HOST}/styles/${name}`), j = JSON.parse(text(raw));
    await each(['.json', '.png', '@2x.json', '@2x.png'].filter(x => io.size(`shared/${file}-icons${x}`) <= 0), async x => { const b = await retry(io, `${j.sprite}${x}`); if (b) io.write(`shared/${file}-icons${x}`, b); });
    io.write(`shared/${file}.json`, raw!);
  }
  await each(Object.entries(FONTS).flatMap(([n, f]) => RANGES.map(r => [n, f, r])).filter(([, f, r]) => io.size(`shared/${f}-${r}.pbf`) < 0), async ([n, f, r]) => { const b = await retry(io, `${HOST}/fonts/${encodeURIComponent(n)}/${r}.pbf`); io.write(`shared/${f}-${r}.pbf`, b ?? new Uint8Array(0)); });
}
/** Downloads an area, or the rest of one that stopped halfway. */
export async function download(a: Area, io: Io, progress: (part: number, bytes: number) => void, stopped: () => boolean): Promise<Area> {
  await shared(io); if (stopped()) return a;
  let url = a.tiles;
  if (!url) { const t = JSON.parse(text(await retry(io, `${HOST}/planet`))).tiles?.[0]; if (typeof t !== 'string' || !t.startsWith(`${HOST}/`)) throw new Error('no map'); url = t; }
  const all = tilesFor(a); let bytes = 0, n = 0, cut = false; const kept = { ...a, tiles: url };
  await each(all, async t => {
    if (stopped()) return false; if (bytes >= CAP.bytes - 1e6) { cut = true; return false; }
    const file = `${a.id}/${tileName(t)}`; let s = io.size(file);
    if (s < 0) { const b = (await retry(io, url.replace('{z}', `${t.z}`).replace('{x}', `${t.x}`).replace('{y}', `${t.y}`))) ?? new Uint8Array(0); io.write(file, b); s = b.length; }
    bytes += s; n++; progress(n / all.length, bytes);
  });
  return { ...kept, bytes, done: !stopped(), ...(cut ? { cut: true as const } : {}) };
}
/** The saved look, pointed at the files on the phone. */
export function localStyle(raw: any, dir: string, area: Area, dark: boolean): any {
  const font = (x: unknown): unknown => (Array.isArray(x) ? x.map(font) : typeof x === 'string' ? FONTS[x] ?? x : x), src = Object.keys(raw.sources ?? {}).find(k => raw.sources[k].type === 'vector') ?? 'openmaptiles';
  return { version: 8, name: 'Saved map', glyphs: `${dir}/shared/{fontstack}-{range}.pbf`, sprite: `${dir}/shared/${dark ? 'dark' : 'light'}-icons`,
    sources: { [src]: { type: 'vector', tiles: [`${dir}/${area.id}/{z}-{x}-{y}.pbf`], minzoom: ZOOM.min, maxzoom: ZOOM.max, attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' } },
    layers: (raw.layers ?? []).filter((l: any) => !l.source || l.source === src).map((l: any) => (l.layout?.['text-font'] ? { ...l, layout: { ...l.layout, 'text-font': font(l.layout['text-font']) } } : l)) };
}
/** The saved area that holds all of these points. The smallest wins, since it is the most likely to be complete. */
export const areaFor = (areas: Area[], pts: { lat: number; lon: number }[]): Area | null => (pts.length ? [...areas].filter(a => a.done && pts.every(p => inside(a, p))).sort((x, y) => Number(!!x.cut) - Number(!!y.cut) || x.km - y.km)[0] ?? null : null);
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && x >= lo && x <= hi;
export const readAreas = (raw: unknown): Area[] => (Array.isArray(raw) ? raw : []).filter(a => a && typeof a === 'object' && /^m[a-z0-9]{4,30}$/.test(a.id) && num(a.lat, -85, 85) && num(a.lon, -180, 180) && num(a.km, 1, 60)).map(a => ({ id: a.id, name: String(a.name ?? '').slice(0, 40) || 'Map', lat: a.lat, lon: a.lon, km: a.km, at: Number(a.at) || 0, bytes: Number(a.bytes) || 0, done: a.done === true, tiles: typeof a.tiles === 'string' && a.tiles.startsWith(`${HOST}/`) ? a.tiles : '', ...(a.cut === true ? { cut: true as const } : {}) }));
export const mb = (b: number) => (b < 1e6 ? 'under 1 MB' : `${Math.round(b / 1e6)} MB`);

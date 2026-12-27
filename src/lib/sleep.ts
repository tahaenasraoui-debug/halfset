/** One stretch of sleep. `at` is going to bed, `up` is getting up. */
export interface Night { id: string; at: number; up: number }
const H = 3600000;
export const LONGEST = 16 * H;
export const hours = (n: Pick<Night, 'at' | 'up'>) => (n.up - n.at) / H;
export const hm = (h: number) => { const m = Math.max(0, Math.round(h * 60)); return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`; };
export const time = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const key = (at: number) => new Date(at).toDateString();
/** A short sleep in the daytime. It adds to its day, but alone it is not a night. */
export const nap = (n: Pick<Night, 'at' | 'up'>) => { const h = new Date(n.at).getHours(); return hours(n) < 3 && h >= 9 && h < 20; };
/** Hours per day for the last `days` days, by the day of getting up, oldest first. Naps are added. Null where nothing was logged. */
export function perDay(list: Night[], now: number, days: number): (number | null)[] {
  const by = new Map<string, number>(), night = new Set<string>(); for (const n of list) { by.set(key(n.up), (by.get(key(n.up)) ?? 0) + hours(n)); if (!nap(n)) night.add(key(n.up)); }
  for (const k of by.keys()) if (!night.has(k)) by.delete(k);
  return Array.from({ length: days }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (days - 1 - i)); return by.get(d.toDateString()) ?? null; });
}
/** Minutes that bedtime typically moves around, or null with fewer than 4 nights. Naps do not count. Works past midnight. */
export function drift(list: Night[]): number | null {
  const v = list.filter(n => hours(n) >= 3).slice(-14).map(n => { const d = new Date(n.at); return ((d.getHours() * 60 + d.getMinutes()) / 1440) * 2 * Math.PI; }); if (v.length < 4) return null;
  const s = v.reduce((a, x) => a + Math.sin(x), 0), c = v.reduce((a, x) => a + Math.cos(x), 0), mid = Math.atan2(s, c);
  return Math.round((v.reduce((a, x) => { const d = Math.abs(x - mid) % (2 * Math.PI); return a + Math.min(d, 2 * Math.PI - d); }, 0) / v.length / (2 * Math.PI)) * 1440);
}
/** Sleep cannot overlap other sleep, end in the future or last a whole day. */
export const wrongNight = (n: Pick<Night, 'at' | 'up'> & { id?: string }, list: Night[], now: number): string | null => (n.up <= n.at ? 'Getting up has to be after going to bed.' : n.up > now + 60000 ? 'That is in the future.' : n.up - n.at > LONGEST ? 'That is more than 16 hours. Check the times.' : list.some(x => x.id !== n.id && x.at < n.up && n.at < x.up) ? 'This overlaps sleep you already logged.' : null);

import type { Fix } from './route';
let sink: (f: Fix[]) => void = () => {}, id: number | null = null, lost: GpsProblem | null = null;
export const onFixes = (f: (x: Fix[]) => void) => { sink = f; };
export type GpsProblem = 'denied' | 'rough' | 'off' | 'failed';
/** In a browser this only works while the page is open. */
export const startGps = () => new Promise<GpsProblem | null>(done => {
  if (!navigator.geolocation) return done('failed');
  // Only a clear no ends it at once. A browser often reports a failure or two before the first real reading.
  lost = null; setTimeout(() => done(lost), 5000);
  id = navigator.geolocation.watchPosition(p => { lost = null; done(null); sink([{ lat: p.coords.latitude, lon: p.coords.longitude, at: p.timestamp, acc: p.coords.accuracy }]); }, e => { lost = e.code === 1 ? 'denied' : e.code === 2 ? 'off' : 'failed'; if (e.code === 1) done(lost); }, { enableHighAccuracy: true, maximumAge: 0 });
});
export async function warmUp(f: (x: Fix) => void): Promise<(() => void) | null> {
  try { if (!navigator.geolocation || (await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return null; const w = navigator.geolocation.watchPosition(p => f({ lat: p.coords.latitude, lon: p.coords.longitude, at: p.timestamp, acc: p.coords.accuracy }), () => {}, { enableHighAccuracy: true, maximumAge: 5000 }); return () => navigator.geolocation.clearWatch(w); } catch { return null; }
}
export const gpsTrouble = async () => lost;
export const stopGps = async () => { if (id !== null) navigator.geolocation.clearWatch(id); id = null; };
export const gpsRunning = async () => id !== null;

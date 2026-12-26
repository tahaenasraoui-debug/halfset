import type { Fix } from './route';
let sink: (f: Fix[]) => void = () => {}, id: number | null = null;
export const onFixes = (f: (x: Fix[]) => void) => { sink = f; };
export type GpsProblem = 'denied' | 'rough' | 'off' | 'failed';
/** In a browser this only works while the page is open. */
export const startGps = () => new Promise<GpsProblem | null>(done => {
  if (!navigator.geolocation) return done('failed');
  id = navigator.geolocation.watchPosition(p => { done(null); sink([{ lat: p.coords.latitude, lon: p.coords.longitude, at: p.timestamp, acc: p.coords.accuracy }]); }, e => done(e.code === 1 ? 'denied' : e.code === 2 ? 'off' : 'failed'), { enableHighAccuracy: true, maximumAge: 0 });
});
export const stopGps = async () => { if (id !== null) navigator.geolocation.clearWatch(id); id = null; };
export const gpsRunning = async () => id !== null;

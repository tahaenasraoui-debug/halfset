import { get } from './store';
/** Keeps the browser version on the device, so it opens without a connection. Only the copy on the website does, see public/sw.js. */
export function keepHere() {
  const base = process.env.EXPO_BASE_URL; if (!base || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker, again = !!sw.controller, lean = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  // A little later, so it never competes with the first screen.
  setTimeout(() => { sw.register(`${base}/sw.js`, { scope: `${base}/` }).then(() => sw.ready).then(r => r.active?.postMessage({ used: performance.getEntriesByType('resource').map(x => x.name), more: lean ? 0 : again ? 2 : 1 })).catch(() => {}); }, again ? 6000 : 2500);
  // The log lives in this browser. Ask it not to clear that when space runs low.
  if (again && (get().sessions.length || get().runs.length)) navigator.storage?.persist?.().catch(() => {});
}

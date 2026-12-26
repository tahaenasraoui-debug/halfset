import { get, routeOf } from './store';
const K = 'halfset:backup';
/** Everything on this phone, with the recorded routes, which are stored apart. */
export const backupText = (): string => JSON.stringify({ ...get(), routes: Object.fromEntries(get().runs.filter(r => r.gps).map(r => [r.id, routeOf(r.id)]).filter(x => x[1])) });
export const backedUp = () => { try { localStorage.setItem(K, String(Date.now())); } catch {} };
export const lastBackup = (): number => { try { return Number(localStorage.getItem(K)) || 0; } catch { return 0; } };
/** Workouts and runs that exist nowhere else. */
export const unsaved = (now = lastBackup()): number => get().sessions.filter(s => (s.end ?? s.start) > now).length + get().runs.filter(r => r.at > now).length;

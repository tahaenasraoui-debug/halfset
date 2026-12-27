import { useSyncExternalStore } from 'react';
import { paceNow } from '../lib/pace';
const K = 'halfset:nomap', K3 = 'halfset:buildings', KA = 'halfset:ahead';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
export const mapOn = (): boolean => get(K) !== '1';
export const setMapOn = (on: boolean) => put(K, on ? null : '1');
/** Tall buildings and a tilted map. Until someone picks, slower phones start flat. */
const map3d = (): boolean => { const x = get(K3); return x === null ? paceNow() < 2 : x !== '0'; };
/** During a run the map turns with the runner instead of keeping north up. */
const mapAhead = (): boolean => get(KA) === '1';
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const setMap3d = (on: boolean) => { put(K3, on ? '1' : '0'); subs.forEach(f => f()); };
export const setMapAhead = (on: boolean) => { put(KA, on ? '1' : null); subs.forEach(f => f()); };
export const useMap3d = () => useSyncExternalStore(sub, map3d, map3d);
export const useMapAhead = () => useSyncExternalStore(sub, mapAhead, mapAhead);

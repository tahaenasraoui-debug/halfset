import { PixelRatio, Platform } from 'react-native';
/** How much the 3D body may ask of this phone. It starts from a guess, watches how long its pictures really take, and gives up sharpness first, then speed, and dancing last. */
export interface Level { /** Share of the full sharpness, each way. */ sharp: number; smooth: 0 | 4; /** The fewest milliseconds between two pictures. */ gap: number; /** A picture this slow, in the middle of many, means it is too much. */ slow: number; dance: boolean }
export const LEVELS: Level[] = [
  { sharp: 1, smooth: 4, gap: 0, slow: 30, dance: true },
  { sharp: 0.8, smooth: 0, gap: 33, slow: 50, dance: true },
  { sharp: 0.55, smooth: 0, gap: 50, slow: 90, dance: true },
  { sharp: 0.55, smooth: 0, gap: 50, slow: Infinity, dance: false },
];
const KEY = 'halfset:pace', MONTH = 30 * 86400000, LAST = LEVELS.length - 1;
/** Cheap Android phones have screens with few points, and none of them draws smooth edges for free. */
const guess = () => (Platform.OS === 'android' && PixelRatio.get() <= 2 ? 1 : 0);
export function paceNow(now = Date.now()): number {
  try { const [l, at] = (localStorage.getItem(KEY) ?? '').split(':').map(Number); if (Number.isInteger(l) && l >= 0 && l <= LAST && at > 0) return now - at > MONTH ? Math.max(guess(), l - 1) : l; } catch {} return guess();
}
export const keepPace = (l: number, now = Date.now()) => { try { localStorage.setItem(KEY, `${l}:${now}`); } catch {} };
/** Set by hand with a date far ahead, as the tools that take pictures do. Then nothing is watched. */
const pinned = () => { try { return Number(localStorage.getItem(KEY)?.split(':')[1]) > Date.now() + MONTH; } catch { return false; } };
/** Collects how long pictures take and calls `down` once when the middle one of a full round is too slow. The first few are skipped, because starting is always slow. */
export function watch(level: number, down: (next: number) => void) {
  let skip = 8, done = level >= LAST || pinned(); const seen: number[] = [];
  return (ms: number) => { if (done || skip-- > 0) return; seen.push(ms); if (seen.length < 24) return; const mid = [...seen].sort((a, b) => a - b)[12]; seen.length = 0; if (mid > LEVELS[level].slow) { done = true; down(level + 1); } };
}

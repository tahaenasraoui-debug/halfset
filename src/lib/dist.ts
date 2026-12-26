import { fmtTime } from './log';
import { useStore } from './store';
export const MI = 1.609344;
/** The distance unit someone runs in, and how to write it. */
export function useDist() { const { distUnit, unit } = useStore('distUnit', 'unit'), mi = (distUnit ?? (unit === 'lb' ? 'mi' : 'km')) === 'mi'; return { mi, u: mi ? ('mi' as const) : ('km' as const), unitKm: mi ? MI : 1, out: (km: number) => (mi ? km / MI : km) }; }
export const pace = (sec: number | null) => (sec !== null && Number.isFinite(sec) && sec > 0 && sec < 3600 ? fmtTime(sec) : '–:––');

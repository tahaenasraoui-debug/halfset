import type { CSSProperties } from 'react';
import { ART, type View as Side } from '../data/muscleArt';
import type { Muscle } from '../data/muscles';
import { useStore } from '../lib/store';
import { useTheme } from './theme';

export type Heat = Partial<Record<Muscle, number>>;
export const glow = (v: number, h: number) => (v > (h < 150 ? 0.12 : 0) ? Math.min(1, 0.25 + 0.75 * v) : 0);
const src = (x: number | undefined) => (x as unknown as { uri: string }).uri, fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
/** The same picture as in Layers.tsx out of plain elements. A picture made the usual way draws itself twice and brings a filter along, and one page can have two hundred of them. */
export function Layers({ side, heat, w, h }: { side: Side; heat: Heat; w: number; h: number }) {
  const t = useTheme(), { tier } = useStore('tier'), a = ART[side];
  return <div style={{ position: 'relative', width: w, height: h, flexShrink: 0 }}><img alt="" draggable={false} src={src((t.dark ? a.dark : a.light)[tier])} style={fill} />{(Object.entries(heat) as [Muscle, number][]).map(([m, v]) => { if (!glow(v, h) || !a.on[m]) return null; const mask = `url("${src(a.on[m])}") 0 0 / 100% 100%`; return <div key={m} style={{ ...fill, backgroundColor: t.hot, opacity: glow(v, h), mask, WebkitMask: mask }} />; })}</div>;
}

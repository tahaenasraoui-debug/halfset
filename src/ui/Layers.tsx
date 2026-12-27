import { Image, View, type ImageSourcePropType } from 'react-native';
import { ART, type View as Side } from '../data/muscleArt';
import type { Muscle } from '../data/muscles';
import { useStore } from '../lib/store';
import { useTheme } from './theme';

export type Heat = Partial<Record<Muscle, number>>;
/** How strong a muscle glows, from what it gets out of 1. In a small picture the faintest ones cannot be told from grey, so they are not drawn. */
export const glow = (v: number, h: number) => (v > (h < 150 ? 0.12 : 0) ? Math.min(1, 0.25 + 0.75 * v) : 0);
/** The grey body with one layer on top for each muscle at work. */
export function Layers({ side, heat, w, h }: { side: Side; heat: Heat; w: number; h: number }) {
  const t = useTheme(), { tier } = useStore('tier'), a = ART[side], at = { position: 'absolute', width: w, height: h } as const;
  return <View style={{ width: w, height: h }}><Image source={(t.dark ? a.dark : a.light)[tier] as ImageSourcePropType} style={at} />{(Object.entries(heat) as [Muscle, number][]).map(([m, v]) => (glow(v, h) && a.on[m] ? <Image key={m} source={a.on[m] as ImageSourcePropType} tintColor={t.hot} style={[at, { opacity: glow(v, h) }]} /> : null))}</View>;
}

import { memo } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { ART, type View as Side } from '../data/muscleArt';
import type { Muscle } from '../data/muscles';
import type { Credits } from '../data/patterns';
import { useStore } from '../lib/store';
import { volumeOf, type Lib } from '../lib/volume';
import { sideOf } from './side';
import { useTheme } from './theme';

type Heat = Partial<Record<Muscle, number>>;
function Layers({ side, heat, w, h }: { side: Side; heat: Heat; w: number; h: number }) {
  const t = useTheme(), { tier } = useStore('tier'), a = ART[side], at = { position: 'absolute', width: w, height: h } as const;
  return <View style={{ width: w, height: h }}><Image source={(t.dark ? a.dark : a.light)[tier] as ImageSourcePropType} style={at} />{(Object.entries(heat) as [Muscle, number][]).map(([m, v]) => (v > 0 && a.on[m] ? <Image key={m} source={a.on[m] as ImageSourcePropType} tintColor={t.hot} style={[at, { opacity: Math.min(1, 0.25 + 0.75 * v) }]} /> : null))}</View>;
}
const hide = { accessible: false, 'aria-hidden': true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };
/** The muscles of one lift, close up. The name next to it says the same, so screen readers skip it. */
export const MuscleThumb = memo(function MuscleThumb({ credits, size = 52 }: { credits: Credits; size?: number }) {
  const t = useTheme();
  return <View {...hide} style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden', backgroundColor: t.bg }}><Layers side={sideOf(credits)} heat={credits} w={size} h={size} /></View>;
});
/** Front and back with every muscle of a day or a week. */
export const BodyPair = memo(function BodyPair({ heat, height = 180 }: { heat: Heat; height?: number }) {
  return <View {...hide} style={{ flexDirection: 'row' }}>{(['front', 'back'] as const).map(s => <Layers key={s} side={s} heat={heat} w={height / 2} h={height} />)}</View>;
});
/** How much a day asks of each muscle, next to the one it asks the most of. */
export const heatOf = (items: { ex: string; sets: number }[], lib: Lib): Heat => {
  const n: Record<string, number> = {}; for (const x of items) n[x.ex] = (n[x.ex] ?? 0) + x.sets;
  const m = volumeOf(n, lib).muscles, top = Math.max(1, ...Object.values(m)); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / top]));
};

import { memo, useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import type { Credits } from '../data/patterns';
import { volumeOf, type Lib } from '../lib/volume';
import { Layers, type Heat } from './Layers';
import { NATIVE, useCalm } from './motion';
import { sideOf } from './side';
import { useTheme } from './theme';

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
/** The same two, with the muscles lighting up a moment after they appear. For the end of a workout. */
export function BodyLit({ heat, height = 180 }: { heat: Heat; height?: number }) {
  const calm = useCalm(), [x] = useState(() => new Animated.Value(0));
  useEffect(() => { const a = Animated.timing(x, { toValue: 1, duration: calm ? 0 : 600, delay: calm ? 0 : 200, useNativeDriver: NATIVE }); a.start(); return () => a.stop(); }, [x, calm]);
  return <View {...hide} style={{ height, width: height }}><BodyPair heat={{}} height={height} /><Animated.View style={{ position: 'absolute', opacity: x }}><BodyPair heat={heat} height={height} /></Animated.View></View>;
}
/** How much a day asks of each muscle, next to the one it asks the most of. */
export const heatOf = (items: { ex: string; sets: number }[], lib: Lib): Heat => {
  const n: Record<string, number> = {}; for (const x of items) n[x.ex] = (n[x.ex] ?? 0) + x.sets;
  const m = volumeOf(n, lib).muscles, top = Math.max(1, ...Object.values(m)); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v / top]));
};

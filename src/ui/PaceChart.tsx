import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import { pace, useDist } from '../lib/dist';
import { fmtTime } from '../lib/log';
import { speeds, spotAt, type Spot, type Track } from '../lib/path';
import { T } from './kit';
import { useTheme } from './theme';

const H = 88;
/** Pace over the whole run, higher is faster. A finger on it shows that moment, here and on the map. */
export function PaceChart({ track, onAt }: { track: Track; onAt: (s: Spot | null) => void }) {
  const t = useTheme(), { u, unitKm, out } = useDist(), all = track.m.at(-1) ?? 0, n = Math.max(6, Math.min(64, Math.floor(all / 40))), v = useMemo(() => speeds(track, n), [track, n]), [at, setAt] = useState<Spot | null>(null);
  const lo = Math.min(...v), hi = Math.max(...v), mid = [...v].sort((a, b) => a - b)[n >> 1] || 1, /* A jump in the signal must not flatten the rest. */ low = Math.max(Math.min(lo, mid * 0.9), mid * 0.55) * 0.97, high = Math.min(Math.max(hi, mid * 1.1), mid * 1.5), per = (x: number) => pace(x > 0 ? (unitKm * 1000) / x : null), here = at ? v[Math.min(n - 1, Math.floor((at.m / all) * n))] : 0;
  const wide = useRef(1), left = useRef(0), chart = useRef<React.ComponentRef<typeof View>>(null), move = useRef<(x: number | null) => void>(() => {});
  useLayoutEffect(() => { move.current = x => { const s = x === null ? null : spotAt(track, Math.max(0, Math.min(1, x / wide.current)) * all); setAt(s); onAt(s); }; });
  // The refs below are only read when a finger moves, never while drawing.
  /* eslint-disable react-hooks/refs, react-hooks/preserve-manual-memoization */
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx) + 6,
    onPanResponderGrant: (_, g) => { chart.current?.measureInWindow(x => { left.current = x; move.current(g.x0 - x); }); }, onPanResponderMove: (_, g) => move.current(g.moveX - left.current),
    onPanResponderRelease: () => move.current(null), onPanResponderTerminate: () => move.current(null),
  }), []);
  /* eslint-enable react-hooks/preserve-manual-memoization */
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><T k={at ? 'med' : 'mute'} lines={1} style={{ lineHeight: 22 }}>{at ? `${out(at.m / 1000).toFixed(2)} ${u}, after ${fmtTime(at.s)}` : `Pace, per ${u}`}</T><T k={at ? 'med' : 'mute'} style={{ lineHeight: 22 }}>{at ? per(here) : 'Slide to look around'}</T></View>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View ref={chart} {...pan.panHandlers} onLayout={e => { wide.current = e.nativeEvent.layout.width; }} accessible accessibilityRole="image" accessibilityLabel={`Pace over the run, between ${per(lo)} and ${per(hi)} per ${u}`} style={[{ flex: 1, height: H, flexDirection: 'row', alignItems: 'flex-end' }, Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'crosshair', userSelect: 'none' } as object) : null]}>
        {v.map((x, i) => <View key={i} pointerEvents="none" style={{ flex: 1, height: Math.max(3, Math.min(1, (x - low) / (high - low)) * H), backgroundColor: t.hotSoft, borderTopWidth: 2, borderColor: t.hot }} />)}
        {at && <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: `${(at.m / all) * 100}%`, width: 2, marginLeft: -1, backgroundColor: t.ink }} />}
      </View>
      <View style={{ justifyContent: 'space-between' }}><T k="mute">{per(high)}</T><T k="mute">{per(low)}</T></View>
    </View>
  </View>;
}

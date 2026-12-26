import { useState } from 'react';
import { View } from 'react-native';
import { T } from './kit';
import { useTheme } from './theme';

const H = 96, day = (n: number) => new Date(n).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: '2-digit' });
/** A plain line over time. The axis is cut to the range, so both ends are written out. */
export function Trend({ data, show, label }: { data: { at: number; v: number }[]; show: (v: number) => string; label: string }) {
  const t = useTheme(), [w, setW] = useState(0), n = data.length, pts = n <= 60 ? data : Array.from({ length: 60 }, (_, i) => data[Math.round((i * (n - 1)) / 59)]);
  if (pts.length < 2) return null;
  const lo = data.reduce((m, p) => Math.min(m, p.v), Infinity), hi = data.reduce((m, p) => Math.max(m, p.v), -Infinity), t0 = pts[0].at, t1 = pts.at(-1)!.at;
  const xy = pts.map(p => ({ x: 4 + ((p.at - t0) / Math.max(1, t1 - t0)) * (w - 8), y: 4 + (hi === lo ? 0.5 : (hi - p.v) / (hi - lo)) * (H - 8) }));
  return (
    <View accessible accessibilityLabel={`${label}. From ${show(pts[0].v)} on ${day(t0)} to ${show(pts.at(-1)!.v)} on ${day(t1)}. Highest ${show(hi)}, lowest ${show(lo)}.`} style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ height: H, flex: 1 }} onLayout={e => setW(e.nativeEvent.layout.width)}>
          {w > 0 && xy.map((p, i) => { const q = xy[i + 1]; if (!q) return null; const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy); return <View key={i} style={{ position: 'absolute', left: (p.x + q.x) / 2 - len / 2, top: (p.y + q.y) / 2 - 1, width: len, height: 2, backgroundColor: t.hot, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />; })}
          {w > 0 && xy.map((p, i) => (pts.length <= 20 || i === pts.length - 1) && <View key={`d${i}`} style={{ position: 'absolute', left: p.x - 3, top: p.y - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: t.hot }} />)}
        </View>
        <View style={{ justifyContent: 'space-between' }}><T k="mute">{show(hi)}</T>{hi !== lo && <T k="mute">{show(lo)}</T>}</View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T k="mute">{day(t0)}</T><T k="mute">{day(t1)}</T></View>
    </View>
  );
}

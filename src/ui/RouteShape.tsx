import { memo, useMemo, useState } from 'react';
import { View } from 'react-native';
import { boundsOf, lines, thin, type Pt } from '../lib/route';
import { useTheme } from './theme';

/** The route as a plain line, for lists, for no signal and for when the street map is off. */
export const RouteShape = memo(function RouteShape({ pts, height, pad = 10, points = 160, weight = 3 }: { pts: Pt[]; height: number; pad?: number; points?: number; weight?: number }) {
  const t = useTheme(), [w, setW] = useState(0);
  const { seg, ends } = useMemo(() => {
    if (!w || !pts.length) return { seg: [], ends: [] };
    const [x0, y0, x1, y1] = boundsOf(pts), k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180), dx = Math.max((x1 - x0) * k, 1e-5), dy = Math.max(y1 - y0, 1e-5), s = Math.min((w - 2 * pad) / dx, (height - 2 * pad) / dy), ox = (w - dx * s) / 2, oy = (height - dy * s) / 2;
    const at = (p: Pt) => ({ x: ox + (p.lon - x0) * k * s, y: oy + (y1 - p.lat) * s }), all = lines(pts);
    return { ends: [at(pts[0]), at(pts.at(-1)!)], seg: all.flatMap(l => { const q = thin(l, Math.max(2, Math.ceil((points * l.length) / pts.length))).map(at); return q.slice(1).map((b, i) => ({ a: q[i], b })); }) };
  }, [pts, w, height, pad, points]);
  return <View accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden' }}>
    {seg.map(({ a, b }, i) => { const len = Math.hypot(b.x - a.x, b.y - a.y) + weight * 0.6; return <View key={i} style={{ position: 'absolute', left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - weight / 2, width: len, height: weight, borderRadius: weight / 2, backgroundColor: t.hot, transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }] }} />; })}
    {weight > 2 && ends.map((p, i) => <View key={`e${i}`} style={{ position: 'absolute', left: p.x - 6, top: p.y - 6, width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: i ? t.hot : t.ink, backgroundColor: t.card }} />)}
  </View>;
});

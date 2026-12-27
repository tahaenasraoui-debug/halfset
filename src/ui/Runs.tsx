import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { pace, useDist } from '../lib/dist';
import { fmtTime, type Run } from '../lib/log';
import { thin, unpack } from '../lib/route';
import { routeOf, useStore } from '../lib/store';
import { when } from '../lib/when';
import { Btn, Card, Icon, Line, T } from './kit';
import { RouteShape } from './RouteShape';
import { useTheme } from './theme';

const YEAR = new Date().getFullYear();
export const runDay = (n: number) => when(n, new Date(n).getFullYear() === YEAR ? 'week' : 'year');
/** The shape of a route on a small tile, or a plain sign for a run without one. */
export const RunThumb = memo(function RunThumb({ id, size = 52, points = 26 }: { id: string | null; size?: number; points?: number }) { const t = useTheme(), pts = useMemo(() => (id ? thin(unpack(routeOf(id)), points * 2) : []), [id, points]); return <View style={{ width: size, height: size, borderRadius: 10, backgroundColor: t.bg, justifyContent: 'center' }}>{pts.length > 1 ? <RouteShape pts={pts} height={size} pad={size / 7} points={points} weight={2} /> : <View style={{ alignItems: 'center' }}><Icon name="footsteps" size={20} color={t.mute} /></View>}</View>; });
const One = memo(function One({ r, first, u, out }: { r: Run; first: boolean; u: string; out: (km: number) => number }) {
  return <View>{!first && <Line />}<Pressable accessibilityRole="button" onPress={() => router.push(`/run/${r.id}`)} style={({ pressed }) => ({ minHeight: 68, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
    <RunThumb id={r.gps ? r.id : null} /><View style={{ flex: 1 }}><T k="med">{r.type}</T><T k="mute">{runDay(r.at)}</T></View>
    <View style={{ alignItems: 'flex-end' }}><T k="num">{r.km ? `${out(r.km).toFixed(r.km < 100 ? 2 : 1)} ${u}` : fmtTime(r.sec)}</T><T k="mute">{r.km ? `${fmtTime(r.sec)}, ${pace(r.sec / out(r.km))} /${u}` : 'no distance'}</T></View>
  </Pressable></View>;
});
/** Every run, newest first. Each opens its own page. */
export function RunList({ skip, start = 12 }: { /** Shown somewhere above already. */ skip?: string; start?: number }) {
  const { runs } = useStore('runs'), { mi, u } = useDist(), [n, setN] = useState(start), list = useMemo(() => [...runs].sort((a, b) => b.at - a.at).filter(r => r.id !== skip), [runs, skip]), out = useMemo(() => (km: number) => (mi ? km / 1.609344 : km), [mi]);
  if (!list.length) return null;
  return <><Card style={{ paddingVertical: 2 }}>{list.slice(0, n).map((r, i) => <One key={r.id} r={r} first={!i} u={u} out={out} />)}</Card>{list.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 40)} />}</>;
}

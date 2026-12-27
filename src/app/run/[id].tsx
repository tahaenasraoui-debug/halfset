import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pace, useDist } from '../../lib/dist';
import { fmtTime } from '../../lib/log';
import { sumUp, toGpx, unpack } from '../../lib/route';
import { saveText } from '../../lib/share';
import { dropRoute, routeOf, set, useStore } from '../../lib/store';
import { Btn, Card, Chip, IconBtn, Screen, T } from '../../ui/kit';
import { RunMap } from '../../ui/RunMap';
import { RUN_TYPES } from '../../data/runs';
import { useTheme } from '../../ui/theme';

export { ErrorBoundary } from '../../ui/Crash';

export default function RunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { runs } = useStore('runs'), t = useTheme(), { u, unitKm, out } = useDist(), [sure, setSure] = useState(false), [big, setBig] = useState(false), { height } = useWindowDimensions(), { top } = useSafeAreaInsets(), [msg, setMsg] = useState('');
  const r = runs.find(x => x.id === id), [pts] = useState(() => unpack(routeOf(id))), sum = sumUp(pts, unitKm);
  if (!r) return <Screen title="Not found" back><T>This run does not exist any more.</T></Screen>;
  const speed = (s: { dist: number; sec: number }) => s.sec / out(s.dist), fast = Math.min(...sum.splits.map(speed)), stat = (v: string, l: string) => <View style={{ flex: v.length > 5 ? 1.35 : 1 }}><T k="big" lines={1} style={v.length > 5 ? { fontSize: 32 } : undefined}>{v}</T><T k="mute">{l}</T></View>;
  if (big) return <View style={{ flex: 1, backgroundColor: t.bg }}><RunMap pts={pts} height={height} free /><View style={{ position: 'absolute', left: 10, top: top + 8, borderRadius: 24, backgroundColor: t.card }}><IconBtn name="close" label="Close the map" onPress={() => setBig(false)} /></View></View>;
  return <Screen title={`${r.type} run`} back>
    <T k="mute">{new Date(r.at).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</T>
    {pts.length > 1 ? <View style={{ borderRadius: 12, overflow: 'hidden' }}><RunMap pts={pts} height={300} />{Platform.OS !== 'web' && <View style={{ position: 'absolute', left: 10, top: 10, borderRadius: 24, backgroundColor: t.card }}><IconBtn name="expand-outline" label="Open the map full screen" onPress={() => setBig(true)} /></View>}</View> : r.gps && <Card><T k="mute">The map of this run is only on the phone that recorded it.</T></Card>}
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>{stat(r.km ? out(r.km).toFixed(2) : '–', u)}{stat(fmtTime(r.sec), 'time')}{stat(pace(r.km ? r.sec / out(r.km) : null), `per ${u}`)}</View>
    {sum.splits.length > 1 && <Card style={{ gap: 8 }}><T k="h2">Splits</T>{sum.splits.map((s, i) => { const p = speed(s), part = s.dist < unitKm * 0.99; return <View key={i} accessible accessibilityLabel={`${part ? `Last ${out(s.dist).toFixed(2)}` : i + 1} ${u}, ${pace(p)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 }}><View style={{ width: 40 }}><T k="mute">{part ? out(s.dist).toFixed(2) : i + 1}</T></View><View style={{ flex: 1 }}><View style={{ height: 14, borderRadius: 4, width: `${Math.max(12, Math.min(100, (fast / p) * 100))}%`, backgroundColor: p === fast ? t.hot : t.hotSoft }} /></View><View style={{ width: 56, alignItems: 'flex-end' }}><T k="num">{pace(p)}</T></View></View>; })}</Card>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RUN_TYPES.map(x => <Chip key={x} label={x} on={r.type === x} onPress={() => set(d => ({ runs: d.runs.map(y => (y.id === id ? { ...y, type: x } : y)) }))} />)}</View>
    {pts.length > 1 && <View style={{ gap: 4 }}><Btn kind="line" icon="share-outline" label="Save as GPX for Strava or Garmin" onPress={() => { saveText(`halfset-run-${new Date(r.at).toISOString().slice(0, 10)}.gpx`, toGpx(pts, r.at, `${r.type} run`), 'application/gpx+xml').catch(() => setMsg('The file could not be saved. Try again.')); }} /><T k="mute">{msg || 'The file shows exactly where you started and ended, which may be your home.'}</T></View>}
    {sure ? <View style={{ gap: 8 }}><T k="med" live>Delete this run and its map? This cannot be undone.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Delete" onPress={() => { if (set(d => ({ runs: d.runs.filter(x => x.id !== id) }))) { dropRoute(id); router.back(); } }} style={{ flex: 1 }} /></View></View> : <Btn kind="text" label="Delete run" onPress={() => setSure(true)} />}
  </Screen>;
}

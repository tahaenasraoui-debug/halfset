import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pace, useDist } from '../../lib/dist';
import { useLiveState } from '../../lib/live';
import { fmtTime, type Run } from '../../lib/log';
import { canSave, savedStyle } from '../../lib/mapFiles';
import { paceInks } from '../../lib/mapStyle';
import { paced, trackOf, type Spot, type Track } from '../../lib/path';
import { boundsOf, metres, sumUp, toGpx, unpack } from '../../lib/route';
import { saveText } from '../../lib/share';
import { dropRoute, routeOf, set, useStore } from '../../lib/store';
import { when } from '../../lib/when';
import { Btn, Card, Chip, Screen, T, Two, useWide } from '../../ui/kit';
import { PaceChart } from '../../ui/PaceChart';
import { RunSheet } from '../../ui/RunForm';
import { MapBtn, RunMap } from '../../ui/RunMap';
import { RUN_TYPES } from '../../data/runs';
import { useTheme } from '../../ui/theme';

export { ErrorBoundary } from '../../ui/Crash';

export default function RunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), r = useStore('runs').runs.find(x => x.id === id), [track] = useState(() => trackOf(unpack(routeOf(id))));
  return r ? <Done r={r} track={track} /> : <Screen title="Not found" back><T>This run does not exist any more.</T></Screen>;
}
function Done({ r, track }: { r: Run; track: Track }) {
  const id = r.id, t = useTheme(), { u, unitKm, out } = useDist(), wide = useWide(), { height } = useWindowDimensions(), { top } = useSafeAreaInsets(), going = useLiveState() !== 'none';
  const [sure, setSure] = useState(false), [big, setBig] = useState(false), [msg, setMsg] = useState(''), [pick, setPick] = useState<number | null>(null), [at, setAt] = useState<Spot | null>(null), [edit, setEdit] = useState(false);
  const pts = track.pts, has = pts.length > 1, sum = useMemo(() => sumUp(pts, unitKm), [pts, unitKm]), colours = useMemo(() => paced(track, unitKm), [track, unitKm]);
  const box = useMemo(() => (has ? boundsOf(pts) : null), [has, pts]), part = useMemo((): [number, number] | null => (pick === null ? null : [pick * unitKm * 1000, Math.min(track.m.at(-1)!, (pick + 1) * unitKm * 1000)]), [pick, unitKm, track]);
  const speed = (s: { dist: number; sec: number }) => s.sec / out(s.dist), fast = Math.min(...sum.splits.map(speed)), stat = (v: string, l: string) => <View accessible accessibilityLabel={`${v} ${l}`} style={{ flex: v.length > 5 ? 1.35 : 1 }}><T k="big" lines={1} style={v.length > 5 ? { fontSize: 34 } : undefined}>{v}</T><T k="mute">{l}</T></View>;
  if (big && has) return <View style={{ flex: 1, backgroundColor: t.bg }}><RunMap track={track} colours={colours} height={height} free /><View style={{ position: 'absolute', left: 10, top: top + 8 }}><MapBtn icon="close" label="Close the map" onPress={() => setBig(false)} /></View></View>;
  const inks = paceInks(t.dark), saved = !!box && !!savedStyle([{ lat: box[1], lon: box[0] }, { lat: box[3], lon: box[2] }], t.dark);
  const save = () => { const [w, s, e, n] = box!, lat = (s + n) / 2, lon = (w + e) / 2, km = Math.max(metres({ lat, lon: w }, { lat, lon: e }), metres({ lat: s, lon }, { lat: n, lon })) / 1000; router.push({ pathname: '/maps', params: { lat: lat.toFixed(5), lon: lon.toFixed(5), km: Math.max(3, km * 1.4).toFixed(1) } }); };
  const map = has ? <><View style={{ borderRadius: 12, overflow: 'hidden' }}><RunMap track={track} colours={colours} height={wide ? Math.max(380, Math.min(560, height - 330)) : Math.min(360, Math.round(height * 0.42))} pick={part} at={at} /><View style={{ position: 'absolute', left: 10, top: 10 }}><MapBtn icon="expand-outline" label="Open the map full screen" onPress={() => setBig(true)} /></View></View>
    {colours && <View accessible accessibilityLabel={`Colours show pace, from ${pace(colours.slow)} to ${pace(colours.fast)} per ${u}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -6 }}><T k="mute">{pace(colours.slow)}</T><View style={{ flex: 1, flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' }}>{inks.map(c => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}</View><T k="mute">{`${pace(colours.fast)} per ${u}`}</T></View>}</>
    : r.gps ? <Card><T k="mute">The map of this run is only on the device that recorded it.</T></Card> : null;
  const stats = <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>{stat(r.km ? out(r.km).toFixed(2) : '–', u)}{stat(fmtTime(r.sec), 'time')}{stat(pace(r.km ? r.sec / out(r.km) : null), `per ${u}`)}</View>;
  const chart = colours && <Card><PaceChart track={track} onAt={setAt} /></Card>;
  const splits = sum.splits.length > 1 && <Card style={{ paddingVertical: 10 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T k="h2">Splits</T><T k="mute">Tap one to see it on the map</T></View>{sum.splits.map((s, i) => { const p = speed(s), rest = s.dist < unitKm * 0.99, on = pick === i; return <Pressable key={i} accessibilityRole="button" aria-pressed={on} accessibilityLabel={`${rest ? `Last ${out(s.dist).toFixed(2)}` : i + 1} ${u}, ${pace(p)}`} onPress={() => setPick(on ? null : i)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36, opacity: pressed ? 0.6 : 1 })}><View style={{ width: 40 }}><T k={on ? 'med' : 'mute'}>{rest ? out(s.dist).toFixed(2) : i + 1}</T></View><View style={{ flex: 1 }}><View style={{ height: 14, borderRadius: 4, width: `${Math.max(12, Math.min(100, (fast / p) * 100))}%`, backgroundColor: on ? t.ink : p === fast ? t.hot : t.hotSoft }} /></View><View style={{ width: 56, alignItems: 'flex-end' }}><T k="num">{pace(p)}</T></View></Pressable>; })}</Card>;
  const more = <>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RUN_TYPES.map(x => <Chip key={x} label={x} on={r.type === x} onPress={() => set(d => ({ runs: d.runs.map(y => (y.id === id ? { ...y, type: x } : y)) }))} />)}</View>
    {has && <>{!going && <Btn icon="git-compare-outline" label="Race this run" onPress={() => router.push({ pathname: '/run', params: { vs: id } })} />}
      {canSave && !saved && <Btn kind="line" icon="download-outline" label="Save these streets for offline" onPress={save} />}
      <View style={{ gap: 4 }}><Btn kind="line" icon="share-outline" label="Save as GPX for Strava or Garmin" onPress={() => { saveText(`halfset-run-${new Date(r.at).toISOString().slice(0, 10)}.gpx`, toGpx(pts, r.at, `${r.type} run`), 'application/gpx+xml').catch(() => setMsg('The file could not be saved. Try again.')); }} /><T k="mute">{msg || 'The file shows exactly where you started and ended, which may be your home.'}</T></View></>}
    {!r.gps && <Btn kind="line" icon="create-outline" label="Change distance or time" onPress={() => setEdit(true)} />}
    {sure ? <View style={{ gap: 8 }}><T k="med" live>{r.gps ? 'Delete this run and its map? This cannot be undone.' : 'Delete this run? This cannot be undone.'}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Delete" onPress={() => { if (set(d => ({ runs: d.runs.filter(x => x.id !== id) }))) { dropRoute(id); if (router.canGoBack()) router.back(); else router.replace('/cardio'); } }} style={{ flex: 1 }} /></View></View> : <Btn kind="text" label="Delete run" onPress={() => setSure(true)} />}</>;
  return <Screen title={`${r.type} run`} back wide={has}>
    <T k="mute">{`${when(r.at, 'said')}${r.note ? `. ${r.note}` : ''}`}</T>
    {has ? <Two share={1.5} left={<>{map}{!wide && stats}{chart}</>} right={<>{wide && stats}{splits}{more}</>} /> : <>{map}{stats}{more}</>}
    {!r.gps && <RunSheet run={r} open={edit} onClose={() => setEdit(false)} />}
  </Screen>;
}

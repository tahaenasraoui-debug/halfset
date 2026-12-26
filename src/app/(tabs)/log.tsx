import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { BOUNDS, cleanNum, DAY_MS, fmtTime, isWork, parseTime, tidyNum, type Run } from '../../lib/log';
import { fromUnit, set, toUnit, uid, useStore } from '../../lib/store';
import { fmt, getEx } from '../../lib/volume';
import { Btn, Card, Chip, DayPick, IconBtn, Input, Line, Row, Screen, T, Tabs } from '../../ui/kit';
import { Damaged } from '../../ui/Damaged';
import { Trend } from '../../ui/Trend';
import { useNow } from '../../ui/useNow';

const date = (n: number) => new Date(n).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export default function Log() {
  const { sessions, lib } = useStore('sessions', 'lib'); const [tab, setTab] = useState<'lift' | 'run' | 'body'>('lift'), [n, setN] = useState(30);
  const list = useMemo(() => [...sessions].sort((a, b) => b.start - a.start), [sessions]);
  return (
    <Screen title="Log" right={<IconBtn name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />}>
      <Damaged />
      <Tabs value={tab} onChange={setTab} options={[['lift', 'Workouts'], ['run', 'Runs'], ['body', 'Weight']]} />
      {tab === 'body' ? <BodyWeight /> : tab === 'run' ? <Runs /> : list.length ? <Card style={{ paddingVertical: 4 }}>{list.slice(0, n).map((s, i) => <View key={s.id}>{i > 0 && <Line />}<Row title={s.name} sub={s.items.map(x => getEx(x.ex, lib)?.name ?? 'Removed').slice(0, 4).join(', ')} onPress={() => router.push(`/session/${s.id}`)} right={<View style={{ alignItems: 'flex-end' }}><T k="mute">{date(s.start)}</T><T k="mute">{((c: number) => `${c} ${c === 1 ? 'set' : 'sets'}`)(s.items.reduce((c, x) => c + x.sets.filter(r => r.done && isWork(r)).length, 0))}</T></View>} /></View>)}</Card> : <View style={{ gap: 12 }}><T k="mute">Finished workouts show up here.</T><Btn kind="line" icon="document-outline" label="Bring history from another app" onPress={() => router.push('/history')} /></View>}
      {tab === 'lift' && list.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 200)} />}
    </Screen>
  );
}
/** What is typed but not saved survives a look at another tab. */
let draft = { dist: '', type: 'Easy' };
const TYPES = ['Easy', 'Long', 'Tempo', 'Intervals', 'Race'];
const MI = 1.609344;
function Runs() {
  const { runs, unit, runTimer, runStop, distUnit } = useStore('runs', 'unit', 'runTimer', 'runStop', 'distUnit'); const mi = (distUnit ?? (unit === 'lb' ? 'mi' : 'km')) === 'mi', u = mi ? 'mi' : 'km', out = (km: number) => (mi ? km / MI : km);
  const [dist, setDist] = useState(draft.dist), [time, setTime] = useState(runStop ? fmtTime(runStop) : ''), [type, setType] = useState(draft.type), [del, setDel] = useState<string | null>(null), [when, setWhen] = useState<number | null>(null), now = useNow(runTimer ? 1000 : 60000);
  useEffect(() => { draft = { dist, type }; }, [dist, type]);
  const d = cleanNum(dist, BOUNDS.km, 2), sec = parseTime(time), pace = d && sec ? sec / d : null;
  const week = runs.filter(r => r.at > now - 7 * DAY_MS);
  const save = () => { if (!sec) return; const r: Run = { id: uid(), at: when ?? Date.now(), km: Math.min(BOUNDS.km, mi ? (d ?? 0) * MI : d ?? 0), sec, type }; if (!set(s => ({ runs: [...s.runs, r], runStop: null }))) return; setDist(''); setTime(''); setWhen(null); };
  return <>
    <Card style={{ gap: 12 }}>
      <T k="h2">Add a run</T>
      {runTimer ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="big">{fmtTime(Math.max(0, now - runTimer) / 1000)}</T></View><Btn label="Stop" onPress={() => { const x = Math.round(Math.min(BOUNDS.runSec, Math.max(1, (Date.now() - runTimer) / 1000))); setTime(fmtTime(x)); set({ runTimer: null, runStop: x }); }} /></View> : <Btn kind="line" icon="timer-outline" label="Start run timer" onPress={() => set({ runTimer: Date.now() })} />}
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1, gap: 4 }}><T k="mute">Distance</T><Input numeric label={`Distance in ${u}`} max={6} value={dist} onChange={s => setDist(tidyNum(s, mi ? Math.floor(BOUNDS.km / MI) : BOUNDS.km, 2))} placeholder="e.g. 5" /></View><View style={{ flex: 1, gap: 4 }}><T k="mute">Time, min:sec</T><Input label="Time" max={8} value={time} onChange={s => { const x = s.replace(/[^\d:]/g, ''); setTime(x); if (runStop) set({ runStop: parseTime(x) }); }} placeholder="e.g. 25:00" style={{ fontSize: 20 }} /></View></View>
      <DayPick at={when ?? now} onChange={setWhen} />
      <Tabs value={u} options={[['km', 'Kilometres'], ['mi', 'Miles']]} onChange={x => set({ distUnit: x as 'km' })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{TYPES.map(x => <Chip key={x} label={x} on={x === type} onPress={() => setType(x)} />)}</View>
      <T k="mute">{time && !sec ? 'Write the time like 25:00 or 1:02:30.' : pace ? `Pace ${fmtTime(pace)} per ${u}` : 'Runs are kept apart from leg sets.'}</T>
      <Btn label="Save run" disabled={!sec} onPress={save} />
    </Card>
    <T k="h2">{`${fmt(out(week.reduce((s, r) => s + r.km, 0)))} ${u} in the last 7 days`}</T>
    {!!runs.length && <Card style={{ paddingVertical: 4 }}>{[...runs].sort((a, b) => b.at - a.at).slice(0, 100).map((r, i) => <View key={r.id}>{i > 0 && <Line />}<Row title={`${r.type}, ${r.km ? `${(Math.round(out(r.km) * 100) / 100)} ${u}` : 'no distance'}`} sub={`${date(r.at)}, ${fmtTime(r.sec)}${r.km ? `, ${fmtTime(r.sec / out(r.km))} per ${u}` : ''}`} right={del === r.id ? <Btn kind="danger" label="Delete" onPress={() => { set(s => ({ runs: s.runs.filter(x => x.id !== r.id) })); setDel(null); }} /> : <IconBtn name="trash-outline" label="Delete run" onPress={() => setDel(r.id)} />} /></View>)}</Card>}
  </>;
}

function BodyWeight() {
  const { weights, unit } = useStore('weights', 'unit'), [x, setX] = useState(''), [del, setDel] = useState<string | null>(null), [n, setN] = useState(60);
  const list = [...weights].sort((a, b) => a.at - b.at), kg = fromUnit(cleanNum(x, 1102, 1), unit), ok = kg !== null && kg >= 20 && kg <= 500, show = (v: number) => `${Math.round((toUnit(v, unit) ?? 0) * 10) / 10} ${unit}`;
  const save = () => { if (ok && set(s => ({ weights: [...s.weights, { id: uid(), at: Date.now(), kg }] }))) setX(''); };
  return <>
    <Card style={{ gap: 10 }}><View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Input numeric label={`Body weight in ${unit}`} placeholder={unit} max={6} value={x} onChange={s => setX(tidyNum(s, 1102, 1))} style={{ flex: 1 }} /><Btn label="Save" disabled={!ok} onPress={save} /></View><Trend data={list.map(w => ({ at: w.at, v: w.kg }))} show={show} label="Body weight" /></Card>
    {!!list.length && <Card style={{ paddingVertical: 4 }}>{[...list].reverse().slice(0, n).map((w, i) => <View key={w.id}>{i > 0 && <Line />}<Row title={show(w.kg)} sub={date(w.at)} right={del === w.id ? <Btn kind="danger" label="Delete" onPress={() => { set(s => ({ weights: s.weights.filter(y => y.id !== w.id) })); setDel(null); }} /> : <IconBtn name="trash-outline" label={`Delete ${show(w.kg)}`} onPress={() => setDel(w.id)} />} /></View>)}</Card>}
    {list.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 200)} />}
  </>;
}

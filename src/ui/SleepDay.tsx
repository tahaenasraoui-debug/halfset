import { changeAims } from '../lib/food';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { parseClock } from '../lib/clock';
import { goodNight } from '../lib/growth';
import { drift, hm, hours, LONGEST, perDay, time, wrongNight, type Night } from '../lib/sleep';
import { set, uid, useStore } from '../lib/store';
import { when } from '../lib/when';
import { Bars } from './Bars';
import { Btn, Card, DayPick, IconBtn, Input, Line, Row, T, Two } from './kit';
import { Sheet } from './Sheet';
import { useNow } from './useNow';

const date = (at: number) => when(at, 'week');
type Draft = { id?: string; at: number; up: number };
export function SleepDay() {
  const { sleeps, bed, aims } = useStore('sleeps', 'bed', 'aims'), now = useNow(30000), [edit, setEdit] = useState<Draft | null>(null), [msg, setMsg] = useState(''), [n, setN] = useState(14);
  const list = useMemo(() => [...sleeps].sort((a, b) => a.up - b.up), [sleeps]), days = perDay(list, now, 14), today = days[13], had = days.slice(7).filter((x): x is number => x !== null), avg = had.length ? had.reduce((a, b) => a + b, 0) / had.length : null, move = drift(list), good = days.filter(h => goodNight(h, aims.sleep)).length;
  const up = () => {
    const t = Date.now(); if (!bed) return; if (t - bed < 10 * 60000) { set({ bed: null }); return setMsg('That was under 10 minutes, so nothing was saved.'); }
    // Forgotten in the morning: ask instead of saving a day of sleep.
    if (t - bed > LONGEST || wrongNight({ at: bed, up: t }, sleeps, t)) return setEdit({ at: bed, up: Math.min(t, bed + aims.sleep * 3600000) });
    setMsg(''); set(d => ({ bed: null, sleeps: [...d.sleeps, { id: uid(), at: bed, up: t }] }));
  };
  return <>
    <Two left={<>
    <Card style={{ gap: 12 }}>
      <View><T k="big">{bed ? hm(Math.max(0, now - bed) / 3600000) : today !== null ? hm(today) : 'No sleep logged'}</T><T k="mute">{bed ? `since ${time(bed)}` : today !== null ? 'last night' : 'Tap below when you go to bed.'}</T></View>
      {bed ? <><Btn icon="sunny-outline" label="I'm up" onPress={up} /><Btn kind="text" label="Cancel" say="Cancel this night" onPress={() => set({ bed: null })} /></> : <Btn icon="moon-outline" label="Going to bed" onPress={() => { setMsg(''); set({ bed: Date.now() }); }} />}
      {!!msg && <T k="med" live>{msg}</T>}
    </Card>
    {!!list.length && <Card style={{ gap: 12 }}><T k="h2">{avg === null ? 'Last 14 days' : `${hm(avg)} a night this week`}</T><Bars values={days} aim={aims.sleep} say={`Hours of sleep for 14 days: ${days.map(d => (d === null ? 'none' : Math.round(d * 10) / 10)).join(', ')}`} /><T k="mute">{`${good} of 14 nights near your target.${move === null ? '' : move < 10 ? ' Your bedtime hardly moves.' : ` Your bedtime moves about ${move} minutes.`}`}</T></Card>}
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}><View style={{ flex: 1 }}><T k="med">Target</T></View><IconBtn name="remove" label="Less sleep" disabled={aims.sleep <= 5} onPress={() => set(d => ({ aims: changeAims(d.aims, { sleep: d.aims.sleep - 0.25 }, Date.now()) }))} /><T k="num">{hm(aims.sleep)}</T><IconBtn name="add" label="More sleep" disabled={aims.sleep >= 12} onPress={() => set(d => ({ aims: changeAims(d.aims, { sleep: d.aims.sleep + 0.25 }, Date.now()) }))} /></View>
    </>} right={<>
    {!!list.length && <Card style={{ paddingVertical: 4 }}>{[...list].reverse().slice(0, n).map((x, i) => <View key={x.id}>{i > 0 && <Line />}<Row title={hm(hours(x))} sub={`${date(x.up)}, ${time(x.at)} to ${time(x.up)}`} right={<IconBtn name="create-outline" label={`Change ${date(x.up)}`} onPress={() => setEdit(x)} />} /></View>)}</Card>}
    {list.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 60)} />}
    <Btn kind="line" icon="add" label="Add a night by hand" onPress={() => { const d = new Date(); d.setHours(7, 0, 0, 0); if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1); setEdit({ at: d.getTime() - aims.sleep * 3600000, up: d.getTime() }); }} />
    </>} />
    <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Change this night' : 'Add a night'} fit>{edit && <Edit key={edit.id ?? 'new'} was={edit} list={sleeps} onDone={() => { if (!edit.id && bed === edit.at) set({ bed: null }); setEdit(null); }} />}</Sheet>
  </>;
}
const hhmm = (at: number) => { const d = new Date(at); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function Edit({ was, list, onDone }: { was: Draft; list: Night[]; onDone: () => void }) {
  const now = useNow(30000), [day, setDay] = useState(was.up), [a, setA] = useState(hhmm(was.at)), [b, setB] = useState(hhmm(was.up)), [sure, setSure] = useState(false), x = parseClock(a), y = parseClock(b);
  const put = (min: number, back: number) => { const d = new Date(day); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); d.setHours(Math.floor(min / 60), min % 60); return d.getTime(); };
  // A bedtime later on the clock than getting up was the evening before.
  const n = x === null || y === null ? null : { id: was.id, at: put(x, x >= y ? 1 : 0), up: put(y, 0) }, wrong = n ? wrongNight(n, list, now) : 'Write times like 23:10 or 11:10 pm.';
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
    <View><T k="mute">Got up on</T><DayPick at={day} onChange={setDay} /></View>
    <View style={{ flexDirection: 'row', gap: 10 }}>{([['Went to bed', a, setA], ['Got up', b, setB]] as const).map(([l, v, f]) => <View key={l} style={{ flex: 1, gap: 4 }}><T k="mute">{l}</T><Input label={l} max={8} value={v} onChange={f} style={{ fontSize: 20 }} /></View>)}</View>
    <T k="med" live>{wrong ?? hm(hours(n!))}</T>
    <Btn label="Save" disabled={!!wrong} onPress={() => { if (n && set(d => ({ sleeps: was.id ? d.sleeps.map(s => (s.id === was.id ? { id: s.id, at: n.at, up: n.up } : s)) : [...d.sleeps, { id: uid(), at: n.at, up: n.up }] }))) onDone(); }} />
    {was.id && (sure ? <Btn kind="danger" label="Delete this night" onPress={() => { set(d => ({ sleeps: d.sleeps.filter(s => s.id !== was.id) })); onDone(); }} /> : <Btn kind="text" label="Delete" onPress={() => setSure(true)} />)}
  </ScrollView>;
}

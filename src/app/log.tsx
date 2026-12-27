import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { cleanNum, isWork, tidyNum } from '../lib/log';
import { useAccount } from '../lib/account';
import { backedUp, backupText, lastBackup, unsaved } from '../lib/backup';
import { HERE } from '../lib/here';
import { needsHome } from '../lib/home';
import { saveText } from '../lib/share';
import { fromUnit, set, toUnit, uid, useStore } from '../lib/store';
import { getEx } from '../lib/volume';
import { when } from '../lib/when';
import { Btn, Card, IconBtn, Input, Line, Row, Screen, T, Tabs, Two, useWide } from '../ui/kit';
import { Damaged } from '../ui/Damaged';
import { Month } from '../ui/Month';
import { RunSheet } from '../ui/RunForm';
import { RunList } from '../ui/Runs';
import { Trend } from '../ui/Trend';

export { ErrorBoundary } from '../ui/Crash';
const date = (n: number) => when(n, 'week');
/** What a tab asked the log to open on. */
export default function Log() {
  const from = useLocalSearchParams<{ of?: string }>().of;
  const { sessions, lib } = useStore('sessions', 'lib'); const [tab, setTab] = useState<'lift' | 'run' | 'body'>(from === 'run' || from === 'body' ? from : 'lift'), [n, setN] = useState(30), [month, setMonth] = useState(false), wide = useWide();
  const list = useMemo(() => [...sessions].sort((a, b) => b.start - a.start), [sessions]), { runs } = useStore('runs');
  const days = useMemo(() => (tab === 'run' ? runs.map(r => ({ id: r.id, at: r.at, name: r.type })) : sessions.map(s => ({ id: s.id, at: s.start, name: s.name }))), [tab, runs, sessions]);
  const cal = tab !== 'body' && days.length > 0 && (wide || month) && <Month key={tab} items={days} one={tab === 'run' ? 'run' : 'workout'} more={tab === 'run' ? 'runs' : 'workouts'} onPick={id => router.push(tab === 'run' ? `/run/${id}` : `/session/${id}`)} />;
  return (
    <Screen title="Log" back wide right={!wide && <>{tab !== 'body' && days.length > 0 && <IconBtn name={month ? 'calendar' : 'calendar-outline'} label="Month" open={month} onPress={() => setMonth(!month)} />}<IconBtn name="settings-outline" label="Settings" onPress={() => router.push('/settings')} /></>}><Two left={<>
      <Damaged />
      <BackupNudge />
      <Tabs value={tab} onChange={setTab} options={[['lift', 'Workouts'], ['run', 'Runs'], ['body', 'Weight']]} />
      {cal}
      </>} right={<>
      {tab === 'body' ? <BodyWeight /> : tab === 'run' ? <Runs /> : list.length ? <Card style={{ paddingVertical: 4 }}>{list.slice(0, n).map((s, i) => <View key={s.id}>{i > 0 && <Line />}<Row title={s.name} sub={s.items.map(x => getEx(x.ex, lib)?.name ?? 'Removed').slice(0, 4).join(', ')} onPress={() => router.push(`/session/${s.id}`)} right={<View style={{ alignItems: 'flex-end' }}><T k="mute">{date(s.start)}</T><T k="mute">{((c: number) => `${c} ${c === 1 ? 'set' : 'sets'}`)(s.items.reduce((c, x) => c + x.sets.filter(r => r.done && isWork(r)).length, 0))}</T></View>} /></View>)}</Card> : <View style={{ gap: 12 }}><T k="mute">Finished workouts show up here.</T><Btn kind="line" icon="document-outline" label="Bring history from another app" onPress={() => router.push('/history')} /></View>}
      {tab === 'lift' && list.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 200)} />}
      </>} />
    </Screen>
  );
}
function Runs() { const { runs } = useStore('runs'), [add, setAdd] = useState(false); return <>{!runs.length && <T k="mute">Finished runs show up here.</T>}<Btn kind="line" icon="create-outline" label="Add a run by hand" onPress={() => setAdd(true)} /><RunList start={30} /><RunSheet open={add} onClose={() => setAdd(false)} /></>; }
/** Everything is on one phone. After a while without a copy, that is worth one line. */
function BackupNudge() {
  useStore('sessions', 'runs'); const account = useAccount(), [last, setLast] = useState(lastBackup), [hide, setHide] = useState(false), { n, words } = unsaved(last), risky = needsHome();
  if (account || hide || n < (risky ? 3 : 10)) return null;
  return <Card style={{ gap: 8 }}><T k="med">{last ? `${words} since your last backup.` : `${words}, and no backup yet.`}</T><T k="mute">{`They are only ${HERE}.${risky ? ' Safari can delete them after a week without a visit, unless Halfset is on your home screen.' : ''} Save the file somewhere else, such as your cloud drive.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Not now" onPress={() => setHide(true)} style={{ flex: 1 }} /><Btn label="Back up" onPress={() => { saveText(`halfset-${new Date().toISOString().slice(0, 10)}.json`, backupText(), 'application/json').then(() => { backedUp(); setLast(Date.now()); }, () => {}); }} style={{ flex: 1 }} /></View></Card>;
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

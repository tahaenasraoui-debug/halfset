import { router } from 'expo-router';
import { memo, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { RUN_TYPES } from '../data/runs';
import { MI, useDist } from '../lib/dist';
import { useLive } from '../lib/live';
import { BOUNDS, cleanNum, DAY_MS, fmtTime, parseTime, tidyNum, type Run } from '../lib/log';
import { thin, unpack } from '../lib/route';
import { routeOf, set, uid, useStore, useEra } from '../lib/store';
import { fmt } from '../lib/volume';
import { Btn, Card, Chip, DayPick, Icon, IconBtn, Input, Line, Row, T, Tabs } from './kit';
import { RouteShape } from './RouteShape';
import { useTheme } from './theme';
import { useNow } from './useNow';

const date = (n: number) => new Date(n).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const RunThumb = memo(function RunThumb({ id, bg }: { id: string; bg: string }) { const pts = useMemo(() => thin(unpack(routeOf(id)), 60), [id]); return <View style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: bg }}><RouteShape pts={pts} height={52} pad={7} points={40} weight={2} /></View>; });
/** What is typed but not saved survives a look at another tab. */
let draft = { dist: '', type: 'Easy', era: 0 };
/** Nobody runs a kilometre this fast, so the time or the distance is a typing mistake. */
const TOO_FAST = 90;
export function Runs(p: { head?: boolean }) { const era = useEra(); return <Inner key={era} era={era} {...p} />; }
function Inner({ head, era }: { head?: boolean; era: number }) {
  const old = draft.era === era ? draft : { dist: '', type: 'Easy' }, [n, setN] = useState(100);
  const { runs, runTimer, runStop } = useStore('runs', 'runTimer', 'runStop'), { mi, u, out } = useDist(), live = useLive(), t = useTheme();
  const [dist, setDist] = useState(old.dist), [time, setTime] = useState(runStop ? fmtTime(runStop) : ''), [type, setType] = useState(old.type), [del, setDel] = useState<string | null>(null), [when, setWhen] = useState<number | null>(null), now = useNow(runTimer ? 1000 : 60000);
  useEffect(() => { draft = { dist, type, era }; }, [dist, type, era]);
  const d = cleanNum(dist, BOUNDS.km, 2), sec = parseTime(time), pace = d && sec ? sec / d : null;
  const fast = !!pace && pace / (mi ? MI : 1) < TOO_FAST, hours = fast && /^\d{1,2}:\d{2}$/.test(time.trim()) ? `${time.trim()}:00` : '';
  const week = runs.filter(r => r.at > now - 7 * DAY_MS);
  const save = () => { if (!sec) return; const r: Run = { id: uid(), at: when ?? Date.now(), km: Math.min(BOUNDS.km, mi ? (d ?? 0) * MI : d ?? 0), sec, type }; if (!set(s => ({ runs: [...s.runs, r], runStop: null }))) return; setDist(''); setTime(''); setWhen(null); };
  return <>
    {head && <Btn icon="navigate" label={live ? (live.paused ? 'Run paused, open it' : 'Recording, open the run') : 'Record a run with GPS'} onPress={() => router.push('/run')} />}
    <Card style={{ gap: 12 }}>
      <T k="h2">Add a run by hand</T>
      {runTimer ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="big">{fmtTime(Math.max(0, now - runTimer) / 1000)}</T></View><Btn label="Stop" onPress={() => { const x = Math.round(Math.min(BOUNDS.runSec, Math.max(1, (Date.now() - runTimer) / 1000))); setTime(fmtTime(x)); set({ runTimer: null, runStop: x }); }} /></View> : <Btn kind="line" icon="timer-outline" label="Start run timer" onPress={() => set({ runTimer: Date.now() })} />}
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1, gap: 4 }}><T k="mute">Distance</T><Input numeric label={`Distance in ${u}`} max={6} value={dist} onChange={s => setDist(tidyNum(s, mi ? Math.floor(BOUNDS.km / MI) : BOUNDS.km, 2))} placeholder="e.g. 5" /></View><View style={{ flex: 1, gap: 4 }}><T k="mute">Time, min:sec</T><Input label="Time" max={8} value={time} onChange={s => { const x = s.replace(/[^\d:]/g, ''); setTime(x); if (runStop) set({ runStop: parseTime(x) }); }} placeholder="e.g. 25:00" style={{ fontSize: 20 }} /></View></View>
      <DayPick at={when ?? now} onChange={setWhen} />
      <Tabs value={u} options={[['km', 'Kilometres'], ['mi', 'Miles']]} onChange={x => set({ distUnit: x as 'km' })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RUN_TYPES.map(x => <Chip key={x} label={x} on={x === type} onPress={() => setType(x)} />)}</View>
      <T k="mute">{time && !sec ? 'Write the time like 25:00 or 1:02:30.' : fast ? 'That is faster than anyone can run. Check the distance and the time.' : pace ? `Pace ${fmtTime(pace)} per ${u}` : 'Runs are kept apart from leg sets.'}</T>
      {!!hours && !!parseTime(hours) && <Btn kind="line" label={`Use ${hours} instead`} onPress={() => { setTime(hours); if (runStop) set({ runStop: parseTime(hours) }); }} />}
      <Btn label="Save run" disabled={!sec || fast} onPress={save} />
    </Card>
    {head && <T k="h2">{`${fmt(out(week.reduce((s, r) => s + r.km, 0)))} ${u} in the last 7 days`}</T>}
    {!!runs.length && <Card style={{ paddingVertical: 4 }}>{[...runs].sort((a, b) => b.at - a.at).slice(0, n).map((r, i) => <View key={r.id}>{i > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{r.gps && <RunThumb id={r.id} bg={t.bg} />}<View style={{ flex: 1 }}><Row onPress={r.gps ? () => router.push(`/run/${r.id}`) : undefined} title={`${r.type}, ${r.km ? `${(Math.round(out(r.km) * 100) / 100)} ${u}` : 'no distance'}`} sub={`${date(r.at)}, ${fmtTime(r.sec)}${r.km ? `, ${fmtTime(r.sec / out(r.km))} per ${u}` : ''}`} right={r.gps ? <Icon name="chevron-forward" size={18} color={t.mute} /> : del === r.id ? <Btn kind="danger" label="Delete" onPress={() => { set(s => ({ runs: s.runs.filter(x => x.id !== r.id) })); setDel(null); }} /> : <IconBtn name="trash-outline" label="Delete run" onPress={() => setDel(r.id)} />} /></View></View></View>)}</Card>}
    {runs.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 200)} />}
  </>;
}

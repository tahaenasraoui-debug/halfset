import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { RUN_TYPES } from '../data/runs';
import { MI, useDist } from '../lib/dist';
import { BOUNDS, cleanNum, fmtTime, parseTime, tidyNum, type Run } from '../lib/log';
import { set, uid, useEra, useStore } from '../lib/store';
import { Btn, Chip, DayPick, Input, T, Tabs } from './kit';
import { Sheet } from './Sheet';
import { useNow } from './useNow';

/** What is typed but not saved survives closing the sheet. */
let draft = { dist: '', time: '', type: 'Easy', era: 0 };
/** Nobody runs a kilometre this fast, so the time or the distance is a typing mistake. */
const TOO_FAST = 90;
/** Adds a run without GPS, such as one on a treadmill, or changes one that was typed before. */
export function RunSheet({ open, onClose, run }: { open: boolean; onClose: () => void; run?: Run }) { const era = useEra(); return <Sheet open={open} onClose={onClose} title={run ? 'Change this run' : 'Add a run by hand'} fit>{open && <Form key={run?.id ?? era} era={era} run={run} onDone={onClose} />}</Sheet>; }
function Form({ era, run, onDone }: { era: number; run?: Run; onDone: () => void }) {
  const { runStop } = useStore('runStop'), { mi, u, out } = useDist(), old = draft.era === era ? draft : { dist: '', time: '', type: 'Easy' }, now = useNow(60000);
  const [dist, setDist] = useState(run ? (run.km ? `${Math.round(out(run.km) * 100) / 100}` : '') : old.dist), [time, setTime] = useState(run ? fmtTime(run.sec) : runStop ? fmtTime(runStop) : old.time), [type, setType] = useState(run?.type ?? old.type), [when, setWhen] = useState<number | null>(run?.at ?? null);
  useEffect(() => { if (!run) draft = { dist, time, type, era }; }, [run, dist, time, type, era]);
  const d = cleanNum(dist, BOUNDS.km, 2), sec = parseTime(time), pace = d && sec ? sec / d : null, fast = !!pace && pace / (mi ? MI : 1) < TOO_FAST, hours = fast && /^\d{1,2}:\d{2}$/.test(time.trim()) ? `${time.trim()}:00` : '';
  const write = (x: string) => { setTime(x); if (runStop && !run) set({ runStop: parseTime(x) }); };
  const save = () => {
    if (!sec) return; const km = Math.min(BOUNDS.km, mi ? (d ?? 0) * MI : d ?? 0), at = when ?? Date.now();
    if (!set(s => (run ? { runs: s.runs.map(r => (r.id === run.id ? { ...r, km, sec, type, at } : r)) } : { runs: [...s.runs, { id: uid(), at, km, sec, type }], runStop: null }))) return;
    if (!run) draft = { dist: '', time: '', type, era }; onDone();
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
    <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1, gap: 4 }}><T k="mute">Distance</T><Input numeric label={`Distance in ${u}`} max={6} value={dist} onChange={s => setDist(tidyNum(s, mi ? Math.floor(BOUNDS.km / MI) : BOUNDS.km, 2))} placeholder="e.g. 5" /></View><View style={{ flex: 1, gap: 4 }}><T k="mute">Time, min:sec</T><Input label="Time" max={8} value={time} onChange={s => write(s.replace(/[^\d:]/g, ''))} placeholder="e.g. 25:00" style={{ fontSize: 20 }} /></View></View>
    <DayPick at={when ?? now} onChange={setWhen} />
    <Tabs value={u} options={[['km', 'Kilometres'], ['mi', 'Miles']]} onChange={x => set({ distUnit: x as 'km' })} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RUN_TYPES.map(x => <Chip key={x} label={x} on={x === type} onPress={() => setType(x)} />)}</View>
    <T k="mute">{time && !sec ? 'Write the time like 25:00 or 1:02:30.' : fast ? 'That is faster than anyone can run. Check the distance and the time.' : pace ? `Pace ${fmtTime(pace)} per ${u}` : 'Runs are kept apart from leg sets.'}</T>
    {!!hours && !!parseTime(hours) && <Btn kind="line" label={`Use ${hours} instead`} onPress={() => write(hours)} />}
    <Btn label={run ? 'Save changes' : 'Save run'} disabled={!sec || fast} onPress={save} />
  </ScrollView>;
}
/** A plain clock for a run without GPS. Once stopped, its time is in the form. */
export function RunClock({ onStop }: { onStop: () => void }) {
  const { runTimer } = useStore('runTimer'), now = useNow(1000, !!runTimer); if (!runTimer) return null;
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="big">{fmtTime(Math.max(0, now - runTimer) / 1000)}</T></View><Btn label="Stop" onPress={() => { const x = Math.round(Math.min(BOUNDS.runSec, Math.max(1, (Date.now() - runTimer) / 1000))); draft = { ...draft, time: fmtTime(x) }; set({ runTimer: null, runStop: x }); onStop(); }} /></View>;
}

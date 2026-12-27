import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { addExtra, fmtTime, isWork, markOf, nextSet, type LoggedEx } from '../../lib/log';
import { set, toUnit, useStore } from '../../lib/store';
import { getEx } from '../../lib/volume';
import { Btn, Card, DayPick, Screen, T } from '../../ui/kit';
import { Picker } from '../../ui/Picker';
import { defaultItem } from '../../lib/session';
import { SetLine } from '../../ui/SetLine';

export { ErrorBoundary } from '../../ui/Crash';
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { sessions, lib, unit } = useStore('sessions', 'lib', 'unit'), [sure, setSure] = useState(false), [edit, setEdit] = useState(false), [add, setAdd] = useState(false);
  // Edits are held here and stored after a short pause, because storing rewrites the whole log.
  const [draft, setDraft] = useState<LoggedEx[] | null>(null), wait = useRef<LoggedEx[] | null>(null);
  const store = () => { const items = wait.current; if (!items) return true; const ok = set(d => ({ sessions: d.sessions.map(x => (x.id === id ? { ...x, items } : x)) })); if (ok) wait.current = null; return ok; };
  useEffect(() => { if (!draft) return; const h = setTimeout(store, 500); return () => clearTimeout(h); }, [draft]);
  useEffect(() => () => { store(); }, []);
  const saved = sessions.find(x => x.id === id), s = saved && draft ? { ...saved, items: draft } : saved;
  if (!s) return <Screen title="Not found" back><T>This workout was deleted.</T></Screen>;
  const lifts = (f: (x: LoggedEx[]) => LoggedEx[]) => { wait.current = f(wait.current ?? s.items); setDraft(wait.current); };
  const row = (k: number, i: number, p: object) => lifts(x => x.map((l, a) => (a !== k ? l : { ...l, sets: l.sets.map((r, b) => (b !== i ? r : { ...r, ...p })) })));
  return (
    <Screen title={s.name} back>
      <T k="mute">{`${new Date(s.start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}${s.end ? `, ${fmtTime((s.end - s.start) / 1000)}` : ''}`}</T>
      {s.items.map((l, k) => { const e = getEx(l.ex, lib), kind = e?.kind ?? 'load', name = e?.name ?? 'Removed exercise'; return <Card key={k} style={{ gap: 6 }}><T k="h2">{name}</T>{edit ? l.sets.map((r, i) => <SetLine key={i} row={r} n={l.sets.slice(0, i + 1).filter(isWork).length} kind={kind} unit={unit} name={name} extras={!!l.sets[i + 1]?.drop} onChange={p => { const x = { ...r, ...p }; row(k, i, !r.done && !('done' in p) && ('w' in p || 'r' in p) && (x.r ?? 0) > 0 && (kind !== 'load' || x.w !== null) ? { ...p, done: true } : p); }} onTick={() => row(k, i, { done: !r.done })} onExtra={x => lifts(y => y.map((q, a) => (a === k ? { ...q, sets: addExtra(q.sets, i, x, kind, unit === 'lb' ? 5 * 0.45359237 : 2.5) } : q)))} onRemove={() => lifts(y => y.map((q, a) => (a === k ? { ...q, sets: q.sets.filter((_, b) => b !== i) } : q)))} />).concat(<Btn key="add" kind="text" icon="add" label="Set" say={`Add a set to ${name}`} disabled={l.sets.length >= 40} onPress={() => lifts(x => x.map((y, a) => (a === k ? { ...y, sets: [...y.sets, nextSet(y.sets, y.lo)] } : y)))} style={{ alignSelf: 'flex-start' }} />) : <T>{l.sets.filter(r => r.done).map(r => `${markOf(r) ? `${markOf(r)} ` : ''}${r.w ? `${toUnit(r.w, unit)} x ` : ''}${r.r}${kind === 'hold' ? 's' : ''}`).join(', ') || 'No sets counted'}</T>}{!!l.note && <T k="mute">{l.note}</T>}</Card>; })}
      {edit && <Card style={{ gap: 4 }}><T k="h2">Day</T><DayPick at={s.start} onChange={at => set(d => ({ sessions: d.sessions.map(x => (x.id === id ? { ...x, start: at, ...(x.end ? { end: at + x.end - x.start } : {}) } : x)) }))} /></Card>}
      {edit && <><T k="mute">Only ticked sets count.</T><Btn kind="line" icon="add" label="Add exercise" disabled={s.items.length >= 60} onPress={() => setAdd(true)} /></>}
      <Btn kind="line" label={edit ? 'Done editing' : 'Edit sets or day'} onPress={() => { if (edit) lifts(x => { const keep = x.map(l => ({ ...l, sets: l.sets.filter(r => r.done && (r.r ?? 0) > 0) })).filter(l => l.sets.length); return keep.length ? keep : x; }); if (edit) { if (!store()) return; setDraft(null); } setEdit(!edit); }} />
      {sure ? <View style={{ gap: 8 }}><T k="med">Delete this workout? Its sets leave your volume. This cannot be undone.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Delete" style={{ flex: 1 }} onPress={() => { wait.current = null; set(d => ({ sessions: d.sessions.filter(x => x.id !== id) })); router.back(); }} /></View></View> : <Btn kind="text" label="Delete workout" onPress={() => setSure(true)} />}
      <Picker open={add} onClose={() => setAdd(false)} onPick={ex => lifts(x => { const d = defaultItem(ex); return [...x, { ex, lo: d.lo, hi: d.hi, sets: [{ w: null, r: d.lo, done: false }] }]; })} />
    </Screen>
  );
}

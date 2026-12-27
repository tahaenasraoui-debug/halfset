import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { tipsFor, type Kind } from '../../data/exercises';
import { MUSCLES, type Muscle } from '../../data/muscles';
import type { Credits } from '../../data/patterns';
import { bestSet, BOUNDS, cleanText, trend, working } from '../../lib/log';
import { allExercises, set, toUnit, useStore } from '../../lib/store';
import { deleteCustom } from '../../lib/session';
import { getCredits, getEx, swapsFor } from '../../lib/volume';
import { when } from '../../lib/when';
import { Btn, Card, Chip, IconBtn, Input, Line, Screen, T, Two, useWide } from '../../ui/kit';
import { Body } from '../../ui/Man';
import { Trend } from '../../ui/Trend';
import { setText } from '../../ui/SetLine';
import { ExRow } from '../../ui/Picker';
import { useTheme } from '../../ui/theme';

export { ErrorBoundary } from '../../ui/Crash';
export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { lib, sessions, unit } = useStore('lib', 'sessions', 'unit'), t = useTheme(), wide = useWide();
  const e = getEx(id, lib), credits = getCredits(id, lib);
  const [edit, setEdit] = useState(false), [add, setAdd] = useState(false), [all, setAll] = useState(5), [name, setName] = useState(e?.name ?? ''), [sure, setSure] = useState(false);
  const swaps = useMemo(() => swapsFor(id, lib, allExercises(lib)), [id, lib]);
  if (!e) return <Screen title="Not found" back><T>This exercise does not exist any more.</T></Screen>;
  const p = tipsFor(e), list = (Object.entries(credits) as [Muscle, number][]).sort((a, b) => b[1] - a[1]);
  const save = (c: Credits | null) => set(d => { const credits = { ...d.lib.credits }; if (c) credits[id] = c; else delete credits[id]; return { lib: { ...d.lib, credits } }; });
  const bump = (m: Muscle, by: number) => { const v = Math.min(1, Math.round(((credits[m] ?? 0) + by) * 4) / 4), c = { ...credits }; if (v > 0) c[m] = v; else delete c[m]; save(c); };
  const own = lib.custom[id], change = (p: object) => set(d => ({ lib: { ...d.lib, custom: { ...d.lib.custom, [id]: { ...d.lib.custom[id], ...p } } } }));
  const remove = () => { if (deleteCustom(id)) router.back(); };
  const past = [...sessions].sort((a, b) => b.start - a.start).flatMap(s => s.items.filter(i => i.ex === id).map(i => ({ at: s.start, sets: working(i), note: i.note }))).filter(x => x.sets.length);
  const best = bestSet(past.flatMap(x => x.sets), e.kind), line = trend(sessions, id, e.kind), kg = line.what !== 'reps', what = { e1rm: 'Estimated 1RM', load: 'Most weight added', help: 'Help used, less is better', reps: e.kind === 'hold' ? 'Longest hold' : 'Most reps' }[line.what];
  return (
    <Screen title={e.name} back wide><Two left={<>
      <Body heat={credits} height={wide ? 440 : 340} />
      <Card style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">Counts toward</T></View><Btn kind="text" label={edit ? 'Done' : 'Edit'} onPress={() => { setEdit(!edit); setAdd(false); }} /></View>
        {list.map(([m, v], i) => <View key={m}>{i > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}><View style={{ flex: 1 }}><T>{MUSCLES[m].name}</T></View>{edit && <IconBtn name="remove" label={`Lower ${MUSCLES[m].name}`} onPress={() => bump(m, -0.25)} />}<View style={{ minWidth: 44, alignItems: 'center' }}><T k="num" c={v >= 1 ? t.hot : t.mute}>{v}</T></View>{edit && <IconBtn name="add" label={`Raise ${MUSCLES[m].name}`} disabled={v >= 1} onPress={() => bump(m, 0.25)} />}</View></View>)}
        {!list.length && <T k="mute">No muscles set, so this adds no volume.</T>}
        {edit && <><T k="mute">Sets per working set. Changes apply to your history and your plan.</T><View style={{ flexDirection: 'row', gap: 16 }}><Btn kind="text" icon="add" label="Muscle" onPress={() => setAdd(!add)} />{lib.credits[id] && <Btn kind="text" label="Reset" onPress={() => save(null)} />}</View>{add && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(MUSCLES) as Muscle[]).filter(m => !credits[m]).map(m => <Chip key={m} label={MUSCLES[m].name} onPress={() => bump(m, 0.5)} />)}</View>}</>}
      </Card>
      {own && <Card style={{ gap: 10 }}><T k="h2">Your exercise</T><Input label="Exercise name" value={name} max={BOUNDS.name} onChange={s => setName(cleanText(s, BOUNDS.name))} onBlur={() => { const x = name.trim(); if (x && x !== own.name) change({ name: x }); else setName(own.name); }} />
        <T k="mute">How you log it</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{([['load', 'Weight'], ['body', 'Bodyweight'], ['assist', 'Assisted'], ['hold', 'Timed hold']] as [Kind, string][]).map(([x, l]) => <Chip key={x} label={l} on={own.kind === x} onPress={() => change({ kind: x })} />)}</View>
        {sure ? <><T k="med" live>{`Delete ${own.name}? It leaves your split${past.length ? ', and its logged sets stay in your history but stop counting' : ''}.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Delete" onPress={remove} style={{ flex: 1 }} /></View></> : <Btn kind="text" label="Delete this exercise" onPress={() => setSure(true)} style={{ alignSelf: 'flex-start' }} />}</Card>}
      </>} right={<>
      <Card style={{ gap: 10 }}><T k="h2">How to do it</T><T>{`${p.does}.`}</T><View><T k="med">Set up</T><T>{p.setup}</T></View>{!!e.cue && <View><T k="med">Do</T><T>{e.cue}</T></View>}<View><T k="med">Avoid</T><T>{p.avoid}</T></View></Card>
      {!!past.length && <Card style={{ gap: 6 }}><T k="h2">History</T>{best && <T k="mute">{`Best set ${setText(best, e.kind, unit)}`}</T>}{line.data.length > 1 && <><T k="mute">{what}</T><Trend data={line.data} show={v => (kg ? `${line.what === 'e1rm' ? Math.round(toUnit(v, unit) ?? 0) : toUnit(v, unit)} ${unit}` : `${v}${e.kind === 'hold' ? ' s' : ''}`)} label={what} /></>}{past.slice(0, all).map((x, i) => <View key={i}><Line /><View style={{ flexDirection: 'row', paddingTop: 6, gap: 10 }}><View style={{ width: 62 }}><T k="mute">{when(x.at, 'day')}</T></View><View style={{ flex: 1 }}><T>{x.sets.map(s => `${s.w ? `${toUnit(s.w, unit)} x ` : ''}${s.r}${e.kind === 'hold' ? 's' : ''}`).join(', ')}</T>{!!x.note && <T k="mute">{x.note}</T>}</View></View></View>)}{past.length > all && <Btn kind="text" label="Show older" onPress={() => setAll(all + 50)} />}</Card>}
      <Card><T k="h2">Alternatives</T>{swaps.slice(0, 8).map((s, i) => <View key={s.ex.id}>{i > 0 && <Line />}<ExRow e={s.ex} onPick={() => router.push(`/exercise/${s.ex.id}`)} /></View>)}{!swaps.length && <T k="mute">Nothing close enough in the library.</T>}</Card>
    </>} /></Screen>
  );
}

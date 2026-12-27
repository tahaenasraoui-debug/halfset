import { router, useIsFocused } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { TREES } from '../../data/trees';
import { BANDS, bandFor, bests, nextBand, reached, stepsDone } from '../../lib/growth';
import { cleanNum, cleanText, tidyNum } from '../../lib/log';
import { logSkill } from '../../lib/session';
import { set, uid, useStore, useStoreWhen, type Tree } from '../../lib/store';
import { getCredits, getEx } from '../../lib/volume';
import { Btn, Card, Icon, IconBtn, Input, Line, Screen, Stepper, T, Two, useWide } from '../../ui/kit';
import { HoldTimer } from '../../ui/HoldTimer';
import { useSteps } from '../../ui/Later';
import { MuscleThumb } from '../../ui/Muscles';
import { Picker } from '../../ui/Picker';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';

export { ErrorBoundary } from '../../ui/Crash';
type Step = { ex: string; target: number };
type At = 'done' | 'now' | 'later';
function Node({ s, at, best, onPress }: { s: Step; at: At; best: number; onPress: () => void }) {
  const t = useTheme(), { lib } = useStore('lib'), e = getEx(s.ex, lib), hold = e?.kind === 'hold', name = e?.name ?? 'Removed exercise', unit = hold ? 's' : '';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${at === 'done' ? 'done' : at === 'now' ? 'current step' : 'later step'}, ${best ? `best ${best}, ` : ''}target ${s.target} ${hold ? 'seconds' : 'reps'}`} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 4, paddingHorizontal: 2, opacity: pressed ? 0.6 : 1 })}>
    <View style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 3, borderColor: at === 'later' ? t.line : t.hot, backgroundColor: at === 'done' ? t.hot : t.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{at === 'done' ? <Icon name="checkmark" size={28} color={t.onInk} /> : <View style={{ borderRadius: 26, overflow: 'hidden', opacity: at === 'later' ? 0.45 : 1 }}><MuscleThumb credits={getCredits(s.ex, lib)} size={52} /></View>}</View>
    <T k="mute" c={at === 'later' ? t.mute : t.ink} style={{ textAlign: 'center', fontSize: 13, lineHeight: 16 }}>{name.replace(' progression', '')}</T>
    <T k="mute" style={{ fontSize: 13, lineHeight: 15 }}>{best && at !== 'done' ? `${best} of ${s.target}${unit}` : `${s.target}${unit}`}</T>
  </Pressable>;
}
const Stem = ({ on, h = 14 }: { on: boolean; h?: number }) => { const t = useTheme(); return <View style={{ width: 3, height: h, backgroundColor: on ? t.hot : t.line, alignSelf: 'center' }} />; };
function Column({ steps, b, open, first }: { steps: Step[]; b: Record<string, number>; open: (s: Step) => void; first: boolean }) {
  const n = reached(steps, b);
  return <View style={{ alignItems: 'stretch' }}>{steps.map((s, i) => <View key={s.ex}>{(i > 0 || !first) && <Stem on={i < n || (i === 0 && !first && n > 0)} />}<View style={{ paddingVertical: 4 }}><Node s={s} at={i < n ? 'done' : i === n ? 'now' : 'later'} best={b[s.ex] ?? 0} onPress={() => open(s)} /></View></View>)}</View>;
}
// Each tree is a lot to draw. They come one after the other, and one that is there is not drawn again for the next.
type Has = { b: Record<string, number>; open: (s: Step) => void };
const Own = memo(function Own({ p, b, open, edit }: Has & { p: Tree; edit: (p: Tree) => void }) { return <Card style={{ gap: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">{p.name}</T></View><IconBtn name="create-outline" label={`Edit ${p.name}`} onPress={() => edit(p)} /></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>{p.steps.map((s, i) => { const k = reached(p.steps, b); return <View key={i} style={{ width: '25%' }}><Node s={s} at={i < k ? 'done' : i === k ? 'now' : 'later'} best={b[s.ex] ?? 0} onPress={() => open(s)} /></View>; })}</View></Card>; });
const Grown = memo(function Grown({ x, b, open }: Has & { x: (typeof TREES)[number] }) {
  const t = useTheme(), k = reached(x.trunk, b), many = x.branches.length > 1; return <Card style={{ paddingHorizontal: 6 }}><View style={{ paddingHorizontal: 8, paddingBottom: 6 }}><T k="h2">{x.name}</T></View>
      {x.trunk.map((s, i) => <View key={s.ex}>{i > 0 && <Stem on={i < k} />}<View style={{ paddingVertical: 4 }}><Node s={s} at={i < k ? 'done' : i === k ? 'now' : 'later'} best={b[s.ex] ?? 0} onPress={() => open(s)} /></View></View>)}
      {!!x.trunk.length && <><Stem on={k === x.trunk.length} h={12} />{many && <View style={{ height: 3, marginHorizontal: `${50 / x.branches.length}%`, backgroundColor: k === x.trunk.length ? t.hot : t.line }} />}</>}
      <View style={{ flexDirection: 'row' }}>{x.branches.map(r => <View key={r.id} style={{ flex: 1, minWidth: 0 }}><Column steps={r.steps} b={b} open={open} first={!x.trunk.length} /></View>)}</View></Card>;
});
export default function Skills() {
  const { sessions, active, trees, lib, wear } = useStoreWhen(useIsFocused(), 'sessions', 'active', 'trees', 'lib', 'wear'), t = useTheme(), { b, n } = useMemo(() => { const all = active ? [...sessions, active] : sessions; return { b: bests(all), n: stepsDone(all, trees) }; }, [sessions, active, trees]), band = bandFor(n), next = nextBand(n);
  const [step, setStep] = useState<Step | null>(null), [make, setMake] = useState<Tree | 'new' | null>(null), color = band >= 0 ? BANDS[Math.min(band, wear ?? band)].color : t.line;
  const wide = useWide(), cards = [...trees.map(p => <Own key={p.id} p={p} b={b} open={setStep} edit={setMake} />), ...TREES.map(x => <Grown key={x.id} x={x} b={b} open={setStep} />)], up = useSteps(2, cards.length), ready = up === cards.length, now = cards.slice(0, up);
  return <Screen title="Skills" wide right={<IconBtn name="add" label="Make your own path" onPress={() => setMake('new')} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 44, height: 14, borderRadius: 3, backgroundColor: color, borderWidth: 1, borderColor: t.edge }} /><View style={{ flex: 1 }}><T k="med">{`${n} ${n === 1 ? 'step' : 'steps'} done`}</T><T k="mute">{next ? `${next.at - n} more for ${next.name === 'Orange' ? 'an' : 'a'} ${next.name.toLowerCase()} bandana` : 'Every bandana is yours'}</T></View></View>
    {wide ? <Two left={now.filter((_, i) => i % 2 === 0)} right={now.filter((_, i) => i % 2 === 1)} /> : now}
    {ready && <><Btn kind="line" icon="add" label="Make your own path" onPress={() => setMake('new')} />
    <T k="mute">A step is done when one set reaches its target. Skill sets count toward your weekly volume like any other set.</T></>}
    <Sheet open={!!step} onClose={() => setStep(null)} title={step ? getEx(step.ex, lib)?.name ?? 'Removed exercise' : ''} fit>{step && <Try key={step.ex} s={step} best={b[step.ex] ?? 0} onDone={() => setStep(null)} />}</Sheet>
    <Sheet open={!!make} onClose={() => setMake(null)} title={make === 'new' ? 'Your own path' : 'Edit path'} fit>{make && <Make was={make === 'new' ? null : make} onDone={() => setMake(null)} />}</Sheet>
  </Screen>;
}
/** Log one attempt without starting a workout. */
function Try({ s, best, onDone }: { s: Step; best: number; onDone: () => void }) {
  const { lib } = useStore('lib'), e = getEx(s.ex, lib), hold = e?.kind === 'hold', [x, setX] = useState(''), [saved, setSaved] = useState<number[]>([]), r = cleanNum(x, hold ? 3600 : 999, 0), u = hold ? 'seconds' : 'reps';
  const save = (v: number) => { if (logSkill(s.ex, v, s.target)) { setSaved(a => [...a, v]); setX(''); } };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
    <View><T k="big">{`${s.target} ${u}`}</T><T k="mute">{saved.some(v => v >= s.target) ? 'Target reached. This step is done.' : best ? `Your best is ${best}.` : 'In one set, to finish this step.'}</T></View>
    {!!saved.length && <T k="med" live>{`Saved today: ${saved.join(', ')}`}</T>}
    {hold && <HoldTimer name={e?.name ?? 'skill'} n={saved.length + 1} target={s.target} onDone={save} />}
    <View style={{ flexDirection: 'row', gap: 8 }}><Input numeric label={`${hold ? 'Seconds' : 'Reps'} in one set`} placeholder={hold ? 'Seconds' : 'Reps'} max={4} value={x} onChange={v => setX(tidyNum(v, hold ? 3600 : 999, 0))} style={{ flex: 1 }} /><Btn label="Save set" disabled={!r} onPress={() => { if (r) save(r); }} /></View>
    {!!e?.cue && <T>{e.cue}</T>}
    <Btn kind="line" label="Form, tips and muscles" onPress={() => { onDone(); router.push(`/exercise/${s.ex}`); }} />
  </ScrollView>;
}
function Make({ was, onDone }: { was: Tree | null; onDone: () => void }) {
  const { lib } = useStore('lib'), [name, setName] = useState(was?.name ?? ''), [steps, setSteps] = useState<Step[]>(was?.steps ?? []), [pick, setPick] = useState(false), [sure, setSure] = useState(false);
  const save = () => { const x: Tree = { id: was?.id ?? `tree-${uid()}`, name: cleanText(name, 60).trim() || getEx(steps.at(-1)!.ex, lib)?.name || 'My path', steps, at: was?.at ?? Date.now() }; if (set(d => ({ trees: was ? d.trees.map(y => (y.id === x.id ? x : y)) : [...d.trees, x] }))) onDone(); };
  const move = (i: number) => setSteps(a => a.map((x, k) => (k === i - 1 ? a[i] : k === i ? a[i - 1] : x)));
  return <><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    <Input label="Name of the path" placeholder="Name, such as Handstand" max={60} value={name} onChange={setName} />
    <T k="mute">Easiest step first. The number is what one set must reach before you move on.</T>
    {!!steps.length && <Card style={{ paddingVertical: 4 }}>{steps.map((s, i) => { const e = getEx(s.ex, lib), hold = e?.kind === 'hold', by = hold ? 5 : 1; return <View key={i}>{i > 0 && <Line />}<View style={{ paddingVertical: 6 }}><T k="med">{e?.name ?? 'Removed exercise'}</T><View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -10 }}><Stepper label={`${hold ? 'seconds' : 'reps'} for ${e?.name}`} value={s.target} min={hold ? 5 : 1} max={hold ? 600 : 200} onChange={v => setSteps(a => a.map((x, k) => (k === i ? { ...x, target: Math.max(1, x.target + (v > x.target ? by : -by)) } : x)))} /><T k="mute">{hold ? 'seconds' : 'reps'}</T><View style={{ flex: 1 }} /><IconBtn name="arrow-up" label={`Move ${e?.name} up`} disabled={i === 0} onPress={() => move(i)} /><IconBtn name="close" label={`Remove ${e?.name}`} onPress={() => setSteps(a => a.filter((_, k) => k !== i))} /></View></View></View>; })}</Card>}
    <Btn kind="line" icon="add" label="Add a step" disabled={steps.length >= 20} onPress={() => setPick(true)} />
    <Btn label="Save path" disabled={!steps.length} onPress={save} />
    {was && (sure ? <Btn kind="danger" label="Delete this path" onPress={() => { set(d => ({ trees: d.trees.filter(x => x.id !== was.id) })); onDone(); }} /> : <Btn kind="text" label="Delete" say={`Delete ${was.name}`} onPress={() => setSure(true)} />)}
  </ScrollView><Picker open={pick} onClose={() => setPick(false)} title="Add a step" onPick={ex => setSteps(a => [...a, { ex, target: getEx(ex, lib)?.kind === 'hold' ? 15 : 8 }])} /></>;
}

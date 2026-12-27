import { router, useLocalSearchParams } from 'expo-router';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SPLITS, SPLIT_BY_ID, type Split } from '../data/splits';
import { baseSets, compare, fit, isRest, MARGIN, weeklySets } from '../lib/plan';
import { planFor, replacePlan } from '../lib/session';
import { useStore } from '../lib/store';
import { fmt, getEx } from '../lib/volume';
import { Btn, Card, Chip, Icon, IconBtn, Line, Screen, T } from '../ui/kit';
import { BodyPair, heatOf } from '../ui/Muscles';
import { useTheme } from '../ui/theme';
import { often, perWeek, Week } from '../ui/Week';

export { ErrorBoundary } from '../ui/Crash';
const hasDay = (s: Split, x: string) => s.days.some(d => d === x);
/** Every split is in the first group it fits. */
const KINDS: [string, (s: Split) => boolean][] = [['Full body', s => s.days.every(d => 'Fr-'.includes(d))], ['Front and back', s => hasDay(s, 'A')], ['Push, pull, legs', s => hasDay(s, 'S')], ['Torso and limbs', s => hasDay(s, 'T')], ['Upper and lower', s => hasDay(s, 'U')], ['Body parts', () => true]];
const kindOf = (s: Split) => KINDS.findIndex(k => k[1](s));
const DAYS = [2, 3, 4, 5, 6], near = (s: Split, n: number) => Math.abs(perWeek(s) - n) <= 0.5;
const SplitRow = memo(function SplitRow({ s, on, pick }: { s: Split; on: boolean; pick: (id: string) => void }) {
  const t = useTheme(), n = Math.round(perWeek(s) * 10) / 10;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${s.name}. ${n} sessions a week, ${often(s)}${on ? ', current' : ''}`} onPress={() => pick(s.id)} style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}><Card style={{ gap: 10, borderWidth: 1.5, borderColor: on ? t.hot : t.card }}>
    <View><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><T k="med">{s.name}</T></View>{on && <T k="mute" c={t.hot}>Current</T>}</View><T k="mute">{`${n} a week, ${often(s)}`}</T></View><Week days={s.days} />
  </Card></Pressable>;
});
export default function Switch() {
  const q = useLocalSearchParams<{ id?: string }>(), { plan, lib, mine, sessions } = useStore('plan', 'lib', 'mine', 'sessions'), t = useTheme();
  const find = (id?: string | null) => (id ? mine.find(m => m.id === id) ?? SPLIT_BY_ID[id] : undefined);
  const [id, setId] = useState<string | null>(find(q.id) ? q.id! : null), [n, setN] = useState<number | null>(null), [kind, setKind] = useState<number | null>(null), [open, setOpen] = useState(false), went = useRef(false);
  const split = find(id), own = !!split && mine.includes(split);
  const base = useMemo(() => baseSets(plan, sessions), [plan, sessions]), has = base.from === 'plan';
  // Compared with what the current plan really gives, the same numbers the Volume page shows.
  const from = has ? weeklySets(plan!) : base.sets;
  const made = useMemo(() => (split ? planFor(split, base.sets) : null), [split, base]), next = made?.plan ?? null;
  if (!split) {
    const list = SPLITS.filter(s => (n === null || near(s, n)) && (kind === null || kindOf(s) === kind)).sort((a, b) => perWeek(a) - perWeek(b)), all = n === null && kind === null;
    const groups: [string, Split[]][] = all ? [['Popular', SPLITS.filter(s => s.common)], ...KINDS.map(([name], i): [string, Split[]] => [name, list.filter(s => !s.common && kindOf(s) === i)])] : [['', list]];
    return (
      <Screen title="Splits" back>
        <View style={{ gap: 8 }}>
          <T k="mute">Days a week</T><View style={{ flexDirection: 'row', gap: 6 }}>{DAYS.map(d => <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${d} days a week`} aria-selected={n === d} onPress={() => setN(n === d ? null : d)} style={{ flex: 1, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: n === d ? t.ink : t.edge, backgroundColor: n === d ? t.ink : t.card }}><T k="num" c={n === d ? t.onInk : t.ink}>{d}</T></Pressable>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{KINDS.map(([name], i) => <Chip key={name} label={name} on={kind === i} onPress={() => setKind(kind === i ? null : i)} />)}</ScrollView>
        </View>
        {all && <View style={{ gap: 8 }}>{mine.map(s => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><SplitRow s={s} on={s.id === plan?.splitId} pick={setId} /></View><IconBtn name="create-outline" label={`Edit ${s.name}`} onPress={() => router.push(`/builder?id=${s.id}`)} /></View>)}<Btn kind="line" icon="add" label="Build your own" onPress={() => router.push('/builder')} /></View>}
        {groups.map(([name, l]) => !!l.length && <View key={name} style={{ gap: 8 }}>{!!name && <T k="h2" style={{ marginTop: 8 }}>{name}</T>}{l.map(s => <SplitRow key={s.id} s={s} on={s.id === plan?.splitId} pick={setId} />)}</View>)}
        {!list.length && <View style={{ gap: 8 }}><T>No split of this kind has that many days.</T><Btn kind="line" label="Show all" onPress={() => { setN(null); setKind(null); }} /></View>}
      </Screen>
    );
  }
  const rows = next ? compare(from, weeklySets(next), lib) : [], off = rows.filter(r => Math.abs(r.diff) >= 0.05);
  const big = off.reduce<(typeof off)[number] | null>((a, r) => (!a || Math.abs(r.diff) > Math.abs(a.diff) ? r : a), null);
  const lost = new Set(next?.days.flatMap(d => d.items.filter(x => !fit(x.ex, d.type, lib)).map(x => x.ex))).size;
  const apply = () => { if (!next || went.current) return; went.current = true; replacePlan(next); router.dismissTo('/plan'); };
  return (
    <Screen title={split.name} back={!!q.id} right={!q.id && <IconBtn name="close" label="Back to all splits" onPress={() => setId(null)} />} footer={<Btn label={made?.now ? 'You are on this split' : has ? 'Switch to this split' : 'Use this split'} disabled={!next || made?.now} onPress={apply} />}>
      {!!split.note && <T>{split.note}</T>}{made?.mine && !made.now && <T k="med">This is your version from last time.</T>}
      <View style={{ gap: 8 }}><Week days={split.days} /><T k="mute">{`${Math.round(perWeek(split) * 10) / 10} a week, ${often(split)}`}</T></View>
      {next && <>
        <Card style={{ paddingVertical: 6 }}>{next.days.map((d, i) => ({ d, i })).filter(x => !isRest(x.d)).map(({ d, i }, k) => <View key={i}>{k > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><BodyPair heat={heatOf(d.items, lib)} height={92} /><View style={{ flex: 1 }}><T k="h2">{d.name}</T><T k="mute">{`${d.items.length} lifts, ${d.items.reduce((a, x) => a + x.sets, 0)} sets`}</T><T k="mute" lines={2}>{d.items.map(x => getEx(x.ex, lib)?.name).filter(Boolean).join(', ')}</T></View></View></View>)}</Card>
        <Card style={{ gap: 4 }}>
          <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">Weekly sets</T>{has && <T k="mute">{big ? `Biggest change: ${big.name.toLowerCase()}, ${fmt(big.before)} to ${fmt(big.after)}` : 'No change'}</T>}</View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.mute} /></Pressable>
          {!!big && has && Math.abs(big.diff) > MARGIN && <T k="mute" c={t.hot}>This rotation is too tight to fit all of your sets.</T>}{!!lost && <T k="mute" c={t.hot}>{`${lost} ${lost === 1 ? 'lift has' : 'lifts have'} no matching day, so ${lost === 1 ? 'it was' : 'they were'} placed where there is room.`}</T>}
          {open && rows.map((r, i) => <View key={r.group}>{i > 0 && <Line />}<View accessible accessibilityLabel={`${r.name}, ${fmt(r.before)} before, ${fmt(r.after)} after`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 38 }}><View style={{ flex: 1 }}><T>{r.name}</T></View>{has && <View style={{ width: 46, alignItems: 'flex-end' }}><T k="num" c={t.mute}>{fmt(r.before)}</T></View>}<View style={{ width: 52, alignItems: 'flex-end' }}><T k="num" c={has && Math.abs(r.diff) >= 0.05 ? t.hot : t.ink}>{fmt(r.after)}</T></View></View></View>)}
        </Card>
        {own && <Btn kind="text" icon="copy-outline" label="Make a copy" onPress={() => router.push(`/builder?from=${split.id}`)} />}
        <Btn kind="text" icon="create-outline" label={own ? 'Edit this split' : 'Change it and save as mine'} onPress={() => router.push(own ? `/builder?id=${split.id}` : `/builder?from=${split.id}`)} />
      </>}
    </Screen>
  );
}

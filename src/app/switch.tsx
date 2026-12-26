import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SPLITS, SPLIT_BY_ID, type Split } from '../data/splits';
import { baseSets, compare, fit, isRest, MARGIN, weeklySets } from '../lib/plan';
import { planFor, replacePlan } from '../lib/session';
import { useStore } from '../lib/store';
import { fmt } from '../lib/volume';
import { Btn, Card, Chip, IconBtn, Line, Row, Screen, T } from '../ui/kit';
import { useTheme } from '../ui/theme';

const perWeek = (s: Split) => (s.days.filter(d => d !== '-').length * 7) / s.days.length;
const BANDS: [string, (n: number) => boolean][] = [['Up to 3 a week', n => n <= 3.2], ['About 4', n => n > 3.2 && n <= 4.4], ['About 5', n => n > 4.4 && n <= 5.1], ['More than 5', n => n > 5.1]];
export default function Switch() {
  const q = useLocalSearchParams<{ id?: string }>(), { plan, lib, mine, sessions } = useStore('plan', 'lib', 'mine', 'sessions'), t = useTheme();
  const find = (id?: string | null) => (id ? mine.find(m => m.id === id) ?? SPLIT_BY_ID[id] : undefined);
  const [id, setId] = useState<string | null>(find(q.id) ? q.id! : null), [band, setBand] = useState<number | null>(null), went = useRef(false);
  const split = find(id), own = !!split && mine.includes(split);
  const base = useMemo(() => baseSets(plan, sessions), [plan, sessions]), has = base.from === 'plan', logged = base.from === 'log';
  // Compared with what the current plan really gives, the same numbers the Volume tab shows.
  const from = has ? weeklySets(plan!) : base.sets;
  const made = useMemo(() => (split ? planFor(split, base.sets) : null), [split, base]), next = made?.plan ?? null;
  if (!split) {
    const list = SPLITS.filter(s => band === null || BANDS[band][1](perWeek(s))).sort((a, b) => perWeek(a) - perWeek(b));
    return (
      <Screen title="Switch split" back>
        <T>{has ? 'Your lifts move with you. No muscle changes by more than 1 set a week.' : logged ? 'It starts with the lifts and weekly sets from your last 8 weeks of logs.' : 'It starts with a balanced set of lifts you can edit.'}</T>
        <Card style={{ paddingVertical: 4 }}>{mine.map(s => <View key={s.id}><View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -10 }}><View style={{ flex: 1 }}><Row title={s.name} sub={`${s.days.filter(d => d !== '-').length} sessions every ${s.days.length} days`} onPress={() => setId(s.id)} right={s.id === plan?.splitId ? <T k="mute" c={t.hot}>Current</T> : undefined} /></View><IconBtn name="create-outline" label={`Edit ${s.name}`} onPress={() => router.push(`/builder?id=${s.id}`)} /></View><Line /></View>)}<Row icon="add" title="Build your own" onPress={() => router.push('/builder')} /></Card>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{BANDS.map(([n], i) => <Chip key={n} label={n} on={band === i} onPress={() => setBand(band === i ? null : i)} />)}</ScrollView>
        {[true, false].map(common => { const l = list.filter(s => !!s.common === common); return !!l.length && <Card key={String(common)} style={{ paddingVertical: 8 }}><T k="h2">{common ? 'Common' : 'More splits'}</T>{l.map((s, i) => <View key={s.id}>{i > 0 && <Line />}<Row title={s.name} sub={s.note} onPress={() => setId(s.id)} right={s.id === plan?.splitId ? <T k="mute" c={t.hot}>Current</T> : undefined} /></View>)}</Card>; })}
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
      {next && <>
        <Card>
          <T k="h2">{!has ? 'Weekly sets you start with' : !off.length ? 'Weekly sets stay the same' : Math.abs(big!.diff) <= MARGIN ? 'Within 1 set a week' : 'Weekly sets, before and after'}</T>
          {!!off.length && has && <T k="mute">{`Biggest change: ${big!.name.toLowerCase()}, ${fmt(big!.before)} to ${fmt(big!.after)}. ${Math.abs(big!.diff) <= MARGIN ? '' : 'This rotation is too tight for your volume.'}`}</T>}{!!lost && <T k="mute" c={t.hot}>{`${lost} ${lost === 1 ? 'lift has' : 'lifts have'} no matching day in this rotation, so ${lost === 1 ? 'it was' : 'they were'} placed where there is room.`}</T>}
          {rows.map((r, i) => <View key={r.group}>{i > 0 && <Line />}<View accessible accessibilityLabel={`${r.name}, ${fmt(r.before)} before, ${fmt(r.after)} after`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 38 }}><View style={{ flex: 1 }}><T>{r.name}</T></View>{has && <View style={{ width: 46, alignItems: 'flex-end' }}><T k="num" c={t.mute}>{fmt(r.before)}</T></View>}<View style={{ width: 52, alignItems: 'flex-end' }}><T k="num" c={has && Math.abs(r.diff) >= 0.05 ? t.hot : t.ink}>{fmt(r.after)}</T></View></View></View>)}
        </Card>
        <Card style={{ gap: 6 }}><T k="h2">Sessions</T>{next.days.map((d, i) => isRest(d) ? <T key={i} k="mute">Rest</T> : <View key={i} style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><T>{d.name}</T></View><T k="mute">{`${d.items.length} lifts, ${d.items.reduce((n, x) => n + x.sets, 0)} sets`}</T></View>)}</Card>
        {own && <Btn kind="text" icon="copy-outline" label="Make a copy" onPress={() => router.push(`/builder?from=${split.id}`)} />}
        <Btn kind="text" icon="create-outline" label={own ? 'Edit this split' : 'Change it and save as mine'} onPress={() => router.push(own ? `/builder?id=${split.id}` : `/builder?from=${split.id}`)} />
      </>}
    </Screen>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EX_BY_ID, LADDERS, slug, type Equip, type Exercise, type Kind } from '../data/exercises';
import type { GroupId } from '../data/muscles';
import { PATTERNS, type PatternId } from '../data/patterns';
import { cleanText, working, type Session } from '../lib/log';
import { set, useStore, uid } from '../lib/store';
import { Btn, Card, Chip, Head, Icon, IconBtn, Input, Line, NotSaved, T, Tabs, useWide } from '../ui/kit';
import { ExRow, GroupChips, ROWS, useSearch } from '../ui/Picker';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';
const show = (id: string) => router.push(`/exercise/${id}`), row = ({ item }: { item: Exercise }) => <View style={{ flex: 1, minWidth: 0 }}><ExRow e={item} onPick={show} /></View>;
export default function Exercises() {
  const t = useTheme(), i = useSafeAreaInsets(), wide = useWide(), most = wide ? 1080 : 620; const [tab, setTab] = useState<'all' | 'skills'>('all'), [q, setQ] = useState(''), [g, setG] = useState<GroupId | null>(null), [make, setMake] = useState(false);
  const list = useSearch(q, g);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: i.top + 10 }}>
      <View style={{ width: '100%', maxWidth: most, alignSelf: 'center', paddingHorizontal: 16, gap: 8, paddingBottom: 6 }}><Head title="Exercises" back right={<IconBtn name="add" label="Create exercise" onPress={() => setMake(true)} />} /><Tabs value={tab} onChange={setTab} options={[['all', 'All lifts'], ['skills', 'Skill ladders']]} />{tab === 'all' && <><Input label="Search exercises" value={q} onChange={setQ} placeholder="Search by any name" /><GroupChips value={g} onChange={setG} /></>}</View>
      {tab === 'all' ? <FlatList key={wide ? 'two' : 'one'} numColumns={wide ? 2 : 1} columnWrapperStyle={wide ? { gap: 24 } : undefined} data={list} keyExtractor={e => e.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...ROWS} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, width: '100%', maxWidth: most, alignSelf: 'center' }} ItemSeparatorComponent={Line}
        ListEmptyComponent={<View style={{ gap: 12, paddingVertical: 24 }}><T>{`Nothing called "${q}".`}</T><Btn kind="line" icon="add" label="Create it" onPress={() => setMake(true)} /></View>} renderItem={row} /> : <Skills />}
      <NotSaved />
      <Create open={make} start={q} onClose={() => setMake(false)} />
    </View>
  );
}
/** The most reps or seconds ever done in one set, for each lift. */
const bests = (all: Session[]) => { const o: Record<string, number> = {}; for (const s of all) for (const l of s.items) for (const r of working(l)) o[l.ex] = Math.max(o[l.ex] ?? 0, r.r ?? 0); return o; };
function Skills() {
  const { sessions } = useStore('sessions'), t = useTheme();
  const top = bests(sessions), best = (ex: string) => top[ex] ?? 0;
  return <ScrollView contentContainerStyle={{ padding: 16, gap: 12, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
    <T k="mute">A step is done when one logged set reaches its target. Skill work counts toward volume like any other set.</T>
    {LADDERS.map(l => { const b = l.steps.map(s => best(s.ex)), at = l.steps.reduce((m, s, i) => (b[i] >= s.target ? i + 1 : m), 0); return <Card key={l.id}><T k="h2">{l.name}</T>{l.steps.map((s, i) => { const e = EX_BY_ID[s.ex], u = e.kind === 'hold' ? 's' : ' reps', ok = i < at; return <Pressable key={s.ex} accessibilityRole="button" accessibilityLabel={`${e.name}, ${ok ? 'done' : i === at ? 'current step' : 'later step'}, ${b[i] ? `${b[i]} of ` : ''}${s.target}${e.kind === 'hold' ? ' seconds' : ' reps'}`} onPress={() => router.push(`/exercise/${s.ex}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}><Icon name={ok ? 'checkmark-circle' : i === at ? 'arrow-forward-circle' : 'ellipse-outline'} size={20} color={ok || i === at ? t.hot : t.mute} /><View style={{ flex: 1 }}><T k={i === at ? 'med' : 'body'}>{e.name}</T></View><T k="mute">{b[i] ? `${b[i]} of ${s.target}${u}` : `${s.target}${u}`}</T></Pressable>; })}</Card>; })}
  </ScrollView>;
}
const EQUIPS: Equip[] = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Smith', 'Bodyweight', 'Band', 'Kettlebell', 'Other'];
const section = (x: PatternId) => { const d = PATTERNS[x].days.split('/')[0]; return d.includes('G') ? (d.includes('T') ? 'Core' : 'Legs') : d.includes('S') ? 'Push' : 'Pull and forearms'; };
const KINDS_OF = ['Push', 'Pull and forearms', 'Legs', 'Core'].map(t => [t, (Object.keys(PATTERNS) as PatternId[]).filter(x => section(x) === t)] as const);
const KINDS: [Kind, string][] = [['load', 'Weight'], ['body', 'Bodyweight'], ['assist', 'Assisted'], ['hold', 'Timed hold']];
function Create({ open, onClose, start }: { open: boolean; onClose: () => void; start: string }) {
  const { lib } = useStore('lib'); const [name, setName] = useState(''), [p, setP] = useState<PatternId | null>(null), [e, setE] = useState<Equip>('Machine'), [k, setK] = useState<Kind>('load');
  const n = cleanText(name || start, 60).trim(), same = (x: string) => x.trim().toLowerCase() === n.toLowerCase(), dup = !!EX_BY_ID[slug(n)] || Object.values(lib.custom).some(x => same(x.name));
  const save = () => { if (!p || !n || dup) return; const s0 = `my-${slug(n)}`, id = slug(n) && !lib.custom[s0] ? s0 : `my-${uid()}`, x = PATTERNS[p]; const credits = Object.fromEntries([...x.half.map(m => [m, 0.5]), ...x.one.map(m => [m, 1])]); const ok = set(d => ({ lib: { ...d.lib, custom: { ...d.lib.custom, [id]: { id, name: n, pattern: p, equip: e, kind: k, cue: '', aka: [], credits, custom: true } } } })); if (!ok) return; setName(''); setP(null); onClose(); router.push(`/exercise/${id}`); };
  return <Sheet open={open} onClose={onClose} title="Create exercise" fit><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    <Input label="Exercise name" value={name || start} onChange={setName} placeholder="Name" />{dup && !!n && <T k="mute">You already have an exercise with that name.</T>}
    <T k="h2">What does it do?</T><T k="mute">This sets which muscles it counts for. You can fine-tune them after.</T>
    {KINDS_OF.map(([title, ids]) => <View key={title} style={{ gap: 6 }}><T k="med">{title}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ids.map(x => <Chip key={x} label={PATTERNS[x].name} on={p === x} onPress={() => setP(x)} />)}</View></View>)}
    <T k="h2">Equipment</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{EQUIPS.map(x => <Chip key={x} label={x} on={e === x} onPress={() => setE(x)} />)}</View>
    <T k="h2">How do you log it?</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{KINDS.map(([x, l]) => <Chip key={x} label={l} on={k === x} onPress={() => setK(x)} />)}</View>
    <Btn label="Create" disabled={!p || !n || dup} onPress={save} /></ScrollView></Sheet>;
}

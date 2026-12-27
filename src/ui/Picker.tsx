import { memo, useCallback, useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { EXERCISES, type Equip, type Exercise } from '../data/exercises';
import { GROUPS, MUSCLES, type GroupId, type Muscle } from '../data/muscles';
import { matchExercise, tokens } from '../lib/importer';
import { allExercises, useStore } from '../lib/store';
import { getCredits, getEx, groupCredit, swapsFor, type Lib } from '../lib/volume';
import { Chip, Icon, Input, Line, T } from './kit';
import { Later } from './Later';
import { MuscleThumb } from './Muscles';
import { Sheet } from './Sheet';
import { useTheme } from './theme';

/** "Cable. Lats and teres major": the tool and what it trains directly. */
export const creditLine = (e: Exercise, lib: Lib) => { const c = Object.entries(getCredits(e.id, lib)) as [Muscle, number][], top = Math.max(0, ...c.map(x => x[1])); return `${e.equip}. ${c.filter(x => x[1] === top).map(([m]) => MUSCLES[m].name).join(', ')}`; };

/** Every name of a lift, cut into plain words once. */
const plain = new WeakMap<Exercise, string[]>();
const plainNames = (e: Exercise) => { let n = plain.get(e); if (!n) plain.set(e, (n = [e.name, ...e.aka].map(x => tokens(x).join(' ')))); return n; };
/** The letters show at once. The list follows when the phone has time, so typing never waits for it. */
export function useSearch(typed: string, group: GroupId | null): Exercise[] {
  const { lib } = useStore('lib'), q = useDeferredValue(typed);
  return useMemo(() => {
    const all = allExercises(lib);
    let list = group ? all.filter(e => groupCredit(getCredits(e.id, lib), group) >= 1) : all;
    const words = tokens(q);
    if (words.length) {
      const hit = list.map(e => {
        const names = plainNames(e);
        const s = Math.max(...names.map(n => (n === words.join(' ') ? 3 : words.every(w => n.split(' ').some(x => x.startsWith(w))) ? 2 - n.length / 200 : words.every(w => n.replace(/ /g, '').includes(w)) ? 1 : 0)), words.every(w => [...names, e.equip.toLowerCase()].join(' ').includes(w)) ? 0.5 : 0);
        return { e, s };
      }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.e);
      if (hit.length) list = hit; else { const m = matchExercise(q, list); list = m.score >= 0.68 && m.ex ? list.filter(e => e.id === m.ex) : []; }
    }
    return list;
  }, [q, group, lib]);
}
export function GroupChips({ value, onChange }: { value: GroupId | null; onChange: (g: GroupId | null) => void }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{GROUPS.map(g => <Chip key={g.id} label={g.name} on={value === g.id} onPress={() => onChange(value === g.id ? null : g.id)} />)}</ScrollView>;
}
/** How many rows a list draws at a time. A few at once keeps a slow phone answering. */
export const ROWS = { initialNumToRender: 6, maxToRenderPerBatch: 3, windowSize: 7, updateCellsBatchingPeriod: 40 } as const;
export const ExRow = memo(function ExRow({ e, onPick, icon }: { e: Exercise; onPick: (id: string) => void; icon?: 'add' | 'chevron-forward' }) {
  const t = useTheme(), { lib } = useStore('lib');
  return <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}. ${creditLine(e, lib)}`} onPress={() => onPick(e.id)} style={({ pressed }) => ({ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}><MuscleThumb credits={getCredits(e.id, lib)} size={48} /><View style={{ flex: 1 }}><T k="med" lines={1}>{e.name}</T><T k="mute" lines={1}>{creditLine(e, lib)}</T></View><Icon name={icon ?? 'chevron-forward'} size={18} color={t.mute} /></Pressable>;
});
type Pick = { onClose: () => void; onPick: (id: string) => void; swap?: string | null; suggest?: string[] };
/** One sheet for adding a lift and for swapping one. What is in it only exists while it is open. */
export function Picker({ open, title, ...p }: Pick & { open: boolean; title?: string }) {
  const { lib } = useStore('lib'), name = p.swap ? getEx(p.swap, lib)?.name : undefined;
  return <Sheet open={open} onClose={p.onClose} title={title ?? (p.swap ? `Swap ${name ?? 'lift'}` : 'Add exercise')}>{open && <Body {...p} />}</Sheet>;
}
const TOOLS = [...new Set(EXERCISES.map(e => e.equip))];
function Body({ onClose, onPick, swap, suggest }: Pick) {
  const { lib } = useStore('lib'); const [q, setQ] = useState(''), [g, setG] = useState<GroupId | null>(null), [gear, setGear] = useState<Equip | null>(null);
  const found = useSearch(q, g);
  const near = useMemo(() => { const all = allExercises(lib); return swap ? swapsFor(swap, lib, all).map(x => x.ex) : (suggest ?? []).map(id => all.find(e => e.id === id)!).filter(Boolean); }, [swap, suggest, lib]);
  const base = !q && !g && near.length ? near : found, list = gear ? base.filter(e => e.equip === gear) : base;
  const take = useRef((_: string) => {}); useLayoutEffect(() => { take.current = id => { onPick(id); onClose(); }; });
  const row = useCallback(({ item }: { item: Exercise }) => <ExRow e={item} icon="add" onPick={id => take.current(id)} />, []);
  return <>
    <View style={{ gap: 8, paddingBottom: 6 }}><Input label="Search exercises" value={q} onChange={setQ} placeholder={'Search by any name'} /><Later hold={<View style={{ height: 96 }} />}><GroupChips value={g} onChange={setG} /><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{TOOLS.map(x => <Chip key={x} label={x} on={gear === x} onPress={() => setGear(gear === x ? null : x)} />)}</ScrollView></Later>{base === near && <T k="med">{swap ? 'Alternatives' : 'Closest matches'}</T>}</View>
    <Later hold={<View style={{ flex: 1 }} />}><FlatList data={list} keyExtractor={e => e.id} keyboardShouldPersistTaps="handled" {...ROWS} ItemSeparatorComponent={Line} ListEmptyComponent={<View style={{ paddingVertical: 24 }}><T k="mute">Nothing found. Clear a filter, or create it under Exercises.</T></View>} renderItem={row} /></Later>
  </>;
}

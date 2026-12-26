import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GROUPS } from '../data/muscles';
import { DAY_NAME, dayGroups, musclesOf, SPLIT_BY_ID, typeOf, type Split } from '../data/splits';
import { BOUNDS, cleanText } from '../lib/log';
import { baseSets, compare, fit, isRest, LIMITS, MARGIN, weeklySets } from '../lib/plan';
import { planFor, replacePlan } from '../lib/session';
import { MAX_MINE, set, uid, useStore } from '../lib/store';
import { fmt, getEx } from '../lib/volume';
import { Btn, Card, Chip, Icon, IconBtn, Input, Line, Screen, T } from '../ui/kit';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';
interface Day { k: string; type: string; name: string }
const PRESETS = ['F', 'U', 'L', 'A', 'P', 'T', 'M', 'S', 'X', 'G', 'C', 'H', 'c', 'b', 's', 'r'];
const muscles = (t: string) => (dayGroups(t) ?? []).map(g => GROUPS.find(x => x.id === g)?.name).filter(Boolean).join(', ');
const what = (t: string) => DAY_NAME[t] ?? muscles(t);
const day = (type: string, name = ''): Day => ({ k: uid(), type, name });

export default function Builder() {
  const q = useLocalSearchParams<{ id?: string; from?: string }>(), { mine, plan, lib, sessions } = useStore('mine', 'plan', 'lib', 'sessions'), t = useTheme(), went = useRef(false);
  const old = mine.find(m => m.id === q.id), base: Split | undefined = old ?? (q.from ? mine.find(m => m.id === q.from) ?? SPLIT_BY_ID[q.from] : undefined);
  const [name, setName] = useState(old?.name ?? (base ? `${base.name}, mine`.slice(0, BOUNDS.name) : '')), [days, setDays] = useState<Day[]>(() => (base ? base.days.map((d, i) => day(d, base.names?.[i] ?? '')) : []));
  const [open, setOpen] = useState<string | null>(null), [sure, setSure] = useState(false);
  const train = days.filter(d => d.type !== '-').length, full = days.length >= LIMITS.days;
  const split: Split = { id: old?.id ?? 'mine-draft', name: name.trim() || 'My split', note: '', days: days.map(d => d.type), names: days.map(d => d.name.trim()) };
  const start = useMemo(() => baseSets(plan, sessions), [plan, sessions]), from = start.from === 'plan' ? weeklySets(plan!) : start.sets, key = JSON.stringify([split.days, split.names, name]);
  const next = useMemo(() => (train ? planFor(split, start.sets).plan : null), [key, start, lib]);
  const rows = next ? compare(from, weeklySets(next), lib) : [], big = rows.reduce<(typeof rows)[number] | null>((a, r) => (!a || Math.abs(r.diff) > Math.abs(a.diff) ? r : a), null), off = Math.abs(big?.diff ?? 0);
  const up = (k: string, p: Partial<Day>) => setDays(x => x.map(d => (d.k === k ? { ...d, ...p } : d)));
  const move = (i: number, by: number) => setDays(x => { const a = [...x]; [a[i], a[i + by]] = [a[i + by], a[i]]; return a; });
  const add = (d: Day) => { if (full) return; setDays(x => [...x, d]); setOpen(d.type === '-' ? null : d.k); };
  const toggle = (d: Day, g: string) => { const now = musclesOf(d.type), to = now.includes(g) ? now.filter(x => x !== g) : [...now, g]; if (to.length) up(d.k, { type: typeOf(to) }); };
  // Lifts that no day is meant for, named so it is clear what the rotation is missing.
  const lost = next ? [...new Set(next.days.flatMap(d => d.items.filter(x => !fit(x.ex, d.type, lib)).map(x => x.ex)))].map(x => getEx(x, lib)?.name ?? '') : [];
  const bare = next ? [...new Set(next.days.filter(d => !isRest(d) && !d.items.length).map(d => d.name.replace(/ [A-Z]$/, '')))] : [];
  const save = (use: boolean) => {
    if (!train || went.current) return;
    const id = old?.id ?? `mine-${uid()}`, s = { ...split, id };
    if (!set(x => ({ mine: old ? x.mine.map(m => (m.id === id ? s : m)) : [...x.mine, s] }))) return;
    went.current = true;
    if (use && next) { replacePlan({ ...next, splitId: id }); router.dismissTo('/plan'); } else router.back();
  };
  if (!old && mine.length >= MAX_MINE) return <Screen title="Build a split" back><T>{`You have ${MAX_MINE} saved splits. Delete one to make room.`}</T></Screen>;
  return (
    <Screen title={old ? 'Edit split' : 'Build a split'} back footer={<View style={{ gap: 8 }}>
      {next && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={off <= MARGIN ? 'checkmark-circle' : 'alert-circle'} size={18} color={off <= MARGIN ? t.ink : t.hot} /><View style={{ flex: 1 }}><T k="mute" c={t.ink}>{off < 0.05 ? 'Same weekly sets for every muscle.' : `${off <= MARGIN ? 'Every muscle stays within 1 set a week' : 'This rotation cannot hold your volume'}. Biggest change: ${big!.name.toLowerCase()}, ${fmt(big!.before)} to ${fmt(big!.after)}.`}</T></View></View>}
      <View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Save" disabled={!train} onPress={() => save(false)} style={{ flex: 1 }} /><Btn label="Save and use" disabled={!train} onPress={() => save(true)} style={{ flex: 2 }} /></View>
    </View>}>
      <Input label="Split name" placeholder="Name" value={name} max={BOUNDS.name} onChange={s => setName(cleanText(s, BOUNDS.name))} />
      <View style={{ gap: 8 }}>
        <T k="h2">{days.length ? `${train} ${train === 1 ? 'session' : 'sessions'} every ${days.length} ${days.length === 1 ? 'day' : 'days'}` : 'Add your first day'}</T>
        {!!days.length && <Card style={{ paddingVertical: 4 }}>{days.map((d, i) => { const on = open === d.k, title = d.name.trim() || what(d.type), rest = d.type === '-'; return <View key={d.k}>{i > 0 && <Line />}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Day ${i + 1}, ${title}${!rest && d.name.trim() ? `, ${what(d.type)}` : ''}`} aria-expanded={rest ? undefined : on} disabled={rest} onPress={() => setOpen(on ? null : d.k)} style={{ flex: 1, minHeight: rest ? 44 : 56, justifyContent: 'center', paddingVertical: 6 }}><T k={rest ? 'mute' : 'med'}>{title}</T>{!rest && !!d.name.trim() && <T k="mute" lines={2}>{what(d.type)}</T>}</Pressable>
            <IconBtn name="arrow-up" label={`Move day ${i + 1} up`} disabled={!i} onPress={() => move(i, -1)} /><IconBtn name="arrow-down" label={`Move day ${i + 1} down`} disabled={i === days.length - 1} onPress={() => move(i, 1)} /><IconBtn name="trash-outline" label={`Remove day ${i + 1}`} onPress={() => setDays(x => x.filter(y => y.k !== d.k))} />
          </View>
          {on && !rest && <View style={{ gap: 10, paddingBottom: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PRESETS.map(x => <Chip key={x} label={DAY_NAME[x]} on={d.type === x} onPress={() => up(d.k, { type: x })} />)}</View>
            <T k="med">Muscles</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{GROUPS.map(g => <Chip key={g.id} label={g.name} on={musclesOf(d.type).includes(g.id)} onPress={() => toggle(d, g.id)} />)}</View>
            <Input label={`Name of day ${i + 1}`} placeholder={`Day name, or leave as ${what(d.type).split(', ').slice(0, 2).join(' and ')}`} value={d.name} max={40} onChange={s => up(d.k, { name: cleanText(s, 40) })} />
            <Btn kind="text" icon="copy-outline" label="Repeat this day at the end" disabled={full} onPress={() => setDays(x => [...x, { ...d, k: uid() }])} style={{ alignSelf: 'flex-start' }} />
          </View>}
        </View>; })}</Card>}
        <View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" icon="add" label="Training day" disabled={full} onPress={() => add(day('U'))} style={{ flex: 1 }} /><Btn kind="line" icon="add" label="Rest day" disabled={full} onPress={() => add(day('-'))} style={{ flex: 1 }} /></View>
        {full && <T k="mute">{`A rotation can be ${LIMITS.days} days long.`}</T>}
      </View>
      {!!bare.length && <T k="med">{`None of your lifts train ${bare.join(' or ')} yet, so ${bare.length === 1 ? 'that day starts' : 'those days start'} empty and ${bare.length === 1 ? 'is' : 'are'} skipped until you add some in the Split tab.`}</T>}
      {!!lost.length && <T k="med">{`No day here fits ${lost.slice(0, 3).join(', ')}${lost.length > 3 ? ` and ${lost.length - 3} more` : ''}. ${lost.length === 1 ? 'It goes' : 'They go'} where there is room.`}</T>}
      {next && next.days.length > days.length && <T k="mute">{`Your sets do not divide evenly over ${days.length} ${days.length === 1 ? 'day' : 'days'}, so the plan writes the rotation out ${Math.round(next.days.length / days.length)} times and alternates them.`}</T>}
      {old && (sure ? <View style={{ gap: 8 }}><T k="med">{`Delete ${old.name}? A plan already using it stays as it is.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Delete" onPress={() => { set(x => ({ mine: x.mine.filter(m => m.id !== old.id) })); router.back(); }} style={{ flex: 1 }} /></View></View> : <Btn kind="text" label="Delete this split" onPress={() => setSure(true)} />)}
    </Screen>
  );
}

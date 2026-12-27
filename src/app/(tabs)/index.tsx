import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { GROUPS } from '../../data/muscles';
import { addExtra, BOUNDS, cleanText, doneSets, fmtTime, isWork, lastFor, nextSet, plates, ramp, records, type Extra, type LoggedEx, type Session, type SetRow, typed } from '../../lib/log';
import { isRest, nextTraining, type PlanItem } from '../../lib/plan';
import { adviceFor, build, dayChange, type DayChange, defaultItem, dropOffer, edit, editEx, finish, keepChange, openOffer, shift, startSession, swapLift, without } from '../../lib/session';
import { get, fromUnit, set, toUnit, useStore, type Data } from '../../lib/store';
import { fmt, getCredits, getEx, volumeOf } from '../../lib/volume';
import { allowAlarm } from '../../lib/alarm';
import { Btn, Card, Chip, Icon, IconBtn, Input, Line, Screen, T, Two, useWide } from '../../ui/kit';
import { Coach } from '../../ui/Coach';
import { useDayText } from '../../ui/DayList';
import { HoldTimer } from '../../ui/HoldTimer';
import { BodyLit, BodyPair, heatOf, MuscleThumb } from '../../ui/Muscles';
import { useSteps } from '../../ui/Later';
import { LIFT_LINKS, Links } from '../../ui/Links';
import { Picker } from '../../ui/Picker';
import { KIND_LABEL, SetLine, setText, useCols } from '../../ui/SetLine';
import { Start } from '../../ui/Start';
import { useAwake } from '../../ui/useAwake';
import { useTheme } from '../../ui/theme';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';
export default function Train() {
  const { plan, active, sessions } = useStore('plan', 'active', 'sessions'); const [sum, setSum] = useState<{ s: Session; change: DayChange | null } | null>(null);
  if (active) return <Active onDone={setSum} />;
  if (sum) return <Summary {...sum} onClose={() => { if (sum.change) dropOffer(); setSum(null); }} />;
  if (!plan && !sessions.length) return <Start />;
  return <Next />;
}

/** The lifts of a day. The first few are there at once, the rest follow while nobody is looking at them yet. */
function Lifts({ items }: { items: PlanItem[] }) {
  const { sessions, lib, unit } = useStore('sessions', 'lib', 'unit'), n = useSteps(3, items.length);
  return <Card style={{ paddingVertical: 6 }}>{items.slice(0, n).map((it, k) => {
    const e = getEx(it.ex, lib), l = lastFor(sessions, it.ex, it.lo, it.hi, e?.kind ?? 'load');
    return <View key={k}>{k > 0 && <Line />}<Pressable accessibilityRole="button" onPress={() => router.push(`/exercise/${it.ex}`)} style={({ pressed }) => ({ minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}><MuscleThumb credits={getCredits(it.ex, lib)} size={56} /><View style={{ flex: 1 }}><T k="med">{e?.name ?? 'Removed exercise'}</T><T k="mute">{l ? `Last ${l.sets.map(s => `${s.w ? `${toUnit(s.w, unit)} x ` : ''}${s.r}`).join(', ')}` : `${it.lo === it.hi ? it.lo : `${it.lo} to ${it.hi}`} ${e?.kind === 'hold' ? 'seconds' : 'reps'}`}</T></View><View style={{ alignItems: 'center', minWidth: 32 }}><T k="num">{it.sets}</T><T k="mute">{it.sets === 1 ? 'set' : 'sets'}</T></View></Pressable></View>;
  })}</Card>;
}
function Next() {
  const { plan, sessions, lib, light, offer } = useStore('plan', 'sessions', 'lib', 'light', 'offer'); const t = useTheme(), wide = useWide(), text = useDayText(); const [pick, setPick] = useState<{ days: unknown; i: number } | null>(null);
  if (!plan) return <Screen title="Lift"><Links items={LIFT_LINKS} /><T>{sessions.length > 2 ? 'Pick a split. It starts with the lifts and weekly sets from your log.' : 'You have no split right now.'}</T><Btn label="Pick a split" onPress={() => router.push('/switch')} /><Btn kind="line" icon="options-outline" label="Make a program" onPress={() => router.push('/make')} /><Btn kind="line" label="Start a free workout" onPress={() => startSession(null)} /></Screen>;
  // A day picked in the old split means nothing in a new one.
  const i = pick?.days === plan.days ? pick.i : nextTraining(plan, plan.next), d = plan.days[i];
  const ok = d && !isRest(d), todo = d.items.map(x => (light > 0 ? { ...x, sets: Math.ceil(x.sets / 2) } : x)), day = volumeOf(todo.reduce<Record<string, number>>((o, x) => ({ ...o, [x.ex]: (o[x.ex] ?? 0) + x.sets }), {}), lib).groups, heat = heatOf(todo, lib), change = openOffer({ offer, plan });
  return (
    <Screen title={d.name} wide footer={<Btn label={`Start ${d.name}`} disabled={!ok || !d.items.length} onPress={() => { startSession(i); setPick(null); }} />}>
      <Two left={<>
      <Links items={LIFT_LINKS} />
      {plan.days.filter(x => !isRest(x)).length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>{plan.days.map((x, k) => isRest(x) ? null : <Chip key={k} label={k === plan.next ? `${x.name}, next` : x.name} on={k === i} onPress={() => setPick({ days: plan.days, i: k })} />)}</ScrollView>}
      {!change && <Coach />}
      {change && <Card style={{ gap: 6 }}><T k="h2">{`Keep this for the next ${change.name}?`}</T>{change.lines.map(x => <T key={x} k="mute">{x}</T>)}<View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="No" say="Leave the day as it was" onPress={dropOffer} style={{ flex: 1 }} /><Btn kind="line" label="Keep changes" onPress={() => keepChange(change)} style={{ flex: 1 }} /></View></Card>}
      {light > 0 && <T k="med">{`Lighter week: half the sets for ${light === 1 ? 'one more session' : `${light} more sessions`}.`}</T>}
      {!!d.items.length && <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 28 : 16 }}>
          <BodyPair heat={heat} height={wide ? 320 : 196} />
          <View style={{ flex: 1 }}><T k="big">{todo.reduce((n, x) => n + x.sets, 0)}</T><T k="mute" style={{ marginBottom: 10 }}>{text(todo).replace(/^\d+ /, '')}</T>
            {GROUPS.filter(g => day[g.id] >= 1).sort((a, b) => day[b.id] - day[a.id]).slice(0, 5).map(g => <View key={g.id} style={{ flexDirection: 'row', gap: 6 }}><View style={{ flex: 1 }}><T k="mute" lines={1}>{g.name}</T></View><T k="mute" c={t.ink}>{fmt(day[g.id])}</T></View>)}</View>
        </View>
        {!sessions.length && <T k="mute">End each working set 0 to 2 reps before failure. Mark easier ones as warm-ups.</T>}
      </>}
      {/* Drawn anew for another day, so its first lifts are there at once. */}
      </>} right={d.items.length ? <Lifts key={`${plan.splitId}-${i}`} items={todo} /> : <Card><T k="mute">This day is empty. Add lifts under Split.</T></Card>} />
      <Btn kind="text" label="Start a free workout" onPress={() => startSession(null)} />
    </Screen>
  );
}

const RESTS = [0, 60, 90, 120, 180, 240, 300];
function Rest({ done, all, onPick }: { done: number; all: number; onPick: () => void }) {
  const { lastSet, restSec } = useStore('lastSet', 'restSec'), t = useTheme(), now = useNow(1000), told = useRef<number | null>(null);
  const over = !!restSec && !!lastSet && now - lastSet >= restSec * 1000;
  useEffect(() => { if (!over || told.current === lastSet) return; told.current = lastSet; if (now - lastSet! < restSec * 1000 + 5000 && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, [over, lastSet]);
  if (!lastSet) return <T k="mute">{`${done} of ${all} sets`}</T>;
  return <Pressable accessibilityRole="button" accessibilityHint="Changes the rest time" onPress={onPick} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }}><T k="num" c={over ? t.hot : undefined}>{fmtTime(Math.max(0, now - lastSet) / 1000)}</T><T k="mute">{over ? 'rested' : restSec ? `of ${fmtTime(restSec)} rest` : 'since last set'}</T><Icon name="timer-outline" size={18} color={t.mute} /></Pressable>;
}

/** How far the rest is, as a line along the top of the bar. Readable from a bench away. */
function RestLine() {
  const { lastSet, restSec } = useStore('lastSet', 'restSec'), t = useTheme(), now = useNow(1000, !!lastSet && !!restSec); if (!lastSet || !restSec) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', top: -2, left: 0, right: 0, height: 4, backgroundColor: t.line }}><View style={{ height: 4, width: `${Math.min(100, Math.max(0, ((now - lastSet) / (restSec * 1000)) * 100))}%`, backgroundColor: t.hot }} /></View>;
}
function Active({ onDone }: { onDone: (s: { s: Session; change: DayChange | null } | null) => void }) {
  useAwake(true);
  const { active, plan, lib, unit, sessions, restSec } = useStore('active', 'plan', 'lib', 'unit', 'sessions', 'restSec'); const a = active!, wide = useWide(), [rests, setRests] = useState(false);
  const [sheet, setSheet] = useState<{ swap: number } | 'add' | null>(null), [ask, setAsk] = useState(false), [toss, setToss] = useState(false);
  const shown = useSteps(1, a.items.length), swap = useCallback((k: number) => setSheet({ swap: k }), []);
  const done = a.items.reduce((n, l) => n + l.sets.filter(s => s.done).length, 0), left = a.items.reduce((n, l) => n + l.sets.filter(s => !s.done).length, 0);
  const save = () => { const change = dayChange(a, plan, ex => getEx(ex, lib)?.name ?? 'Removed exercise'), s = finish(change); onDone(s && { s, change }); };
  const end = () => { if (left && !ask) return setAsk(true); save(); };
  const cards = a.items.slice(0, shown).map((l, k) => <Lift key={`${l.ex}-${a.items.slice(0, k).filter(x => x.ex === l.ex).length}`} l={l} k={k} n={a.items.length} pair={a.items[k + 1]} onSwap={swap} unit={unit} lib={lib} sessions={sessions} light={!!a.light} />);
  return (
    <>
      <Screen title={a.name} wide edge={<RestLine />} footer={<>{ask ? (
        <View style={{ gap: 8 }}><T k="med" live>{done ? `${left} ${left === 1 ? 'set is' : 'sets are'} not ticked and will not be saved.` : 'Nothing is ticked, so there is nothing to save. Fill in weight and reps, then tick the sets you did.'}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind={done ? 'line' : 'main'} label="Keep going" onPress={() => setAsk(false)} style={{ flex: 1 }} /><Btn kind={done ? 'main' : 'danger'} label={done ? 'Save workout' : 'Throw away'} onPress={save} style={{ flex: 1 }} /></View></View>
      ) : <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Rest done={done} all={done + left} onPick={() => setRests(!rests)} /></View><Btn label="Finish" onPress={end} /></View>}{rests && !ask && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8 }}>{RESTS.map(x => <Chip key={x} label={x ? fmtTime(x) : 'No buzz'} on={restSec === x} onPress={() => { set({ restSec: x }); setRests(false); if (x) allowAlarm(); }} />)}</ScrollView>}</>}>
        {/* Rows of two rather than two columns: the tab key then goes in order, and adding a lift moves nothing. */}
        {wide ? cards.flatMap((x, k) => (k % 2 ? [] : [<Two key={k} left={x} right={cards[k + 1]} />])) : cards}
        {!a.items.length && <T k="mute">Add your first exercise.</T>}
        {/* These wait for the last lift, so they never slide away under a finger. */}
        {shown === a.items.length && <><Btn kind="line" icon="add" label="Add exercise" onPress={() => setSheet('add')} />
        {toss ? <View style={{ gap: 8 }}><T k="med" live>{done ? `Throw away this workout and its ${done} ticked ${done === 1 ? 'set' : 'sets'}? This cannot be undone.` : 'Throw away this workout?'}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setToss(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Throw it away" onPress={() => set({ active: null, lastSet: null })} style={{ flex: 1 }} /></View></View> : <Btn kind="text" label="Cancel workout" onPress={() => setToss(true)} />}</>}
      </Screen>
      <Picker open={sheet !== null} swap={sheet && sheet !== 'add' ? a.items[sheet.swap]?.ex : null} onClose={() => setSheet(null)} onPick={id => {
        if (sheet === 'add') edit(s => (s.items.length < 60 ? { ...s, items: [...s.items, build(defaultItem(id), !!s.light)] } : s));
        else if (sheet) swapLift(sheet.swap, id);
      }} />
    </>
  );
}

/** The tick that started the rest clock, and what the clock showed before, in case it was a mistake. */
let mark = { key: '', at: 0, was: null as number | null };
const startRest = (key: string) => { const at = Date.now(); mark = { key, at, was: get().lastSet }; set({ lastSet: at }); };
const undoRest = (key: string) => { const { active, lastSet } = get(); if (!active?.items.some(l => l.sets.some(s => s.done))) set({ lastSet: null }); else if (mark.key === key && mark.at === lastSet) set({ lastSet: mark.was }); };
interface Acts { change: (i: number, p: Partial<SetRow>) => void; tick: (i: number) => void; extra: (i: number, x: Extra) => void; remove: (i: number) => void }
const OneSet = memo(function OneSet({ i, acts, ...p }: { i: number; acts: Acts } & Omit<ComponentProps<typeof SetLine>, 'onChange' | 'onTick' | 'onExtra' | 'onRemove'>) { return <SetLine {...p} onChange={x => acts.change(i, x)} onTick={() => acts.tick(i)} onExtra={x => acts.extra(i, x)} onRemove={() => acts.remove(i)} />; });
const Lift = memo(function Lift({ l, k, n, pair, onSwap, unit, lib, sessions, light }: Pick<Data, 'unit' | 'lib' | 'sessions'> & { light: boolean; l: LoggedEx; k: number; n: number; pair?: LoggedEx; onSwap: (k: number) => void }) {
  const t = useTheme(), col = useCols(); const [more, setMore] = useState(false), [sure, setSure] = useState(false);
  const e = getEx(l.ex, lib), kind = e?.kind ?? 'load', name = e?.name ?? 'Removed exercise', a = useMemo(() => adviceFor(l.ex, l.lo, l.hi, kind, light), [sessions, unit, lib, l.ex, l.lo, l.hi, kind, light]);
  let c = 0; const started = l.sets.some(s => s.done);
  const last = useMemo(() => lastFor(sessions, l.ex, l.lo, l.hi, kind), [sessions, l.ex, l.lo, l.hi, kind]), step = unit === 'lb' ? 5 : 2.5, bar = e?.equip === 'Barbell', top = l.sets.find(s => isWork(s) && !s.done && s.w) ?? l.sets.find(s => isWork(s) && s.w), w = toUnit(top?.w ?? null, unit) ?? 0;
  const warm = kind === 'load' && !started && !l.sets.some(s => s.warm) ? ramp(w, step, bar ? (unit === 'lb' ? 45 : 20) : step) : [], load = bar && w ? plates(w, unit) : null, linked = !!l.link && !!pair;
  const open = l.sets.findIndex(s => isWork(s) && !s.done), ticked = (x?: LoggedEx) => x?.sets.filter(s => s.done && isWork(s)).length ?? 0;
  /** Ticks or unticks a set. A timed set brings its seconds along. */
  const tick = (i: number, sec?: number) => {
    const s = l.sets[i];
    if (!s.done) {
      const mine = ticked(l) + (isWork(s) ? 1 : 0), theirs = ticked(pair);
      if (!s.warm && (!linked || theirs >= mine || theirs === pair!.sets.filter(isWork).length)) startRest(`${k}-${i}`);
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    // The weight of a ticked set carries to the open ones after it, unless they were changed by hand.
    const carry = (r: SetRow) => isWork(s) && !r.done && (r.w === null || (!s.done && isWork(r) && r.from === undefined && !!s.from && r.w === s.from));
    editEx(k, x => ({ ...x, sets: x.sets.map((r, j) => (j === i ? { ...r, r: sec ?? r.r, done: !r.done && (sec ?? r.r ?? 0) > 0 } : j > i && carry(r) ? { ...r, w: x.sets[i].w, ...(!a && sec === undefined && r.r === l.lo && isWork(r) ? { r: x.sets[i].r } : {}) } : r)) }));
    if (s.done) undoRest(`${k}-${i}`);
  };
  // Each row gets the same four functions every time, so typing in one set does not draw the others again.
  const now = useRef<Acts>(null!), acts = useMemo<Acts>(() => ({ change: (i, p) => now.current.change(i, p), tick: i => now.current.tick(i), extra: (i, x) => now.current.extra(i, x), remove: i => now.current.remove(i) }), []);
  useLayoutEffect(() => { now.current = { change: (i, p) => editEx(k, x => ({ ...x, sets: typed(x.sets, i, p) })), tick: i => tick(i), extra: (i, x) => editEx(k, y => ({ ...y, sets: addExtra(y.sets, i, x, kind, fromUnit(step, unit)!) })), remove: i => editEx(k, y => ({ ...y, sets: y.sets.filter((_, j) => j !== i) })) }; });
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityHint="Opens form tips and the 3D body" onPress={() => router.push(`/exercise/${l.ex}`)} style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}><MuscleThumb credits={getCredits(l.ex, lib)} size={56} /><View style={{ flex: 1 }}><T k="h2">{name}</T><T k="mute" c={a?.up ? t.hot : undefined}>{a?.why ?? `${l.lo === l.hi ? l.lo : `${l.lo} to ${l.hi}`}${kind === 'hold' ? ' seconds' : ' reps'}`}</T></View></Pressable>
        <IconBtn name="swap-horizontal" label={`Swap ${name}`} disabled={l.sets.length > 0 && l.sets.every(s => s.done)} onPress={() => onSwap(k)} />
        <IconBtn name={more ? 'chevron-up' : 'ellipsis-horizontal'} label={`More for ${name}`} open={more} onPress={() => setMore(!more)} />
      </View>
      {last && <T k="mute">{`Last time ${last.sets.map(s => `${s.w ? `${toUnit(s.w, unit)} x ` : ''}${s.r}`).join(', ')}`}</T>}
      <View style={{ flexDirection: 'row', gap: col.gap }}><View style={{ width: col.n }} /><View style={{ flex: 1, alignItems: 'center' }}><T k="mute">{KIND_LABEL[kind](unit)}</T></View><View style={{ flex: 1, alignItems: 'center' }}><T k="mute">{kind === 'hold' ? 'sec' : 'reps'}</T></View><View style={{ width: col.tick }} /></View>
      {l.sets.map((s, i) => { if (isWork(s)) c++; return <OneSet key={i} i={i} acts={acts} row={s} n={c} kind={kind} unit={unit} name={name} extras={!!l.sets[i + 1]?.drop} />; })}
      {kind === 'hold' && open >= 0 && <HoldTimer name={name} n={l.sets.slice(0, open + 1).filter(isWork).length} target={l.sets[open].r || l.lo} onDone={r => tick(open, r)} />}
      <View style={{ flexDirection: 'row' }}>
        <Btn kind="text" icon="add" label="Set" say={`Add a set to ${name}`} disabled={l.sets.length >= 40} onPress={() => editEx(k, x => ({ ...x, sets: [...x.sets, nextSet(x.sets, x.lo)] }))} />
        <View style={{ width: 16 }} />
        <Btn kind="text" icon="remove" label="Set" say={`Remove the last set of ${name}`} disabled={!l.sets.length || l.sets.at(-1)!.done} onPress={() => editEx(k, x => ({ ...x, sets: x.sets.at(-1)?.done ? x.sets : x.sets.slice(0, -1) }))} />
      </View>
      {linked && <T k="med">{`Superset with ${getEx(pair!.ex, lib)?.name ?? 'the next lift'}. Rest after both.`}</T>}
      {more && <View style={{ gap: 8 }}>
        {load && <T k="mute">{load.side.length ? `Each side of a ${unit === 'lb' ? '45 lb' : '20 kg'} bar: ${load.side.join(', ')}${load.left ? `. ${load.left} ${unit} per side cannot be loaded` : ''}` : `Just the ${unit === 'lb' ? '45 lb' : '20 kg'} bar`}</T>}
        {warm.length > 0 && <Btn kind="line" label={`Add warm-ups: ${warm.map(x => `${x.w} x ${x.r}`).join(', ')}`} onPress={() => editEx(k, x => ({ ...x, sets: [...warm.map(y => ({ w: fromUnit(y.w, unit), r: y.r, done: false, warm: true, add: true })), ...x.sets].slice(0, 40) }))} />}
        {pair && <Btn kind="line" icon="link-outline" label={linked ? 'Undo superset' : `Superset with ${getEx(pair.ex, lib)?.name ?? 'next lift'}`} onPress={() => editEx(k, x => ({ ...x, link: !linked || undefined }))} />}
        <T k="mute">Tap a set number for a warm-up, drop set, rest-pause or stretched partials. They stay in your log and add nothing to your volume.</T>
        <Input label={`Note for ${name}`} placeholder="Note" multiline max={BOUNDS.note} value={l.note ?? ''} onChange={v => editEx(k, x => ({ ...x, note: cleanText(v, BOUNDS.note) || undefined }))} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconBtn name="arrow-up" label={`Move ${name} up`} disabled={k === 0} onPress={() => edit(s => ({ ...s, items: shift(s.items, k, -1) }))} />
          <IconBtn name="arrow-down" label={`Move ${name} down`} disabled={k === n - 1} onPress={() => edit(s => ({ ...s, items: shift(s.items, k, 1) }))} />
          <View style={{ flex: 1 }} />{!sure && <Btn kind="text" label="Remove" say={`Remove ${name}`} onPress={() => (started ? setSure(true) : edit(s => ({ ...s, items: without(s.items, k) })))} />}
        </View>
        {sure && <View style={{ gap: 8 }}><T k="med" live>{`Remove ${name} and the sets you ticked?`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setSure(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Remove" onPress={() => edit(s => ({ ...s, items: without(s.items, k) }))} style={{ flex: 1 }} /></View></View>}
      </View>}
    </Card>
  );
});

function Summary({ s, change, onClose }: { s: Session; change: DayChange | null; onClose: () => void }) {
  const [kept, setKept] = useState(false), wide = useWide();
  const { lib, sessions, unit, plan } = useStore('lib', 'sessions', 'unit', 'plan'); const v = volumeOf(doneSets([s], 0), lib), best = records(s, sessions, ex => getEx(ex, lib)?.kind);
  const n = s.items.reduce((x, l) => x + l.sets.filter(isWork).length, 0);
  return (
    <Screen title="Saved" wide footer={<Btn label="Done" onPress={onClose} />}><Two left={<>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 28 : 16 }}>
        <BodyLit heat={heatOf(s.items.map(l => ({ ex: l.ex, sets: l.sets.filter(isWork).length })), lib)} height={wide ? 320 : 212} />
        <View style={{ flex: 1, gap: 8 }}>
          <View><T k="big">{n}</T><T k="mute">{`working ${n === 1 ? 'set' : 'sets'}`}</T></View>
          <View><T k="big">{fmtTime(((s.end ?? s.start) - s.start) / 1000)}</T><T k="mute">{s.name}</T></View>
        </View>
      </View>
      {n === 0 && s.split && <T k="med">Only warm-ups, so this day does not count as done.</T>}
      {plan && s.split === plan.splitId && <T k="mute">{`Next: ${plan.days[plan.next]?.name}`}</T>}
      {!!best.length && <Card style={{ gap: 6 }}><T k="h2">{best.length === 1 ? 'New best' : 'New bests'}</T>{best.map(b => <View key={b.ex} style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><T>{getEx(b.ex, lib)?.name}</T></View><T k="mute">{setText(b.set, b.kind, unit)}</T></View>)}</Card>}
      {change && <Card style={{ gap: 6 }}><T k="h2">{kept ? 'Kept for next time' : `Keep this for the next ${change.name}?`}</T>{change.lines.map(x => <T key={x} k="mute">{x}</T>)}{!kept && <Btn kind="line" label="Keep changes" onPress={() => { keepChange(change); setKept(true); }} />}</Card>}
      </>} right={n > 0 && <Card><T k="h2">Sets this session</T>{GROUPS.filter(g => v.groups[g.id]).sort((a, b) => v.groups[b.id] - v.groups[a.id]).map((g, i) => <View key={g.id}>{i > 0 && <Line />}<View style={{ flexDirection: 'row', minHeight: 40, alignItems: 'center' }}><View style={{ flex: 1 }}><T>{g.name}</T></View><T k="num">{fmt(v.groups[g.id])}</T></View></View>)}</Card>} />
    </Screen>
  );
}

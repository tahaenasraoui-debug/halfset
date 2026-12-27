import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GROUPS, type GroupId } from '../data/muscles';
import { SPLIT_BY_ID, STARTERS } from '../data/splits';
import type { Session } from '../lib/log';
import { about, canGrow, makePlan, MOST, paceOf, PLAIN, span, splitsFor, TIMES, wishFrom, type Wish } from '../lib/make';
import { weeklySets, type Dose, type Plan } from '../lib/plan';
import { useStore } from '../lib/store';
import { fmt, volumeOf, type Lib } from '../lib/volume';
import { DayList } from './DayList';
import { Btn, Card, Chip, Icon, Line, Nums, Row, Screen, T, Tabs, Two } from './kit';
import { Later } from './Later';
import { useTheme } from './theme';
import { perWeek, Week } from './Week';

const KEY = 'halfset:wish', nameOf = (g: GroupId) => GROUPS.find(x => x.id === g)!.name;
const read = () => { try { return wishFrom(localStorage.getItem(KEY)); } catch { return PLAIN; } };
const Part = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 8 }}><T k="h2">{title}</T>{children}</View>;
const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{children}</View>;

/** The program for a wish. The chips answer at once and it follows a moment later on a slow phone. */
function useMade(w: Wish, sessions: Session[], lib: Lib) {
  const soon = useDeferredValue(w);
  return useMemo(() => { const pace = paceOf(sessions, lib), made = makePlan(soon, lib, pace), sets = weeklySets(made), [lo, hi] = span(made, lib, pace); return { made, groups: volumeOf(sets, lib).groups, lo, hi, total: made.days.length ? Object.values(sets).reduce((a, b) => a + b, 0) : 0 }; }, [soon, sessions, lib]);
}
/** Asks what someone has, how often and how long they train and what they want more of, and shows the program while they choose. */
export function Maker({ title, back, use, action, top, children }: { title: string; back?: boolean; use: (p: Plan) => void; action: string; top?: ReactNode; children?: ReactNode }) {
  const { sessions, lib } = useStore('sessions', 'lib'), t = useTheme(), [w, setW] = useState(read), [open, setOpen] = useState<'split' | 'more' | 'skip' | 'sets' | null>(null);
  const put = (p: Partial<Wish>) => setW(x => ({ ...x, ...p })), flip = (k: typeof open) => setOpen(open === k ? null : k);
  const split = SPLIT_BY_ID[w.split], n = Math.round(perWeek(split)), some = splitsFor(n), { made, groups, lo, hi, total } = useMade(w, sessions, lib);
  const long = about(lo) === about(hi) ? `about ${about(hi)} min` : `${about(lo)} to ${about(hi)} min`, most = Math.max(...Object.values(groups));
  const pickGear = (gear: string) => put({ gear, more: w.more.filter(g => canGrow(g, gear)) }), toggle = (k: 'more' | 'skip', g: GroupId) => { const other = k === 'more' ? 'skip' : 'more', on = w[k].includes(g); if (!on && k === 'more' && w.more.length >= MOST) return; put({ [k]: on ? w[k].filter(x => x !== g) : [...w[k], g], [other]: w[other].filter(x => x !== g) }); };
  const list = (xs: GroupId[]) => xs.map(nameOf).join(', '), chev = (k: typeof open) => <Icon name={open === k ? 'chevron-up' : 'chevron-down'} size={18} color={t.mute} />;
  const form = <>
    <Part title="What you train with"><Wrap>{STARTERS.map(s => <Chip key={s.id} label={s.name} on={w.gear === s.id} onPress={() => pickGear(s.id)} />)}</Wrap><T k="mute">{`${STARTERS.find(s => s.id === w.gear)!.note}.`}</T></Part>
    <Part title="Days a week"><Nums values={[2, 3, 4, 5, 6]} value={n} say="days a week" onChange={x => put({ split: splitsFor(x)[0].id })} />
      <Card style={{ paddingVertical: 4 }}><Row title={split.name} sub={some.length > 1 ? `${some.length - 1} other ways to do ${n} days` : undefined} open={open === 'split'} onPress={() => flip('split')} right={chev('split')} /><View style={{ paddingBottom: 10 }}><Week days={split.days} /></View>{open === 'split' && <View style={{ paddingBottom: 10 }}><Wrap>{some.map(s => <Chip key={s.id} label={s.name} on={s.id === w.split} onPress={() => put({ split: s.id })} />)}</Wrap></View>}</Card></Part>
    <Part title="Longest session"><Wrap>{TIMES.map(m => <Chip key={m} label={`${m} min`} on={w.min === m} onPress={() => put({ min: m })} />)}<Chip label="Any length" on={!w.min} onPress={() => put({ min: 0 })} /></Wrap></Part>
    <Part title="Weekly sets"><Tabs<Dose> value={w.dose} options={[['low', 'Low'], ['mid', 'Medium'], ['high', 'High']]} onChange={dose => put({ dose })} /><T k="mute">{w.dose === 'low' ? 'Works when nearly every set goes to failure.' : w.dose === 'mid' ? 'Stop most sets 0 to 2 reps before failure.' : 'Longer sessions, and more to recover from.'}</T></Part>
    <Card style={{ paddingVertical: 4 }}>
      <Row title="More of" sub={w.more.length ? list(w.more) : 'Any muscles that should come first'} open={open === 'more'} onPress={() => flip('more')} right={chev('more')} />
      {open === 'more' && <View style={{ gap: 8, paddingBottom: 10 }}><T k="mute">{`Up to ${MOST}. Each gets about half again as many sets.`}</T><Wrap>{GROUPS.filter(g => canGrow(g.id, w.gear)).map(g => <Chip key={g.id} label={g.name} on={w.more.includes(g.id)} onPress={() => toggle('more', g.id)} />)}</Wrap></View>}
      <Line /><Row title="Leave out" sub={w.skip.length ? list(w.skip) : 'Nothing'} open={open === 'skip'} onPress={() => flip('skip')} right={chev('skip')} />
      {open === 'skip' && <View style={{ gap: 8, paddingBottom: 10 }}><T k="mute">Takes out every lift that is mainly for it. Others may still train it a little.</T><Wrap>{GROUPS.map(g => <Chip key={g.id} label={g.name} on={w.skip.includes(g.id)} onPress={() => toggle('skip', g.id)} />)}</Wrap></View>}
    </Card>
  </>;
  const preview = <Later>
    <View style={{ gap: 8 }}><T k="h2">Your week</T><DayList days={made.days} lib={lib} />
      <Card style={{ paddingVertical: 4 }}><Row title="Sets for each muscle" sub={w.more.length ? w.more.map(g => `${nameOf(g)} ${fmt(groups[g])}`).join(', ') : undefined} open={open === 'sets'} onPress={() => flip('sets')} right={chev('sets')} />{open === 'sets' && <View style={{ paddingBottom: 10, gap: 8 }}>{GROUPS.filter(g => groups[g.id] > 0).map(g => <View key={g.id} accessible accessibilityLabel={`${g.name}, ${fmt(groups[g.id])} sets`} style={{ gap: 3 }}><View style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><T k="mute" c={t.ink}>{g.name}</T></View><T k="mute" c={t.ink}>{fmt(groups[g.id])}</T></View><View style={{ height: 4, borderRadius: 2, backgroundColor: t.line }}><View style={{ height: 4, borderRadius: 2, width: `${(groups[g.id] / most) * 100}%`, backgroundColor: w.more.includes(g.id) ? t.hot : t.ink }} /></View></View>)}</View>}</Card>
      <T k="mute">You can change every lift, set and day afterwards.</T></View>
  </Later>;
  return (
    <Screen title={title} back={back} wide footer={<View style={{ gap: 8 }}><T k="mute" live>{`${n} a week, ${long}, ${fmt(total)} sets.`}</T><Btn label={action} disabled={!made.days.some(d => d.items.length)} onPress={() => { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* Only a convenience. */ } use(made); }} /></View>}>
      {top}
      <Two share={1.1} left={form} right={<>{preview}{children}</>} />
    </Screen>
  );
}

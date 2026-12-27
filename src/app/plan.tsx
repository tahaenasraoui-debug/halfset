import { memo, useState } from 'react';
import { editDays, replacePlan } from '../lib/session';
import { shareText } from '../lib/share';
import { planText } from '../lib/importer';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { hardestSession, isRest, weeklySets, withReps, type PlanDay } from '../lib/plan';
import { set, useStore } from '../lib/store';
import { fmt, getEx } from '../lib/volume';
import { Btn, Card, Chip, Icon, Screen, T, Two, useWide } from '../ui/kit';
import { useDayText } from '../ui/DayList';
import { useSteps } from '../ui/Later';
import { BodyPair, heatOf } from '../ui/Muscles';
import { useTheme } from '../ui/theme';
import { Week } from '../ui/Week';

export { ErrorBoundary } from '../ui/Crash';
const RANGES = [[4, 6], [5, 8], [6, 10], [8, 12], [10, 15]] as const;
/** One day of the split, with the muscles it trains. A tap opens it. */
const Day = memo(function Day({ d, i, next }: { d: PlanDay; i: number; next: boolean }) {
  const { lib } = useStore('lib'), t = useTheme(), text = useDayText();
  if (isRest(d)) return <View style={{ paddingHorizontal: 14, minHeight: 32, justifyContent: 'center' }}><T k="mute">Rest</T></View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}, ${next ? 'next, ' : ''}${d.items.length ? d.items.map(x => `${getEx(x.ex, lib)?.name ?? 'Removed exercise'} ${x.sets}`).join(', ') : 'empty'}. Edit`} onPress={() => router.push(`/day/${i}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><BodyPair heat={heatOf(d.items, lib)} height={112} /><View style={{ flex: 1, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">{d.name}</T></View><Icon name="chevron-forward" size={16} color={t.mute} /></View>
      <T k="mute" c={next ? t.hot : t.ink}>{`${next ? 'Next, ' : ''}${text(d.items)}`}</T>
      <T k="mute" lines={4}>{d.items.map(x => getEx(x.ex, lib)?.name ?? 'Removed exercise').join(', ') || 'Empty'}</T>
    </View></Card>
  </Pressable>;
});
export default function PlanTab() {
  const { plan, undo, lib, light } = useStore('plan', 'undo', 'lib', 'light'), [msg, setMsg] = useState(''), [reps, setReps] = useState(false); const wide = useWide(), n = useSteps(3, plan?.days.length ?? 0);
  if (!plan) return <Screen title="Split" back><Btn label="Pick a split" onPress={() => router.push('/switch')} /><Btn kind="line" icon="options-outline" label="Make a program" onPress={() => router.push('/make')} /><Btn kind="line" icon="add" label="Build your own" onPress={() => router.push('/builder')} /><Btn kind="line" icon="image-outline" label="Import from a screenshot or text" onPress={() => router.push('/import')} /></Screen>;
  const train = plan.days.filter(d => !isRest(d)).length, week = Object.values(weeklySets(plan)).reduce((a, b) => a + b, 0), hard = hardestSession(plan, lib);
  // A lighter week is one week of sessions, however long the rotation is.
  const easy = Math.max(1, Math.round((train * 7) / plan.days.length));
  const head = <>
      <Week days={plan.days.map(d => (isRest(d) ? '-' : d.type))} next={plan.next} />
      <T k="mute">{`${train} ${train === 1 ? 'session' : 'sessions'} every ${plan.days.length} ${plan.days.length === 1 ? 'day' : 'days'}, ${fmt(week)} sets a week.`}</T>
      <Btn icon="swap-horizontal" label="Change split" onPress={() => router.push('/switch')} />
      {undo && <Btn kind="line" icon="arrow-undo" label={undo.splitId === plan?.splitId ? 'Undo the last change of split' : `Go back to ${undo.name}`} onPress={() => replacePlan(undo)} />}
      {hard && hard.sets > 11 && <Card><T k="med">{`${hard.day} has ${fmt(hard.sets)} ${hard.name.toLowerCase()} sets.`}</T><T k="mute">Past about 11 in one session, extra sets seem to add little. A higher frequency split spreads them out.</T></Card>}
  </>, days = (
      <View style={{ gap: 8 }}>
        {plan.days.slice(0, n).map((d, i) => <Day key={i} d={d} i={i} next={i === plan.next} />)}
      </View>
  ), acts = <>
      {light > 0 ? <Card style={{ gap: 8 }}><T k="med">{`Lighter week, ${light} ${light === 1 ? 'session' : 'sessions'} to go.`}</T><Btn kind="line" label="Back to full sets now" onPress={() => set({ light: 0 })} /></Card> : <Btn kind="line" icon="trending-down" label={`Halve the sets for ${easy === 1 ? 'one session' : `${easy} sessions`}`} onPress={() => set({ light: easy })} />}
      <Btn kind="line" icon="options-outline" label="Set reps for every lift" onPress={() => setReps(!reps)} />
      {reps && <Card style={{ gap: 10 }}><T k="mute">Changes every weighted lift in this split. Bodyweight lifts and holds stay as they are.</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RANGES.map(([lo, hi]) => <Chip key={lo} label={`${lo} to ${hi}`} on={plan.days.every(d => d.items.every(x => getEx(x.ex, lib)?.kind !== 'load' || (x.lo === lo && x.hi === hi)))} onPress={() => { const all = withReps(plan.days, lo, hi, lib); editDays((_, k) => all[k]); }} />)}</View></Card>}
      <Btn kind="line" icon="share-outline" label="Send this split as text" onPress={() => { const own = plan.days.some(d => d.items.some(x => lib.custom[x.ex])); shareText(planText(plan, id => getEx(id, lib)?.name)).then(x => setMsg(own ? `${x} Exercises you made travel as names, so the other person picks a match.`.trim() : x), () => setMsg('That did not work. Try again.')); }} />{!!msg && <T k="med" live>{msg}</T>}
      <Btn kind="line" icon="options-outline" label="Make a new program" onPress={() => router.push('/make')} />
      <Btn kind="line" icon="image-outline" label="Import from a screenshot or text" onPress={() => router.push('/import')} />
  </>;
  return <Screen title={plan.name} back wide>{wide ? <Two left={<>{head}{acts}</>} right={days} /> : <>{head}{days}{n === plan.days.length && acts}</>}</Screen>;
}

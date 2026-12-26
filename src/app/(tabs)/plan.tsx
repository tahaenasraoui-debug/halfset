import { useState } from 'react';
import { replacePlan } from '../../lib/session';
import { shareText } from '../../lib/share';
import { planText } from '../../lib/importer';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { hardestSession, isRest, weeklySets } from '../../lib/plan';
import { set, useStore } from '../../lib/store';
import { fmt, getEx } from '../../lib/volume';
import { Btn, Card, Icon, Screen, T } from '../../ui/kit';
import { useTheme } from '../../ui/theme';

export default function PlanTab() {
  const { plan, undo, lib, light } = useStore('plan', 'undo', 'lib', 'light'), [msg, setMsg] = useState(''); const t = useTheme();
  if (!plan) return <Screen title="Split"><Btn label="Pick a split" onPress={() => router.push('/switch')} /><Btn kind="line" icon="add" label="Build your own" onPress={() => router.push('/builder')} /><Btn kind="line" icon="image-outline" label="Import from a screenshot or text" onPress={() => router.push('/import')} /></Screen>;
  const train = plan.days.filter(d => !isRest(d)).length, week = Object.values(weeklySets(plan)).reduce((a, b) => a + b, 0), hard = hardestSession(plan, lib);
  // A lighter week is one week of sessions, however long the rotation is.
  const easy = Math.max(1, Math.round((train * 7) / plan.days.length));
  return (
    <Screen title={plan.name}>
      <T>{`${train} ${train === 1 ? 'session' : 'sessions'} every ${plan.days.length} ${plan.days.length === 1 ? 'day' : 'days'}, ${fmt(week)} sets a week.`}</T>
      <Btn icon="swap-horizontal" label="Switch split, keep my volume" onPress={() => router.push('/switch')} />
      {undo && <Btn kind="line" icon="arrow-undo" label={`Go back to ${undo.name}`} onPress={() => replacePlan(undo)} />}
      {hard && hard.sets > 11 && <Card><T k="med">{`${hard.day} has ${fmt(hard.sets)} ${hard.name.toLowerCase()} sets.`}</T><T k="mute">Past about 11 in one session, extra sets seem to add little. A higher frequency split spreads them out.</T></Card>}
      <View style={{ gap: 8 }}>
        {plan.days.map((d, i) => isRest(d) ? <View key={i} style={{ paddingHorizontal: 14, minHeight: 32, justifyContent: 'center' }}><T k="mute">Rest</T></View> : (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${d.name}, ${i === plan.next ? 'next, ' : ''}${d.items.length ? d.items.map(x => `${getEx(x.ex, lib)?.name ?? 'Removed exercise'} ${x.sets}`).join(', ') : 'empty'}. Edit`} onPress={() => router.push(`/day/${i}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">{d.name}</T></View><T k="mute" c={i === plan.next ? t.hot : undefined}>{`${i === plan.next ? 'Next, ' : ''}${d.items.reduce((n, x) => n + x.sets, 0)} sets`}</T><Icon name="chevron-forward" size={16} color={t.mute} /></View>
              {d.items.map((x, k) => <View key={k} style={{ flexDirection: 'row' }}><View style={{ flex: 1 }}><T k="mute" lines={1}>{getEx(x.ex, lib)?.name ?? 'Removed exercise'}</T></View><T k="mute">{x.sets}</T></View>)}{!d.items.length && <T k="mute">Empty</T>}
            </Card>
          </Pressable>
        ))}
      </View>
      {light > 0 ? <Card style={{ gap: 8 }}><T k="med">{`Lighter week, ${light} ${light === 1 ? 'session' : 'sessions'} to go.`}</T><Btn kind="line" label="Back to full sets now" onPress={() => set({ light: 0 })} /></Card> : <Btn kind="line" icon="trending-down" label={`Halve the sets for ${easy === 1 ? 'one session' : `${easy} sessions`}`} onPress={() => set({ light: easy })} />}
      <Btn kind="line" icon="share-outline" label="Send this split as text" onPress={() => { const own = plan.days.some(d => d.items.some(x => lib.custom[x.ex])); shareText(planText(plan, id => getEx(id, lib)?.name)).then(x => setMsg(own ? `${x} Exercises you made travel as names, so the other person picks a match.`.trim() : x), () => setMsg('That did not work. Try again.')); }} />{!!msg && <T k="med" live>{msg}</T>}
      <Btn kind="line" icon="image-outline" label="Import from a screenshot or text" onPress={() => router.push('/import')} />
    </Screen>
  );
}

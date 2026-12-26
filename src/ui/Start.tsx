import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { SPLITS, STARTERS } from '../data/splits';
import { starterPlan, starterSets, type Dose } from '../lib/plan';
import { set, useStore } from '../lib/store';
import { Btn, Card, Icon, Line, Screen, T, Tabs } from './kit';
import { useTheme } from './theme';
import { often, perWeek, Week } from './Week';

const Pick = ({ on, title, sub, onPress, children }: { on: boolean; title: string; sub: string; onPress: () => void; children?: ReactNode }) => {
  const t = useTheme();
  return <Pressable accessibilityRole="radio" aria-checked={on} onPress={onPress} style={{ minHeight: 54, paddingVertical: children ? 8 : 0, flexDirection: 'row', alignItems: children ? 'flex-start' : 'center', gap: 12 }}><Icon name={on ? 'radio-button-on' : 'radio-button-off'} color={on ? t.hot : t.mute} /><View style={{ flex: 1 }}><T k="med">{title}</T><T k="mute">{sub}</T>{!!children && <View style={{ marginTop: 6 }}>{children}</View>}</View></Pressable>;
};
export function Start() {
  const { unit } = useStore('unit'); const [gear, setGear] = useState('gym'), [split, setSplit] = useState('fb3'), [dose, setDose] = useState<Dose>('mid');
  const total = Object.values(starterSets(gear, dose)).reduce((a, b) => a + b, 0);
  return (
    <Screen title="Set up your split" footer={<View style={{ gap: 8 }}><T k="mute">Not medical advice. Stop if something hurts.</T><Btn label="Use this split" onPress={() => set({ plan: starterPlan(gear, split, dose) })} /></View>}>
      <T>You can change every lift and the split later.</T>
      <Card><T k="h2">What you train with</T>{STARTERS.map(s => <Pick key={s.id} on={gear === s.id} title={s.name} sub={s.note} onPress={() => setGear(s.id)} />)}</Card>
      <Card><T k="h2">Split</T>{SPLITS.filter(s => s.common).map(s => <Pick key={s.id} on={split === s.id} title={s.name} sub={`${Math.round(perWeek(s) * 10) / 10} a week, ${often(s)}`} onPress={() => setSplit(s.id)}><Week days={s.days} /></Pick>)}<T k="mute">{`${SPLITS.filter(s => !s.common).length} more in the Split tab.`}</T></Card>
      <Card style={{ gap: 8 }}><T k="h2">Weekly sets</T><Tabs<Dose> value={dose} options={[['low', 'Low'], ['mid', 'Medium'], ['high', 'High']]} onChange={setDose} /><T k="mute">{`${total} sets a week. ${dose === 'low' ? 'Works when nearly every set goes to failure.' : dose === 'mid' ? 'Stop most sets 0 to 2 reps before failure.' : 'Longer sessions, and more to recover from.'}`}</T></Card>
      <Tabs value={unit} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange={u => set({ unit: u })} />
      <Card style={{ gap: 4 }}>
        <T k="h2">Already have a program?</T>
        <Btn kind="line" icon="image-outline" label="Import it from a screenshot or text" onPress={() => router.push('/import')} style={{ marginVertical: 8 }} />
        <Line />
        <Btn kind="text" label="Build my own split" onPress={() => router.push('/builder')} />
        <Line />
        <Btn kind="text" label="Bring history from another app" onPress={() => router.push('/history')} />
      </Card>
    </Screen>
  );
}

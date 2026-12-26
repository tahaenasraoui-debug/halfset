import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SPLITS, STARTERS } from '../data/splits';
import { starterPlan } from '../lib/plan';
import { set, useStore } from '../lib/store';
import { Btn, Card, Icon, Line, Screen, T, Tabs } from './kit';
import { useTheme } from './theme';

const Pick = ({ on, title, sub, onPress }: { on: boolean; title: string; sub: string; onPress: () => void }) => {
  const t = useTheme();
  return <Pressable accessibilityRole="radio" aria-checked={on} onPress={onPress} style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={on ? 'radio-button-on' : 'radio-button-off'} color={on ? t.hot : t.mute} /><View style={{ flex: 1 }}><T k="med">{title}</T><T k="mute">{sub}</T></View></Pressable>;
};
export function Start() {
  const { unit } = useStore('unit'); const [gear, setGear] = useState('gym'), [split, setSplit] = useState('fb3');
  return (
    <Screen title="Set up your split" footer={<View style={{ gap: 8 }}><T k="mute">Not medical advice. Stop if something hurts.</T><Btn label="Use this split" onPress={() => set({ plan: starterPlan(gear, split) })} /></View>}>
      <T>You can change every lift after this. Switch splits whenever you like: no muscle moves by more than 1 set a week.</T>
      <Card><T k="h2">What you train with</T>{STARTERS.map(s => <Pick key={s.id} on={gear === s.id} title={s.name} sub={s.note} onPress={() => setGear(s.id)} />)}</Card>
      <Card><T k="h2">Split</T>{SPLITS.filter(s => s.common).map(s => <Pick key={s.id} on={split === s.id} title={s.name} sub={s.note} onPress={() => setSplit(s.id)} />)}<T k="mute">{`${SPLITS.filter(s => !s.common).length} more in the Split tab once you start.`}</T></Card>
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

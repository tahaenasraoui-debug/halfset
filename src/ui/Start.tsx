import { router } from 'expo-router';
import { needsHome } from '../lib/home';
import { set, useStore } from '../lib/store';
import { Btn, Card, Line, T, Tabs } from './kit';
import { Maker } from './Maker';

/** Has to come before the first set: the home screen version keeps its own log and starts empty. */
const HomeFirst = () => <Card style={{ gap: 4 }}><T k="h2">Put it on your home screen first</T><T>Tap Share, then Add to Home Screen, and open Halfset from there. In a normal tab, Safari can delete your log after a week without a visit.</T></Card>;

export function Start() {
  const { unit } = useStore('unit');
  return (
    <Maker title="Set up your split" action="Use this split" use={plan => set({ plan })} top={needsHome() && <HomeFirst />}>
      <Tabs value={unit} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange={u => set({ unit: u })} />
      <Card style={{ gap: 4 }}>
        <T k="h2">Already have a program?</T>
        <Btn kind="line" icon="image-outline" label="Import it from a screenshot or text" onPress={() => router.push('/import')} style={{ marginVertical: 8 }} />
        <Line />
        <Btn kind="text" label="Build my own split" onPress={() => router.push('/builder')} />
        <Line />
        <Btn kind="text" label="Bring history from another app" onPress={() => router.push('/history')} />
      </Card>
      <T k="mute">Not medical advice. Stop if something hurts.</T>
    </Maker>
  );
}

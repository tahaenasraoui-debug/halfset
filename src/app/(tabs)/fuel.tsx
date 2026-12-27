import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useStore } from '../../lib/store';
import { FoodDay } from '../../ui/FoodDay';
import { Screen, Tabs, Two } from '../../ui/kit';
import { SleepDay } from '../../ui/SleepDay';

export { ErrorBoundary } from '../../ui/Crash';
export default function Fuel() {
  const q = useLocalSearchParams<{ of?: string; n?: string }>(), [seen, setSeen] = useState(q.n), { hide } = useStore('hide'), [tab, setTab] = useState<'food' | 'sleep'>(q.of === 'sleep' ? 'sleep' : 'food'), both = !hide.includes('food') && !hide.includes('sleep'), at = both ? tab : hide.includes('food') ? 'sleep' : 'food';
  if (q.n !== seen) { setSeen(q.n); setTab(q.of === 'sleep' ? 'sleep' : 'food'); }
  return <Screen wide title={at === 'food' ? 'Food' : 'Sleep'}>{both && <Two left={<Tabs value={tab} onChange={setTab} options={[['food', 'Food'], ['sleep', 'Sleep']]} />} right={null} />}{at === 'food' ? <FoodDay /> : <SleepDay />}</Screen>;
}

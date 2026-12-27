import { View } from 'react-native';
import { about, minutes, paceOf } from '../lib/make';
import { isRest, type Plan, type PlanItem } from '../lib/plan';
import { useStore } from '../lib/store';
import { getEx, type Lib } from '../lib/volume';
import { Card, Line, T } from './kit';
import { BodyPair, heatOf } from './Muscles';

/** "20 sets, about 55 min", with the minutes going by how long this person really takes. */
export const useDayText = () => { const { sessions, lib } = useStore('sessions', 'lib'), pace = paceOf(sessions, lib); return (items: PlanItem[]) => { const n = items.reduce((a, x) => a + x.sets, 0); return `${n} ${n === 1 ? 'set' : 'sets'}, about ${about(minutes(items, lib, pace))} min`; }; };
/** The training days of a plan nobody uses yet, each with the muscles it trains. */
export function DayList({ days, lib }: { days: Plan['days']; lib: Lib }) {
  const text = useDayText();
  return <Card style={{ paddingVertical: 6 }}>{days.map((d, i) => ({ d, i })).filter(x => !isRest(x.d)).map(({ d, i }, k) => <View key={i}>{k > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}><BodyPair heat={heatOf(d.items, lib)} height={92} /><View style={{ flex: 1 }}><T k="h2">{d.name}</T><T k="mute">{text(d.items)}</T><T k="mute" lines={3}>{d.items.map(x => getEx(x.ex, lib)?.name).filter(Boolean).join(', ')}</T></View></View></View>)}</Card>;
}

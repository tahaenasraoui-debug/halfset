import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useDist } from '../../lib/dist';
import { lungs, RUN_WEEK } from '../../lib/growth';
import { useLive } from '../../lib/live';
import { DAY_MS } from '../../lib/log';
import { useStore } from '../../lib/store';
import { fmt } from '../../lib/volume';
import { Bars } from '../../ui/Bars';
import { Btn, Card, Screen, T } from '../../ui/kit';
import { Links } from '../../ui/Links';
import { Runs } from '../../ui/Runs';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';
export default function RunTab() {
  const { runs } = useStore('runs'), { u, out } = useDist(), live = useLive(), now = useNow(60000), l = lungs(runs, now), week = runs.filter(r => r.at > now - 7 * DAY_MS), min = Math.round(l.weeks[7]);
  return <Screen title="Run" footer={<Btn icon="navigate" label={live ? (live.paused ? 'Run paused, open it' : 'Recording, open the run') : 'Start a run'} onPress={() => router.push('/run')} />}>
    <Links items={[...(Platform.OS === 'web' ? [] : [['Offline maps', 'map-outline', '/maps'] as ['Offline maps', 'map-outline', '/maps']]), ['All runs', 'list', { pathname: '/log', params: { of: 'run' } }]]} />
    {!!runs.length && <Card style={{ gap: 12 }}><T k="h2">{`${fmt(out(week.reduce((s, r) => s + r.km, 0)))} ${u} in the last 7 days`}</T><Bars say={`Minutes a week for eight weeks: ${l.weeks.map(x => Math.round(x)).join(', ')}`} values={l.weeks} aim={RUN_WEEK} labels={l.weeks.map((_, i) => (i === 7 ? 'now' : `-${7 - i}`))} /><T k="mute">{`${min} minutes this week. Each bar is one week, and the line is ${RUN_WEEK} minutes, what the WHO advises at an easy pace.`}</T></Card>}
    <Runs />
  </Screen>;
}

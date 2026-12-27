import { router, useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { pace, useDist } from '../../lib/dist';
import { lungs, RUN_WEEK } from '../../lib/growth';
import { useLiveState } from '../../lib/live';
import { DAY_MS, fmtTime, type Run } from '../../lib/log';
import { canSave } from '../../lib/mapFiles';
import { thin, unpack } from '../../lib/route';
import { routeOf, set, useStoreWhen } from '../../lib/store';
import { fmt } from '../../lib/volume';
import { Bars } from '../../ui/Bars';
import { Btn, Card, Screen, T, Two } from '../../ui/kit';
import { Links } from '../../ui/Links';
import { RouteShape } from '../../ui/RouteShape';
import { RunClock, RunSheet } from '../../ui/RunForm';
import { runDay, RunList } from '../../ui/Runs';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';

/** The newest run, large. Only its line is drawn here: the streets are one tap away and cost battery. */
function Last({ r }: { r: Run }) {
  const { u, out } = useDist(), pts = useMemo(() => (r.gps ? thin(unpack(routeOf(r.id)), 400) : []), [r]), num = (v: string, l: string) => <View style={{ flex: 1 }}><T k="num" lines={1}>{v}</T><T k="mute">{l}</T></View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Last run, ${r.km ? `${out(r.km).toFixed(2)} ${u}` : fmtTime(r.sec)}, open it`} onPress={() => router.push(`/run/${r.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}><Card style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T k="h2">{`${r.type} run`}</T><T k="mute">{runDay(r.at)}</T></View>
    {pts.length > 1 && <RouteShape pts={pts} height={150} pad={12} points={130} />}
    <View style={{ flexDirection: 'row', gap: 12 }}>{!!r.km && num(out(r.km).toFixed(2), u)}{num(fmtTime(r.sec), 'time')}{!!r.km && num(pace(r.sec / out(r.km)), `per ${u}`)}</View>
  </Card></Pressable>;
}
export default function RunTab() {
  const { runs, runTimer } = useStoreWhen(useIsFocused(), 'runs', 'runTimer'), { u, out } = useDist(), state = useLiveState(), now = useNow(60000), [add, setAdd] = useState(false);
  const last = useMemo(() => runs.reduce<Run | null>((a, r) => (!a || r.at > a.at ? r : a), null), [runs]), weeks = useMemo(() => lungs(runs, now).weeks, [runs, now]), km = useMemo(() => runs.reduce((s, r) => (r.at > now - 7 * DAY_MS ? s + r.km : s), 0), [runs, now]);
  return <Screen title="Run" wide={!!last} footer={<Btn icon="navigate" label={state === 'paused' ? 'Run paused, open it' : state === 'on' ? 'Recording, open the run' : 'Start a run'} onPress={() => router.push('/run')} style={{ minHeight: 52 }} />}>
    <Links items={[['Add by hand', 'create-outline', () => setAdd(true)], ['Routes', 'git-compare-outline', '/routes'], ...(canSave ? [['Offline maps', 'map-outline', '/maps'] as ['Offline maps', 'map-outline', '/maps']] : [])]} />
    {runTimer ? <Card><RunClock onStop={() => setAdd(true)} /></Card> : null}
    {last ? <Two left={<><Last r={last} /><Card style={{ gap: 12 }}><T k="h2">{`${fmt(out(km))} ${u} in the last 7 days`}</T><Bars say={`Minutes a week for eight weeks: ${weeks.map(x => Math.round(x)).join(', ')}`} values={weeks} aim={RUN_WEEK} labels={weeks.map((_, i) => (i === 7 ? 'now' : `-${7 - i}`))} /><T k="mute">{`${Math.round(weeks[7])} minutes this week. Each bar is one week, and the line is ${RUN_WEEK} minutes, what the WHO advises at an easy pace.`}</T></Card></>} right={<RunList skip={last.id} />} />
      : <Card style={{ gap: 12 }}><T k="h2">No runs yet</T><T>Tap Start a run and go. Distance, pace and your route on a street map are measured with GPS, also with the screen locked and without a connection.</T><Btn kind="line" icon="document-outline" label="Bring runs from Strava or Garmin" onPress={() => router.push('/routes')} />{!runTimer && <Btn kind="line" icon="timer-outline" label="Only time a run, without GPS" onPress={() => set({ runTimer: Date.now() })} />}</Card>}
    {!!last && !runTimer && <Btn kind="text" icon="timer-outline" label="Only time a run, without GPS" onPress={() => set({ runTimer: Date.now() })} />}
    <RunSheet open={add} onClose={() => setAdd(false)} />
  </Screen>;
}

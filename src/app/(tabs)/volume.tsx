import { router } from 'expo-router';
import { useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GROUPS, GROUP_OF, MUSCLES, type GroupId, type Muscle } from '../../data/muscles';
import { DAY_MS, doneSets } from '../../lib/log';
import { weeklySets } from '../../lib/plan';
import { useStore } from '../../lib/store';
import { fmt, getEx, volumeOf } from '../../lib/volume';
import { Body } from '../../ui/Body';
import { Card, Icon, Line, Screen, T, Tabs } from '../../ui/kit';
import { useTheme } from '../../ui/theme';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';
type View_ = 'plan' | 'week' | 'avg';
export default function VolumeTab() {
  const { plan, sessions, lib } = useStore('plan', 'sessions', 'lib'); const t = useTheme(), focused = useIsFocused();
  const [mode, setMode] = useState<View_>(plan ? 'plan' : 'week'), [open, setOpen] = useState<GroupId | null>(null);
  const now = useNow(60000);
  const v = useMemo(() => {
    if (mode === 'plan') return volumeOf(plan ? weeklySets(plan) : {}, lib);
    if (mode === 'week') return volumeOf(doneSets(sessions, now - 7 * DAY_MS), lib);
    // Weeks before the first workout are not counted as zeros.
    const first = sessions.reduce((m, s) => Math.min(m, s.start), now), weeks = Math.min(4, Math.max(1, (now - first) / (7 * DAY_MS)));
    return volumeOf(Object.fromEntries(Object.entries(doneSets(sessions, now - 28 * DAY_MS)).map(([k, n]) => [k, n / weeks])), lib);
  }, [mode, plan, sessions, lib, now]);
  const heat = useMemo(() => {
    if (open) return Object.fromEntries(GROUPS.find(g => g.id === open)!.muscles.map(m => [m, 1]));
    return Object.fromEntries(Object.entries(v.muscles).map(([m, n]) => [m, Math.min(1, n / 10)]));
  }, [v, open]);
  const max = Math.max(6, ...Object.values(v.groups));
  const empty = !Object.values(v.groups).some(Boolean);
  return (
    <Screen title="Weekly volume">
      <Tabs<View_> value={mode} onChange={m => { setMode(m); setOpen(null); }} options={[['plan', 'Planned'], ['week', 'Last 7 days'], ['avg', '4-week avg']]} />
      {focused && <Body heat={heat} xray={open ? undefined : false} height={360} onPick={m => setOpen(o => (o === GROUP_OF[m] ? null : GROUP_OF[m]))} />}
      {empty ? <T k="mute">{mode === 'plan' ? 'No split yet, so nothing is planned.' : 'No sets logged in this window yet.'}</T> : <T k="mute">Direct work counts 1, indirect work 0.5. Tap a muscle to see which lifts it comes from.</T>}
      <Card style={{ paddingVertical: 4 }}>
        {GROUPS.map((g, i) => {
          const n = v.groups[g.id], on = open === g.id;
          return (
            <View key={g.id}>{i > 0 && <Line />}
              <Pressable accessibilityRole="button" aria-expanded={on} accessibilityLabel={`${g.name}, ${fmt(n)} sets`} onPress={() => setOpen(on ? null : g.id)} style={{ minHeight: 52, justifyContent: 'center', gap: 5 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="med">{g.name}</T></View><T k="num" c={n ? t.ink : t.mute}>{fmt(n)}</T><View style={{ width: 24, alignItems: 'flex-end' }}><Icon name={on ? 'chevron-up' : 'chevron-down'} size={16} color={t.mute} /></View></View>
                <View style={{ height: 4, borderRadius: 2, backgroundColor: t.line }}><View style={{ height: 4, borderRadius: 2, width: `${(n / max) * 100}%`, backgroundColor: t.hot }} /></View>
              </Pressable>
              {on && <View style={{ paddingBottom: 12, gap: 6 }}>
                {v.from[g.id].map(f => <Pressable key={f.ex} accessibilityRole="button" onPress={() => router.push(`/exercise/${f.ex}`)} style={{ flexDirection: 'row', minHeight: 32, alignItems: 'center' }}><View style={{ flex: 1 }}><T lines={1}>{getEx(f.ex, lib)?.name ?? 'Removed exercise'}</T></View><T k="mute">{`${fmt(f.sets)} x ${f.credit} = ${fmt(f.sets * f.credit)}`}</T></Pressable>)}
                {!v.from[g.id].length && <T k="mute">Nothing trains this yet.</T>}
                {g.muscles.length > 1 && !!n && <T k="mute">{g.muscles.map((m: Muscle) => `${MUSCLES[m].name} ${fmt(v.muscles[m] ?? 0)}`).join('. ')}.</T>}
              </View>}
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

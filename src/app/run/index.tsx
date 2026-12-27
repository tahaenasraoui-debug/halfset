import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pace, useDist } from '../../lib/dist';
import { gpsTrouble, type GpsProblem } from '../../lib/gps';
import { begin, discard, finish, pause, resume, useLive } from '../../lib/live';
import { fmtTime } from '../../lib/log';
import { clock, stopped, sumUp } from '../../lib/route';
import { Btn, IconBtn, NotSaved, T } from '../../ui/kit';
import { RunMap } from '../../ui/RunMap';
import { useTheme } from '../../ui/theme';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';

const WHY: Record<GpsProblem, string> = { denied: 'Halfset is not allowed to use your location, so it cannot measure the run.', rough: 'Halfset only gets your rough location. A run needs the precise one.', off: 'Location is turned off on this phone.', failed: 'GPS did not start. Try again outside.' };
const LOST: Record<GpsProblem, string> = { denied: 'Halfset may no longer use your location, so the run is not being measured.', rough: 'Halfset only gets your rough location now, so the run is not being measured.', off: 'Location was turned off, so the run is not being measured.', failed: 'GPS stopped. Tap Pause, then Resume to start it again.' };
export default function RunLive() {
  const live = useLive(), t = useTheme(), i = useSafeAreaInsets(), { height } = useWindowDimensions(), top = Math.max(170, Math.round(height * (height < 700 ? 0.38 : 0.48))), { u, unitKm, out } = useDist(), now = useNow(1000, !!live && !live.paused);
  const [bad, setBad] = useState<GpsProblem | null>(null), [busy, setBusy] = useState(false), [toss, setToss] = useState(false), [msg, setMsg] = useState('');
  const on = !!live && !live.paused, [lost, setLost] = useState<GpsProblem | null>(null);
  useEffect(() => { if (!on) return; let here = true; const look = () => { gpsTrouble().then(x => { if (here) setLost(x); }); }, id = setInterval(look, 5000); return () => { here = false; clearInterval(id); setLost(null); }; }, [on]);
  const pts = live?.pts, sum = useMemo(() => sumUp(pts ?? [], unitKm), [pts, unitKm]);
  const go = async (f: () => Promise<GpsProblem | null>) => { if (busy) return; setBusy(true); setMsg(''); setBad(await f()); setBusy(false); };
  const end = async () => { if (busy) return; setBusy(true); const id = await finish(); setBusy(false); if (id) router.replace(`/run/${id}`); else setMsg(sum.km < 0.02 ? 'This run is too short to save.' : 'This run could not be saved. Free some space on the phone and try again.'); };
  const sec = live ? clock(sum, live.pts, live.start, now, live.paused) : 0, wait = !!live && !live.paused && !live.pts.length, still = !!live && !live.paused && stopped(live.pts, live.start, now);
  const big = (v: string, l: string) => <View style={{ flex: v.length > 5 ? 1.35 : 1, alignItems: 'center' }}><T k="big" lines={1} style={v.length > 5 ? { fontSize: 32 } : undefined}>{v}</T><T k="mute">{l}</T></View>;
  return <View style={{ flex: 1, backgroundColor: t.bg }}>
    <View style={{ height: top }}>{live?.pts.length ? <RunMap pts={live.pts} height={top} follow /> : <View style={{ flex: 1, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center', padding: 24 }}><T k="med" live>{wait ? 'Looking for GPS' : 'Your route is drawn here'}</T>{wait && <T k="mute">Stand outside, away from tall buildings.</T>}</View>}
      <View style={{ position: 'absolute', left: 8, top: i.top + 6, borderRadius: 24, backgroundColor: t.card }}><IconBtn name="chevron-down" label={live ? 'Back to the app, keep recording' : 'Back'} onPress={() => (router.canGoBack() ? router.back() : router.replace('/cardio'))} /></View></View>
    <NotSaved />
    <View style={{ flex: 1, padding: 16, paddingBottom: 16 + i.bottom, justifyContent: 'space-between', gap: 14, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
      <View style={{ gap: 14 }}>
        <View style={{ alignItems: 'center' }}><T k="big" style={{ fontSize: 72, lineHeight: 78 }}>{out(sum.km).toFixed(2)}</T><T k="mute">{live?.paused ? `${u}, paused` : lost ? `${u}, not measuring` : still ? `${u}, clock waits while you stand still` : u}</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>{big(fmtTime(sec), 'time')}{big(pace(sum.now), `now, per ${u}`)}{big(pace(sum.km > 0.05 ? sum.sec / out(sum.km) : null), `avg, per ${u}`)}</View>
      </View>
      <View style={{ gap: 8 }}>
        {on && lost && !bad && <><T k="med" live>{LOST[lost]}</T>{lost !== 'failed' && Platform.OS !== 'web' && <Btn kind="line" label="Open phone settings" onPress={() => { Linking.openSettings().catch(() => {}); }} />}</>}
        {bad && <><T k="med" live>{WHY[bad]}</T>{(bad === 'denied' || bad === 'rough') && Platform.OS !== 'web' && <Btn kind="line" label="Open phone settings" onPress={() => { Linking.openSettings().catch(() => {}); }} />}</>}{!!msg && <T k="med" live>{msg}</T>}
        {!live ? <><Btn label="Start run" disabled={busy} onPress={() => go(begin)} />{Platform.OS !== 'web' && <Btn kind="line" icon="download-outline" label="Offline maps" onPress={() => router.push('/maps')} />}<T k="mute">{Platform.OS === 'web' ? 'Keep this page open while you run.' : 'You can lock the phone. Location is only used while a run is recording.'}</T></>
          : !live.paused ? <Btn label="Pause" disabled={busy} onPress={() => { pause(); }} />
            : toss ? <><T k="med" live>Throw away this run? This cannot be undone.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setToss(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Throw it away" onPress={() => { setToss(false); discard(); }} style={{ flex: 1 }} /></View></>
              : <><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Resume" disabled={busy} onPress={() => go(resume)} style={{ flex: 1 }} /><Btn label="Save run" disabled={busy} onPress={end} style={{ flex: 1 }} /></View><Btn kind="text" label="Throw away" onPress={() => setToss(true)} /></>}
      </View>
    </View>
  </View>;
}

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setVoice, voiceOn } from '../../lib/cue';
import { pace, useDist } from '../../lib/dist';
import { gpsTrouble, warmUp, type GpsProblem } from '../../lib/gps';
import { begin, discard, finish, getLive, nowOf, pathOf, pause, resume, useLive, useLiveState } from '../../lib/live';
import { fmtTime } from '../../lib/log';
import { canSave } from '../../lib/mapFiles';
import { along, headingOf, wayBack } from '../../lib/path';
import { clock, LOOSE, metres, stopped, type Fix } from '../../lib/route';
import { lastPlace, nameOf } from '../../lib/routes';
import { Btn, Icon, IconBtn, NotSaved, T } from '../../ui/kit';
import { useMapAhead } from '../../ui/mapPref';
import { LiveMap, MapBtn } from '../../ui/RunMap';
import { useTheme } from '../../ui/theme';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';

const WHY: Record<GpsProblem, string> = { denied: 'Halfset is not allowed to use your location, so it cannot measure the run.', rough: 'Halfset only gets your rough location. A run needs the precise one.', off: 'Location is turned off on this phone.', failed: 'GPS did not start. Try again outside.' };
const LOST: Record<GpsProblem, string> = { denied: 'Halfset may no longer use your location, so the run is not being measured.', rough: 'Halfset only gets your rough location now, so the run is not being measured.', off: 'Location was turned off, so the run is not being measured.', failed: 'GPS stopped. Tap Pause, then Resume to start it again.' };
/** What the panel covers before it has been measured. */
const PANEL = 316;
const settings = () => { Linking.openSettings().catch(() => {}); };

/** Distance, time and pace. Redrawn every second, so the map beside it does not have to be. */
function Numbers({ lost }: { lost: boolean }) {
  const live = useLive(), { mi, u, out } = useDist(), now = useNow(1000, !!live && !live.paused); if (!live) return null;
  const sum = nowOf(live, mi), on = !live.paused, sec = clock(sum, live.tail, live.start, now, live.paused), wait = on && !live.n;
  const big = (v: string, l: string) => <View accessible accessibilityLabel={`${v} ${l}`} style={{ flex: v.length > 5 ? 1.35 : 1, alignItems: 'center' }}><T k="big" lines={1} style={{ fontSize: v.length > 5 ? 34 : 40, lineHeight: 44 }}>{v}</T><T k="mute">{l}</T></View>;
  return <View style={{ gap: 10 }}>
    <View style={{ alignItems: 'center' }}><T k="big" style={{ fontSize: 76, lineHeight: 78 }}>{out(sum.km).toFixed(2)}</T><T k="mute">{!on ? `${u}, paused` : lost ? `${u}, not measuring` : wait ? 'Looking for GPS. Stand outside, away from tall buildings.' : live.weak ? `${u}, GPS is weak here` : stopped(live.tail, live.start, now) ? `${u}, clock waits while you stand still` : u}</T></View>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>{big(fmtTime(sec), 'time')}{big(pace(sum.now), `now, per ${u}`)}{big(pace(sum.km > 0.05 ? sum.sec / out(sum.km) : null), `avg, per ${u}`)}</View>
  </View>;
}
/** How a followed route is going: ahead or behind, what is left, and which way to turn when it is lost. */
function Following() {
  const live = useLive(), ahead = useMapAhead(), { u, out } = useDist(), t = useTheme(), path = pathOf(live?.vs ?? null), p = live?.tail.at(-1); if (!live || !path || !p) return null;
  const f = live.on, total = path.m.at(-1)!, far = (m: number) => (m < 950 && u === 'km' ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${out(m / 1000).toFixed(m < 9500 ? 2 : 1)} ${u}`), lost = !f?.met || f.away, on = lost ? along(path, p, f?.at ?? 0, f ? live.km.m - f.m : 0, !!f?.met) : null, way = ahead ? headingOf(live.tail) ?? 0 : 0;
  const gap = f?.gap ?? null, late = gap !== null && gap < 0;
  return <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: lost ? t.hot : t.card }}>
    {on ? <><View style={{ transform: [{ rotate: `${wayBack(path, p, on) - way}deg` }] }}><Icon name="arrow-up" color={t.onInk} /></View><View style={{ flex: 1 }}><T k="med" c={t.onInk} live>{f?.met ? 'Off the route' : 'Not on the route yet'}</T><T k="mute" c={t.onInk}>{`${far(on.off)} that way`}</T></View></>
      : <><View style={{ flex: 1 }}><T k="num">{far(Math.max(0, total - f!.at))}</T><T k="mute">to go</T></View>{gap !== null && <View style={{ alignItems: 'flex-end' }}><T k="num" c={late ? t.hot : t.ink}>{fmtTime(Math.abs(gap))}</T><T k="mute">{Math.abs(gap) < 1 ? 'level with last time' : late ? 'behind last time' : 'ahead of last time'}</T></View>}</>}
  </View>;
}
const ready = (here: Fix | null, looking: boolean) => (!looking ? null : !here || here.acc === null ? 'Looking for GPS' : here.acc > LOOSE ? `GPS is still rough, within ${Math.round(here.acc)} m` : `GPS is ready, within ${Math.max(1, Math.round(here.acc))} m`);

export default function RunLive() {
  const state = useLiveState(), on = state === 'on', idle = state === 'none', ask = useLocalSearchParams<{ vs?: string }>().vs, t = useTheme(), i = useSafeAreaInsets(), { width, height } = useWindowDimensions(), side = width > height && width >= 640, { u, out } = useDist();
  const [bad, setBad] = useState<GpsProblem | null>(null), [busy, setBusy] = useState(false), [toss, setToss] = useState(false), [msg, setMsg] = useState(''), [lost, setLost] = useState<GpsProblem | null>(null), [voice, setV] = useState(voiceOn), [panel, setPanel] = useState(PANEL + i.bottom), [last] = useState(lastPlace);
  const [here, setHere] = useState<Fix | null>(null), [looking, setLooking] = useState(false), [skip, setSkip] = useState<string | null>(null), vs = !idle ? getLive()?.vs ?? null : ask && ask !== skip && pathOf(ask) ? ask : null, path = pathOf(vs);
  useEffect(() => { if (!on) return; let here = true; const look = () => { gpsTrouble().then(x => { if (here) setLost(x); }); }, id = setInterval(look, 5000); return () => { here = false; clearInterval(id); setLost(null); }; }, [on]);
  // Wakes GPS up while someone ties their shoes, so the first metres count.
  useEffect(() => { if (!idle) return; let off = false, stop: (() => void) | null = null; warmUp(x => { if (!off) setHere(h => (h && Math.abs((h.acc ?? 99) - (x.acc ?? 99)) < 2 && metres(h, x) < 4 ? h : x)); }).then(f => { if (off) f?.(); else { stop = f; setLooking(!!f); } }); return () => { off = true; stop?.(); }; }, [idle]);
  const go = async (f: () => Promise<GpsProblem | null>) => { if (busy) return; setBusy(true); setMsg(''); setBad(await f()); setBusy(false); };
  const end = async () => { if (busy) return; setBusy(true); const short = (getLive()?.km.m ?? 0) < 20, id = await finish(); setBusy(false); if (id) router.replace(`/run/${id}`); else setMsg(short ? 'This run is too short to save.' : 'This run could not be saved. Free some space and try again.'); };
  const lap = PANEL + i.bottom - 18, wait = ready(here, looking && idle);
  return <View style={{ flex: 1, backgroundColor: t.bg, flexDirection: side ? 'row' : 'column' }}>
    <View style={side ? { flex: 1 } : { height: height - lap }}>
      <LiveMap key={side ? 'side' : 'top'} height={side ? height : height - lap} top={i.top + 56} bottom={side ? 0 : Math.max(18, panel - lap)} here={idle ? here : null} vs={vs} last={last} />
      <View style={{ position: 'absolute', left: 10, top: i.top + 8 }}><MapBtn icon="chevron-down" label={idle ? 'Back' : 'Back to the app, keep recording'} onPress={() => (router.canGoBack() ? router.back() : router.replace('/cardio'))} /></View>
      <View style={{ position: 'absolute', right: 10, top: i.top + 8 }}><MapBtn icon={voice ? 'volume-high' : 'volume-mute'} label={voice ? 'Stop saying each split out loud' : 'Say each split out loud'} onPress={() => { setVoice(!voice); setV(!voice); }} /></View>
    </View>
    <View onLayout={e => setPanel(Math.round(e.nativeEvent.layout.height))} style={side ? { width: 360, padding: 20, paddingTop: 20 + i.top, justifyContent: 'center', gap: 16 } : { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: PANEL + i.bottom, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 + i.bottom, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: t.bg, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 560, gap: 14, ...(side ? {} : { flexGrow: 1, justifyContent: 'space-between' }) }}>
        <NotSaved />
        {idle ? <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}><Icon name={here?.acc && here.acc <= LOOSE ? 'locate' : 'locate-outline'} color={here?.acc && here.acc <= LOOSE ? t.ink : t.mute} /><View style={{ flex: 1 }}><T k="h2" live>{wait ?? 'Ready when you are'}</T><T k="mute">{wait?.startsWith('Looking') ? 'Stand outside, away from tall buildings.' : wait?.includes('rough') ? 'Wait a moment for a better line, or start anyway.' : 'Your route is drawn while you run.'}</T></View></View>
          {vs && path && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, backgroundColor: t.card, paddingLeft: 14, paddingRight: 4, paddingVertical: 4 }}><Icon name="git-compare-outline" /><View style={{ flex: 1 }}><T k="med" lines={1}>{nameOf(vs)}</T><T k="mute">{`${out(path.m.at(-1)! / 1000).toFixed(1)} ${u}${path.s.at(-1)! > 0 ? ` in ${fmtTime(path.s.at(-1)!)}. You race that time.` : ' to follow'}`}</T></View><IconBtn name="close" label="Do not follow this route" onPress={() => setSkip(vs)} /></View>}
        </View> : <View style={{ gap: 12 }}><Numbers lost={!!lost} /><Following /></View>}
        <View style={{ gap: 8 }}>
          {on && lost && !bad && <><T k="med" live>{LOST[lost]}</T>{lost !== 'failed' && Platform.OS !== 'web' && <Btn kind="line" label="Open phone settings" onPress={settings} />}</>}
          {bad && <><T k="med" live>{WHY[bad]}</T>{(bad === 'denied' || bad === 'rough') && Platform.OS !== 'web' && <Btn kind="line" label="Open phone settings" onPress={settings} />}</>}{!!msg && <T k="med" live>{msg}</T>}
          {idle ? <><Btn label="Start run" disabled={busy} onPress={() => go(() => begin(vs))} style={{ minHeight: 56 }} />
            <View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" icon="git-compare-outline" label="Follow a route" onPress={() => router.push('/routes')} style={{ flex: 1, paddingHorizontal: 8 }} />{canSave && <Btn kind="line" icon="download-outline" label="Offline maps" onPress={() => router.push('/maps')} style={{ flex: 1, paddingHorizontal: 8 }} />}</View>
            <T k="mute">{Platform.OS === 'web' ? 'Keep this page open and the screen on while you run.' : 'You can lock the phone. Your location is only used on this screen and while a run is recording.'}</T></>
            : on ? <Btn label="Pause" disabled={busy} onPress={() => { pause(); }} style={{ minHeight: 56 }} />
              : toss ? <><T k="med" live>Throw away this run? This cannot be undone.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" onPress={() => setToss(false)} style={{ flex: 1 }} /><Btn kind="danger" label="Throw it away" onPress={() => { setToss(false); discard(); }} style={{ flex: 1 }} /></View></>
                : <><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Resume" disabled={busy} onPress={() => go(resume)} style={{ flex: 1, minHeight: 56 }} /><Btn label="Save run" disabled={busy} onPress={end} style={{ flex: 1, minHeight: 56 }} /></View><Btn kind="text" label="Throw away" onPress={() => setToss(true)} /></>}
        </View>
      </View>
    </View>
  </View>;
}

import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type Ref } from 'react';
import { Pressable, View } from 'react-native';
import { useDist } from '../lib/dist';
import { guard } from '../lib/guard';
import { getLive, pathOf, useLive, watchLive, type Live } from '../lib/live';
import { fmtTime } from '../lib/log';
import { canSave, savedStyle } from '../lib/mapFiles';
import { BELOW, boldIn, buildings, HOST, inks, paceInks, styleText } from '../lib/mapStyle';
import { bearing, coords, cutOut, headingOf, marks, spotAt, turn, type Paced, type Spot, type Track } from '../lib/path';
import { boundsOf, thin, type Box, type Fix, type Pt } from '../lib/route';
import { Icon, T, type IconName } from './kit';
import { mapOn, setMap3d, setMapAhead, useMap3d, useMapAhead } from './mapPref';
import type { Eye, LayerSpec, Pad, StreetProps, StreetRef } from './mapTypes';
import { RouteShape } from './RouteShape';
import { Extra, Shape, Street } from './Street';
import { useTheme } from './theme';

const safe = guard('halfset:map'), TILT = 55, pad = (n: number): Pad => ({ top: n, right: n, bottom: n, left: n });
type Place = { lat: number; lon: number };
const line = (c: [number, number][][], p?: number): GeoJSON.Feature => ({ type: 'Feature', properties: { p }, geometry: { type: 'MultiLineString', coordinates: c } }), dot = (p: Place, properties: object = {}): GeoJSON.Feature => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }), many = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });
/** Thicker the closer someone looks. */
const wide = (far: number, near: number) => ['interpolate', ['linear'], ['zoom'], 10, far, 16, near], ROUND = { 'line-cap': 'round', 'line-join': 'round' };
/** A little room around a route, so a very short one is not looked at from a metre away. */
const room = (b: Box): Box => { const m = 0.0006; return [b[0] - m, b[1] - m, b[2] + m, b[3] + m]; };

let seen = 0;
/** Whether streets can be loaded right now. Asked again every half minute while they cannot. */
function useStreets(on: boolean): boolean {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    if (!on || Date.now() - seen < 300000) return; let here = true, id: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => { const c = new AbortController(), h = setTimeout(() => c.abort(), 9000); let good = false; try { good = (await fetch(`${HOST}/planet`, { signal: c.signal })).ok; } catch {} clearTimeout(h); if (good) seen = Date.now(); if (!here) return; setOk(good); if (!good) id = setTimeout(ask, 30000); };
    ask(); return () => { here = false; clearTimeout(id); };
  }, [on]);
  return !on || ok;
}
/** A round button that floats on a map. */
export function MapBtn({ label, icon, text, on, onPress }: { label: string; icon?: IconName; text?: string; on?: boolean; onPress: () => void }) {
  const t = useTheme(), c = on ? t.onInk : t.ink;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={on} onPress={onPress} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : t.card, borderWidth: 1, borderColor: on ? t.ink : t.edge, opacity: pressed ? 0.7 : 1 })}>{icon ? <Icon name={icon} color={c} /> : <T k="med" c={c}>{text}</T>}</Pressable>;
}
const Deep = () => { const deep = useMap3d(); return <MapBtn label="3D buildings" text="3D" on={deep} onPress={() => setMap3d(!deep)} />; };

/** What every map in the app shares: the saved streets when this place is saved, tall buildings, a word when there is no connection, and a plain line when this device cannot or should not draw a map. */
function Ground({ height, corners, plain, start, hands, tilt, calm, credit, cam, onHand, onRest, children, over }: { height: number; /** A saved map is used when it holds all of these. */ corners: Place[]; plain: ReactNode; start: Eye; hands?: boolean; tilt?: boolean; calm?: boolean; credit?: number; cam: Ref<StreetRef>; onHand?: () => void; onRest?: StreetProps['onRest']; children: (bold: string) => ReactNode; over?: ReactNode }) {
  const t = useTheme(), deep = useMap3d(), [off, setOff] = useState(() => { if (!mapOn() || safe.crashed()) return true; safe.mark(true); return false; });
  // Taken off when leaving, so closing the app on this screen is not mistaken for a crash.
  useEffect(() => { const i = setTimeout(() => safe.mark(false), 4000); return () => { clearTimeout(i); safe.mark(false); }; }, []);
  const saved = savedStyle(corners, t.dark), look = saved ?? styleText(t.dark), there = useStreets(!saved && !off);
  if (off) return <View style={{ height, backgroundColor: t.card }}>{plain}</View>;
  return <View style={{ height, overflow: 'hidden', backgroundColor: inks(t.dark).land }}>
    <Street ref={cam} look={look} start={start} hands={hands} tilt={tilt} calm={calm} credit={credit} onHand={onHand} onRest={onRest} onReady={() => safe.mark(false)} onBroken={() => setOff(true)}>{deep && <Extra layer={buildings(t.dark)} />}{children(boldIn(look))}</Street>
    {!there && <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 72, bottom: (credit ?? 8) + 34, alignItems: 'flex-start' }}><Pressable disabled={!canSave} accessibilityRole={canSave ? 'button' : undefined} onPress={() => router.push('/maps')} style={{ backgroundColor: t.card, borderRadius: 10, borderWidth: 1, borderColor: t.edge, paddingHorizontal: 12, paddingVertical: 8 }}><T k="mute" c={t.ink}>{canSave ? 'No connection. Save this area to always have its streets.' : 'No connection, so streets are missing.'}</T></Pressable></View>}
    {over}
  </View>;
}

/** Someone's place in the middle of the map, drawn over it, so it glides instead of jumping from reading to reading. */
function Me({ y, turnBy }: { y: number; turnBy: number | null }) {
  const t = useTheme();
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: y - 24, height: 48, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${turnBy ?? 0}deg` }] }}>
    {turnBy !== null && <View style={{ position: 'absolute', top: 1, width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 12, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: t.hot }} />}
    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: t.hot, borderWidth: 4, borderColor: t.card, boxShadow: '0 1px 5px rgba(0,0,0,0.35)' }} /></View></View>;
}
const spotLayers = (c: { hot: string; card: string }): LayerSpec[] => [{ id: 'me-dot', type: 'circle', paint: { 'circle-radius': 8, 'circle-color': c.hot, 'circle-stroke-width': 4, 'circle-stroke-color': c.card } }];

/** A finished run. `pick` lights up one stretch, given in metres, and `at` marks a place on it. */
export function RunMap({ track, colours, height, free, still, pick, at }: { track: Track; colours: Paced | null; height: number; /** Full screen, moved by fingers. */ free?: boolean; /** Only a picture, without buttons. */ still?: boolean; pick?: [number, number] | null; at?: Spot | null }) {
  const t = useTheme(), { u, unitKm, out } = useDist(), deep = useMap3d(), cam = useRef<StreetRef>(null), [play, setPlay] = useState<Spot | null>(null), playing = !!play;
  const box = useMemo(() => room(boundsOf(track.pts)), [track]), edge = still ? 22 : 36, from = pick?.[0], to = pick?.[1], part = useMemo(() => (from === undefined ? null : cutOut(track, from, to!)), [track, from, to]);
  const all = useMemo(() => many(colours ? colours.parts.map(x => line([x.pts.map((p): [number, number] => [p.lon, p.lat])], x.p)) : [line(coords(track.pts), -1)]), [track, colours]);
  const ends = useMemo(() => many([dot(track.pts.at(-1)!, { end: 1 }), dot(track.pts[0], { end: 0 })]), [track]), signs = useMemo(() => { const m = marks(track, unitKm), step = m.length > 24 ? 5 : m.length > 12 ? 2 : 1; return many(m.map(x => dot(x, { n: `${x.n}`, far: x.n % step === 0 }))); }, [track, unitKm]);
  // Looks at the picked stretch, or at the whole run again.
  useEffect(() => { if (!playing) cam.current?.look({ bounds: part?.length ? room(boundsOf(part)) : box, bearing: 0, pitch: deep && !still ? TILT : 0, pad: pad(edge), ms: 700 }); }, [part, box, deep, still, edge, playing]);
  // The fly-over: a shorter time for a shorter run, at the speeds that were really run.
  useEffect(() => {
    if (!playing) return; const total = track.s.at(-1) ?? 0, lasts = Math.max(18, Math.min(75, (track.m.at(-1) ?? 0) / 150)), rate = total / lasts, t0 = Date.now(), zoom = Math.max(14, Math.min(16.4, Math.log2((78271.517 * Math.cos((track.pts[0].lat * Math.PI) / 180) * 130) / Math.max(1, (track.m.at(-1) ?? 1) / lasts)))); let way = bearing(track.pts[0], spotAt(track, 250));
    const beat = () => { const s = (Date.now() - t0) / 1000; if (s >= lasts) { setPlay(null); return; } const next = spotAt(track, (s + 0.8) * rate, 's'), far = spotAt(track, next.m + 250); if (far.m - next.m > 40) way = turn(way, bearing(next, far), 0.22); cam.current?.look({ center: [next.lon, next.lat], zoom, bearing: way, pitch: 60, pad: pad(0), ms: 800, how: 'linear' }); setPlay(spotAt(track, s * rate, 's')); };
    beat(); const id = setInterval(beat, 400); return () => clearInterval(id);
  }, [playing, track]);
  const c = paceInks(t.dark), dim = part?.length ? 0.35 : 1;
  const layers = useMemo((): LayerSpec[] => [{ id: 'run-edge', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.card, 'line-width': wide(5, 10), 'line-opacity': dim } }, { id: 'run-line', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': ['match', ['get', 'p'], 0, c[0], 1, c[1], 2, c[2], 3, c[3], 4, c[4], t.hot], 'line-width': wide(3, 6), 'line-opacity': dim } }], [t.card, t.hot, dim, c]);
  const say = (x: Spot) => `${out(x.m / 1000).toFixed(2)} ${u}, ${fmtTime(x.s)}`;
  return <Ground cam={cam} height={height} hands={free} tilt={free} corners={[{ lat: box[1], lon: box[0] }, { lat: box[3], lon: box[2] }]} plain={<RouteShape pts={track.pts} height={height} pad={still ? 18 : 28} />} start={{ bounds: box, pitch: deep && !still ? TILT : 0, pad: pad(edge) }} credit={8}
    over={<>{play && <Me y={height / 2} turnBy={null} />}{!still && <View style={{ position: 'absolute', right: 10, bottom: 10, gap: 8 }}>{track.s.at(-1)! > 0 && <MapBtn label={play ? 'Stop the fly-over' : 'Fly over this run'} icon={play ? 'stop' : 'play'} on={playing} onPress={() => setPlay(play ? null : spotAt(track, 0))} />}<Deep /></View>}
      {play && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: free ? undefined : 12, bottom: free ? 48 : undefined, alignItems: 'center' }}><View style={{ backgroundColor: t.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6 }}><T k="num">{say(play)}</T></View></View>}</>}>{bold => <>
    <Shape id="run" data={all} layers={layers} />
    {!!part?.length && <Shape id="pick" data={line(coords(part))} layers={[{ id: 'pick-edge', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.card, 'line-width': wide(8, 13) } }, { id: 'pick-line', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.ink, 'line-width': wide(5, 8) } }]} />}
    {!still && <Shape id="signs" data={signs} layers={[{ far: true }, { far: false }].flatMap(({ far }): LayerSpec[] => { const only = { filter: ['==', ['get', 'far'], far], ...(far ? {} : { minzoom: 13.4 }) }, k = far ? 'a' : 'b'; return [{ id: `sign-${k}`, type: 'circle', ...only, paint: { 'circle-radius': 9.5, 'circle-color': t.card, 'circle-stroke-width': 1.5, 'circle-stroke-color': t.ink } }, { id: `sign-n-${k}`, type: 'symbol', ...only, layout: { 'text-field': ['get', 'n'], 'text-font': [bold], 'text-size': 11, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': t.ink } }]; })} />}
    <Shape id="ends" data={ends} layers={[{ id: 'ends-dot', type: 'circle', paint: { 'circle-radius': ['match', ['get', 'end'], 1, 8, 5], 'circle-color': ['match', ['get', 'end'], 1, t.card, t.ink], 'circle-stroke-width': ['match', ['get', 'end'], 1, 4, 3], 'circle-stroke-color': ['match', ['get', 'end'], 1, t.hot, t.card] } }]} />
    {at && !play ? <Shape id="me" data={dot(at)} layers={spotLayers(t)} /> : null}
  </>}</Ground>;
}

/** The run so far. It draws itself with every reading, and the map around it does not have to. */
function LiveLine() {
  const live = useLive(), t = useTheme(), done = live?.done, tail = live?.tail;
  const old = useMemo(() => line(done?.length ? coords([...done.flatMap((d, i) => (i < done.length - 1 ? d.slice(0, -1) : d))], 2500) : []), [done]), now = useMemo(() => line(tail ? coords(tail) : []), [tail]), first = done?.[0]?.[0] ?? tail?.[0];
  const two = (id: string, under: string): LayerSpec[] => [{ id: `${id}-edge`, type: 'line', layout: ROUND, before: under, paint: { 'line-color': t.card, 'line-width': wide(6, 11) } }, { id: `${id}-line`, type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.hot, 'line-width': wide(3.5, 6.5) } }];
  return <><Shape id="old" data={old} layers={two('old', BELOW)} /><Shape id="now" data={now} layers={two('now', 'old-line')} />{first ? <Shape id="first" data={dot(first)} layers={[{ id: 'first-dot', type: 'circle', paint: { 'circle-radius': 5, 'circle-color': t.ink, 'circle-stroke-width': 3, 'circle-stroke-color': t.card } }]} /> : null}</>;
}
const whereOf = (l: Live | null, here: Fix | null): Place | null => l?.tail.at(-1) ?? here;
/** Keeps the camera on the runner. */
function Chase({ cam, on, here, zoom, pitch, ahead, y, height, bottom }: { cam: { readonly current: StreetRef | null }; on: boolean; here: Fix | null; zoom: number; pitch: number; ahead: boolean; y: number; height: number; bottom: number }) {
  const live = useLive(), p = whereOf(live, here), way = live ? headingOf(live.tail) : null, lat = p?.lat, lon = p?.lon, was = useRef(false), top = Math.max(0, 2 * y - (height - bottom));
  // The zoom goes along every time, because each new move cuts off the one before it.
  useEffect(() => { const fresh = on && !was.current; was.current = on; if (!on || lat === undefined || lon === undefined) return; cam.current?.look({ center: [lon, lat], zoom, bearing: ahead && way !== null ? way : 0, pitch, pad: { top, right: 0, bottom, left: 0 }, ms: fresh ? 600 : 950, how: fresh ? 'ease' : 'linear' }); }, [cam, on, lat, lon, way, zoom, pitch, ahead, top, bottom]);
  return on && p ? <Me y={y} turnBy={way === null ? null : ahead ? 0 : way} /> : null;
}
/** Where someone is, as part of the map, for when a finger has moved it. */
function Spotted({ here }: { here: Fix | null }) { const p = whereOf(useLive(), here), t = useTheme(); return p ? <Shape id="me" data={dot(p)} layers={spotLayers(t)} /> : null; }
function LiveShape({ height, path }: { height: number; path: Track | null }) { const live = useLive(), pts = useMemo((): Pt[] => (live?.n ? [...live.done.flatMap(d => thin(d, 5)), ...live.tail] : path?.pts ?? []), [live, path]); return <RouteShape pts={pts} height={height} pad={40} />; }
/** A new number every hundred metres or so, which is often enough to look for a saved map. */
const cell = () => { const p = getLive()?.tail.at(-1); return p ? `${p.lat.toFixed(3)},${p.lon.toFixed(3)}` : ''; };
interface LiveProps { height: number; top: number; bottom: number; here: Fix | null; /** The run or route to follow. */ vs: string | null; /** Where to look when nothing else is known. */ last: Place | null }
/** The map during a run, and just before it. `top` and `bottom` are covered by other things. It opens once there is a place to open it at. */
export function LiveMap(p: LiveProps) {
  const t = useTheme(), at = useSyncExternalStore(watchLive, cell, cell), path = useMemo(() => pathOf(p.vs), [p.vs]), spot = at ? { lat: Number(at.split(',')[0]), lon: Number(at.split(',')[1]) } : p.here ?? path?.pts[0] ?? p.last;
  return spot ? <Around {...p} going={!!at} path={path} spot={spot} /> : <View style={{ height: p.height, backgroundColor: t.card }} />;
}
function Around({ height, top, bottom, here, going, path, spot }: LiveProps & { going: boolean; path: Track | null; spot: Place }) {
  const t = useTheme(), deep = useMap3d(), ahead = useMapAhead(), cam = useRef<StreetRef>(null), [loose, setLoose] = useState(false), [zoom, setZoom] = useState(16.2), seenZoom = useRef(16.2);
  const guide = useMemo(() => (path ? line(coords(path.pts, 2500)) : null), [path]), whole = useMemo(() => (path ? room(boundsOf(path.pts)) : null), [path]);
  const all = !going && !!whole, on = !loose && !all, pitch = deep ? TILT : 0, y = top + (height - top - bottom) * (ahead ? 0.68 : 0.5);
  const [start] = useState((): Eye => (whole && !going ? { bounds: whole, pitch: 0, pad: { top: top + 50, right: 40, bottom: bottom + 30, left: 40 } } : { center: [spot.lon, spot.lat], zoom: 16, pitch, pad: { top, right: 0, bottom, left: 0 } }));
  // Another route was picked while the map was open.
  const drawn = useRef(whole); useEffect(() => { if (drawn.current === whole) return; drawn.current = whole; if (whole && !going) cam.current?.look({ bounds: whole, bearing: 0, pitch: 0, pad: { top: top + 50, right: 40, bottom: bottom + 30, left: 40 }, ms: 700 }); }, [whole, going, top, bottom]);
  return <Ground cam={cam} height={height} hands tilt calm credit={bottom + 8} corners={whole && !going ? [{ lat: whole[1], lon: whole[0] }, { lat: whole[3], lon: whole[2] }] : [spot]} plain={<LiveShape height={height} path={path} />} start={start} onHand={() => setLoose(true)} onRest={loose ? p => { seenZoom.current = p.zoom; } : undefined}
    over={<><Chase cam={cam} on={on} here={here} zoom={zoom} pitch={pitch} ahead={ahead} y={y} height={height} bottom={bottom} />
      <View style={{ position: 'absolute', right: 10, bottom: bottom + 10, gap: 8 }}><Deep />{(going || !!here) && <MapBtn label={!on ? 'Back to me' : ahead ? 'Keep north up' : 'Turn the map with me'} icon={!on ? 'locate' : ahead ? 'navigate' : 'compass-outline'} on={on && ahead} onPress={() => (on ? setMapAhead(!ahead) : all ? cam.current?.look({ center: [here!.lon, here!.lat], zoom: 16, ms: 700 })   /* Comes back at the zoom someone chose, unless that was a look from far away. */ : (setZoom(Math.max(14.5, Math.min(18, seenZoom.current))), setLoose(false)))} />}</View></>}>{() => <>
    {guide && <Shape id="guide" data={guide} layers={[{ id: 'guide-edge', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.card, 'line-width': wide(5, 10), 'line-opacity': 0.8 } }, { id: 'guide-line', type: 'line', layout: ROUND, before: BELOW, paint: { 'line-color': t.ink, 'line-width': wide(2.5, 4.5), 'line-dasharray': [0.1, 2] } }]} />}
    <LiveLine />{!on && <Spotted here={here} />}
  </>}</Ground>;
}

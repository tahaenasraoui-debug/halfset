import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { guard } from '../lib/guard';
import { savedStyle } from '../lib/mapFiles';
import { boundsOf, lines, thin, type Pt } from '../lib/route';
import { T } from './kit';
import { map3d, mapOn, setMap3d } from './mapPref';
import { RouteShape } from './RouteShape';
import { useTheme } from './theme';

const safe = guard('halfset:map');
export const LIVE = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`;
/** Buildings with their real height, where OpenStreetMap knows it. */
export const Buildings = ({ dark }: { dark: boolean }) => <Layer id="tall" type="fill-extrusion" source="openmaptiles" source-layer="building" minzoom={13.5} filter={['!=', ['get', 'hide_3d'], true]} style={{ fillExtrusionColor: dark ? '#2C3639' : '#D5DAD8', fillExtrusionHeight: ['coalesce', ['get', 'render_height'], 5], fillExtrusionBase: ['coalesce', ['get', 'render_min_height'], 0], fillExtrusionOpacity: 0.85 }} />;
/** The route on a street map: a saved one when the route is inside it, the live one otherwise. `follow` keeps the runner in the middle, `free` lets fingers move the map. */
export function RunMap({ pts, height, follow, free }: { pts: Pt[]; height: number; follow?: boolean; free?: boolean }) {
  const t = useTheme(), [plain] = useState(() => { if (!mapOn() || safe.crashed()) return true; safe.mark(true); return false; }), [bad, setBad] = useState(false), [deep, setDeep] = useState(map3d), last = pts.at(-1), hands = !!follow || !!free;
  // Taken off when leaving, so closing the app on this screen is not mistaken for a crash.
  useEffect(() => { const i = setTimeout(() => safe.mark(false), 4000); return () => { clearTimeout(i); safe.mark(false); }; }, []);
  const line = useMemo((): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines(pts).map(l => thin(l, 1500).map(p => [p.lon, p.lat])).filter(l => l.length > 1) } }), [pts]);
  const dots = useMemo((): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: (pts.length ? [pts[0], pts.at(-1)!] : []).map((p, i) => ({ type: 'Feature', properties: { end: i }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) }), [pts]);
  // While recording, looked up again every 200 m or so and not on every step, because a new style redraws the whole map.
  const box = pts.length ? boundsOf(pts) : null, spot = follow && last ? `${last.lat.toFixed(3)},${last.lon.toFixed(3)}` : box?.join() ?? '';
  const style = useMemo(() => { const v = spot.split(',').map(Number); return spot ? savedStyle(follow ? [{ lat: v[0], lon: v[1] }] : [{ lat: v[1], lon: v[0] }, { lat: v[3], lon: v[2] }], t.dark) : null; }, [spot, follow, t.dark]), key = JSON.stringify(style?.['sources' as never] ?? 'live');
  const look = useMemo(() => style ?? LIVE(t.dark), [key, t.dark]); // eslint-disable-line react-hooks/exhaustive-deps
  if (plain || !last || !box) return <View style={{ height, backgroundColor: t.card }}><RouteShape pts={pts} height={height} pad={28} /></View>;
  const [x0, y0, x1, y1] = box, m = 0.0006, pitch = deep ? 55 : 0;
  return <View style={{ height, backgroundColor: t.card }}>
    <Map style={{ flex: 1 }} mapStyle={look as string} androidView="texture" logo={false} attribution compass={false} touchPitch={!!free} touchRotate={!!free} dragPan={hands} touchZoom={hands} doubleTapZoom={hands} onDidFailLoadingMap={() => setBad(true)} onDidFinishLoadingMap={() => { setBad(false); safe.mark(false); }}>
      {follow ? <Camera initialViewState={{ center: [last.lon, last.lat], zoom: 15.5, pitch }} center={[last.lon, last.lat]} zoom={15.5} pitch={pitch} duration={900} easing="linear" /> : <Camera key={deep ? 'deep' : 'flat'} initialViewState={{ bounds: [x0 - m, y0 - m, x1 + m, y1 + m], pitch, padding: { top: 32, bottom: 32, left: 32, right: 32 } }} />}
      {deep ? <Buildings dark={t.dark} /> : null}
      <GeoJSONSource id="run" data={line}><Layer id="run-edge" type="line" style={{ lineColor: t.card, lineWidth: 8, lineCap: 'round', lineJoin: 'round' }} /><Layer id="run-line" type="line" style={{ lineColor: t.hot, lineWidth: 4.5, lineCap: 'round', lineJoin: 'round' }} /></GeoJSONSource>
      <GeoJSONSource id="ends" data={dots}><Layer id="ends-dot" type="circle" style={{ circleRadius: 6, circleColor: t.card, circleStrokeWidth: 3.5, circleStrokeColor: ['case', ['==', ['get', 'end'], 1], t.hot, t.ink] }} /></GeoJSONSource>
    </Map>
    {bad ? <View style={{ position: 'absolute', inset: 0, backgroundColor: t.card }}><RouteShape pts={pts} height={height} pad={28} /><View style={{ position: 'absolute', left: 12, bottom: 8, right: 12 }}><T k="mute">No connection. Save a map of this area to have streets here offline.</T></View></View>
      : <Pressable accessibilityRole="switch" accessibilityState={{ checked: deep }} accessibilityLabel="3D buildings" onPress={() => { setMap3d(!deep); setDeep(!deep); }} style={{ position: 'absolute', right: 10, bottom: 10, minWidth: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: deep ? t.ink : t.card, borderWidth: 1, borderColor: t.edge }}><T k="med" c={deep ? t.onInk : t.ink}>3D</T></Pressable>}
  </View>;
}

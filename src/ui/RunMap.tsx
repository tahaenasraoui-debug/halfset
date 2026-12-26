import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { guard } from '../lib/guard';
import { boundsOf, lines, thin, type Pt } from '../lib/route';
import { T } from './kit';
import { mapOn } from './mapPref';
import { RouteShape } from './RouteShape';
import { useTheme } from './theme';

const safe = guard('halfset:map'), STYLE = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`;
/** The route on a street map. `follow` keeps the runner in the middle. Without a connection the route is still drawn, just without streets. */
export function RunMap({ pts, height, follow }: { pts: Pt[]; height: number; follow?: boolean }) {
  const t = useTheme(), [plain] = useState(() => { if (!mapOn() || safe.crashed()) return true; safe.mark(true); return false; }), [bad, setBad] = useState(false), last = pts.at(-1);
  // Taken off when leaving, so closing the app on this screen is not mistaken for a crash.
  useEffect(() => { const i = setTimeout(() => safe.mark(false), 4000); return () => { clearTimeout(i); safe.mark(false); }; }, []);
  const line = useMemo((): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines(pts).map(l => thin(l, 1500).map(p => [p.lon, p.lat])).filter(l => l.length > 1) } }), [pts]);
  const dots = useMemo((): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: (pts.length ? [pts[0], pts.at(-1)!] : []).map((p, i) => ({ type: 'Feature', properties: { end: i }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) }), [pts]);
  if (plain || !last) return <View style={{ height, backgroundColor: t.card }}><RouteShape pts={pts} height={height} pad={28} /></View>;
  const [x0, y0, x1, y1] = boundsOf(pts), m = 0.0006;
  return <View style={{ height, backgroundColor: t.card }}>
    <Map style={{ flex: 1 }} mapStyle={STYLE(t.dark)} androidView="texture" logo={false} attribution compass={false} touchPitch={false} touchRotate={false} dragPan={!!follow} touchZoom={!!follow} doubleTapZoom={!!follow} onDidFailLoadingMap={() => setBad(true)} onDidFinishLoadingMap={() => { setBad(false); safe.mark(false); }}>
      {follow ? <Camera initialViewState={{ center: [last.lon, last.lat], zoom: 15.5 }} center={[last.lon, last.lat]} zoom={15.5} duration={900} easing="linear" /> : <Camera initialViewState={{ bounds: [x0 - m, y0 - m, x1 + m, y1 + m], padding: { top: 28, bottom: 28, left: 28, right: 28 } }} />}
      <GeoJSONSource id="run" data={line}><Layer id="run-edge" type="line" style={{ lineColor: t.card, lineWidth: 8, lineCap: 'round', lineJoin: 'round' }} /><Layer id="run-line" type="line" style={{ lineColor: t.hot, lineWidth: 4.5, lineCap: 'round', lineJoin: 'round' }} /></GeoJSONSource>
      <GeoJSONSource id="ends" data={dots}><Layer id="ends-dot" type="circle" style={{ circleRadius: 6, circleColor: t.card, circleStrokeWidth: 3.5, circleStrokeColor: ['case', ['==', ['get', 'end'], 1], t.hot, t.ink] }} /></GeoJSONSource>
    </Map>
    {bad && <View style={{ position: 'absolute', inset: 0, backgroundColor: t.card }}><RouteShape pts={pts} height={height} pad={28} /><View style={{ position: 'absolute', left: 12, bottom: 8 }}><T k="mute">No connection for the street map</T></View></View>}
  </View>;
}

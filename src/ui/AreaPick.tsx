import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { BELOW, HOST, inks, styleText } from '../lib/mapStyle';
import { boxOf, zoomFor, type Area } from '../lib/offmap';
import { T } from './kit';
import type { StreetRef } from './mapTypes';
import { Shape, Street } from './Street';
import { useTheme } from './theme';

export interface Look { lat: number; lon: number; km: number }
/** The map moves and zooms under a fixed square. What is in the square gets saved. */
export function AreaPick({ start, areas, height, onLook, limits }: { /** Where to look. A new one moves the map there. */ start: Look; areas: Area[]; height: number; onLook: (p: Look) => void; limits: [number, number] }) {
  const t = useTheme(), cam = useRef<StreetRef>(null), [w, setW] = useState(0), [off, setOff] = useState(false), side = Math.min(w, height) * 0.8, was = useRef(start), shade = `${t.dark ? '#0F1314' : '#14191B'}66`;
  useEffect(() => { if (was.current === start || !side) return; was.current = start; cam.current?.look({ center: [start.lon, start.lat], zoom: zoomFor(start.lat, start.km, side), ms: 600 }); }, [start, side]);
  useEffect(() => { let on = true; fetch(`${HOST}/planet`).then(r => { if (on) setOff(!r.ok); }, () => { if (on) setOff(true); }); return () => { on = false; }; }, []);
  const have = useMemo((): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: areas.filter(a => a.done).map(a => { const b = boxOf(a); return { type: 'Feature', properties: { n: a.name }, geometry: { type: 'Polygon', coordinates: [[[b.w, b.s], [b.e, b.s], [b.e, b.n], [b.w, b.n], [b.w, b.s]]] } }; }) }), [areas]);
  const edge = (style: object) => <View pointerEvents="none" style={[{ position: 'absolute', backgroundColor: shade }, style]} />, gap = (height - side) / 2, rim = (w - side) / 2;
  return <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: 12, overflow: 'hidden', backgroundColor: inks(t.dark).land }}>
    {w > 0 && !off && <Street ref={cam} look={styleText(t.dark)} hands start={{ center: [start.lon, start.lat], zoom: zoomFor(start.lat, start.km, side) }} onBroken={() => setOff(true)} onRest={p => onLook({ lat: p.lat, lon: p.lon, km: Math.max(limits[0], Math.min(limits[1], start.km * 2 ** (zoomFor(p.lat, start.km, side) - p.zoom))) })}>
      <Shape id="have" data={have} layers={[{ id: 'have-fill', type: 'fill', before: BELOW, paint: { 'fill-color': t.ink, 'fill-opacity': 0.12 } }, { id: 'have-line', type: 'line', before: BELOW, paint: { 'line-color': t.ink, 'line-width': 2, 'line-dasharray': [2, 2] } }]} />
    </Street>}
    {w > 0 && !off && <>{edge({ left: 0, right: 0, top: 0, height: gap })}{edge({ left: 0, right: 0, bottom: 0, height: gap })}{edge({ left: 0, width: rim, top: gap, height: side })}{edge({ right: 0, width: rim, top: gap, height: side })}<View pointerEvents="none" style={{ position: 'absolute', left: rim, top: gap, width: side, height: side, borderWidth: 3, borderColor: t.hot, borderRadius: 6 }} /></>}
    {off && <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: t.card, padding: 20 }}><T k="med">Connect to the internet to pick an area.</T></View>}
  </View>;
}

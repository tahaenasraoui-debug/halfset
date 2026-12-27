import { Camera, Map } from '@maplibre/maplibre-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { zoomFor } from '../lib/offmap';
import { T } from './kit';
import { LIVE } from './RunMap';
import { useTheme } from './theme';
/** The map moves under a fixed square. What is in the square gets saved. */
export function AreaPick({ start, km, height, onMove }: { start: { lat: number; lon: number }; km: number; height: number; onMove: (p: { lat: number; lon: number }) => void }) {
  const t = useTheme(), [w, setW] = useState(0), [bad, setBad] = useState(false), side = Math.min(w, height) * 0.78;
  return <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: 12, overflow: 'hidden', backgroundColor: t.card }}>
    {w > 0 && <Map style={{ flex: 1 }} mapStyle={LIVE(t.dark)} androidView="texture" logo={false} attribution compass={false} touchPitch={false} touchRotate={false} touchZoom={false} doubleTapZoom={false} onDidFailLoadingMap={() => setBad(true)} onDidFinishLoadingMap={() => setBad(false)} onRegionDidChange={e => { const c = e.nativeEvent.center; onMove({ lon: c[0], lat: c[1] }); }}><Camera key={`${start.lat},${start.lon}`} initialViewState={{ center: [start.lon, start.lat], zoom: zoomFor(start.lat, km, side) }} zoom={zoomFor(start.lat, km, side)} duration={300} /></Map>}
    <View pointerEvents="none" style={{ position: 'absolute', left: (w - side) / 2, top: (height - side) / 2, width: side, height: side, borderWidth: 3, borderColor: t.hot, borderRadius: 6 }} />
    {bad && <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: t.card, padding: 20 }}><T k="med">Connect to the internet to pick an area.</T></View>}
  </View>;
}

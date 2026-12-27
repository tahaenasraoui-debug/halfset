import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type CameraStop, type InitialViewState, type LayerProps } from '@maplibre/maplibre-react-native';
import { useImperativeHandle, useRef } from 'react';
import { Platform, View } from 'react-native';
import { BELOW_TALL } from '../lib/mapStyle';
import type { Eye, ShapeProps, StreetProps } from './mapTypes';

const stop = ({ center, bounds, zoom, bearing, pitch, pad, ms, how }: Eye) => ({ ...(center ? { center } : bounds ? { bounds } : {}), ...(zoom !== undefined && !bounds ? { zoom } : {}), ...(bearing !== undefined ? { bearing } : {}), ...(pitch !== undefined ? { pitch } : {}), ...(pad ? { padding: pad } : {}), ...(ms ? { duration: ms, easing: how ?? 'ease' } : {}) });
/** The map on a phone. Nothing in here changes during a run: the camera is told directly, and what moves lives in the children, which draw themselves. */
export function Street({ look, start, hands = false, tilt = false, calm, credit = 8, onReady, onHand, onRest, children, ref }: StreetProps) {
  const cam = useRef<CameraRef>(null), down = useRef<{ x: number; y: number } | null>(null);
  useImperativeHandle(ref, () => ({ look: e => { try { cam.current?.setStop(stop(e) as CameraStop).catch(() => {}); } catch {} } }), []);
  // Android also calls its own camera moves a touch, so there only one that is not animated is a finger.
  return <View style={{ flex: 1 }} onTouchStart={hands ? e => { down.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; } : undefined} onTouchMove={hands && onHand ? e => { const a = down.current; if (a && Math.hypot(e.nativeEvent.pageX - a.x, e.nativeEvent.pageY - a.y) > 8) { down.current = null; onHand(); } } : undefined}>
    <Map style={{ flex: 1 }} mapStyle={look} androidView="texture" logo={false} compass={false} attribution attributionPosition={{ bottom: credit, left: 8 }} preferredFramesPerSecond={calm ? 30 : undefined} dragPan={hands} touchZoom={hands} doubleTapZoom={hands} doubleTapHoldZoom={hands} touchRotate={tilt} touchPitch={tilt}
      onDidFinishLoadingMap={onReady ? () => onReady() : undefined} onRegionWillChange={hands && onHand ? e => { const v = e.nativeEvent; if (v.userInteraction && (Platform.OS === 'ios' || !v.animated)) onHand(); } : undefined} onRegionDidChange={onRest ? e => { const { center: c, zoom } = e.nativeEvent; onRest({ lon: c[0], lat: c[1], zoom }); } : undefined}>
      <Camera ref={cam} initialViewState={stop({ ...start, ms: 0 }) as InitialViewState} />
      {children}
    </Map>
  </View>;
}
/** Something drawn on the map, such as a route. */
export const Shape = ({ id, data, layers }: ShapeProps) => <GeoJSONSource id={id} data={data as GeoJSON.FeatureCollection}>{layers.map(({ before, ...l }) => <Layer key={l.id} {...(l as LayerProps)} beforeId={before} />)}</GeoJSONSource>;
/** One more layer from the map's own data. */
export const Extra = ({ layer }: { layer: { id: string } }) => <Layer {...(layer as unknown as LayerProps)} beforeId={BELOW_TALL} />;

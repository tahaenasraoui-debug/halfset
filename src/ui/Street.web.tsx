import type * as React from 'react';
import { createContext, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import { BELOW_TALL } from '../lib/mapStyle';
import type { Eye, LayerSpec, ShapeProps, StreetProps } from './mapTypes';
import { F, useTheme } from './theme';

// The map library is loaded by the browser, only when a map is opened, so there are no types for it.
const BASE = process.env.EXPO_BASE_URL ?? '';
let lib: Promise<any> | null = null;
const load = () => (lib ??= new Promise<any>((ok, no) => {
  const w = window as any; if (w.halfsetMap) return ok(w.halfsetMap); const css = document.createElement('link'), js = document.createElement('script'), bad = () => { lib = null; js.remove(); css.remove(); no(new Error('no map')); };
  css.rel = 'stylesheet'; css.href = `${BASE}/map/maplibre-gl.css`; js.type = 'module'; js.src = `${BASE}/map/boot.mjs`; js.onerror = bad; window.addEventListener('halfset:map', () => ok(w.halfsetMap), { once: true }); document.head.append(css, js);
}));
const Here = createContext<any>(null);
const opts = ({ center, zoom, bearing, pitch, pad }: Eye) => ({ ...(center ? { center } : {}), ...(zoom !== undefined ? { zoom } : {}), ...(bearing !== undefined ? { bearing } : {}), ...(pitch !== undefined ? { pitch } : {}), ...(pad ? { padding: pad } : {}) });
/** The map in a browser. Another look, such as dark mode, starts it anew. */
export function Street(p: StreetProps) { return <One key={p.look} {...p} />; }
function One({ look, start, hands = false, tilt = false, credit = 8, onReady, onBroken, onHand, onRest, children, ref }: StreetProps) {
  const t = useTheme();
  const box = useRef<React.ComponentRef<typeof View>>(null), gl = useRef<any>(null), [map, setMap] = useState<any>(null), on = useRef({ onReady, onBroken, onHand, onRest }), first = useRef({ look, start, hands, tilt });
  useEffect(() => { on.current = { onReady, onBroken, onHand, onRest }; });
  useImperativeHandle(ref, () => ({ look: (e: Eye) => { const m = gl.current; if (!m) return; const { ms = 0, how = 'ease', bounds, pad } = e, o = { ...opts(e), duration: ms, essential: true, ...(how === 'linear' ? { easing: (x: number) => x } : {}) };
    if (bounds) { m.setPadding({ top: 0, right: 0, bottom: 0, left: 0 }); m.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], { ...o, padding: pad ?? 0, linear: how !== 'fly' }); } else if (!ms) m.jumpTo(o); else if (how === 'fly') m.flyTo(o); else m.easeTo(o); } }), []);
  useEffect(() => {
    let off = false, m: any = null, grow: ResizeObserver | null = null; const f = first.current, el = box.current as unknown as HTMLElement, say = (k: 'onReady' | 'onBroken' | 'onHand') => on.current[k]?.();
    load().then(gll => {
      if (off) return; const b = f.start.bounds;
      m = new gll.Map({ container: el, style: JSON.parse(f.look), ...opts(f.start), ...(b ? { bounds: [[b[0], b[1]], [b[2], b[3]]], fitBoundsOptions: { padding: f.start.pad ?? 0, pitch: f.start.pitch ?? 0 } } : {}), padding: undefined, interactive: f.hands, dragRotate: f.tilt, touchPitch: f.tilt, pitchWithRotate: f.tilt, maxPitch: 65, attributionControl: false, fadeDuration: 150 });
      gl.current = m; if (!b && f.start.pad) m.jumpTo({ padding: f.start.pad }); m.addControl(new gll.AttributionControl({ compact: true }), 'bottom-left'); if (f.hands && !f.tilt) m.touchZoomRotate?.disableRotation();
      // Who made the map stays behind the round button on a small map, as OpenStreetMap allows, and is written out for the first seconds on a large one.
      const small = el.clientWidth < 500, credits = () => { const c = el.querySelector('.maplibregl-ctrl-attrib'); c?.classList.remove('maplibregl-compact-show'); c?.removeAttribute('open'); }, hush = () => { if (small) credits(); };
      if (!small) setTimeout(credits, 5000); m.on('sourcedata', hush);
      m.once('style.load', () => { if (!off) { hush(); setMap(m); } }); m.once('load', () => { if (!off) { hush(); m.off('sourcedata', hush); say('onReady'); } }); m.on('movestart', (e: any) => { if (e.originalEvent) say('onHand'); }); m.on('moveend', () => { const c = m.getCenter(); on.current.onRest?.({ lat: c.lat, lon: c.lng, zoom: m.getZoom() }); }); m.on('error', () => {});
      grow = new ResizeObserver(() => m.resize()); grow.observe(el);
    }).catch(() => { if (!off) say('onBroken'); });
    return () => { off = true; grow?.disconnect(); gl.current = null; try { m?.remove(); } catch {} };
  }, []);
  return <View style={{ flex: 1 }}><style>{`.maplibregl-map{font:12px/20px ${F.body},sans-serif}.maplibregl-ctrl-bottom-left{bottom:${credit - 8}px;max-width:calc(100% - 72px)}.maplibregl-ctrl-attrib.maplibregl-compact{background-color:${t.card};color:${t.mute}}.maplibregl-ctrl-attrib a,.maplibregl-ctrl-attrib a:hover{color:${t.mute}}.maplibregl-ctrl-attrib.maplibregl-compact .maplibregl-ctrl-attrib-button{background-color:transparent;filter:invert(${t.dark ? 0.75 : 0.35})}`}</style><View ref={box} style={{ flex: 1 }} aria-label="Map" /><Here.Provider value={map}>{children}</Here.Provider></View>;
}
const EMPTY = { type: 'FeatureCollection', features: [] };
/** Something drawn on the map, such as a route. */
export function Shape({ id, data, layers }: ShapeProps) {
  const map = useContext(Here), key = JSON.stringify(layers);
  useEffect(() => { if (!map) return; const ls = JSON.parse(key) as LayerSpec[]; try { map.addSource(id, { type: 'geojson', data: EMPTY }); for (const { before, ...l } of ls) map.addLayer({ ...l, source: id }, before && map.getLayer(before) ? before : undefined); } catch {}
    return () => { try { for (const l of ls) if (map.getLayer(l.id)) map.removeLayer(l.id); map.removeSource(id); } catch {} }; }, [map, id, key]);
  useEffect(() => { try { map?.getSource(id)?.setData(data); } catch {} }, [map, id, key, data]);
  return null;
}
/** One more layer from the map's own data. */
export function Extra({ layer }: { layer: { id: string } }) { const map = useContext(Here), key = JSON.stringify(layer); useEffect(() => { if (!map) return; const l = JSON.parse(key); try { map.addLayer(l, BELOW_TALL); } catch {} return () => { try { map.removeLayer(l.id); } catch {} }; }, [map, key]); return null; }

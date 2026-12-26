import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import { MUSCLES, type Muscle } from '../data/muscles';
import { parseGlb, BodyScene } from './bodyScene';
import { Btn, Chip, T } from './kit';
import { BodyPair } from './Muscles';
import { Surface, loadModel } from './Surface';
import { useTheme } from './theme';

let model: Promise<ArrayBuffer> | null = null;
/** Set while the 3D view starts and cleared once it has drawn. Still there at the next launch means it took the app down, so that phone gets flat pictures. */
const TRY = 'halfset:3d', mark = (on: boolean) => { if (Platform.OS === 'web') return; try { if (on) localStorage.setItem(TRY, '1'); else localStorage.removeItem(TRY); } catch {} };
let crashed = false; try { crashed = Platform.OS !== 'web' && localStorage.getItem(TRY) === '1'; } catch {}
const BACK = new Set<Muscle>(['rdelt', 'lats', 'upback', 'lowtrap', 'uptrap', 'erectors', 'tri_long', 'tri_lat', 'hams', 'glute_max', 'glute_med', 'gastroc', 'soleus', 'cuff', 'fext']);
const DEEP = new Set<Muscle>(['cuff', 'upback', 'erectors', 'hipflex', 'rot', 'adductors']);
const KEY_TO: Record<string, Muscle> = Object.fromEntries(Object.entries(MUSCLES).flatMap(([m, v]) => v.keys.map(k => [k, m as Muscle])));
const NONE: Partial<Record<Muscle, number>> = {};

/** The 3D man. heat is 0..1 per muscle. Drag to turn, tap a muscle to pick it. */
export function Body({ heat = NONE, height = 380, onPick, xray }: { heat?: Partial<Record<Muscle, number>>; height?: number; onPick?: (m: Muscle) => void; xray?: boolean }) {
  const t = useTheme(), scene = useRef<BodyScene | null>(null), [state, setState] = useState<'load' | 'ok' | 'fail'>(() => { if (crashed) return 'fail'; mark(true); return 'load'; });
  const box = useRef({ w: 1, h: height }), start = useRef(0), pickRef = useRef(onPick);
  const top = Object.entries(heat) as [Muscle, number][];
  const back = top.reduce((s, [m, v]) => s + (BACK.has(m) ? v : -v), 0) > 0;
  const deep = xray ?? top.some(([m, v]) => v >= 1 && DEEP.has(m));
  const [side, setSide] = useState<'front' | 'back' | null>(null);
  const facing = side ?? (back ? 'back' : 'front');
  const keys = useMemo(() => { const o: Record<string, number> = {}; for (const [m, v] of Object.entries(heat)) if (v) MUSCLES[m as Muscle].keys.forEach(k => (o[k] = v)); return o; }, [heat]);
  const latest = useRef({ keys, t, deep, facing });
  useLayoutEffect(() => { pickRef.current = onPick; latest.current = { keys, t, deep, facing }; });
  const alive = useRef(true);
  useEffect(() => { if (state === 'load') mark(true); }, [state]);
  useEffect(() => { alive.current = true; return () => { mark(false); alive.current = false; scene.current?.free(); scene.current = null; }; }, []);
  useEffect(() => { scene.current?.paint(keys, t, deep); }, [keys, t, deep]);
  useEffect(() => { scene.current?.turn(facing === 'back' ? Math.PI : 0); }, [facing]);
  // The refs below are only read when a finger moves, never while drawing.
  /* eslint-disable react-hooks/refs, react-hooks/preserve-manual-memoization */
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => { start.current = scene.current?.target ?? 0; },
    onPanResponderMove: (_, g) => scene.current?.turn(start.current + g.dx * 0.011, true),
    onPanResponderRelease: (e, g) => { if (Math.abs(g.dx) + Math.abs(g.dy) > 8 || !pickRef.current) return; const k = scene.current?.pick(e.nativeEvent.locationX / box.current.w, e.nativeEvent.locationY / box.current.h); if (k && KEY_TO[k]) pickRef.current(KEY_TO[k]); },
  }), []);
  /* eslint-enable react-hooks/preserve-manual-memoization */
  return (
    <View>
      <View {...pan.panHandlers} accessible accessibilityRole="image" accessibilityLabel={`3D body. Highlighted: ${top.filter(([, v]) => v > 0).map(([m]) => MUSCLES[m].name).join(', ') || 'nothing'}`} onLayout={e => { box.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }} style={{ height, overflow: 'hidden' }}>
        {state !== 'fail' && <View pointerEvents="none" style={{ flex: 1 }}><Surface onFail={() => setState('fail')} onReady={(r, after, w, h) => {
          (model ??= loadModel()).then(b => { if (!alive.current) return; const s = new BodyScene(r, parseGlb(b), after); scene.current = s; const l = latest.current; s.paint(l.keys, l.t, l.deep); s.turn(l.facing === 'back' ? Math.PI : 0, true); s.size(w, h); setState('ok'); setTimeout(() => mark(false), 1500); }).catch(() => { model = null; mark(false); if (alive.current) setState('fail'); });
        }} /></View>}
        {state !== 'ok' && <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><BodyPair heat={heat} height={height - 20} /></View>}
      </View>
      {state === 'fail' ? <Btn kind="text" label="Try the 3D body again" onPress={() => { crashed = false; setState('load'); }} /> : <View style={{ position: 'absolute', right: 0, bottom: 0, gap: 6 }}><Chip label={facing === 'front' ? 'Show back' : 'Show front'} icon="sync" onPress={() => { const n = facing === 'front' ? 'back' : 'front'; setSide(n); scene.current?.turn(n === 'back' ? Math.PI : 0); }} /></View>}
    </View>
  );
}

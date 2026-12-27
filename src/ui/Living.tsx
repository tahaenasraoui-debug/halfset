import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, PanResponder, View } from 'react-native';
import { MUSCLES, type Muscle } from '../data/muscles';
import { guard } from '../lib/guard';
import { keepPace, LEVELS, paceNow, watch } from '../lib/pace';
import { Btn, T } from './kit';
import { LivingScene, type Focus, type Life } from './livingScene';
import { BodyPair } from './Muscles';
import { Surface } from './Surface';
import { loadParts } from './bodyParts';
import { useTheme } from './theme';

const safe = guard('halfset:3d');
/** The man who is made of your own log. Drag to turn him, tap for his next move. */
export function Living({ life, muscles, focus, height, label, tier }: { life: Life; muscles: Partial<Record<Muscle, number>>; focus: Focus; height: number; label: string; tier: number }) {
  const t = useTheme(), scene = useRef<LivingScene | null>(null), [state, setState] = useState<'load' | 'ok' | 'fail'>(() => { if (safe.crashed()) return 'fail'; safe.mark(true); return 'load'; }), [calm, setStill] = useState(false), [pace, setPace] = useState(paceNow), still = calm || !LEVELS[pace].dance, start = useRef(0), alive = useRef(true), latest = useRef({ life, t, focus, still }), [move, setMove] = useState('');
  useLayoutEffect(() => { latest.current = { life, t, focus, still }; });
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then(x => { if (on) setStill(x); }).catch(() => {}); const s = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill); return () => { on = false; s.remove(); }; }, []);
  useEffect(() => { if (state === 'load') safe.mark(true); }, [state]);
  useEffect(() => { alive.current = true; return () => { safe.mark(false); alive.current = false; scene.current?.free(); scene.current = null; }; }, []);
  useEffect(() => { scene.current?.live(life, t, focus, still); if (focus !== 'all' && focus !== 'muscles') scene.current?.turn(focus === 'band' ? 0.45 : focus === 'brain' ? 0.35 : 0); }, [life, t, focus, still]);
  // Only read when a finger moves, never while drawing.
  /* eslint-disable react-hooks/refs, react-hooks/preserve-manual-memoization */
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => { start.current = scene.current?.target ?? 0; }, onPanResponderMove: (_, g) => scene.current?.turn(start.current + g.dx * 0.011, true),
    onPanResponderRelease: (_, g) => { if (Math.hypot(g.dx, g.dy) < 8 && ['all', 'muscles'].includes(latest.current.focus)) scene.current?.next(); },
  }), []);
  /* eslint-enable react-hooks/preserve-manual-memoization */
  return <View>
    <View {...pan.panHandlers} accessible accessibilityRole="image" accessibilityLabel={label} accessibilityActions={[{ name: 'activate', label: 'Next move' }]} onAccessibilityAction={() => scene.current?.next()} style={{ height, overflow: 'hidden' }}>
      {state !== 'fail' && <View pointerEvents="none" style={{ flex: 1 }}><Surface key={pace} sharp={LEVELS[pace].sharp} smooth={LEVELS[pace].smooth} onFail={() => setState('fail')} onReady={(r, after, w, h) => {
        loadParts().then(b => { if (!alive.current) return; const s = new LivingScene(r, b, after, tier), l = latest.current; scene.current = s; s.gap = LEVELS[pace].gap;
          // Too slow for this phone: a lighter surface takes over, and the phone remembers it.
          s.onPace = watch(pace, next => { if (!alive.current || scene.current !== s) return; keepPace(next); s.free(); scene.current = null; setState('load'); setPace(next); }); s.onMove = m => { if (alive.current) setMove(m.name); }; s.size(w, h); s.live(l.life, l.t, l.focus, l.still); setState('ok'); setTimeout(() => safe.mark(false), 1500); }).catch(() => { safe.mark(false); if (alive.current) setState('fail'); });
      }} /></View>}
      {state !== 'ok' && <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><BodyPair heat={muscles} height={height - 30} /></View>}
    </View>
    {state === 'ok' && (focus === 'all' || focus === 'muscles') && !!move && <T k="mute" style={{ textAlign: 'center' }}>{`${move}. Tap him for another.`}</T>}
    {state === 'fail' && <Btn kind="text" label="Try the 3D body again" onPress={() => { safe.forgive(); setState('load'); }} />}
  </View>;
}
export const lifeKeys = (m: Partial<Record<Muscle, number>>): Record<string, number> => Object.fromEntries(Object.entries(m).flatMap(([k, v]) => MUSCLES[k as Muscle].keys.map(x => [x, v ?? 0])));

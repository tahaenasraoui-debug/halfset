import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, BackHandler, Keyboard, KeyboardAvoidingView, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconBtn, NotSaved, T, useWide } from './kit';
import { NATIVE, SLIDE, useCalm } from './motion';
import { Over } from './Over';
import { useTheme } from './theme';

/** What goes wrong inside an open sheet is the page's to show. While the sheet slides away its content may be about something just deleted, and then it goes blank instead. */
class Inside extends Component<{ open: boolean; onBad: (e: unknown) => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: unknown) { if (this.props.open) this.props.onBad(e); }
  render() { return this.state.bad ? null : this.props.children; }
}
const WEB = Platform.OS === 'web', stack: object[] = [];
/** The way back closes it: the back button on Android, Escape on a computer, which also gets its place on the page back. */
function useBack(open: boolean, close: { current: () => void }) {
  // Read before the sheet is there: from then on nothing on the page can hold the focus.
  const last = useRef<HTMLElement | null>(null); useLayoutEffect(() => { if (WEB && open) last.current = document.activeElement as HTMLElement | null; }, [open]);
  useEffect(() => {
    if (!open) return;
    if (!WEB) { const b = BackHandler.addEventListener('hardwareBackPress', () => { close.current(); return true; }); return () => b.remove(); }
    const from = last.current, key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.isComposing && stack.at(-1) === close) close.current(); };
    // With one sheet over another, only the top one closes. Fields keep their keys to themselves, so this listens before they do.
    stack.push(close); document.addEventListener('keydown', key, true);
    // The page can take the focus again a moment after the sheet lets go of it. Not a field, or a phone would open its keyboard.
    return () => { stack.splice(stack.indexOf(close), 1); document.removeEventListener('keydown', key, true); setTimeout(() => { if (from?.isConnected && !from.matches('input, textarea')) from.focus({ preventScroll: true }); }, 0); };
  }, [open, close]);
}
/** Takes the focus along once the sheet is there, unless a field in it already has it. */
function Enter({ box }: { box: { current: ComponentRef<typeof View> | null } }) {
  useEffect(() => { const el = WEB ? (box.current as unknown as HTMLElement | null) : null; if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true }); }, [box]);
  return null;
}
/** Slides up from the bottom, or fades in at the center of a large screen. Drag its top edge down, tap outside, go back or press the cross to close it. */
export function Sheet({ open, onClose, title, children, fit }: { open: boolean; onClose: () => void; title: string; children: ReactNode; /** As tall as what is in it, for short forms. Lists keep one height, so they do not jump while you search. */ fit?: boolean }) {
  const t = useTheme(), i = useSafeAreaInsets(), calm = useCalm(), wide = useWide(), { height } = useWindowDimensions(), tall = Math.round(height * 0.82), shut = useRef(onClose), box = useRef<ComponentRef<typeof View>>(null);
  // 0 is open, 1 is gone. The dark behind it follows the same number.
  const [y] = useState(() => new Animated.Value(1)), [up, setUp] = useState(open), [was, setWas] = useState(open), [n, setN] = useState(0), [kept, setKept] = useState({ title, children }), [bad, setBad] = useState<{ e: unknown } | null>(null), [real, setReal] = useState(0), far = fit ? real || tall : tall, set = !fit || real > 0;
  if (bad) throw bad.e;
  if (open !== was) { setWas(open); if (open) { setUp(true); setN(n + 1); } }
  if (open && (kept.children !== children || kept.title !== title)) setKept({ title, children });
  useLayoutEffect(() => { shut.current = onClose; }); useBack(open, shut);
  useEffect(() => {
    // One that fits its content first has to know how tall that is.
    if (!up || !set) return; if (!open) Keyboard.dismiss();
    const a = Animated.timing(y, { toValue: open ? 0 : 1, duration: calm || wide ? 160 : open ? 300 : 220, easing: SLIDE, useNativeDriver: NATIVE }); a.start(({ finished }) => { if (finished && !open) setUp(false); }); return () => a.stop();
  }, [open, up, y, calm, wide, set]);
  // The ref is only read when a finger lets go, never while drawing.
  /* eslint-disable react-hooks/refs */
  const from = useRef(0), pan = useMemo(() => {
    const at = (dy: number) => from.current + (dy >= 0 ? dy : (dy * far * 0.55) / (far - 0.55 * dy)) / far, home = (velocity = 0) => Animated.spring(y, { toValue: 0, velocity, stiffness: 260, damping: 28, mass: 1, useNativeDriver: NATIVE }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !wide && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx), onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { from.current = 0; y.stopAnimation(v => { from.current = v; }); }, onPanResponderMove: (_, g) => y.setValue(at(g.dy)),
      // A quick flick closes it too, however short.
      onPanResponderRelease: (_, g) => { if (at(g.dy) + (g.vy * 500) / far > 0.4) shut.current(); else home((g.vy * 1000) / far); }, onPanResponderTerminate: () => home(),
    });
  }, [y, far, wide]);
  if (!up) return null;
  const show = y.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' });
  return <Over live={open}>
    <KeyboardAvoidingView behavior={WEB ? undefined : 'padding'} pointerEvents={open ? 'auto' : 'none'} style={{ flex: 1, paddingTop: i.top + 8, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }}>
      <Animated.View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', opacity: show }}><Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} /></Animated.View>
      <Animated.View ref={box} role="dialog" aria-modal aria-label={kept.title} {...(WEB ? ({ tabIndex: -1 } as object) : null)} onLayout={fit ? e => setReal(Math.round(e.nativeEvent.layout.height)) : undefined} style={[{ height: fit ? undefined : tall, maxHeight: fit ? tall : '100%', width: '100%', backgroundColor: t.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderColor: t.line, borderTopWidth: t.dark ? 1 : 0, opacity: calm || wide ? show : 1, transform: [{ translateY: calm ? 0 : y.interpolate({ inputRange: [-1, 1], outputRange: wide ? [-14, 14] : [-far, far] }) }] }, wide && { maxWidth: 652, maxHeight: Math.min(760, tall), borderRadius: 16, borderWidth: t.dark ? 1 : 0 }, WEB && ({ outlineStyle: 'none' } as object)]}>
        {/* What shows under the sheet while it is pulled up past its place. */}
        {!wide && <View style={{ position: 'absolute', top: '100%', left: 0, right: 0, height: tall, backgroundColor: t.bg }} />}
        <View key={n} style={{ width: '100%', maxWidth: 652, alignSelf: 'center', ...(fit ? { flexShrink: 1 } : { flex: 1 }), paddingHorizontal: 16, paddingBottom: wide ? 0 : i.bottom }}>
          <View {...pan.panHandlers} style={WEB && ({ userSelect: 'none' } as object)}>
            {!wide && <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 8, marginBottom: -8, backgroundColor: t.edge, opacity: 0.6 }} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60 }}><View style={{ flex: 1 }}><T k="h2">{kept.title}</T></View><IconBtn name="close" label="Close" onPress={onClose} /></View>
          </View>
          <Enter box={box} />
          <NotSaved />
          <Inside open={open} onBad={e => setBad({ e })}>{kept.children}</Inside>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  </Over>;
}

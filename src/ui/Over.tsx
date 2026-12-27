import { useId, useLayoutEffect, useRef, useSyncExternalStore, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** Things that lie over the whole app, such as sheets. They share the app's own window: a second one does not make room for the keyboard on Android, and takes a slow phone time to open. */
interface Layer { id: string; live: boolean; node: ReactNode }
let layers: Layer[] = []; const told = new Set<() => void>();
const say = (l: Layer[]) => { layers = l; told.forEach(f => f()); }, hear = (f: () => void) => { told.add(f); return () => { told.delete(f); }; }, now = () => layers;
/** Lifts its children over everything. While it is `live` the rest of the app is out of reach. */
export function Over({ live, children }: { live: boolean; children: ReactNode }) {
  const id = useId();
  useLayoutEffect(() => { const x = { id, live, node: children }; say(layers.some(y => y.id === id) ? layers.map(y => (y.id === id ? x : y)) : [...layers, x]); });
  useLayoutEffect(() => () => say(layers.filter(y => y.id !== id)), [id]);
  return null;
}
/** Screen readers and the tab key skip what is behind the top layer. */
function Behind({ on, style, children }: { on: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const at = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => { if (Platform.OS === 'web') (at.current as unknown as HTMLElement | null)?.toggleAttribute('inert', on); }, [on]);
  return <View ref={at} aria-hidden={on} style={style}>{children}</View>;
}
export function Stage({ children }: { children: ReactNode }) {
  const all = useSyncExternalStore(hear, now, now), top = all.findLastIndex(x => x.live);
  return <View style={{ flex: 1 }}><Behind on={top >= 0} style={{ flex: 1 }}>{children}</Behind>{all.map((x, i) => <Behind key={x.id} on={i < top} style={StyleSheet.absoluteFill}>{x.node}</Behind>)}</View>;
}

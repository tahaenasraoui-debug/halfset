import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { NATIVE, OUT, useCalm } from './motion';
import { useTheme } from './theme';
/** A bar that is part full, 0 to 1. A new value is moved to, so you see what changed. */
export function Fill({ part, h = 6, color }: { part: number; h?: number; color?: string }) {
  const t = useTheme(), calm = useCalm(), to = Math.max(0, Math.min(1, part || 0)), [x] = useState(() => new Animated.Value(to));
  useEffect(() => { const a = Animated.timing(x, { toValue: to, duration: calm ? 0 : 280, easing: OUT, useNativeDriver: NATIVE }); a.start(); return () => a.stop(); }, [x, to, calm]);
  return <View style={{ height: h, borderRadius: h / 2, backgroundColor: t.line, overflow: 'hidden' }}><Animated.View style={{ height: h, backgroundColor: color ?? t.hot, transformOrigin: 'left', transform: [{ scaleX: x }] }} /></View>;
}

import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { BOUNDS, fmtTime } from '../lib/log';
import { Btn, T } from './kit';
import { useTheme } from './theme';
import { useNow } from './useNow';

/** Seconds to get into position before the clock counts. */
const READY = 5;
const buzz = (f: () => Promise<void>) => { if (Platform.OS !== 'web') f().catch(() => {}); };

/** Times one hold. Stopping writes the seconds into the set and ticks it. */
export function HoldTimer({ name, n, target, onDone }: { name: string; n: number; target: number; onDone: (sec: number) => void }) {
  const [at, setAt] = useState<number | null>(null);
  if (at === null) return <Btn kind="line" icon="timer-outline" label={`Time set ${n}`} say={`Time set ${n} of ${name}`} onPress={() => { setAt(Date.now() + READY * 1000); }} />;
  return <Going at={at} name={name} target={target} onStop={() => { const s = Math.floor((Date.now() - at) / 1000); setAt(null); if (s > 0) onDone(Math.min(BOUNDS.hold, s)); }} onCancel={() => setAt(null)} />;
}
function Going({ at, name, target, onStop, onCancel }: { at: number; name: string; target: number; onStop: () => void; onCancel: () => void }) {
  const t = useTheme(), now = useNow(200), s = Math.floor((now - at) / 1000), go = now >= at, there = go && s >= target, told = useRef(0);
  useEffect(() => { const k = there ? 2 : go ? 1 : 0; if (k <= told.current) return; told.current = k; buzz(() => (k === 2 ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy))); }, [go, there]);
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><T k="h1" c={there ? t.hot : undefined}>{go ? fmtTime(s) : String(-s)}</T><T k="mute" live>{!go ? 'Get into position' : there ? `Past ${target} seconds` : `of ${target} seconds`}</T></View>
    <View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Cancel" say={`Cancel the timer for ${name}`} style={{ flex: 1 }} onPress={onCancel} /><Btn label="Stop and save" disabled={!go || s < 1} style={{ flex: 2 }} onPress={onStop} /></View>
  </View>;
}

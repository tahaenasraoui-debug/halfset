import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { when } from '../lib/when';
import { Card, IconBtn, T } from './kit';
import { F, useTheme } from './theme';
import { useNow } from './useNow';

const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
/** The days with something on them, a month at a time. A tap opens the last thing done that day. */
export function Month({ items, one, more, onPick }: { items: { id: string; at: number; name: string }[]; /** What one of them is called, and several. */ one: string; more: string; onPick: (id: string) => void }) {
  const t = useTheme(), now = useNow(60000), [back, setBack] = useState(0);
  const by = useMemo(() => { const o = new Map<string, { id: string; at: number; name: string }>(); for (const x of items) { const k = key(new Date(x.at)), y = o.get(k); if (!y || y.at < x.at) o.set(k, x); } return o; }, [items]);
  const a = new Date(now); a.setHours(12, 0, 0, 0); a.setDate(1); a.setMonth(a.getMonth() - back); const y = a.getFullYear(), m = a.getMonth(), long = new Date(y, m + 1, 0).getDate(), lead = (a.getDay() + 6) % 7, today = key(new Date(now));
  const n = items.filter(x => { const d = new Date(x.at); return d.getFullYear() === y && d.getMonth() === m; }).length, weeks = Array.from({ length: Math.ceil((lead + long) / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => w * 7 + d - lead + 1));
  return <Card style={{ paddingVertical: 8, paddingHorizontal: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><IconBtn name="chevron-back" label="A month earlier" onPress={() => setBack(back + 1)} /><View style={{ flex: 1, alignItems: 'center' }}><T k="med" live>{when(a.getTime(), 'month')}</T><T k="mute">{`${n} ${n === 1 ? one : more}`}</T></View><IconBtn name="chevron-forward" label="A month later" disabled={!back} onPress={() => setBack(back - 1)} /></View>
    {/* The first of January 2024 was a Monday. */}
    <View accessible={false} aria-hidden style={{ flexDirection: 'row', paddingTop: 6 }}>{[1, 2, 3, 4, 5, 6, 7].map(d => <View key={d} style={{ flex: 1, alignItems: 'center' }}><T k="mute">{when(new Date(2024, 0, d, 12).getTime(), 'letter')}</T></View>)}</View>
    {weeks.map((w, i) => <View key={i} style={{ flexDirection: 'row' }}>{w.map(d => {
      if (d < 1 || d > long) return <View key={d} style={{ flex: 1 }} />;
      const at = new Date(y, m, d, 12), k = key(at), x = by.get(k), face = <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: x ? t.hot : 'transparent', borderWidth: k === today && !x ? 1.5 : 0, borderColor: t.ink }}><T k="num" c={x ? (t.dark ? '#1A0A08' : '#FFFFFF') : k === today ? t.ink : t.mute} style={{ fontFamily: x ? F.num : F.head, fontSize: 18, lineHeight: 22 }}>{d}</T></View>;
      return x ? <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${when(at.getTime(), 'week')}, ${x.name}`} onPress={() => onPick(x.id)} style={({ pressed }) => ({ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>{face}</Pressable> : <View key={d} style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }}>{face}</View>;
    })}</View>)}
  </Card>;
}

import { View } from 'react-native';
import { DAY_NAME, musclesOf, type Split } from '../data/splits';
import { T } from './kit';
import { useTheme } from './theme';

const SHORT: Record<string, string> = { F: 'Full', U: 'Upper', L: 'Lower', A: 'Front', P: 'Back', T: 'Torso', M: 'Limbs', S: 'Push', X: 'Pull', G: 'Legs', C: 'Chest', H: 'Arms', c: 'Chest', b: 'Back', s: 'Delts', r: 'Arms' };
const MUSCLE: Record<string, string> = { chest: 'Chest', lats: 'Back', upback: 'Back', fdelt: 'Delts', sdelt: 'Delts', quads: 'Legs', hams: 'Legs', biceps: 'Arms', triceps: 'Arms' };
const short = (d: string) => SHORT[d] ?? MUSCLE[musclesOf(d)[0]] ?? 'Mix';
/** One rotation as a row of days, a week to a line. Rest days are gaps you can see. */
export function Week({ days, next }: { days: string[]; next?: number }) {
  const t = useTheme(), rows: string[][] = [], w = days.length === 8 ? 8 : 7; for (let i = 0; i < days.length; i += w) rows.push(days.slice(i, i + w));
  return <View accessible accessibilityLabel={days.map(d => DAY_NAME[d] ?? short(d)).join(', ')} style={{ gap: 4 }}>{rows.map((r, y) => <View key={y} style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: w }, (_, x) => {
    const d = r[x], on = next === y * w + x; if (!d) return <View key={x} style={{ flex: 1 }} />;
    return <View key={x} style={{ flex: 1, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: d === '-' ? 'transparent' : on ? t.hot : t.hotSoft, borderWidth: d === '-' ? 1 : 0, borderColor: t.line }}>{d !== '-' && <T k="mute" lines={1} c={on ? t.onInk : t.ink} style={{ fontSize: 13, lineHeight: 16 }}>{short(d)}</T>}</View>;
  })}</View>)}</View>;
}
/** How many times a week the big muscles come up. */
export const often = (s: Pick<Split, 'days'>) => {
  const n = ['chest', 'lats', 'quads', 'hams'].map(m => (s.days.filter(d => d !== '-' && musclesOf(d).includes(m)).length * 7) / s.days.length), lo = Math.min(...n), hi = Math.max(...n), f = (x: number) => String(Math.round(x * 10) / 10);
  return f(lo) === f(hi) ? `each muscle ${f(lo)}x` : `each muscle ${f(lo)} to ${f(hi)}x`;
};
export const perWeek = (s: Pick<Split, 'days'>) => (s.days.filter(d => d !== '-').length * 7) / s.days.length;

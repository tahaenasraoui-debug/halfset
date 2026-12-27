import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, T, type IconName } from './kit';
import { useTheme } from './theme';
/** Everything that belongs to a tab, one tap away. */
export function Links({ items }: { items: [string, IconName, Href | (() => void)][] }) {
  const t = useTheme();
  return <View style={{ flexDirection: 'row', gap: 6 }}>{items.map(([label, icon, to]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => (typeof to === 'function' ? to() : router.push(to))} style={({ pressed }) => ({ flex: 1, minHeight: 60, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: t.card, opacity: pressed ? 0.6 : 1 })}><Icon name={icon} size={20} color={t.ink} /><T k="mute" c={t.ink} lines={1}>{label}</T></Pressable>)}</View>;
}
export const LIFT_LINKS: [string, IconName, Href][] = [['Split', 'calendar-outline', '/plan'], ['Volume', 'stats-chart-outline', '/volume'], ['Exercises', 'search', '/exercises'], ['Log', 'list', '/log']];

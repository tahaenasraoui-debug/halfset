import { Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../lib/store';
import { Face } from '../../ui/Face';
import { Icon, useWide, type IconName } from '../../ui/kit';
import { fuelName } from '../../ui/Rail';
import { F, useTheme } from '../../ui/theme';

export default function Layout() {
  const t = useTheme(), i = useSafeAreaInsets(), { hide } = useStore('hide'), off = (x: string) => hide.includes(x as 'run');
  const fuel = fuelName(hide), wide = useWide();
  const tab = (name: string, title: string, icon: IconName, gone = false) => <Tabs.Screen key={name} name={name} options={{ title, ...(gone ? { href: null } : {}), tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} /> }} />;
  return (
    // On a large screen the tabs stand down the side instead, next to every page.
    <Tabs tabBar={wide ? () => null : undefined} screenOptions={{ headerShown: false, tabBarActiveTintColor: t.ink, tabBarInactiveTintColor: t.mute, tabBarLabelStyle: { fontFamily: F.med, fontSize: 12, lineHeight: 16 }, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line, height: 60 + i.bottom, paddingTop: 4, overflow: 'visible' }, sceneStyle: { backgroundColor: t.bg } }}>
      {tab('index', 'Lift', 'barbell')}
      {tab('skills', 'Skills', 'git-network-outline', off('skills'))}
      <Tabs.Screen name="me" options={{ title: 'You', tabBarButton: p => { const on = !!(p['aria-selected'] ?? p.accessibilityState?.selected); return (
        <Pressable accessibilityRole="tab" accessibilityLabel="You, your stats" aria-selected={on} onPress={p.onPress} style={{ flex: 1, alignItems: 'center' }}>
          {({ pressed }) => <View style={{ borderRadius: 34, marginTop: -22, padding: 4, backgroundColor: t.card, transform: [{ scale: pressed ? 0.95 : 1 }] }}><Face size={60} on={on} /></View>}
        </Pressable>); } }} />
      {tab('cardio', 'Run', 'footsteps', off('run'))}
      {tab('fuel', fuel[0], fuel[1], off('food') && off('sleep'))}
    </Tabs>
  );
}

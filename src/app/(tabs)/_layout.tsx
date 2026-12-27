import { Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../lib/store';
import { Icon, type IconName } from '../../ui/kit';
import { F, useTheme } from '../../ui/theme';

export default function Layout() {
  const t = useTheme(), i = useSafeAreaInsets(), { hide } = useStore('hide'), off = (x: string) => hide.includes(x as 'run');
  const fuel: [string, IconName] = off('food') ? ['Sleep', 'moon'] : off('sleep') ? ['Food', 'nutrition'] : ['Fuel', 'nutrition'];
  const tab = (name: string, title: string, icon: IconName, gone = false) => <Tabs.Screen key={name} name={name} options={{ title, ...(gone ? { href: null } : {}), tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} /> }} />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.ink, tabBarInactiveTintColor: t.mute, tabBarLabelStyle: { fontFamily: F.med, fontSize: 12, lineHeight: 16 }, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line, height: 60 + i.bottom, paddingTop: 4, overflow: 'visible' }, sceneStyle: { backgroundColor: t.bg } }}>
      {tab('index', 'Lift', 'barbell')}
      {tab('skills', 'Skills', 'git-network-outline', off('skills'))}
      <Tabs.Screen name="me" options={{ title: 'You', tabBarButton: p => { const on = !!(p['aria-selected'] ?? p.accessibilityState?.selected); return (
        <Pressable accessibilityRole="tab" accessibilityLabel="You, your stats" aria-selected={on} onPress={p.onPress} style={{ flex: 1, alignItems: 'center' }}>
          {({ pressed }) => <View style={{ width: 66, height: 66, borderRadius: 33, marginTop: -22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.hot : t.ink, borderWidth: 4, borderColor: t.card, transform: [{ scale: pressed ? 0.95 : 1 }] }}><Icon name="body" size={32} color={t.onInk} /></View>}
        </Pressable>); } }} />
      {tab('cardio', 'Run', 'footsteps', off('run'))}
      {tab('fuel', fuel[0], fuel[1], off('food') && off('sleep'))}
    </Tabs>
  );
}

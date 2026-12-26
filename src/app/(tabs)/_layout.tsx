import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../ui/kit';
import { F, useTheme } from '../../ui/theme';

const TABS: [string, string, IconName][] = [['index', 'Train', 'barbell'], ['volume', 'Volume', 'body'], ['plan', 'Split', 'calendar'], ['exercises', 'Exercises', 'search'], ['log', 'Log', 'list']];
export default function Layout() {
  const t = useTheme(), i = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.ink, tabBarInactiveTintColor: t.mute, tabBarLabelStyle: { fontFamily: F.med, fontSize: 12, lineHeight: 16 }, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line, height: 60 + i.bottom, paddingTop: 4 }, sceneStyle: { backgroundColor: t.bg } }}>
      {TABS.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} /> }} />)}
    </Tabs>
  );
}

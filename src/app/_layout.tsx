// One by one: the front door of these packages brings all 36 fonts into the app.
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAutoSync } from '../lib/account';
import { useRestAlarm } from '../lib/alarm';
import { watchCopies } from '../lib/copies';
import { keepHere } from '../lib/keep';
import { checkLive, useLiveState } from '../lib/live';
import { watchProblems } from '../lib/problems';
import { Stage } from '../ui/Over';
import { Rail } from '../ui/Rail';
import { useTheme } from '../ui/theme';
import { useAwake } from '../ui/useAwake';

export { ErrorBoundary } from '../ui/Crash';
/** Phones record a run with the screen off. A browser stops when the phone locks, so there the screen stays on. */
function Awake() { const on = useLiveState() === 'on'; useAwake(on && Platform.OS === 'web'); return null; }
export default function Layout() {
  const t = useTheme(); useAutoSync(); useRestAlarm(); useEffect(() => { watchProblems(); checkLive(); keepHere(); return watchCopies(); }, []);
  const [ok, err] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  if (!ok && !err) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return <SafeAreaProvider><StatusBar style="auto" /><Awake /><Stage><View style={{ flex: 1, flexDirection: 'row' }}><Rail /><View style={{ flex: 1 }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} /></View></View></Stage></SafeAreaProvider>;
}

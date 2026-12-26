import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAutoSync } from '../lib/account';
import { useRestAlarm } from '../lib/alarm';
import { checkLive } from '../lib/live';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';
export default function Layout() {
  const t = useTheme(); useAutoSync(); useRestAlarm(); useEffect(() => { checkLive(); }, []);
  const [ok, err] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  if (!ok && !err) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  return <SafeAreaProvider><StatusBar style="auto" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} /></SafeAreaProvider>;
}

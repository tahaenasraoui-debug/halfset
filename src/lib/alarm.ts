import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useStore } from './store';

const CH = 'rest', ID = 'halfset-rest';
// With the app on screen the phone already buzzes, so nothing pops up over the workout.
Notifications.setNotificationHandler({ handleNotification: async () => { const away = AppState.currentState !== 'active'; return { shouldShowBanner: away, shouldShowList: away, shouldPlaySound: away, shouldSetBadge: false }; } });
/** Asked for when someone picks a rest time, not at the first launch. */
export async function allowAlarm(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CH, { name: 'Rest is over', importance: AndroidImportance.HIGH, vibrationPattern: [0, 300, 150, 300] });
    const p = await Notifications.getPermissionsAsync(); return p.granted || (p.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  } catch { return false; }
}
/** Tells the phone when rest ends, so it buzzes with the screen off or another app open. */
export function useRestAlarm() {
  const { lastSet, restSec, active } = useStore('lastSet', 'restSec', 'active'), on = !!active, start = active?.start ?? 0;
  useEffect(() => {
    const at = lastSet && restSec && on && lastSet >= start ? lastSet + restSec * 1000 : 0; let live = true;
    (async () => {
      await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {}); await Notifications.dismissNotificationAsync(ID).catch(() => {});
      if (!live || at < Date.now() + 1000) return;
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CH, { name: 'Rest is over', importance: AndroidImportance.HIGH, vibrationPattern: [0, 300, 150, 300] });
      if (live) await Notifications.scheduleNotificationAsync({ identifier: ID, content: { title: 'Rest is over', body: 'Next set.', sound: true }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CH } });
    })().catch(() => {});
    return () => { live = false; };
  }, [lastSet, restSec, on, start]);
}

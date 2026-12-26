import { router, type ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import { backupText } from '../lib/backup';
import { saveText } from '../lib/share';
import { Btn, Screen, T } from './kit';

/** One screen failing must not take the app, or the workout in progress, with it. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <Screen title="This screen broke">
    <T>Your log and the workout you have open are saved. The other tabs still work.</T>
    <View style={{ gap: 8 }}><Btn label="Try again" onPress={() => { retry(); }} /><Btn kind="line" label="Go to Train" onPress={() => { router.dismissTo('/'); }} /><Btn kind="line" icon="save-outline" label="Save a backup file" onPress={() => { saveText('halfset-backup.json', backupText(), 'application/json').catch(() => {}); }} /></View>
    <T k="mute">{`If it keeps happening, send this line: ${String(error?.message ?? error).slice(0, 200)}`}</T>
  </Screen>;
}

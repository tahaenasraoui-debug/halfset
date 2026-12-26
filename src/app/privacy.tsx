import { Platform } from 'react-native';
import { Card, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
/** Shown when the build has no server, so there is always a policy inside the app. */
export default function Privacy() {
  return <Screen title="Privacy" back>
    <T>This version of Halfset has no accounts. Your workouts, runs, body weight and splits stay on this phone and are never sent to us. There are no ads and we run no analytics.</T>
    <Card style={{ gap: 8 }}><T k="h2">What leaves the phone</T><T>Files and texts you choose to export or share, to wherever you send them. The iCloud or Google backup of your phone may include the app.</T><T>When you look at a run on the street map, the map pictures come from OpenFreeMap. It sees your network address and which area is shown. Turn the map off in Settings and nothing is requested.</T><T>Screenshots you import are read on the phone.{Platform.OS === 'android' ? ' Google ML Kit does the reading and may send Google technical usage data, but not your pictures.' : ''}</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Location</T><T>Used only while you record a run, also with the screen off. Routes stay on this phone and in backup files you save.</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Deleting it</T><T>Settings, Delete all data. Removing the app does the same.</T></Card>
  </Screen>;
}

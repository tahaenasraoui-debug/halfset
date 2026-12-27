import { Platform } from 'react-native';
import { Card, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
/** Shown when the build has no server, so there is always a policy inside the app. */
export default function Privacy() {
  return <Screen title="Privacy" back>
    <T>This version of Halfset has no accounts. Your workouts, runs, food, sleep, body weight and splits stay on this phone and are never sent to us. There are no ads and we run no analytics.</T>
    <Card style={{ gap: 8 }}><T k="h2">What leaves the phone</T><T>Files and texts you choose to export or share, to wherever you send them. The iCloud or Google backup of your phone may include the app.</T><T>When you look at a run on the street map, the map pictures come from OpenFreeMap. It sees your network address and which area is shown. Turn the map off in Settings and nothing is requested. A map you save for offline use is downloaded from there once, then stays on this phone.</T><T>When you look up a barcode, its number goes to Open Food Facts, which also sees your network address. The product is then kept on this phone. Everything else about food works without a connection.</T><T>Screenshots you import are read on the phone.{Platform.OS === 'android' ? ' Google ML Kit does the reading and may send Google technical usage data, but not your pictures.' : ''}</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Location</T><T>Used only while you record a run, also with the screen off. Routes stay on this phone, in backup files you save and in your own phone backup.</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Camera</T><T>Used only to read a barcode while that screen is open. No picture is taken or kept.</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Deleting it</T><T>Settings, Delete all data. Removing the app does the same.</T></Card>
  </Screen>;
}

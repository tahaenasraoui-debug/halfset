import { Platform } from 'react-native';
import { HERE, THIS } from '../lib/here';
import { Card, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
const WEB = Platform.OS === 'web';
/** Shown when the build has no server, so there is always a policy inside the app. */
export default function Privacy() {
  return <Screen title="Privacy" back>
    <T>{`This version of Halfset has no accounts. Your workouts, runs, food, sleep, body weight and splits stay ${HERE} and are never sent to us. There are no ads and we run no analytics.`}</T>
    <Card style={{ gap: 8 }}><T k="h2">{`What leaves ${WEB ? THIS : 'the phone'}`}</T>
      <T>{`Files and texts you choose to export or share, to wherever you send them.${WEB ? '' : ' The iCloud or Google backup of your phone may include the app.'}`}</T>
      <T>{`When you see a street map, its pictures come from OpenFreeMap. It sees your network address and which area is shown. Turn the map off in Settings and nothing is requested.${WEB ? '' : ' A map you save for offline use is downloaded from there once, then stays on this phone.'}`}</T>
      <T>{`When you look up a barcode or search packaged foods online, the number or the words you typed go to Open Food Facts, which also sees your network address. The product you pick is then kept ${HERE}. Everything else about food works without a connection.`}</T>
      <T>{`Screenshots you import are read ${HERE}.${Platform.OS === 'android' ? ' Google ML Kit does the reading and may send Google technical usage data, but not your pictures.' : ''}`}</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Location</T><T>{WEB ? 'Used while you record a run with the page open, and while the screen to start one is open, so the run begins at the right spot. Routes stay in this browser and in backup files you save.' : 'Used while you record a run, also with the screen off, and while the screen to start one is open, so the run begins at the right spot. The offline maps page uses it when you tap the button for it. Routes stay on this phone, in backup files you save and in your own phone backup.'}</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Camera</T><T>Used only to read a barcode while that screen is open. No picture is taken or kept.</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">{WEB ? 'Kept in this browser' : 'Copies and problems'}</T><T>{`${WEB ? 'Next to your log, the app keeps its own files here, so it opens without a connection.' : 'Halfset keeps its last few daily copies of your log on this phone, and in a folder too if you pick one.'} When something breaks, it writes a short technical note for you to read in Settings. Nobody gets it unless you share it.`}</T></Card>
    <Card style={{ gap: 8 }}><T k="h2">Deleting it</T><T>{`Settings, Delete all data. ${WEB ? 'Clearing the data of this site in your browser does the same' : 'Removing the app does the same'}. Files you saved ${WEB ? 'elsewhere' : 'outside the app'} stay.`}</T></Card>
  </Screen>;
}

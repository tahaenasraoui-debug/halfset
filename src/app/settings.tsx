import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { HAS_SERVER, forget, SITE, useAccount } from '../lib/account';
import { allowAlarm } from '../lib/alarm';
import { backedUp, backupText } from '../lib/backup';
import { discard, useLive } from '../lib/live';
import { dropMaps } from '../lib/mapFiles';
import { mapOn, setMapOn } from '../ui/mapPref';
import { clearCopies, saveText } from '../lib/share';
import { didSaveFail, get, set, toCsv, useStore, wipe } from '../lib/store';
import { getEx } from '../lib/volume';
import { Btn, Card, Chip, Icon, Line, Row, Screen, T, Tabs } from '../ui/kit';
import { Damaged } from '../ui/Damaged';
import { Restore } from '../ui/Restore';

export { ErrorBoundary } from '../ui/Crash';
const go = (u: string) => Linking.openURL(u).catch(() => {});
export default function Settings() {
  const { unit, lib, restSec, hide } = useStore('unit', 'lib', 'restSec', 'hide'), account = useAccount(), live = useLive(), [busyRun, setBusyRun] = useState(false); const [ask, setAsk] = useState(false), [msg, setMsg] = useState(''), [noAlarm, setNoAlarm] = useState(false), [map, setMap] = useState(mapOn());
  const day = new Date().toISOString().slice(0, 10);
  const out = (n: string, x: string, m: string, then?: () => void) => saveText(n, x, m).then(then, () => setMsg('The file could not be saved. Try again.'));
  return (
    <Screen title="Settings" back>
      <Tabs value={unit} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange={u => set({ unit: u })} />
      <View style={{ gap: 8 }}><T k="h2">Buzz when rest is over</T><Tabs value={String(restSec)} options={[['0', 'Off'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00'], ['300', '5:00']]} onChange={x => { set({ restSec: Number(x) }); if (x !== '0') allowAlarm().then(y => setNoAlarm(!y)); }} /><T k="mute">{noAlarm ? 'Notifications are off for Halfset, so it only buzzes while the app is open. You can turn them on in the phone settings.' : 'Also with the screen off or another app open.'}</T></View>
      <View style={{ gap: 8 }}><T k="h2">What you use</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{([['skills', 'Skills'], ['run', 'Running'], ['food', 'Food'], ['sleep', 'Sleep']] as const).map(([x, l]) => <Chip key={x} label={l} icon={hide.includes(x) ? undefined : 'checkmark'} on={!hide.includes(x)} onPress={() => { if (x === 'run' && live && !hide.includes('run')) { setBusyRun(true); return; } setBusyRun(false); set(d => ({ hide: d.hide.includes(x) ? d.hide.filter(y => y !== x) : [...d.hide, x] })); }} />)}</View>{busyRun && live && <T k="med" live>A run is being recorded. Save it or throw it away first.</T>}<T k="mute">Switched off parts disappear. Nothing you logged is deleted.</T></View>
      <Card style={{ paddingVertical: 4 }}><Row icon="heart-outline" title="Support Halfset" sub="Everything is free" onPress={() => router.push('/support')} /></Card>
      {HAS_SERVER && <Card style={{ paddingVertical: 4 }}><Row icon="cloud-outline" title={account ? 'Account and sync' : 'Back up online'} sub={account ? account.email : 'Optional. For a lost phone or a second one'} onPress={() => router.push('/account')} /></Card>}
      <View style={{ gap: 8 }}><T k="h2">Street map behind runs</T><Tabs value={map ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} onChange={x => { setMap(x === 'on'); setMapOn(x === 'on'); }} /><T k="mute">The map comes from OpenFreeMap, which sees which area is shown. With it off, only your route is drawn.</T>{Platform.OS !== 'web' && <Btn kind="line" icon="download-outline" label="Offline maps" onPress={() => router.push('/maps')} />}</View>
      <Damaged />
      <Card><T k="h2">Your data</T><T k="mute">{`${account ? 'Your workouts are on this phone and in your account.' : 'Your workouts are only on this phone. Deleting the app deletes them, so keep a backup file.'} Screenshots never leave it. Your phone's own iCloud or Google backup may include Halfset.${Platform.OS === 'android' ? ' Screenshots are read by Google ML Kit on the phone, which may send Google technical usage data, but not your pictures.' : ''}`}</T>
        <Row icon="save-outline" title="Back up everything" sub="A file you can restore from" onPress={() => out(`halfset-${day}.json`, backupText(), 'application/json', backedUp)} /><Line />
        <Row icon="grid-outline" title="Export spreadsheet" sub="Sets, runs, food, sleep and weight as CSV" onPress={() => out(`halfset-${day}.csv`, toCsv(get(), id => getEx(id, lib)?.name ?? id), 'text/csv')} /><Line />
        <Restore onMsg={setMsg} /><Line />
        <Row icon="document-outline" title="Bring history from another app" sub="Strong, Hevy, FitNotes or any CSV" onPress={() => router.push('/history')} /><Line />
        <Row icon="shield-outline" title="Privacy" onPress={() => (HAS_SERVER ? go(`${SITE}/privacy`) : router.push('/privacy'))} /><Line />
        <Row icon="trash-outline" title="Delete all data" onPress={() => setAsk(true)} />
        {ask && <View style={{ gap: 8 }}><T k="med">{`Delete every workout, run, meal, night, split, custom exercise and setting on this phone? Backup files you saved elsewhere stay.${account ? ' You are signed out, and your online copy stays until you delete the account.' : ''} This cannot be undone.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" style={{ flex: 1 }} onPress={() => setAsk(false)} /><Btn kind="danger" label="Delete all" style={{ flex: 1 }} onPress={() => { discard(); dropMaps(); forget(true); wipe(); clearCopies(); router.dismissTo('/'); }} /></View></View>}
        {(!!msg || didSaveFail()) && <T k="med" live>{msg || 'Storage is full. New data is not being saved.'}</T>}
      </Card>
      <Card style={{ gap: 8 }}><T k="h2">Safety</T><T>Halfset is a log, not medical advice or coaching. Lifting, calisthenics and running can injure you. Stop if something hurts, use spotters or safeties on heavy lifts, and see a doctor first if you are pregnant, injured or have a condition.</T><T>Set counts are estimates. Half a set for indirect work is a counting convention, not a measurement of your muscles.</T><Row title="Where the numbers come from" onPress={() => router.push('/sources')} /></Card>
      <Card style={{ gap: 8 }}><T k="h2">3D body credits</T><T k="mute">Z-Anatomy, the libre 3D atlas of anatomy, CC BY-SA 4.0. Original model by Kousaku Okubo, design by Gauthier Kervyn, Blender add-on by Marcin Zielinski.</T><T k="mute">BodyParts3D, The Database Center for Life Science, CC BY-SA 2.1 Japan and CC BY 4.0.</T><T k="mute">Phone version adapted by the Fit Mit With anatomy atlas, CC BY-SA 4.0. The app carries a lighter copy with an animal head. On screen it recolours it, hides or fades some parts, makes muscles bigger or smaller, moves the abs slightly forward and swaps the head for an animal, and gives the body joints so it can dance. The animals, the bandana and the organs are our own drawing, not anatomy references. Provided without warranties. Not reviewed by an anatomy specialist.</T>
        <Row title="Model source" onPress={() => go('https://github.com/slfresh/fitmitwith-anatomy-atlas')} right={<Icon name="open-outline" size={16} />} />{([['Z-Anatomy', 'https://github.com/Z-Anatomy/Models-of-human-anatomy'], ['Licence CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'], ['Licence CC BY-SA 2.1 Japan', 'https://creativecommons.org/licenses/by-sa/2.1/jp/'], ['Licence CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']] as const).map(([n, u]) => <Row key={u} title={n} onPress={() => go(u)} right={<Icon name="open-outline" size={16} />} />)}</Card>
      <Card style={{ paddingVertical: 4 }}><Row title="Open-source software" onPress={() => router.push('/licences')} /></Card>
    </Screen>
  );
}

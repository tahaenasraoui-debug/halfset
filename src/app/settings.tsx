import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Platform, View } from 'react-native';
import { HAS_SERVER, forget, SITE, useAccount } from '../lib/account';
import { allowAlarm } from '../lib/alarm';
import { backedUp, backupText } from '../lib/backup';
import { canCopy, dropCopies } from '../lib/copies';
import { useDist } from '../lib/dist';
import { HERE } from '../lib/here';
import { needsHome } from '../lib/home';
import { discard, useLiveState } from '../lib/live';
import { dropMaps } from '../lib/mapFiles';
import { mapOn, setMapOn } from '../ui/mapPref';
import { clearCopies, saveText } from '../lib/share';
import { didSaveFail, get, set, toCsv, useStore, wipe } from '../lib/store';
import { BUILD, VERSION } from '../lib/version';
import { getEx } from '../lib/volume';
import { Btn, Card, Chip, Icon, Line, Row, Screen, T, Tabs, Two } from '../ui/kit';
import { Damaged } from '../ui/Damaged';
import { Problems } from '../ui/Problems';
import { Copies, Restore } from '../ui/Restore';

export { ErrorBoundary } from '../ui/Crash';
const go = (u: string) => Linking.openURL(u).catch(() => {}), LIST = { paddingVertical: 4 } as const;
const Part = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => <View style={{ gap: 8 }}><T k="h2">{title}</T>{children}{!!note && <T k="mute">{note}</T>}</View>;
const Pick = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 4 }}><T k="mute">{title}</T>{children}</View>;
export default function Settings() {
  const { unit, lib, restSec, hide } = useStore('unit', 'lib', 'restSec', 'hide'), account = useAccount(), live = useLiveState() !== 'none', [busyRun, setBusyRun] = useState(false); const [ask, setAsk] = useState(false), [msg, setMsg] = useState(''), [noAlarm, setNoAlarm] = useState(false), [map, setMap] = useState(mapOn()), [safe, setSafe] = useState(false), { u: dist } = useDist();
  const day = new Date().toISOString().slice(0, 10);
  const out = (n: string, x: string, m: string, then?: () => void) => saveText(n, x, m).then(then, () => setMsg('The file could not be saved. Try again.'));
  const left = <>
    <Part title="Units"><Pick title="Weight"><Tabs value={unit} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange={u => set({ unit: u })} /></Pick>{!hide.includes('run') && <Pick title="Distance"><Tabs value={dist} options={[['km', 'Kilometres'], ['mi', 'Miles']]} onChange={x => set({ distUnit: x })} /></Pick>}</Part>
    <Part title="Buzz when rest is over" note={noAlarm ? 'Notifications are off for Halfset, so it only buzzes while the app is open. You can turn them on in the phone settings.' : 'Also with the screen off or another app open.'}><Tabs value={String(restSec)} options={[['0', 'Off'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00'], ['300', '5:00']]} onChange={x => { set({ restSec: Number(x) }); if (x !== '0') allowAlarm().then(y => setNoAlarm(!y)); }} /></Part>
    <Part title="What you use" note="Switched off parts disappear. Nothing you logged is deleted."><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{([['skills', 'Skills'], ['run', 'Running'], ['food', 'Food'], ['sleep', 'Sleep']] as const).map(([x, l]) => <Chip key={x} label={l} icon={hide.includes(x) ? undefined : 'checkmark'} on={!hide.includes(x)} onPress={() => { if (x === 'run' && live && !hide.includes('run')) { setBusyRun(true); return; } setBusyRun(false); set(d => ({ hide: d.hide.includes(x) ? d.hide.filter(y => y !== x) : [...d.hide, x] })); }} />)}</View>{busyRun && live && <T k="med" live>A run is being recorded. Save it or throw it away first.</T>}</Part>
    {!hide.includes('run') && <Part title="Street map behind runs" note="The map comes from OpenFreeMap, which sees which area is shown. With it off, only your route is drawn."><Tabs value={map ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]} onChange={x => { setMap(x === 'on'); setMapOn(x === 'on'); }} />{Platform.OS !== 'web' && <Card style={LIST}><Row icon="download-outline" title="Offline maps" sub="Keep an area on this phone" onPress={() => router.push('/maps')} /></Card>}</Part>}
  </>;
  const right = <>
    <Damaged />
    <Part title="Your log" note={`${account ? `Your workouts are ${HERE} and in your account.` : `Your workouts are only ${HERE}. ${Platform.OS === 'web' ? 'Clearing its data' : 'Deleting the app'} deletes them, so keep a backup file.`}${needsHome() ? ' Safari can also delete them after a week without a visit. To avoid that, save a backup, add Halfset to your home screen, and restore the file there.' : ''}${Platform.OS === 'web' ? '' : ' Your phone\'s own iCloud or Google backup may include Halfset.'}`}><Card style={LIST}>
      {HAS_SERVER && <><Row icon="cloud-outline" title={account ? 'Account and sync' : 'Back up online'} sub={account ? account.email : 'Optional. For a lost phone or a second one'} onPress={() => router.push('/account')} /><Line /></>}
      <Row icon="save-outline" title="Back up everything" sub="A file you can restore from" onPress={() => out(`halfset-${day}.json`, backupText(), 'application/json', backedUp)} /><Line />
      {canCopy && <><Copies onMsg={setMsg} /><Line /></>}
      <Restore onMsg={setMsg} /><Line />
      <Row icon="document-outline" title="Bring history from another app" sub="Strong, Hevy, FitNotes or any CSV" onPress={() => router.push('/history')} /><Line />
      <Row icon="grid-outline" title="Export spreadsheet" sub="Sets, runs, food, sleep and weight as CSV" onPress={() => out(`halfset-${day}.csv`, toCsv(get(), id => getEx(id, lib)?.name ?? id), 'text/csv')} /><Line />
      <Row icon="trash-outline" title="Delete all data" onPress={() => setAsk(true)} />
      {ask && <View style={{ gap: 8, paddingBottom: 10 }}><T k="med">{`Delete every workout, run, meal, night, split, custom exercise and setting ${HERE}${canCopy ? ', with the automatic copies kept here' : ''}? Backup files you saved elsewhere stay.${account ? ' You are signed out, and your online copy stays until you delete the account.' : ''} This cannot be undone.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Keep it" style={{ flex: 1 }} onPress={() => setAsk(false)} /><Btn kind="danger" label="Delete all" style={{ flex: 1 }} onPress={() => { discard(); dropMaps(); dropCopies(); forget(true); wipe(); clearCopies(); router.dismissTo('/'); }} /></View></View>}
      {(!!msg || didSaveFail()) && <View style={{ paddingBottom: 10 }}><T k="med" live>{msg || 'Storage is full. New data is not being saved.'}</T></View>}
    </Card></Part>
    <Part title="About"><Card style={LIST}>
      <Row icon="heart-outline" title="Support Halfset" sub="Everything is free" onPress={() => router.push('/support')} /><Line />
      <Row icon="medkit-outline" title="Safety" open={safe} onPress={() => setSafe(!safe)} right={<Icon name={safe ? 'chevron-up' : 'chevron-down'} size={18} />} />
      {safe && <View style={{ gap: 8, paddingBottom: 12 }}><T>Halfset is a log, not medical advice or coaching. Lifting, calisthenics and running can injure you. Stop if something hurts, use spotters or safeties on heavy lifts, and see a doctor first if you are pregnant, injured or have a condition.</T><T>Set counts are estimates. Half a set for indirect work is a counting convention, not a measurement of your muscles.</T></View>}<Line />
      <Row icon="library-outline" title="Where the numbers come from" onPress={() => router.push('/sources')} /><Line />
      <Row icon="shield-outline" title="Privacy" onPress={() => (HAS_SERVER ? go(`${SITE}/privacy`) : router.push('/privacy'))} /><Line />
      <Row icon="body-outline" title="3D body credits" onPress={() => router.push('/credits')} /><Line />
      <Row icon="code-slash-outline" title="Open-source software" onPress={() => router.push('/licences')} />
      <Problems onMsg={setMsg} />
    </Card><T k="mute">{`Halfset ${VERSION}, build ${BUILD}`}</T></Part>
  </>;
  return <Screen title="Settings" back wide gap={24}><Two left={<View style={{ gap: 24 }}>{left}</View>} right={<View style={{ gap: 24 }}>{right}</View>} /></Screen>;
}

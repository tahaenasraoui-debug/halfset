import { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform, View } from 'react-native';
import { backedUp } from '../lib/backup';
import { autoCopy, canCopy, canFolder, copies, dropFolder, folder, pickFolder, readCopy, type Copy } from '../lib/copies';
import { HERE, NO_ROOM } from '../lib/here';
import { unpack } from '../lib/route';
import { restoreWays } from '../lib/routes';
import { get, keepRoute, restore, safeData } from '../lib/store';
import { when } from '../lib/when';
import { Btn, Icon, Line, Row, T } from './kit';

type Next = ReturnType<typeof safeData> & { routes: Record<string, string>; ways: unknown };
const KEPT = `Nothing was changed. ${NO_ROOM}`;
const LOG = ['sessions', 'runs', 'eats', 'foods', 'sleeps', 'weights', 'trees', 'mine'] as const, say = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Checks the text of a backup. Gives what can be read from it, or what to tell the person. */
function readBackup(txt: string): { next: Next; lost: number } | string {
  let raw: any; try { raw = JSON.parse(txt); } catch { return 'That file is not a Halfset backup.'; }
  const d = safeData(raw), n = (x: unknown) => (x === undefined ? 0 : Array.isArray(x) ? x.length : -1);
  if (raw?.v === 1 && LOG.map(k => raw[k]).some(x => n(x) < 0)) return 'That backup is damaged, so nothing was changed.';
  if (!raw || raw.v !== 1 || (!d.plan && !LOG.some(k => d[k].length) && !Object.keys(d.lib.custom).length && !Object.keys(d.lib.credits).length)) return 'That file is not a Halfset backup.';
  const routes = Object.fromEntries(d.runs.filter(x => x.gps).map(x => [x.id, raw.routes?.[x.id]]).filter((x): x is [string, string] => unpack(x[1]).length > 1));
  return { next: { ...d, routes, ways: raw.ways }, lost: LOG.reduce((a, k) => a + Math.max(0, n(raw[k]) - d[k].length), 0) };
}
function Confirm({ next, lost, onDone }: { next: Next; lost: number; onDone: (msg: string) => void }) {
  const have = get(), what = [say(next.sessions.length, 'workout', 'workouts'), say(next.runs.length, 'run', 'runs'), ...(next.eats.length || have.eats.length ? [say(next.eats.length, 'food entry', 'food entries')] : []), ...(next.sleeps.length || have.sleeps.length ? [say(next.sleeps.length, 'night', 'nights')] : [])];
  const losing = [...(have.eats.length && !next.eats.length ? ['food'] : []), ...(have.sleeps.length && !next.sleeps.length ? ['sleep'] : [])];
  // What is here now is kept as well, so picking the wrong file is not the end of it.
  const go = () => { const kept = autoCopy(true), { routes, ways, ...d } = next, ok = restore(d); if (ok) { for (const [id, x] of Object.entries(routes)) keepRoute(id, x); restoreWays(ways); backedUp(); } onDone(ok ? `Backup restored.${kept ? ' What was here before is now the newest automatic copy.' : ''}` : KEPT); };
  return <View style={{ gap: 8, paddingBottom: 10 }}><T k="med">{`Replace what is ${HERE} with ${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}?${losing.length ? ` The file has no ${losing.join(' and no ')}, so yours will be deleted.` : ''}${lost ? ` ${lost} damaged ${lost === 1 ? 'entry' : 'entries'} in the file cannot be read and will be missing.` : ''}`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => onDone('')} /><Btn label="Replace" style={{ flex: 1 }} onPress={go} /></View></View>;
}
export function Restore({ onMsg }: { onMsg: (s: string) => void }) {
  const [got, setGot] = useState<{ next: Next; lost: number } | null>(null);
  const pick = async () => {
    onMsg('');
    try {
      // Many Android apps label a backup as some other kind of file, which would grey it out. The content is checked below.
      const r = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'android' ? '*/*' : 'application/json', copyToCacheDirectory: true });
      if (r.canceled) return;
      const a = r.assets[0]; if ((a.size ?? 0) > 50e6) throw 0;
      const x = readBackup(Platform.OS === 'web' ? await a.file!.text() : await new File(a.uri).text()); if (typeof x === 'string') { setGot(null); onMsg(x); } else setGot(x);
    } catch { onMsg('That file is not a Halfset backup.'); }
  };
  return <View><Row icon="folder-open-outline" title="Restore a backup" onPress={pick} />{got && <Confirm {...got} onDone={m => { if (m !== KEPT) setGot(null); onMsg(m); }} />}</View>;
}
const told = (at: number) => { const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5); return days === 0 ? `Today at ${when(at, 'time')}` : days === 1 ? `Yesterday at ${when(at, 'time')}` : when(at, 'said'); };
/** The copies the app makes by itself, and on Android a folder that gets them too. */
export function Copies({ onMsg }: { onMsg: (s: string) => void }) {
  const [open, setOpen] = useState(false), [list, setList] = useState<Copy[]>(copies), [got, setGot] = useState<{ name: string; next: Next; lost: number } | null>(null), [out, setOut] = useState(folder);
  if (!canCopy) return null;
  const read = async (c: Copy) => { onMsg(''); let x: ReturnType<typeof readBackup>; try { x = readBackup(await readCopy(c)); } catch { x = 'That copy cannot be read.'; } if (typeof x === 'string') { setGot(null); onMsg(x); } else setGot({ name: c.name, ...x }); };
  const choose = async () => { onMsg(await pickFolder()); setOut(folder()); };
  return <View>
    <Row icon="time-outline" title="Automatic copies" sub={list.length ? `Last one ${told(list[0].at).replace(/^[TY]/, x => x.toLowerCase())}` : 'One a day, kept on this phone'} open={open} onPress={() => { if (!open) { setList(copies()); setOut(folder()); } setOpen(!open); setGot(null); }} right={<Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />} />
    {open && <View style={{ paddingBottom: 10, gap: 4 }}>
      <T k="mute">Halfset copies your whole log once a day and keeps the last five. Tap one to go back to it. Deleting the app deletes them too.</T>
      {list.map(c => <View key={c.name}><Row title={told(c.at)} sub={`${say(c.lifts, 'workout', 'workouts')}, ${say(c.runs, 'run', 'runs')}`} onPress={() => read(c)} />{got?.name === c.name && <Confirm next={got.next} lost={got.lost} onDone={m => { setGot(null); setList(copies()); onMsg(m); }} />}</View>)}
      {canFolder && <><Line />{out ? <View style={{ gap: 8, paddingTop: 8 }}><T k="med">{out.bad ? `The folder "${out.name}" cannot be written any more.` : `Also saved in "${out.name}"`}</T><T k="mute">{out.bad ? 'It may have been moved or deleted. Pick it again.' : `${out.at ? `Last time ${told(out.at).replace(/^[TY]/, x => x.toLowerCase())}. ` : ''}Two files take turns there, so one is always whole.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Another folder" onPress={choose} style={{ flex: 1 }} /><Btn kind="line" label="Stop" say="Stop saving in that folder" onPress={() => { dropFolder(); setOut(null); }} style={{ flex: 1 }} /></View></View>
        : <View style={{ gap: 8, paddingTop: 8 }}><T k="mute">A folder outside the app keeps your log even when the app is deleted.</T><Btn kind="line" icon="folder-outline" label="Also save in a folder" onPress={choose} /></View>}</>}
    </View>}
  </View>;
}

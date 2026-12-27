import { backedUp } from '../lib/backup';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { unpack } from '../lib/route';
import { get, keepRoute, restore, safeData } from '../lib/store';
import { Btn, Row, T } from './kit';

export function Restore({ onMsg }: { onMsg: (s: string) => void }) {
  const [next, setNext] = useState<(ReturnType<typeof safeData> & { routes: Record<string, string> }) | null>(null), [lost, setLost] = useState(0);
  const pick = async () => {
    onMsg('');
    try {
      // Many Android apps label a backup as some other kind of file, which would grey it out. The content is checked below.
      const r = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'android' ? '*/*' : 'application/json', copyToCacheDirectory: true });
      if (r.canceled) return;
      const a = r.assets[0]; if ((a.size ?? 0) > 50e6) throw 0;
      const txt = Platform.OS === 'web' ? await a.file!.text() : await new File(a.uri).text();
      const raw = JSON.parse(txt), d = safeData(raw), n = (x: unknown) => (x === undefined ? 0 : Array.isArray(x) ? x.length : -1);
      const LOG = ['sessions', 'runs', 'eats', 'foods', 'sleeps', 'weights', 'trees', 'mine'] as const;
      if (raw?.v === 1 && LOG.map(k => raw[k]).some(x => n(x) < 0)) { onMsg('That backup is damaged, so nothing was changed.'); return; }
      const bad = raw?.v === 1 ? LOG.reduce((a, k) => a + Math.max(0, n(raw[k]) - d[k].length), 0) : 0;
      if (!raw || raw.v !== 1 || (!d.plan && !LOG.some(k => d[k].length) && !Object.keys(d.lib.custom).length && !Object.keys(d.lib.credits).length)) throw 0;
      const routes = Object.fromEntries(d.runs.filter(x => x.gps).map(x => [x.id, raw.routes?.[x.id]]).filter((x): x is [string, string] => unpack(x[1]).length > 1));
      setNext({ ...d, routes }); setLost(bad);
    } catch { onMsg('That file is not a Halfset backup.'); }
  };
  const have = get(), say = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const what = next ? [say(next.sessions.length, 'workout', 'workouts'), say(next.runs.length, 'run', 'runs'), ...(next.eats.length || have.eats.length ? [say(next.eats.length, 'food entry', 'food entries')] : []), ...(next.sleeps.length || have.sleeps.length ? [say(next.sleeps.length, 'night', 'nights')] : [])] : [];
  const losing = next ? [...(have.eats.length && !next.eats.length ? ['food'] : []), ...(have.sleeps.length && !next.sleeps.length ? ['sleep'] : [])] : [];
  return <View><Row icon="folder-open-outline" title="Restore a backup" onPress={pick} />{next && <View style={{ gap: 8, paddingBottom: 10 }}><T k="med">{`Replace what is on this phone with ${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}?${losing.length ? ` The file has no ${losing.join(' and no ')}, so yours will be deleted.` : ''}${lost ? ` ${lost} damaged ${lost === 1 ? 'entry' : 'entries'} in the file cannot be read and will be missing.` : ''}`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => setNext(null)} /><Btn label="Replace" style={{ flex: 1 }} onPress={() => { const { routes, ...d } = next, ok = restore(d); if (ok) for (const [id, x] of Object.entries(routes)) keepRoute(id, x); if (ok) { backedUp(); setNext(null); } onMsg(ok ? 'Backup restored.' : 'Nothing was changed. This phone\'s storage is full.'); }} /></View></View>}</View>;
}

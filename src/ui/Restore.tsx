import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { unpack } from '../lib/route';
import { keepRoute, restore, safeData } from '../lib/store';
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
      if (raw?.v === 1 && [raw.sessions, raw.runs].some(x => n(x) < 0)) { onMsg('That backup is damaged, so nothing was changed.'); return; }
      const bad = raw?.v === 1 ? n(raw.sessions) + n(raw.runs) - d.sessions.length - d.runs.length : 0;
      if (!raw || raw.v !== 1 || (!d.plan && !d.sessions.length && !d.runs.length && !Object.keys(d.lib.custom).length && !Object.keys(d.lib.credits).length)) throw 0;
      const routes = Object.fromEntries(d.runs.filter(x => x.gps).map(x => [x.id, raw.routes?.[x.id]]).filter((x): x is [string, string] => unpack(x[1]).length > 1));
      setNext({ ...d, routes }); setLost(bad);
    } catch { onMsg('That file is not a Halfset backup.'); }
  };
  return <View><Row icon="folder-open-outline" title="Restore a backup" onPress={pick} />{next && <View style={{ gap: 8, paddingBottom: 10 }}><T k="med">{`Replace what is on this phone with ${next.sessions.length} workouts and ${next.runs.length} runs?${lost ? ` ${lost} damaged ${lost === 1 ? 'entry' : 'entries'} in the file cannot be read and will be missing.` : ''}`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Cancel" style={{ flex: 1 }} onPress={() => setNext(null)} /><Btn label="Replace" style={{ flex: 1 }} onPress={() => { const { routes, ...d } = next, ok = restore(d); if (ok) for (const [id, x] of Object.entries(routes)) keepRoute(id, x); if (ok) setNext(null); onMsg(ok ? 'Backup restored.' : 'Nothing was changed. This phone\'s storage is full.'); }} /></View></View>}</View>;
}

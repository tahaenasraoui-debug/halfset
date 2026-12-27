import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { pace, useDist } from '../lib/dist';
import { useLiveState } from '../lib/live';
import { fmtTime } from '../lib/log';
import { bringGpx, broughtWords, dropWay, useWays } from '../lib/routes';
import { routeOf, useStore } from '../lib/store';
import { Btn, Card, IconBtn, Line, Screen, T } from '../ui/kit';
import { runDay, RunThumb } from '../ui/Runs';

export { ErrorBoundary } from '../ui/Crash';

export default function Routes() {
  const ways = useWays(), { runs } = useStore('runs'), { u, out } = useDist(), going = useLiveState() !== 'none', [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [del, setDel] = useState<string | null>(null), [n, setN] = useState(8);
  const own = useMemo(() => [...runs].filter(r => r.gps && routeOf(r.id)).sort((a, b) => b.at - a.at), [runs]);
  const pick = async () => {
    setMsg('');
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true }); if (r.canceled) return; setBusy(true); await new Promise(f => setTimeout(f, 30));
      const texts: string[] = []; let bad = 0; for (const a of r.assets) { try { if ((a.size ?? 0) > 40e6) throw 0; const x = Platform.OS === 'web' ? await a.file!.text() : await new File(a.uri).text(); if (/<(?:\w+:)?gpx\b/i.test(x.slice(0, 4000))) texts.push(x); else bad++; } catch { bad++; } }
      setMsg(texts.length ? broughtWords(bringGpx(texts), bad) : 'That is not a GPX file. In Strava, open a run on the website and choose Export GPX.');
    } catch { setMsg('The file could not be opened.'); } finally { setBusy(false); }
  };
  // Goes back to the run that is waiting to start, or opens one.
  const follow = (id: string) => router.dismissTo({ pathname: '/run', params: { vs: id } });
  const row = (id: string, name: string, sub: string, i: number, right?: React.ReactNode) => <View key={id}>{i > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center' }}><Pressable accessibilityRole="button" accessibilityLabel={`Follow ${name}, ${sub}`} disabled={going} onPress={() => follow(id)} style={({ pressed }) => ({ flex: 1, minHeight: 68, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}><RunThumb id={id} /><View style={{ flex: 1 }}><T k="med" lines={1}>{name}</T><T k="mute">{sub}</T></View></Pressable>{right}</View></View>;
  return <Screen title="Routes" back>
    <T>{going ? 'You are recording a run. Finish it before you pick a route.' : 'Pick one to see it on the map while you run. With one of your own runs you also race its time.'}</T>
    {!!ways.length && <Card style={{ paddingVertical: 2 }}>{ways.map((w, i) => row(w.id, w.name, `${out(w.km).toFixed(1)} ${u}`, i, del === w.id ? <Btn kind="danger" label="Delete" onPress={() => { dropWay(w.id); setDel(null); }} /> : <IconBtn name="trash-outline" label={`Delete ${w.name}`} onPress={() => setDel(w.id)} />))}</Card>}
    <Btn kind={ways.length || own.length ? 'line' : 'main'} icon="document-outline" label={busy ? 'Reading' : 'Bring GPX files'} disabled={busy} onPress={() => { pick(); }} />
    <T k="mute" live>{msg || 'Strava, Garmin, Komoot and most watches can export GPX. Runs with times go to your log, routes without times go here. Nothing is uploaded.'}</T>
    {!!own.length && <><T k="h2">Your runs</T><Card style={{ paddingVertical: 2 }}>{own.slice(0, n).map((r, i) => row(r.id, `${out(r.km).toFixed(2)} ${u}, ${r.type.toLowerCase()}`, `${runDay(r.at)}, ${fmtTime(r.sec)}, ${pace(r.sec / out(r.km))} /${u}`, i))}</Card>{own.length > n && <Btn kind="line" label="Show older" onPress={() => setN(n + 30)} />}</>}
  </Screen>;
}

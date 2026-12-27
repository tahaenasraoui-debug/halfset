import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useDist } from '../lib/dist';
import { canSave, dropArea, newArea, saveArea, stopSaving, useAreas, useJob, whereAmI } from '../lib/mapFiles';
import { mb, type Area } from '../lib/offmap';
import { lastPlace } from '../lib/routes';
import { AreaPick, type Look } from '../ui/AreaPick';
import { Btn, Card, IconBtn, Input, Line, Screen, T } from '../ui/kit';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';

/** Smaller than this is hardly a run, larger does not fit in one download. */
const LIMITS: [number, number] = [2, 40];
export default function Maps() {
  const ask = useLocalSearchParams<{ lat?: string; lon?: string; km?: string }>(), areas = useAreas(), job = useJob(), t = useTheme(), { u, out } = useDist();
  // A run that asked for its streets, otherwise where the last run began.
  const [start, setStart] = useState<Look | null>(() => { const lat = Number(ask.lat), lon = Number(ask.lon), km = Number(ask.km); if (ask.lat && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 && km > 0) return { lat, lon, km: Math.max(LIMITS[0], Math.min(LIMITS[1], km)) }; const p = lastPlace(); return p && { ...p, km: 10 }; });
  const [look, setLook] = useState<Look | null>(start), [name, setName] = useState(''), [msg, setMsg] = useState(''), [del, setDel] = useState<string | null>(null);
  useEffect(() => { let on = true; whereAmI(false).then(p => { if (on && p) setStart(s => s ?? { ...p, km: 10 }); }); return () => { on = false; }; }, []);
  if (!canSave) return <Screen title="Offline maps" back><T>Saving maps for places without a signal is part of the phone apps.</T></Screen>;
  const find = async () => { setMsg(''); const p = await whereAmI(true); if (p) setStart({ ...p, km: look?.km ?? 10 }); else setMsg('Your location could not be found. Check that Halfset may use it.'); }, now = look ?? start;
  const go = async (a: Area) => { setMsg(''); setMsg((await saveArea(a)) ?? ''); }, size = (km: number) => `${out(km).toFixed(out(km) < 10 ? 1 : 0)} ${u}`;
  return <Screen title="Offline maps" back>
    <T>Save the places you run. Streets, paths and 3D buildings then work with no signal.</T>
    {!!areas.length && <Card style={{ paddingVertical: 6 }}>{areas.map((a, i) => { const now = job?.id === a.id ? job : null; return <View key={a.id}>{i > 0 && <Line />}<View style={{ paddingVertical: 8, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><T k="med">{a.name}</T><T k="mute">{now ? `${Math.floor(now.part * 100)}%, ${mb(now.bytes)}` : a.done ? `${size(a.km)} wide, ${mb(a.bytes)}${a.cut ? '. The outer edge did not fit' : ''}` : 'Not finished'}</T></View>
        {now ? <Btn kind="line" label="Stop" onPress={stopSaving} /> : del === a.id ? <Btn kind="danger" label="Delete" onPress={() => { dropArea(a.id); setDel(null); }} /> : <>{!a.done && <Btn kind="line" label="Continue" disabled={!!job} onPress={() => { go(a); }} />}<IconBtn name="trash-outline" label={`Delete ${a.name}`} onPress={() => setDel(a.id)} /></>}</View>
      {now && <View style={{ height: 6, borderRadius: 3, backgroundColor: t.line, overflow: 'hidden' }}><View style={{ height: 6, width: `${now.part * 100}%`, backgroundColor: t.hot }} /></View>}</View></View>; })}</Card>}
    {!!msg && <T k="med" live>{msg}</T>}
    {start && now ? <><View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T k="h2">Save an area</T><T k="mute">{`${size(now.km)} wide`}</T></View>
      <AreaPick start={start} areas={areas} height={340} limits={LIMITS} onLook={setLook} />
      <T k="mute">Move and zoom the map until your runs fit in the square.</T>
      <Input label="Name of this map" placeholder="Name, such as Home" max={40} value={name} onChange={setName} />
      <Btn icon="download-outline" label="Save this area" disabled={!!job} onPress={() => { const a = newArea(name, now.lat, now.lon, Math.round(now.km * 10) / 10); setName(''); go(a); }} />
      <T k="mute">Up to 50 MB in a big city, far less in the countryside. Keep this app open until it is done.</T></> : <T k="h2">Save an area</T>}
    <Btn kind={start ? 'text' : 'main'} icon="locate-outline" label="Go to where I am" onPress={() => { find(); }} />
  </Screen>;
}

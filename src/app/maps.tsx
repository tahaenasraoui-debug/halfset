import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { canSave, dropArea, newArea, saveArea, stopSaving, useAreas, useJob, whereAmI } from '../lib/mapFiles';
import { mb, SIZES, type Area } from '../lib/offmap';
import { unpack } from '../lib/route';
import { get, routeOf } from '../lib/store';
import { AreaPick } from '../ui/AreaPick';
import { Btn, Card, Chip, IconBtn, Input, Line, Screen, T } from '../ui/kit';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';

const lastRun = () => { const r = [...get().runs].reverse().find(x => x.gps && routeOf(x.id)), p = r && unpack(routeOf(r.id))[0]; return p ? { lat: p.lat, lon: p.lon } : null; };
export default function Maps() {
  const areas = useAreas(), job = useJob(), t = useTheme(), [start, setStart] = useState<{ lat: number; lon: number } | null>(lastRun), [mid, setMid] = useState(start), [km, setKm] = useState(10), [name, setName] = useState(''), [msg, setMsg] = useState(''), [del, setDel] = useState<string | null>(null);
  useEffect(() => { let on = true; whereAmI(false).then(p => { if (on && p) { setStart(s => s ?? p); setMid(s => s ?? p); } }); return () => { on = false; }; }, []);
  if (!canSave) return <Screen title="Offline maps" back><T>Street maps, and saving them, are part of the phone apps.</T></Screen>;
  const find = async () => { setMsg(''); const p = await whereAmI(true); if (p) { setStart(p); setMid(p); } else setMsg('Your location could not be found. Check that Halfset may use it.'); };
  const go = async (a: Area) => { setMsg(''); setMsg((await saveArea(a)) ?? ''); };
  return <Screen title="Offline maps" back>
    <T>Save the places you run. Streets and 3D buildings then work with no signal.</T>
    {!!areas.length && <Card style={{ paddingVertical: 6 }}>{areas.map((a, i) => { const now = job?.id === a.id ? job : null; return <View key={a.id}>{i > 0 && <Line />}<View style={{ paddingVertical: 8, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><T k="med">{a.name}</T><T k="mute">{now ? `${Math.floor(now.part * 100)}%, ${mb(now.bytes)}` : a.done ? `${a.km} km wide, ${mb(a.bytes)}${a.cut ? '. The outer edge did not fit' : ''}` : 'Not finished'}</T></View>
        {now ? <Btn kind="line" label="Stop" onPress={stopSaving} /> : del === a.id ? <Btn kind="danger" label="Delete" onPress={() => { dropArea(a.id); setDel(null); }} /> : <>{!a.done && <Btn kind="line" label="Continue" disabled={!!job} onPress={() => { go(a); }} />}<IconBtn name="trash-outline" label={`Delete ${a.name}`} onPress={() => setDel(a.id)} /></>}</View>
      {now && <View style={{ height: 6, borderRadius: 3, backgroundColor: t.line, overflow: 'hidden' }}><View style={{ height: 6, width: `${now.part * 100}%`, backgroundColor: t.hot }} /></View>}</View></View>; })}</Card>}
    {!!msg && <T k="med" live>{msg}</T>}
    <T k="h2">Save an area</T>
    {start ? <><AreaPick start={start} km={km} height={320} onMove={setMid} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{SIZES.map(x => <Chip key={x} label={`${x} km`} on={km === x} onPress={() => { if (mid) setStart(mid); setKm(x); }} />)}</View>
      <Input label="Name of this map" placeholder="Name, such as Home" max={40} value={name} onChange={setName} />
      <Btn icon="download-outline" label="Save this area" disabled={!!job || !mid} onPress={() => { if (mid) { const a = newArea(name, mid.lat, mid.lon, km); setName(''); go(a); } }} />
      <T k="mute">Up to 50 MB in a big city, far less in the countryside. Keep this app open until it is done.</T></> : null}
    <Btn kind={start ? 'text' : 'main'} icon="locate-outline" label="Go to where I am" onPress={() => { find(); }} />
  </Screen>;
}

import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { readHistory, toSessions, type History } from '../lib/history';
import { allExercises, set, useStore } from '../lib/store';
import { getEx } from '../lib/volume';
import { Btn, Card, Icon, Line, Row, Screen, T, Tabs } from '../ui/kit';
import { Picker } from '../ui/Picker';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';
const date = (n: number) => new Date(n).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
export default function HistoryImport() {
  const { lib, sessions, unit } = useStore('lib', 'sessions', 'unit'), t = useTheme();
  const [h, setH] = useState<History | null>(null), [map, setMap] = useState<Record<string, string | null>>({}), [u, setU] = useState(unit), [err, setErr] = useState(''), [sheet, setSheet] = useState<string | null>(null), [done, setDone] = useState<number | null>(null), [busy, setBusy] = useState(false), [raw, setRaw] = useState(''), [order, setOrder] = useState<'day' | 'month'>('day');
  const pick = async () => {
    setErr('');
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'ios' ? ['public.comma-separated-values-text', 'public.plain-text'] : '*/*', copyToCacheDirectory: true });
      if (r.canceled) return;
      setBusy(true);
      const a = r.assets[0]; if ((a.size ?? 0) > 30e6) throw 0;
      const txt = Platform.OS === 'web' ? await a.file!.text() : await new File(a.uri).text(), x = readHistory(txt, allExercises(lib)); if (!x) throw 0;
      setRaw(txt); setOrder('day'); setH(x); setMap(Object.fromEntries(x.names.map(n => [n.raw, n.sure ? n.ex : null])));
    } catch { setErr('No workouts found in that file. Export a CSV from the other app and pick that file.'); } finally { setBusy(false); }
  };
  const kind = (id: string) => getEx(id, lib)?.kind;
  const found = useMemo(() => (h ? toSessions(h, map, u, kind) : []), [h, map, u, lib]);
  const have = useMemo(() => { const s = new Set<string>(); for (const x of sessions) { s.add(x.id); s.add(`${Math.floor(x.start / 60000)}`); } return s; }, [sessions]);
  const fresh = found.filter(s => !have.has(s.id) && !have.has(`${Math.floor(s.start / 60000)}`)), again = found.length - fresh.length;
  if (done !== null) return <Screen title="Imported" back footer={<Btn label="See them in the log" onPress={() => router.dismissTo('/log')} />}><T>{`${done} ${done === 1 ? 'workout is' : 'workouts are'} in your log. Volume, records and last time's numbers use them now.`}</T></Screen>;
  if (!h) return <Screen title="Import history" back>
    <T>Export your workouts as a CSV file from the other app, then pick it here. Made for exports from Strong, Hevy and FitNotes. Others work if each row is one set.</T>
    <Btn icon="document-outline" label={busy ? 'Reading' : 'Choose CSV file'} disabled={busy} onPress={pick} />{!!err && <Card><T k="med">{err}</T></Card>}
  </Screen>;
  const left = h.names.filter(n => !map[n.raw]), hits = Object.values(map).reduce<Record<string, number>>((o, x) => (x ? { ...o, [x]: (o[x] ?? 0) + 1 } : o), {}), named = h.names.filter(n => map[n.raw]), twice = named.filter(n => hits[map[n.raw]!] > 1).sort((a, b) => (map[a.raw]! < map[b.raw]! ? -1 : 1)), yes = named.filter(n => hits[map[n.raw]!] === 1), lost = left.reduce((a, n) => a + n.sets, 0), times = h.rows.reduce((m, r) => [Math.min(m[0], r.at), Math.max(m[1], r.at)], [Infinity, -Infinity]);
  const row = (n: History['names'][number], i: number) => <View key={n.raw}>{i > 0 && <Line />}<Row title={map[n.raw] ? getEx(map[n.raw]!, lib)?.name ?? n.raw : n.raw} sub={map[n.raw] ? `${n.raw}, ${n.sets} ${n.sets === 1 ? 'set' : 'sets'}` : `${n.sets} ${n.sets === 1 ? 'set' : 'sets'}${n.ex ? `. Maybe ${getEx(n.ex, lib)?.name}` : ''}`} onPress={() => setSheet(n.raw)} right={<Icon name="create-outline" size={18} color={t.mute} />} /></View>;
  return (
    <>
      <Screen title="Check the names" back footer={<View style={{ gap: 6 }}>{lost > 0 && <T k="mute">{`${lost} ${lost === 1 ? 'set' : 'sets'} of ${left.length} ${left.length === 1 ? 'lift' : 'lifts'} without a match will be left out. Match them now if you want them: a second import skips workouts that are already in your log.`}</T>}<Btn label={fresh.length ? `Import ${fresh.length} ${fresh.length === 1 ? 'workout' : 'workouts'}` : 'Nothing new to import'} disabled={!fresh.length} onPress={() => { if (set(d => ({ sessions: [...d.sessions, ...fresh].sort((a, b) => a.start - b.start) }))) setDone(fresh.length); }} /></View>}>
        <T>{`From ${date(times[0])} to ${date(times[1])}.${again ? ` ${again} ${again === 1 ? 'workout is' : 'workouts are'} already in your log.` : ''}${h.skipped ? ` ${h.skipped} ${h.skipped === 1 ? 'row' : 'rows'} had no reps, such as cardio, and ${h.skipped === 1 ? 'is' : 'are'} left out.` : ''}${h.undated ? ` ${h.undated} ${h.undated === 1 ? 'row has' : 'rows have'} a date that is in the future or cannot be read, and ${h.undated === 1 ? 'is' : 'are'} left out.` : ''}`}</T>
        {h.guessedDates && <View style={{ gap: 8 }}><T k="h2">Dates in this file are</T><Tabs value={order} options={[['day', 'Day/month'], ['month', 'Month/day']]} onChange={x => { setOrder(x); const y = readHistory(raw, allExercises(lib), x); if (y) setH(y); }} /><T k="mute">Check that the range above is right.</T></View>}
        {h.needsUnit && <View style={{ gap: 8 }}><T k="h2">Weights in this file are in</T><Tabs value={u} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange={setU} /></View>}
        {!!left.length && <Card style={{ paddingVertical: 8 }}><T k="h2">Which lift is this?</T>{left.map(row)}</Card>}
        {!!twice.length && <Card style={{ paddingVertical: 8 }}><T k="h2">Counted as one lift</T><T k="mute">These have different names in your file. Tap one if it should be another lift.</T>{twice.map(row)}</Card>}
        {!!yes.length && <Card style={{ paddingVertical: 8 }}><T k="h2">Matched</T>{yes.map(row)}</Card>}
      </Screen>
      <Picker open={!!sheet} title={sheet ?? ''} suggest={h.names.find(n => n.raw === sheet)?.options ?? []} onClose={() => setSheet(null)} onPick={id => sheet && setMap(m => ({ ...m, [sheet]: id }))} />
    </>
  );
}

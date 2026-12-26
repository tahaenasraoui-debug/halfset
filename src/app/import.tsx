import { replacePlan } from '../lib/session';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PATTERNS } from '../data/patterns';
import { nameOf, parseProgram, repeats, toRows, type Found, type FoundDay } from '../lib/importer';
import { LIMITS, nextTraining, retarget, type Plan, type PlanDay } from '../lib/plan';
import { readImage } from '../lib/ocr';
import { allExercises, uid, useStore } from '../lib/store';
import { getEx, patternOf } from '../lib/volume';
import { Btn, Card, Icon, IconBtn, Input, Line, Screen, Stepper, T } from '../ui/kit';
import { Picker } from '../ui/Picker';
import { useTheme } from '../ui/theme';

export { ErrorBoundary } from '../ui/Crash';
const TYPE: [RegExp, string][] = [[/full/i, 'F'], [/upper/i, 'U'], [/lower/i, 'L'], [/anterior/i, 'A'], [/posterior/i, 'P'], [/torso/i, 'T'], [/limb/i, 'M'], [/push/i, 'S'], [/pull/i, 'X'], [/leg/i, 'G']];
/** Rest days are spread between sessions, not piled at the end. */
export function withRest(days: PlanDay[], len: number): PlanDay[] {
  const out: PlanDay[] = [], rest = Math.max(0, len - days.length); let used = 0;
  days.forEach((d, i) => { out.push(d); const due = Math.round(((i + 1) * rest) / days.length); while (used < due) { out.push({ type: '-', name: 'Rest', items: [] }); used++; } });
  return out;
}
export default function Import() {
  const { lib, plan } = useStore('lib', 'plan'), t = useTheme(), all = allExercises(lib);
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [days, setDays] = useState<FoundDay[] | null>(null), [typed, setTyped] = useState(''), [len, setLen] = useState(7), [sheet, setSheet] = useState<[number, number] | null>(null), [text, setText] = useState(false), [title, setTitle] = useState('');
  const show = (d: FoundDay[]) => { if (!d.length) return setErr('No exercises found. Crop to the part with exercise names and sets, or type the program in.'); setErr(''); setLen(Math.max(7, d.length)); setDays(d); };
  const pick = async () => {
    setErr('');
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, orderedSelection: true, quality: 1 });
      if (r.canceled) return;
      const pages: string[][] = []; setTitle('');
      for (const [i, a] of r.assets.entries()) { setBusy(`Reading ${i + 1} of ${r.assets.length}`); pages.push(toRows(await readImage(a.uri))); }
      show(parseProgram(pages, all));
    } catch (e) { const code = (e as { code?: string })?.code; setErr(code === 'ERR_IMAGE' ? 'That picture could not be opened. Try another screenshot, or type the program in.' : `The text reader did not work, so this is not about your picture. Type the program in for now, and report this: ${code ?? String((e as Error)?.message ?? e).slice(0, 120)}`); } finally { setBusy(''); }
  };
  const item = (d: number, k: number, p: Partial<Found> | null) => setDays(x => x!.map((y, i) => (i !== d ? y : { ...y, items: p ? y.items.map((z, j) => (j === k ? { ...z, ...p } : z)) : y.items.filter((_, j) => j !== k) })).filter(y => y.items.length));
  if (!days || !days.length) return (
    <Screen title="Import a program" back>
      <T>Pick screenshots of your program from any app or notes. They are read on this device and never uploaded.</T>
      {busy ? <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><ActivityIndicator color={t.ink} /><T k="med">{busy}</T></Card> : <Btn icon="image-outline" label="Choose screenshots" onPress={pick} />}
      {!!err && <Card><T k="med">{err}</T></Card>}
      {text ? <View style={{ gap: 8 }}><Input label="Program text" multiline max={16000} value={typed} onChange={setTyped} placeholder={'Upper A\nLat pulldown 3x8-10\nKelso shrug 2x10'} style={{ minHeight: 170, textAlignVertical: 'top' }} /><Btn kind="line" label="Read text" disabled={!typed.trim()} onPress={() => { const n = repeats(typed), d = parseProgram([typed.split('\n').filter(l => !repeats(l))], all); show(d); setTitle(nameOf(typed) ?? ''); if (n && d.length) setLen(Math.max(n, d.length)); }} /></View> : <Btn kind="text" label="Type or paste it instead" onPress={() => setText(true)} />}
    </Screen>
  );
  const open = days.flatMap(d => d.items).filter(i => !i.sure).length;
  const save = () => {
    const names = days.map((d): PlanDay => ({ type: TYPE.find(x => x[0].test(d.name))?.[1] ?? 'F', name: d.name, items: d.items.filter(i => i.ex).map(i => ({ ex: i.ex!, sets: Math.min(LIMITS.sets, Math.max(1, i.sets)), lo: i.lo, hi: Math.max(i.lo, i.hi), ...(i.link ? { link: true } : {}) })) }));
    // The text said which day each session is on, so the rest days stay where they were.
    const at = days.map(d => d.at ?? 0), fixed = at.every((x, i) => x > (at[i - 1] ?? 0) && x <= len), placed = (): PlanDay[] => Array.from({ length: len }, (_, i) => names[at.indexOf(i + 1)] ?? { type: '-', name: 'Rest', items: [] });
    const p: Plan = { name: title || 'Imported split', splitId: `import-${uid()}`, days: fixed ? placed() : withRest(names, len), next: 0, targets: {}, reps: {} };
    replacePlan(retarget({ ...p, next: nextTraining(p, 0) })); router.dismissTo('/plan');
  };
  return (
    <>
      <Screen title="Check it" back footer={<View style={{ gap: 6 }}>{open > 0 && <T k="mute">{`${open} ${open === 1 ? 'line needs' : 'lines need'} a check before you can save.`}</T>}<Btn label={plan ? 'Replace my split with this' : 'Save split'} disabled={open > 0} onPress={save} /></View>}>
        <T>Compare this with your program. Anything unclear is marked, and nothing is saved until you say so.</T>
        {days.map((d, a) => <Card key={a} style={{ gap: 6 }}><Input label="Day name" value={d.name} onChange={s => setDays(x => x!.map((y, i) => (i === a ? { ...y, name: s } : y)))} />
          {d.items.map((i, b) => { const e = i.ex ? getEx(i.ex, lib) : null; return <View key={b} style={{ gap: 4 }}>{b > 0 && <Line />}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -10 }}>{!i.sure && <View style={{ marginRight: 8 }}><Icon name="alert-circle" color={t.hot} /></View>}<View style={{ flex: 1 }}><T k="med">{e?.name ?? 'Not recognised'}</T><T k="mute">{`Read as "${i.raw}"`}</T></View><IconBtn name="create-outline" label={`Change ${i.raw}`} onPress={() => setSheet([a, b])} /><IconBtn name="trash-outline" label={`Remove ${i.raw}`} onPress={() => item(a, b, null)} /></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -10 }}><Stepper label={`sets of ${i.raw}`} value={i.sets} max={LIMITS.sets} onChange={sets => item(a, b, { sets })} /><T k="mute">{`sets of ${i.lo === i.hi ? i.lo : `${i.lo} to ${i.hi}`}`}</T></View>
            {!i.sure && <View style={{ gap: 6 }}><T k="mute">{!i.ex ? 'Pick the right exercise or remove the line.' : i.guessed ? 'No set count found, so check the number of sets.' : 'Close match. Check the exercise.'}</T>{i.ex ? <Btn kind="line" label="This is right" onPress={() => item(a, b, { sure: true })} /> : <Btn kind="line" label="Pick exercise" onPress={() => setSheet([a, b])} />}</View>}
          </View>; })}</Card>)}
        {days.length >= LIMITS.days && <T k="mute">{`Halfset keeps up to ${LIMITS.days} days. Check that none of yours are missing.`}</T>}
        <Card><T k="h2">How often it repeats</T><View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -10 }}><Stepper label="days" value={len} min={days.length} max={LIMITS.days} onChange={setLen} /><T>{`days for ${days.length} ${days.length === 1 ? 'session' : 'sessions'}`}</T></View><T k="mute">Weekly volume depends on this.</T></Card>
      </Screen>
      <Picker open={!!sheet} title="Which exercise is it?" suggest={sheet ? days[sheet[0]]?.items[sheet[1]]?.options : []} onClose={() => setSheet(null)} onPick={id => { if (!sheet) return; const e = getEx(id, lib)!, old = days[sheet[0]].items[sheet[1]], [lo, hi] = PATTERNS[e.pattern] ? patternOf(e).reps : [6, 10]; item(sheet[0], sheet[1], { ex: id, sure: true, ...(old.lo ? {} : { lo, hi }) }); }} />
    </>
  );
}

import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { NUTRIENTS, N_AT, type Nutrient } from '../data/nutrients';
import { changeAims, dayKey, FLOOR, kcalOf, mealOf, of, proteinFor, show, sum, unpackN, type Eat } from '../lib/food';
import { cleanNum, cleanText, tidyNum } from '../lib/log';
import { AIM, set, uid, useStore } from '../lib/store';
import { many } from '../lib/when';
import { AddFood } from './AddFood';
import { Fill } from './Fill';
import { Btn, Card, DayPick, Icon, IconBtn, Input, Line, T, Two, useWide } from './kit';
import { Sheet } from './Sheet';
import { useTheme } from './theme';
import { useNow } from './useNow';

const Bar = ({ part, h = 6, over }: { part: number; h?: number; over?: boolean }) => { const t = useTheme(); return <Fill part={part} h={h} color={over ? t.ink : t.hot} />; };
const PARTS: [Nutrient['group'], string][] = [['carb', 'Carbs in detail'], ['fat', 'Fats'], ['mineral', 'Minerals'], ['vitamin', 'Vitamins'], ['other', 'Other']];
const stamp = () => Date.now();
export function FoodDay() {
  const { eats, aims } = useStore('eats', 'aims'), t = useTheme(), wide = useWide(), now = useNow(60000), [day, setDay] = useState<number | null>(null), on = day ?? now, [add, setAdd] = useState<'find' | 'scan' | null>(null), [edit, setEdit] = useState<Eat | null>(null), [aim, setAim] = useState(false), [more, setMore] = useState(false), [meal, setMeal] = useState(false);
  const key = dayKey(on), list = eats.filter(e => dayKey(e.at) === key).sort((a, b) => a.at - b.at), { n, known } = sum(list);
  const eve = new Date(on); eve.setHours(12, 0, 0, 0); eve.setDate(eve.getDate() - 1); const prior = dayKey(eve.getTime()), before = eats.filter(e => dayKey(e.at) === prior);
  const at = () => { if (day === null || dayKey(day) === dayKey(now)) return stamp(); const d = new Date(day); d.setHours(12, 0, 0, 0); return Math.max(d.getTime(), (list.at(-1)?.at ?? 0) + 1000); };
  const kcal = Math.round(of(n, 'kcal')), left = aims.kcal ? aims.kcal - kcal : null;
  const again = () => { const base = at(); set(d => ({ eats: [...d.eats, ...before.map((e, i) => ({ ...e, id: uid() + i, at: base + i }))] })); };
  return <>
    <Two left={<>
    <DayPick at={on} onChange={d => setDay(dayKey(d) === dayKey(Date.now()) ? null : d)} />
    <Card style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${kcal} calories${aims.kcal ? ` of ${aims.kcal}` : ''}. Change targets`} onPress={() => setAim(true)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }}><View style={{ flexGrow: 1 }}><T k="big">{many(kcal)}</T><T k="mute">{aims.kcal ? `of ${many(aims.kcal)} kcal${left! > 0 ? `, ${many(left!)} to go` : ''}` : 'kcal'}</T></View><View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="flag-outline" size={18} color={t.mute} /><T k="mute">{aims.kcal || aims.protein ? 'Targets' : 'Set targets'}</T></View></Pressable>
      {!!aims.kcal && <Bar part={kcal / aims.kcal} over={kcal > aims.kcal * 1.12} h={8} />}
      <View style={{ flexDirection: 'row', gap: 12 }}>{(['protein', 'carbs', 'fat'] as const).map(k => { const v = Math.round(of(n, k)), a = aims[k]; return <View key={k} style={{ flex: 1, gap: 4 }}><T k="mute">{NUTRIENTS[N_AT[k]].name}</T><T k="num">{`${v} g`}</T>{!!a && <><Bar part={v / a} /><T k="mute">{`of ${a} g`}</T></>}</View>; })}</View>
    </Card>
    <View style={{ flexDirection: 'row', gap: 8 }}><Btn icon="add" label="Add food" onPress={() => setAdd('find')} style={{ flex: 1 }} /><Btn kind="line" icon="barcode-outline" label="Scan" say="Scan a barcode" onPress={() => setAdd('scan')} /></View>
    {!list.length && !!before.length && <Btn kind="line" icon="copy-outline" label="Same as the day before" onPress={again} />}
    </>} right={<>
    {wide && !list.length && <T k="mute" style={{ paddingTop: 12 }}>What you eat shows up here.</T>}
    {!!list.length && <Card style={{ paddingVertical: 4 }}>{list.map((e, i) => { const a = unpackN(e.n); return <View key={e.id}>{i > 0 && <Line />}<View style={{ flexDirection: 'row', alignItems: 'center' }}><Pressable accessibilityRole="button" accessibilityLabel={`${e.name}, ${e.amt}, ${Math.round(of(a, 'kcal'))} calories. Change`} onPress={() => setEdit(e)} style={{ flex: 1, minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><T k="med" lines={2}>{e.name}</T><T k="mute" lines={1}>{`${e.g ? `${e.amt}, ` : ''}${Math.round(of(a, 'protein'))} g protein`}</T></View><T k="num">{many(Math.round(of(a, 'kcal')))}</T></Pressable><IconBtn name="close" label={`Remove ${e.name}`} color={t.mute} onPress={() => set(d => ({ eats: d.eats.filter(x => x.id !== e.id) }))} /></View></View>; })}</Card>}
    {list.length > 1 && <Btn kind="text" icon="bookmark-outline" label="Save some of this as a meal" onPress={() => setMeal(true)} />}
    {!!list.length && <Card style={{ paddingVertical: 4 }}><Pressable accessibilityRole="button" aria-expanded={more} onPress={() => setMore(!more)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="med">Vitamins, minerals and the rest</T></View><Icon name={more ? 'chevron-up' : 'chevron-down'} size={18} color={t.mute} /></Pressable>
      {more && <View style={{ gap: 16, paddingBottom: 12 }}>{!NUTRIENTS.some((x, i) => PARTS.some(p => p[0] === x.group) && n[i] !== null) ? <T k="mute">Quick entries only hold calories, protein, carbs and fat. Add a food from the list to see the rest.</T> : PARTS.map(([g, title]) => <View key={g} style={{ gap: 8 }}><T k="h2">{title}</T>{NUTRIENTS.map((x, i) => (x.group !== g ? null : <View key={x.id} style={{ gap: 3 }}><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><T>{x.name}</T></View><T k="mute" c={n[i] === null ? t.mute : t.ink}>{`${show(n[i], x.unit)}${x.dv && n[i] !== null ? `, ${Math.round((n[i]! / x.dv) * 100)}%${x.max ? ' of limit' : ''}` : ''}`}</T></View>{!!x.dv && n[i] !== null && <Bar part={n[i]! / x.dv} h={4} over={!!x.max && n[i]! > x.dv} />}{n[i] !== null && known[i] < list.length && <T k="mute" style={{ fontSize: 13, lineHeight: 16 }}>{`Known for ${known[i]} of ${list.length} foods, so the real amount may be higher`}</T>}</View>))}</View>)}<T k="mute">Percentages use the US daily values for adults. Your own needs can differ.</T></View>}</Card>}
    </>} />
    <AddFood open={!!add || !!edit} edit={edit} scan={add === 'scan'} at={at} onClose={() => { setAdd(null); setEdit(null); }} />
    <Sheet open={aim} onClose={() => setAim(false)} title="Daily targets" fit>{aim && <Targets onDone={() => setAim(false)} />}</Sheet>
    <Sheet open={meal} onClose={() => setMeal(false)} title="Save as a meal" fit>{meal && <Meal list={list} onDone={() => setMeal(false)} />}</Sheet>
  </>;
}
function Targets({ onDone }: { onDone: () => void }) {
  const { aims, weights } = useStore('aims', 'weights'), [v, setV] = useState<Record<string, string>>(() => Object.fromEntries((['kcal', 'protein', 'carbs', 'fat'] as const).map(k => [k, aims[k] ? String(aims[k]) : '']))), kg = [...weights].sort((a, b) => b.at - a.at)[0]?.kg, tip = kg ? proteinFor(kg) : null;
  const val = (k: keyof typeof AIM) => (v[k] ? cleanNum(v[k], 99999, 0) : null), bad = (Object.keys(AIM) as (keyof typeof AIM)[]).find(k => { const x = val(k); return x !== null && (x < AIM[k][0] || x > AIM[k][1]); });
  const [p, c, f] = [val('protein'), val('carbs'), val('fat')], low = !val('kcal') && !!p && !!c && !!f && kcalOf(p, c, f) < FLOOR;
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    <T k="mute">All optional. An empty box is not tracked.</T>
    {([['kcal', 'Calories'], ['protein', 'Protein, g'], ['carbs', 'Carbs, g'], ['fat', 'Fat, g']] as const).map(([k, l]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T style={{ flex: 1 }}>{l}</T><Input numeric label={l} max={5} value={v[k]} onChange={x => setV(o => ({ ...o, [k]: tidyNum(x, 99999, 0) }))} style={{ width: 130 }} /></View>)}
    {tip && String(tip) !== v.protein && <Btn kind="line" label={`Use ${tip} g protein`} onPress={() => setV(o => ({ ...o, protein: String(tip) }))} />}
    <T k="mute">{tip ? 'About 1.6 g of protein per kg of body weight covers most lifters.' : 'About 1.6 g of protein per kg of body weight covers most lifters. Log your weight and Halfset works it out.'}</T>
    {bad && <T k="med" live>{bad === 'kcal' && (val('kcal') ?? 0) < AIM.kcal[0] ? 'Halfset does not take targets under 1,200 kcal. Going that low needs a doctor or dietitian.' : `Use a number from ${AIM[bad][0]} to ${AIM[bad][1]}.`}</T>}
    {!bad && low && <T k="med" live>{`These add up to about ${kcalOf(p!, c!, f!)} kcal. Halfset does not take targets under 1,200 kcal. Going that low needs a doctor or dietitian.`}</T>}
    <Btn label="Save" disabled={!!bad || low} onPress={() => { if (set(d => ({ aims: changeAims(d.aims, { kcal: val('kcal'), protein: val('protein'), carbs: val('carbs'), fat: val('fat') }, Date.now()) }))) onDone(); }} />
  </ScrollView>;
}
function Meal({ list, onDone }: { list: Eat[]; onDone: () => void }) {
  const t = useTheme(), [on, setOn] = useState<Set<string>>(() => new Set()), [name, setName] = useState(''), picked = list.filter(e => on.has(e.id));
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    <T k="mute">Tick what belongs together. Next time it is one tap.</T>
    <Card style={{ paddingVertical: 4 }}>{list.map((e, i) => <View key={e.id}>{i > 0 && <Line />}<Pressable accessibilityRole="checkbox" aria-checked={on.has(e.id)} accessibilityLabel={e.name} onPress={() => setOn(s => { const x = new Set(s); if (!x.delete(e.id)) x.add(e.id); return x; })} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={on.has(e.id) ? 'checkbox' : 'square-outline'} color={on.has(e.id) ? t.hot : t.mute} /><View style={{ flex: 1 }}><T lines={1}>{e.name}</T><T k="mute">{e.amt}</T></View></Pressable></View>)}</Card>
    <Input label="Name of the meal" placeholder="Name, such as Breakfast" value={name} onChange={setName} />
    <Btn label="Save meal" disabled={!picked.length || !name.trim()} onPress={() => { if (set(d => ({ foods: [...d.foods, mealOf(cleanText(name, 60).trim(), picked, `food-${uid()}`, Date.now())] }))) onDone(); }} />
  </ScrollView>;
}

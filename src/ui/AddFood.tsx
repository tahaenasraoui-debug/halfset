import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { NUTRIENTS, N_AT } from '../data/nutrients';
import { askable, cleanCode, goodCode, lookUp, searchFoods } from '../lib/barcode';
import { find, kcalOf, of, pack, portion, recents, scale, toFood, unpackN, type Amounts, type Book, type Eat, type Food } from '../lib/food';
import { loadBook } from '../lib/foodDb';
import { NO_ROOM } from '../lib/here';
import { cleanNum, cleanText, tidyNum } from '../lib/log';
import { get, set, uid, useStore } from '../lib/store';
import { Btn, Chip, Icon, Input, Line, T } from './kit';
import { ROWS } from './Picker';
import { canScan, Scan } from './Scan';
import { Sheet } from './Sheet';
import { useTheme } from './theme';

type View_ = { v: 'find' } | { v: 'amount'; food: Food; edit?: Eat } | { v: 'quick' } | { v: 'scan' } | { v: 'own'; code?: string; why?: string };
const short = (f: Food) => { const a = unpackN(f.n), g = f.por[0]?.[1] ?? 100, x = scale(a, g / 100); return `${Math.round(of(x, 'kcal'))} kcal, ${Math.round(of(x, 'protein'))} g protein in ${f.por[0]?.[0] ?? '100 g'}`; };
/** The food an entry came from. When that is gone, the entry itself is enough to change its weight. */
export const foodOf = (e: Eat, foods: Food[], book: Book | null): Food => foods.find(f => f.id === e.ref) ?? (e.ref && book?.by.get(e.ref) ? toFood(book.by.get(e.ref)!) : { id: e.ref ?? '', name: e.name, n: pack(scale(unpackN(e.n), e.g ? 100 / e.g : 1)), por: [], at: e.at });
export function AddFood({ open, at, edit, scan, onClose }: { open: boolean; /** The moment it is logged for. */ at: () => number; edit?: Eat | null; scan?: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={edit ? 'Change amount' : 'Add food'} fit={!!edit}>{open && <Body key={edit?.id ?? 'new'} at={at} edit={edit ?? null} scan={!!scan} onClose={onClose} />}</Sheet>;
}
type Net = Omit<Food, 'id' | 'at'>;
const FULL = `Not saved. ${NO_ROOM}`, WHY = { offline: 'Searching online needs a connection.', busy: 'Open Food Facts is busy. Try again in a minute.', wait: 'That was a lot of searches. Try again in a minute.' }, LANG = () => { try { return Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2).toLowerCase(); } catch { return 'en'; } };
const FoodRow = ({ name, sub, onPress }: { name: string; sub: string; onPress: () => void }) => { const t = useTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={`${name}. ${sub}`} onPress={onPress} style={({ pressed }) => ({ minHeight: 60, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}><View style={{ flex: 1 }}><T k="med" lines={2}>{name}</T><T k="mute" lines={1}>{sub}</T></View><Icon name="add" size={20} color={t.mute} /></Pressable>; };
/** Keeps a product on this phone from now on. One that is there already is used as it is. Null when the phone is full. */
function keepFood(x: Net): Food | null { const have = x.code ? get().foods.find(f => f.code === x.code) : undefined; if (have) return have; const f: Food = { ...x, id: `food-${uid()}`, at: Date.now() }; return set(d => ({ foods: [...d.foods, f] })) ? f : null; }
/** Packaged foods by name, from Open Food Facts. Asks only after a tap. */
function Online({ q, onFood }: { q: string; onFood: (f: Food) => void }) {
  const [got, setGot] = useState<{ q: string; foods?: Net[]; why?: keyof typeof WHY } | null>(null), [busy, setBusy] = useState(''), here = got?.q === q ? got : null;
  const go = async () => { setBusy(q); const r = await searchFoods(q, LANG()); setGot('foods' in r ? { q, foods: r.foods } : { q, why: r.why }); setBusy(''); };
  const [full, setFull] = useState(false), pick = (x: Net) => { const f = keepFood(x); if (f) onFood(f); else setFull(true); };
  if (askable(q).length < 2) return null;
  return <View style={{ gap: 8, paddingTop: 12 }}>{full && <T k="med" live>{FULL}</T>}
    {here?.foods ? <><T k="h2">{here.foods.length ? 'Packaged foods' : 'Nothing found online'}</T>{!!here.foods.length && <T k="mute">From Open Food Facts, written by volunteers. Check them against the label.</T>}<View>{here.foods.map((f, i) => <View key={f.code ?? `${f.name}${i}`}>{i > 0 && <Line />}<FoodRow name={f.name} sub={short({ ...f, id: '', at: 0 })} onPress={() => pick(f)} /></View>)}</View></>
      : <><Btn kind="line" icon="globe-outline" label={busy === q ? 'Searching' : 'Search packaged foods online'} disabled={!!busy} onPress={go} />{here?.why ? <T k="med" live>{WHY[here.why]}</T> : <T k="mute">Sends only the words you typed to Open Food Facts.</T>}</>}
  </View>;
}
const useLate = (eats: Eat[]) => useMemo(() => recents(eats.filter(e => e.g > 0)), [eats]);
/** The letters show at once, the list follows when the phone has time. */
function useHits(typed: string, late: Eat[], foods: Food[], book: Book | null): Food[] { const q = useDeferredValue(typed); return useMemo(() => (q.trim() ? find(q, book, foods, late.map(e => e.ref ?? '')) : late.map(e => foodOf(e, foods, book))), [q, late, foods, book]); }
function Body({ at, edit, scan, onClose }: { at: () => number; edit: Eat | null; scan: boolean; onClose: () => void }) {
  const { eats, foods } = useStore('eats', 'foods'), [book, setBook] = useState<Book | null>(null), [bad, setBad] = useState(false), [q, setQ] = useState(''), [added, setAdded] = useState('');
  const [view, setView] = useState<View_>(() => (edit ? (edit.g ? { v: 'amount', food: foodOf(edit, get().foods, null), edit } : { v: 'quick' }) : scan ? { v: 'scan' } : { v: 'find' }));
  useEffect(() => { let on = true; loadBook().then(b => { if (on) setBook(b); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, []);
  const late = useLate(eats), hits = useHits(q, late, foods, book);
  const back = () => (edit ? onClose() : setView({ v: 'find' }));
  const save = (e: Eat, what: string) => { const ok = set(d => ({ eats: edit ? d.eats.map(x => (x.id === edit.id ? e : x)) : [...d.eats, e] })); if (!ok) return; if (edit) return onClose(); setAdded(what); setQ(''); setView({ v: 'find' }); };
  const pick = (food: Food) => { setAdded(''); setView({ v: 'amount', food }); };
  if (view.v === 'amount') return <Amount food={view.food} was={edit ?? late.find(e => e.ref && e.ref === view.food.id) ?? null} editing={!!edit} mine={foods.some(f => f.id === view.food.id)} onBack={back} onSave={(g, amt) => save(portion(view.food, g, amt, edit?.at ?? at(), edit?.id ?? uid()), view.food.name)} />;
  if (view.v === 'quick') return <Quick was={edit} onBack={back} onSave={(name, n) => save({ id: edit?.id ?? uid(), at: edit?.at ?? at(), name, g: 0, amt: 'Quick entry', n: pack(n) }, name)} />;
  if (view.v === 'own') return <Own code={view.code} why={view.why} start={q} onBack={back} onSave={f => { if (set(d => ({ foods: [...d.foods, f] }))) pick(f); }} />;
  if (view.v === 'scan') return <Code onBack={back} onFood={pick} onOwn={(code, why) => setView({ v: 'own', code, why })} />;
  return <View style={{ flex: 1, gap: 8 }}>
    <Input label="Search foods" placeholder="Search foods" value={q} onChange={setQ} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Chip icon="barcode-outline" label="Barcode" onPress={() => setView({ v: 'scan' })} /><Chip icon="flash-outline" label="Quick entry" onPress={() => setView({ v: 'quick' })} /><Chip icon="add" label="New" onPress={() => setView({ v: 'own' })} /></View>
    {!!added && <T k="med" live>{`Added ${added}.`}</T>}
    {!q.trim() && !!hits.length && <T k="mute">Eaten lately</T>}
    <FlatList data={hits} keyExtractor={(f, i) => f.id || `${f.name}${i}`} keyboardShouldPersistTaps="handled" {...ROWS} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} ItemSeparatorComponent={Line}
      ListEmptyComponent={<View style={{ paddingVertical: 20, gap: 12 }}><T k="mute">{!q.trim() ? '7,448 foods work without a connection. What you eat often shows up here.' : bad ? 'The food list could not be opened. Your own foods and quick entries still work.' : !book ? 'Opening the food list' : `Nothing called "${q.trim()}" in the built-in list. Try one plain word, such as rice.`}</T>{!!q.trim() && !!book && <Btn kind="line" icon="add" label="Add it from the label" onPress={() => setView({ v: 'own' })} />}</View>}
      ListFooterComponent={q.trim() ? <Online q={q.trim()} onFood={pick} /> : undefined} renderItem={({ item }) => <FoodRow name={item.name} sub={short(item)} onPress={() => pick(item)} />} />
  </View>;
}
const Four = ({ n }: { n: Amounts }) => <View style={{ flexDirection: 'row' }}>{(['kcal', 'protein', 'carbs', 'fat'] as const).map(k => <View key={k} style={{ flex: 1 }}><T k="num">{Math.round(of(n, k))}</T><T k="mute">{k === 'kcal' ? 'kcal' : k}</T></View>)}</View>;
function Amount({ food, was, editing, mine, onBack, onSave }: { food: Food; was: Eat | null; editing: boolean; mine: boolean; onBack: () => void; onSave: (g: number, amt: string) => void }) {
  const opts: [string, number][] = [...food.por.slice(0, 5), ['grams', 1]], [o, setO] = useState(() => (was ? opts.length - 1 : 0)), [x, setX] = useState(() => String(was ? Math.round(was.g * 10) / 10 : opts.length > 1 ? 1 : 100)), [sure, setSure] = useState(false);
  const last = o === opts.length - 1, v = cleanNum(x, 10000, 2), g = Math.min(20000, (v ?? 0) * opts[o][1]);
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
    <T k="med">{food.name}</T>
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Input numeric label={last ? 'Grams' : 'How many'} max={7} value={x} onChange={s => setX(tidyNum(s, 10000, 2))} style={{ width: 110 }} /><T style={{ flex: 1 }}>{last ? 'grams' : `x ${opts[o][0]}, ${Math.round(g)} g`}</T></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{opts.map(([l, w], i) => <Chip key={i} label={i === opts.length - 1 ? 'Grams' : l} on={i === o} onPress={() => { if (i === o) return; setX(i === opts.length - 1 ? String(Math.round(g * 10) / 10 || 100) : '1'); setO(i); void w; }} />)}</View>
    <Four n={scale(unpackN(food.n), g / 100)} />
    <Btn label={editing ? 'Save' : 'Add'} disabled={!g} onPress={() => onSave(g, last ? `${Math.round(g * 10) / 10} g` : `${v} x ${opts[o][0]}`)} />
    <Btn kind="text" label="Back" onPress={onBack} />
    {mine && !editing && (sure ? <Btn kind="danger" label="Delete it. Days you ate it stay as they are" onPress={() => { set(d => ({ foods: d.foods.filter(f => f.id !== food.id) })); onBack(); }} /> : <Btn kind="text" label="Delete this food" onPress={() => setSure(true)} />)}
  </ScrollView>;
}
const Num = ({ label, value, onChange, max = 2000 }: { label: string; value: string; onChange: (s: string) => void; max?: number }) => <View style={{ width: '47%', flexGrow: 1, gap: 4 }}><T k="mute">{label}</T><Input numeric label={label} max={7} value={value} onChange={s => onChange(tidyNum(s, max, 2))} /></View>;
function Quick({ was, onBack, onSave }: { was: Eat | null; onBack: () => void; onSave: (name: string, n: Amounts) => void }) {
  const a = was && unpackN(was.n), [name, setName] = useState(was && was.name !== 'Quick entry' ? was.name : ''), [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map(k => [k, a && a[N_AT[k]] !== null ? String(a[N_AT[k]]) : ''])));
  const g = (k: string) => (v[k] ? cleanNum(v[k], 9999, 2) : null), p = g('protein'), c = g('carbs'), f = g('fat'), own = g('kcal'), guess = p || c || f ? Math.round(kcalOf(p ?? 0, c ?? 0, f ?? 0)) : null, kcal = own ?? guess;
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    <Input label="Name" placeholder="Name, if you like" value={name} onChange={setName} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{([['kcal', 'Calories'], ['protein', 'Protein, g'], ['carbs', 'Carbs, g'], ['fat', 'Fat, g']] as const).map(([k, l]) => <Num key={k} label={l} max={9999} value={v[k]} onChange={x => setV(o => ({ ...o, [k]: x }))} />)}</View>
    {own === null && guess !== null && <T k="mute">{`Counted as ${guess} kcal.`}</T>}
    <Btn label={was ? 'Save' : 'Add'} disabled={!kcal && !p} onPress={() => onSave(cleanText(name, 100).trim() || 'Quick entry', NUTRIENTS.map(x => (x.id === 'kcal' ? kcal : ['protein', 'carbs', 'fat'].includes(x.id) ? g(x.id) : null)))} />
    <Btn kind="text" label="Back" onPress={onBack} />
  </ScrollView>;
}
const LABEL: [string, string][] = [['kcal', 'Calories'], ['protein', 'Protein, g'], ['carbs', 'Carbs, g'], ['fat', 'Fat, g'], ['fiber', 'Fiber, g'], ['sugar', 'Sugar, g'], ['sat', 'Saturated fat, g'], ['salt', 'Salt, g']];
const made = (): { id: string; at: number } => ({ id: `food-${uid()}`, at: Date.now() });
function Own({ code, why, start, onBack, onSave }: { code?: string; why?: string; start: string; onBack: () => void; onSave: (f: Food) => void }) {
  const [name, setName] = useState(start), [per, setPer] = useState('100'), [v, setV] = useState<Record<string, string>>({}), g = (k: string) => (v[k] ? cleanNum(v[k], 9999, 2) : null), w = cleanNum(per, 2000, 1), title = cleanText(name, 100).trim();
  const main = (g('protein') ?? 0) + (g('carbs') ?? 0) + (g('fat') ?? 0), odd = !!w && main > w * 1.05;
  const save = () => { if (!w || !title) return; const n = NUTRIENTS.map(x => { const y = x.id === 'sodium' ? (g('salt') === null ? null : g('salt')! * 393) : g(x.id); return y === null ? null : (y * 100) / w; }); if (n[0] === null) n[0] = (kcalOf(g('protein') ?? 0, g('carbs') ?? 0, g('fat') ?? 0) * 100) / w; onSave({ ...made(), name: title, n: pack(n), por: w === 100 ? [] : [['1 serving', w]], ...(code ? { code } : {}) }); };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    {!!why && <T k="med" live>{why}</T>}
    <Input label="Name of the food" placeholder="Name" max={100} value={name} onChange={setName} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T style={{ flex: 1 }}>The numbers below are for this many grams</T><Input numeric label="Grams the numbers are for" max={6} value={per} onChange={s => setPer(tidyNum(s, 2000, 1))} style={{ width: 96 }} /></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{LABEL.map(([k, l]) => <Num key={k} label={l} max={9999} value={v[k] ?? ''} onChange={x => setV(o => ({ ...o, [k]: x }))} />)}</View>
    {odd && <T k="med" live>{`That is ${Math.round(main)} g of protein, carbs and fat in ${w} g. Check the numbers.`}</T>}
    <Btn label="Save food" disabled={!title || !w || odd || (g('kcal') === null && !main)} onPress={save} />
    <Btn kind="text" label="Back" onPress={onBack} />
  </ScrollView>;
}
function Code({ onBack, onFood, onOwn }: { onBack: () => void; onFood: (f: Food) => void; onOwn: (code: string, why: string) => void }) {
  const [x, setX] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const go = async (raw: string) => {
    const code = cleanCode(raw), have = get().foods.find(f => f.code === code); if (have) return onFood(have); setBusy(true); setMsg(''); const r = await lookUp(code); setBusy(false);
    if ('food' in r) { const f = keepFood(r.food); if (f) onFood(f); else setMsg(FULL); return; }
    if (r.why === 'unknown') return onOwn(code, 'This product is not known yet. Copy the label once and Halfset remembers it.');
    setX(code); setMsg(r.why === 'offline' ? 'A new barcode needs a connection. Ones you scanned before work without.' : 'Open Food Facts is busy. Try again in a minute.');
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
    {canScan && !busy && !msg && <Scan onCode={go} />}
    {busy && <T k="med" live>Looking it up</T>}{!!msg && <><T k="med" live>{msg}</T>{!!x && <Btn kind="line" label="Copy the label instead" onPress={() => onOwn(cleanCode(x), '')} />}</>}
    <View style={{ flexDirection: 'row', gap: 8 }}><Input label="Barcode number" placeholder="Or type the number" code max={14} value={x} onChange={s => setX(s.replace(/\D/g, ''))} style={{ flex: 1 }} /><Btn label="Look up" disabled={busy || !goodCode(x)} onPress={() => go(x)} /></View>
    <T k="mute">Packaged foods come from Open Food Facts, written by volunteers. Check them against the label. Only the barcode number is sent.</T>
    <Btn kind="text" label="Back" onPress={onBack} />
  </ScrollView>;
}

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BOUNDS, cleanNum, cleanText } from '../../lib/log';
import { isRest, LIMITS, type PlanDay, type PlanItem } from '../../lib/plan';
import { defaultItem, editDays, shift, swapEverywhere, without } from '../../lib/session';
import { useStore } from '../../lib/store';
import { getEx, volumeOf, fmt } from '../../lib/volume';
import { GROUPS } from '../../data/muscles';
import { Btn, Card, IconBtn, Input, Screen, Stepper, T } from '../../ui/kit';
import { useTheme } from '../../ui/theme';
import { Picker } from '../../ui/Picker';

export { ErrorBoundary } from '../../ui/Crash';
function Rep({ value, label, onSave }: { value: number; label: string; onSave: (n: number) => void }) {
  const [x, setX] = useState(String(value));
  return <Input numeric label={label} max={4} value={x} onChange={s => setX(s.replace(/\D/g, ''))} onBlur={() => { const n = cleanNum(x, 200); if (n && n > 0) onSave(n); else setX(String(value)); }} style={{ width: 54, textAlign: 'center', paddingHorizontal: 4 }} />;
}
export default function Day() {
  const i = Number(useLocalSearchParams<{ i: string }>().i), { plan, lib } = useStore('plan', 'lib'), t = useTheme(), [sheet, setSheet] = useState<number | 'add' | null>(null), [also, setAlso] = useState<[string, string] | null>(null);
  const d = plan?.days[i];
  if (!plan || !d || isRest(d)) return <Screen title="Day not found" back><T>This day is not part of your split any more.</T></Screen>;
  const up = (f: (d: PlanDay) => PlanDay) => editDays((x, k) => (k === i ? f(x) : x));
  const item = (k: number, p: Partial<PlanItem>) => up(x => ({ ...x, items: x.items.map((y, j) => (j === k ? { ...y, ...p } : y)) }));
  const rest = also ? plan.days.filter((x, k) => k !== i && x.items.some(y => y.ex === also[0])).length : 0;
  const everywhere = () => { if (also) swapEverywhere(also[0], also[1]); setAlso(null); };
  const v = volumeOf(d.items.reduce<Record<string, number>>((o, x) => ({ ...o, [x.ex]: (o[x.ex] ?? 0) + x.sets }), {}), lib).groups;
  return (
    <>
      <Screen title={d.name} back>
        <Input label="Day name" value={d.name} max={BOUNDS.name} onChange={s => up(x => ({ ...x, name: cleanText(s, BOUNDS.name) }))} onBlur={() => { if (!d.name.trim()) up(x => ({ ...x, name: 'Day' })); }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>{GROUPS.filter(g => v[g.id]).sort((a, b) => v[b.id] - v[a.id]).map(g => <View key={g.id} style={{ flexDirection: 'row', width: '46%' }}><View style={{ flex: 1 }}><T k="mute">{g.name}</T></View><T k="mute">{fmt(v[g.id])}</T></View>)}{!d.items.length && <T k="mute">Nothing here yet.</T>}</View>
        {rest > 0 && <Card style={{ gap: 8 }}><T k="med" live>{`${getEx(also![0], lib)?.name} is on ${rest} other ${rest === 1 ? 'day' : 'days'} too.`}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Leave it" onPress={() => setAlso(null)} style={{ flex: 1 }} /><Btn label="Swap it there too" onPress={everywhere} style={{ flex: 1 }} /></View></Card>}
        {d.items.map((x, k) => {
          const name = getEx(x.ex, lib)?.name ?? 'Removed exercise';
          return <Card key={`${x.ex}-${k}`} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -8 }}><View style={{ flex: 1 }}><T k="med">{name}</T></View><IconBtn name="arrow-up" label={`Move ${name} up`} disabled={!k} onPress={() => up(y => ({ ...y, items: shift(y.items, k, -1) }))} />{!!d.items[k + 1] && <IconBtn name="link-outline" color={x.link ? t.hot : undefined} label={x.link ? `Undo superset of ${name}` : `Superset ${name} with the next lift`} onPress={() => item(k, { link: !x.link || undefined })} />}<IconBtn name="swap-horizontal" label={`Swap ${name}`} onPress={() => setSheet(k)} /><IconBtn name="trash-outline" label={`Remove ${name}`} onPress={() => up(y => ({ ...y, items: without(y.items, k) }))} /></View>
            {x.link && d.items[k + 1] && <T k="mute">{`Superset with ${getEx(d.items[k + 1].ex, lib)?.name ?? 'the next lift'}`}</T>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><View style={{ marginLeft: -10 }}><Stepper label={`sets of ${name}`} value={x.sets} max={LIMITS.sets} onChange={sets => item(k, { sets })} /></View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T k="mute">sets of</T><Rep key={`l${x.lo}`} label="Lowest reps" value={x.lo} onSave={lo => item(k, { lo, hi: Math.max(lo, x.hi) })} /><T k="mute">to</T><Rep key={`h${x.hi}`} label="Highest reps" value={x.hi} onSave={hi => item(k, { hi, lo: Math.min(hi, x.lo) })} /></View></View>
          </Card>;
        })}
        <Btn kind="line" icon="add" label="Add exercise" disabled={d.items.length >= LIMITS.items} onPress={() => setSheet('add')} />
      </Screen>
      <Picker open={sheet !== null} swap={typeof sheet === 'number' ? d.items[sheet]?.ex : null} onClose={() => setSheet(null)} onPick={id => (sheet === 'add' ? up(x => ({ ...x, items: [...x.items, defaultItem(id)] })) : typeof sheet === 'number' && (setAlso([d.items[sheet].ex, id]), item(sheet, { ...defaultItem(id), sets: d.items[sheet].sets, link: d.items[sheet].link })))} />
    </>
  );
}

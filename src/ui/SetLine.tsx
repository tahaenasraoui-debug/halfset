import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, useWindowDimensions, View } from 'react-native';
import type { Kind } from '../data/exercises';
import { BOUNDS, cleanNum, EXTRA, extraOf, markOf, tidyNum, type Extra, type SetRow } from '../lib/log';
import { fromUnit, toUnit } from '../lib/store';
import { Btn, Chip, Icon, Input, T } from './kit';
import { NATIVE, OUT, useCalm } from './motion';
import { useTheme } from './theme';

/** On very narrow screens the number still has to fit whole, so everything around it gives way. */
export const useCols = () => { const w = useWindowDimensions().width; return w < 280 ? { n: 28, tick: 44, gap: 4, size: 15 } : w < 350 ? { n: 44, tick: 52, gap: 4, size: 20 } : { n: 44, tick: 56, gap: 6, size: 22 }; };
const show = (n: number | null) => (n === null ? '' : String(n));
function Num({ value, max, dec, label, onSave, onEmpty, placeholder }: { onEmpty: () => void; value: number | null; max: number; dec: number; label: string; onSave: (n: number | null) => void; placeholder: string }) {
  const { size } = useCols(), [txt, setTxt] = useState(show(value));
  // Follow changes made elsewhere, such as the weight carried over from set 1.
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); if (cleanNum(txt, max, dec) !== value) setTxt(show(value)); }
  // Saved on every key, so ticking a set right after typing never logs the old number.
  return <Input numeric label={label} max={7} value={txt} placeholder={placeholder} onChange={s => { const c = tidyNum(s, max, dec); setTxt(c); onSave(cleanNum(c, max, dec)); }} onBlur={() => { setTxt(show(value)); if (value === null) onEmpty(); }} style={{ flex: 1, minWidth: 0, textAlign: 'center', paddingHorizontal: size < 20 ? 1 : 4, fontSize: size }} />;
}
/** The check mark lands when a set is ticked by hand. Only that one row pays for it. */
function Pop({ children }: { children: ReactNode }) {
  const calm = useCalm(), [x] = useState(() => new Animated.Value(calm ? 1 : 0.6));
  useEffect(() => { const a = Animated.timing(x, { toValue: 1, duration: 140, easing: OUT, useNativeDriver: NATIVE }); a.start(); return () => a.stop(); }, [x]);
  return <Animated.View style={{ transform: [{ scale: x }] }}>{children}</Animated.View>;
}
export const KIND_LABEL: Record<Kind, (u: string) => string> = { load: u => u, body: u => `+${u}`, assist: u => `help ${u}`, hold: u => `+${u}` };

/** "80 kg x 8", "+10 kg x 8", "20 kg help x 8", "12 reps" */
export const setText = (s: SetRow, kind: Kind, unit: 'kg' | 'lb') => { const r = kind === 'hold' ? `${s.r} s` : `${s.r}`; return s.w ? `${kind === 'load' || kind === 'assist' ? '' : '+'}${toUnit(s.w, unit)} ${unit}${kind === 'assist' ? ' help' : ''} x ${r}` : kind === 'hold' ? `${s.r} seconds` : `${s.r} reps`; };
export const SetLine = memo(function SetLine({ row, n, kind, unit, name, extras, onChange, onTick, onExtra, onRemove }: { /** Has a drop set or the like after it, which a warm-up cannot have. */ extras?: boolean; row: SetRow; n: number; kind: Kind; unit: 'kg' | 'lb'; name: string; onChange: (p: Partial<SetRow>) => void; onTick: () => void; onExtra: (x: Extra) => void; onRemove: () => void }) {
  const t = useTheme(), last = useRef(0), lost = useRef(false), col = useCols(), [open, setOpen] = useState(false), extra = extraOf(row);
  // Clearing a field takes the tick away. Typing a new number gives it back.
  const empty = () => { if (row.done) { lost.current = true; onChange({ done: false }); } };
  const save = (p: Partial<SetRow>) => { const x = { ...row, ...p }, back = lost.current && (x.r ?? 0) > 0 && (kind !== 'load' || x.w !== null); if (back) lost.current = false; onChange(back ? { ...p, done: true } : p); };
  const id = row.warm ? `${name} warm-up` : extra ? `${name} ${EXTRA[extra].name.toLowerCase()} after set ${n}` : `${name} set ${n}`;
  const pick = (f: () => void) => { setOpen(false); f(); };
  const can = (row.r ?? 0) > 0 && (kind !== 'load' || row.w !== null);
  const [why, setWhy] = useState(false), [hit, setHit] = useState(false), check = <Icon name="checkmark" size={26} color={row.done ? (t.dark ? '#1A0A08' : '#FFFFFF') : t.ink} />;
  const tick = () => { if (!can) return setWhy(true); const now = Date.now(); if (now - last.current < 400) return; last.current = now; lost.current = false; setHit(!row.done); onTick(); };
  return (
    <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: col.gap }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${id}, set type`} aria-expanded={open} onPress={() => setOpen(!open)} style={{ width: col.n, height: 48, alignItems: 'center', justifyContent: 'center' }}><T k="num" c={markOf(row) ? t.hot : t.mute}>{markOf(row) || n}</T></Pressable>
      <Num label={`${id} weight`} placeholder={kind === 'load' ? '–' : 'BW'} value={toUnit(row.w, unit)} max={unit === 'lb' ? 2204 : BOUNDS.w} dec={2} onSave={x => save({ w: fromUnit(x, unit) })} onEmpty={() => { if (kind === 'load') empty(); }} />
      <Num label={`${id} ${kind === 'hold' ? 'seconds' : 'reps'}`} placeholder="0" value={row.r} max={kind === 'hold' ? BOUNDS.hold : BOUNDS.r} dec={0} onSave={r => save({ r })} onEmpty={empty} />
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${id} done`} aria-checked={row.done} aria-disabled={!can} onPress={tick} style={({ pressed }) => ({ width: col.tick, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: row.done ? t.hot : t.ink, backgroundColor: row.done ? t.hot : 'transparent', opacity: can ? (pressed ? 0.6 : 1) : 0.3 })}>{hit && row.done ? <Pop>{check}</Pop> : check}</Pressable>
    </View>
    {why && !can && <T k="med" live>{kind === 'load' && row.w === null ? 'Enter the weight first.' : `Enter the ${kind === 'hold' ? 'seconds' : 'reps'} first.`}</T>}
    {open && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingBottom: 4 }}>
      {extra ? (Object.keys(EXTRA) as Extra[]).map(x => <Chip key={x} label={EXTRA[x].name} on={x === extra} onPress={() => pick(() => onChange({ how: x === 'drop' ? undefined : x }))} />)
        : row.warm ? <Chip label="Make it a working set" onPress={() => pick(() => onChange({ warm: false }))} />
        : <>{!extras && <Chip label="Warm-up" onPress={() => pick(() => onChange({ warm: true }))} />}{(Object.keys(EXTRA) as Extra[]).map(x => <Chip key={x} icon="add" label={EXTRA[x].name} onPress={() => pick(() => onExtra(x))} />)}</>}
      {(!!extra || !!row.warm) && <Btn kind="text" label="Remove" say={`Remove ${id}`} onPress={() => pick(onRemove)} />}
    </View>}</View>
  );
});

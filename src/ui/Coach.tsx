import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { coach, withTip } from '../lib/coach';
import { DAY_MS } from '../lib/log';
import { isRest } from '../lib/plan';
import { editDays } from '../lib/session';
import { get, set, useStore } from '../lib/store';
import { Btn, Card, T } from './kit';

const KEY = 'halfset:tips';
const read = (): Record<string, number> => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
/** The one suggestion that fits right now, if any. */
export function Coach() {
  const { sessions, plan, lib, light } = useStore('sessions', 'plan', 'lib', 'light'), [quiet, setQuiet] = useState(read), [day] = useState(() => Date.now()), [did, setDid] = useState('');
  const tip = useMemo(() => coach(sessions, plan, lib, day, quiet, light), [sessions, plan, lib, day, quiet, light]);
  const hush = (days: Record<string, number>) => { const q = Object.fromEntries(Object.entries({ ...quiet, ...Object.fromEntries(Object.entries(days).map(([k, n]) => [k, Date.now() + n * DAY_MS])) }).filter(([, at]) => at > Date.now())); try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* It only comes back sooner. */ } setQuiet(q); };
  if (!tip) return did ? <T k="mute" live>{did}</T> : null;
  // After a change nothing else is suggested for a while, so it can show what it does.
  const yes = () => { const p = get().plan; if (!p) return; if (tip.kind === 'light') { set({ light: Math.max(1, Math.round((p.days.filter(d => !isRest(d)).length * 7) / p.days.length)) }); setDid(''); } else { const days = withTip(p, tip, lib); editDays((d, i) => days[i] ?? d); setDid('Changed. Undo it any time under Split.'); } hush({ [tip.id]: 42, all: 21 }); };
  return <Card style={{ gap: 8 }}><T k="h2">{tip.title}</T><T k="mute">{tip.why}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Not now" say={`Not now. ${tip.title}`} onPress={() => hush({ [tip.id]: 28, all: 3 })} style={{ flex: 1 }} /><Btn kind="line" label={tip.label} onPress={yes} style={{ flex: 2 }} /></View></Card>;
}

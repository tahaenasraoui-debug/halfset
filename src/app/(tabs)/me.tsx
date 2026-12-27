import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import { FACES } from '../../data/muscleArt';
import { GROUPS } from '../../data/muscles';
import { useDist } from '../../lib/dist';
import { BANDS, bandFor, brain, form, FORMS, LEAST, lungs, muscleGrowth, nextBand, RUN_WEEK, stepsDone, stomach } from '../../lib/growth';
import { DAY_MS, doneSets } from '../../lib/log';
import { hm, perDay } from '../../lib/sleep';
import { set, useStoreWhen, type Area } from '../../lib/store';
import { fmt, volumeOf } from '../../lib/volume';
import { Btn, Card, Icon, IconBtn, Line, Screen, T, Two, useWide, type IconName } from '../../ui/kit';
import { Fill } from '../../ui/Fill';
import { Later } from '../../ui/Later';
import { Living, lifeKeys } from '../../ui/Man';
import type { Focus } from '../../ui/livingScene';
import { Links } from '../../ui/Links';
import { useTheme } from '../../ui/theme';
import { useNow } from '../../ui/useNow';

export { ErrorBoundary } from '../../ui/Crash';
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Opens the right side of the page, also when the other one was open last. */
const fuel = (of: 'food' | 'sleep') => router.push({ pathname: '/fuel', params: { of, n: Date.now() } });
/** The person's stats, as a person. */
export default function Me() {
  const focused = useIsFocused(), { sessions, lib, runs, sleeps, eats, aims, trees, hide, wear, tier } = useStoreWhen(focused, 'sessions', 'lib', 'runs', 'sleeps', 'eats', 'aims', 'trees', 'hide', 'wear', 'tier'), t = useTheme(), now = useNow(600000), { height } = useWindowDimensions(), { u, out } = useDist(), [focus, setFocus] = useState<Focus>('all');
  const m = muscleGrowth(sessions, lib, now), l = lungs(runs, now), b = brain(sleeps, aims, now), s = stomach(eats, aims, now);
  const n = stepsDone(sessions, trees), band = bandFor(n), next = nextBand(n), worn = Math.min(band, wear ?? band), week = volumeOf(doneSets(sessions, now - 7 * DAY_MS), lib), sets = Object.values(doneSets(sessions, now - 7 * DAY_MS)).reduce((x, y) => x + y, 0);
  const f = form({ body: m.body.built, steps: n, lungs: l.built, brain: b.built, stomach: s.built }, hide), [first] = useState(tier);
  // Kept, so a break or a deleted workout never takes an animal away.
  useEffect(() => { if (focused && f.tier > tier) set({ tier: f.tier }); }, [focused, f.tier, tier]);
  const goal = FORMS[tier + 1], part = goal ? Math.min(0.99, Math.max(0, (f.score - FORMS[tier].at) / (goal.at - FORMS[tier].at))) : 1;
  const see = (x: Area) => !hide.includes(x), life = { muscles: lifeKeys(m.muscles), body: m.body.built, lungs: l, brain: b, stomach: s, band: band >= 0 && !hide.includes('skills') ? BANDS[worn].color : null };
  const nights = perDay(sleeps, now, 7).filter((x): x is number => x !== null), top = GROUPS.filter(g => week.groups[g.id]).sort((x, y) => week.groups[y.id] - week.groups[x.id]).slice(0, 2), long = Math.max(0, ...Object.values(m.weeks).map(x => x ?? 0)), km = runs.filter(r => r.at > now - 7 * DAY_MS).reduce((x, r) => x + r.km, 0);
  const parts: { id: Focus; area?: Area; name: string; icon: IconName; big: string; line: string; how: string; go: () => void; act: string }[] = [
    { id: 'muscles', name: 'Muscles', icon: 'barbell-outline', big: plural(sets, 'set'), line: sets ? `this week. Most: ${top.map(g => `${g.name.toLowerCase()} ${fmt(week.groups[g.id])}`).join(', ')}` : 'this week', how: `Each muscle grows and gains color with every week it gets at least 3 sets. One huge session does almost nothing.${long ? ` Your longest trained has ${plural(long, 'week')}.` : ''}`, go: () => router.push('/volume'), act: 'Weekly volume' },
    { id: 'band', area: 'skills', name: 'Bandana', icon: 'git-network-outline', big: band >= 0 ? BANDS[band].name : 'None yet', line: `${plural(n, 'skill step')} done${next ? `, ${next.at - n} more for ${next.name.toLowerCase()}` : ''}`, how: 'Each finished skill step brings the next color closer. It counts what is in your log, so a break never costs you a color.', go: () => router.push('/skills'), act: 'Skill trees' },
    { id: 'lungs', area: 'run', name: 'Lungs', icon: 'footsteps-outline', big: `${Math.round(l.weeks[7])} min`, line: `of running this week${km ? `, ${fmt(out(km))} ${u}` : ''}`, how: `They breathe deeper with every week you run. ${RUN_WEEK} minutes counts as a full week.`, go: () => router.push('/cardio'), act: 'Running' },
    { id: 'stomach', area: 'food', name: 'Stomach', icon: 'nutrition-outline', big: aims.kcal || aims.protein ? `${s.week} of 7 days` : 'No target', line: aims.kcal || aims.protein ? 'on your own target this week' : 'Set one under Fuel to bring it to life', how: 'It warms up on days you land near your own target. Eating far too little counts as a miss, the same as far too much, and a day under 1,200 calories never counts.', go: () => fuel('food'), act: 'Food' },
    { id: 'brain', area: 'sleep', name: 'Brain', icon: 'moon-outline', big: nights.length ? hm(nights.reduce((x, y) => x + y, 0) / nights.length) : 'No sleep logged', line: nights.length ? `a night this week, target ${hm(aims.sleep)}` : 'One tap at night, one in the morning', how: `Every good night adds connections, and they stay. ${plural(b.good, 'good night')} so far.`, go: () => fuel('sleep'), act: 'Sleep' },
  ];
  const shown = parts.filter(p => !p.area || see(p.area)), sel = shown.find(p => p.id === focus) ?? null, wide = useWide(), tall = Math.round(wide ? Math.min(640, Math.max(320, height - 330)) : Math.min(460, Math.max(280, height * 0.5)));
  return <Screen title="You" wide front={!!sel && sel.id !== 'muscles'} top={sel?.id ?? 'all'} right={wide ? undefined : <IconBtn name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />}><Two left={<>
    {focused ? <Later hold={<View style={{ height: tall }} />}><Living key={tier} tier={tier} life={life} muscles={m.muscles} focus={sel?.id ?? 'all'} height={tall} rise={56} label={`Your body. ${shown.map(p => `${p.name}: ${p.big} ${p.line}`).join('. ')}`} /></Later> : <View style={{ height: tall }} />}
    {!sel && <Card style={{ gap: 12 }}>
      <View accessible accessibilityLabel={`${FORMS[tier].name}. ${goal ? `${Math.round(part * 100)}% of the way to ${goal.name.toLowerCase()}` : 'The last form'}`} style={{ gap: 12 }}>
        <View><T k="h2">{tier > first ? `He turned into a ${FORMS[tier].name.toLowerCase()}!` : FORMS[tier].name}</T><T k="mute">{goal ? `${Math.round(part * 100)}% of the way to ${goal.name.toLowerCase()}` : 'Nothing above a polar bear.'}</T></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{FORMS.map((x, i) => <View key={x.name} style={{ alignItems: 'center', width: '16%' }}><Image source={FACES[i] as ImageSourcePropType} tintColor={i > tier ? t.line : undefined} style={{ width: 46, height: 46 }} /><View style={{ width: '80%' }}><Fill h={4} part={i < tier || !goal ? 1 : i === tier ? part : 0} /></View></View>)}</View>
      </View>
      <T k="mute">{shown.length < LEAST ? `All five parts count the same. A ${shown.length > 1 ? 'polar bear' : 'bear'} takes ${shown.length > 1 ? 'three' : 'two'}, and you can switch more on in Settings.` : 'All five parts count the same.'} He never turns back.</T>
    </Card>}
    </>} right={<>
    {sel && <Card style={{ gap: 10 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T k="h2">{sel.name}</T><T k="num" c={t.hot}>{sel.big}</T><T k="mute">{sel.line}</T></View><IconBtn name="close" label="Show the whole body" onPress={() => setFocus('all')} /></View><T>{sel.how}</T>{sel.id === 'band' && band > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{BANDS.slice(0, band + 1).map((x, k) => <Pressable key={x.name} accessibilityRole="radio" aria-checked={k === worn} accessibilityLabel={`Wear ${x.name.toLowerCase()}`} onPress={() => set({ wear: k === band ? null : k })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: x.color, borderWidth: k === worn ? 4 : 1, borderColor: k === worn ? t.hot : t.edge }} /></Pressable>)}</View>}<Btn kind="line" label={sel.act} onPress={sel.go} /></Card>}
    <Card style={{ paddingVertical: 4 }}>{shown.filter(p => p !== sel).map((p, i) => <View key={p.id}>{i > 0 && <Line />}<Pressable accessibilityRole="button" accessibilityLabel={`${p.name}: ${p.big} ${p.line}`} onPress={() => setFocus(p.id)} style={{ minHeight: 60, paddingVertical: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}><Icon name={p.icon} color={t.ink} /><View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120 }}><T k="med">{p.name}</T><T k="mute" lines={2}>{p.line}</T></View><T k="num">{p.big}</T></Pressable></View>)}</Card>
    <Links items={[['Log', 'list', '/log'], ['Body weight', 'scale-outline', { pathname: '/log', params: { of: 'body' } }]]} />
  </>} /></Screen>;
}

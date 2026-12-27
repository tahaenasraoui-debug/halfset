import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NO_ROOM } from '../lib/here';
import { useSaveFailed } from '../lib/store';
import { when } from '../lib/when';
import { F, useTheme } from './theme';
import { useNow } from './useNow';

type Kind = 'h1' | 'h2' | 'body' | 'med' | 'mute' | 'num' | 'big';
const SIZE: Record<Kind, TextStyle> = {
  h1: { fontFamily: F.head, fontSize: 34, lineHeight: 38 }, h2: { fontFamily: F.bold, fontSize: 18, lineHeight: 24 }, body: { fontFamily: F.body, fontSize: 16, lineHeight: 22 },
  med: { fontFamily: F.med, fontSize: 16, lineHeight: 22 }, mute: { fontFamily: F.body, fontSize: 14, lineHeight: 19 }, num: { fontFamily: F.num, fontSize: 22, lineHeight: 26, fontVariant: ['tabular-nums'] }, big: { fontFamily: F.head, fontSize: 48, lineHeight: 52, fontVariant: ['tabular-nums'] },
};
export function T({ k = 'body', c, style, children, lines, live }: { /** Read out when it appears. */ live?: boolean; k?: Kind; c?: string; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  const t = useTheme(), words = live && typeof children === 'string' ? children : '';
  useEffect(() => { if (words && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(words); }, [words]);
  return <Text aria-live={live ? 'polite' : undefined} numberOfLines={lines} accessibilityRole={k === 'h1' || k === 'h2' ? 'header' : undefined} style={[SIZE[k], { color: c ?? (k === 'mute' ? t.mute : t.ink) }, style]}>{children}</Text>;
}
export type IconName = keyof typeof Ionicons.glyphMap;
export const Icon = ({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) => { const t = useTheme(); return <Ionicons aria-hidden accessible={false} importantForAccessibility="no" name={name} size={size} color={color ?? t.ink} />; };

let pressed = 0;
/** The second half of a double tap must not hit a button that only just appeared under the finger. */
function useTap(f: () => void) {
  const [born] = useState(() => Date.now());
  return () => { const now = Date.now(), stray = now - pressed < 450 && born >= pressed; pressed = now; if (!stray) f(); };
}
export function Btn({ say, label, onPress, kind = 'main', icon, disabled, style }: { /** Spoken name, when the label alone is not enough. */ say?: string; label: string; onPress: () => void; kind?: 'main' | 'line' | 'text' | 'danger'; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const tap = useTap(onPress);
  const fg = kind === 'main' ? t.onInk : kind === 'danger' ? t.hot : t.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={say} aria-disabled={!!disabled} disabled={disabled} onPress={tap}
      style={({ pressed }) => [{ minHeight: 48, paddingHorizontal: kind === 'text' ? 6 : 18, borderRadius: 10, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: kind === 'main' ? t.ink : 'transparent', borderWidth: kind === 'line' || kind === 'danger' ? 1 : 0, borderColor: kind === 'danger' ? t.hot : t.edge, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }, style]}>
      {icon && <Icon name={icon} size={20} color={fg} />}
      <Text style={{ fontFamily: F.bold, fontSize: 16, color: fg, textAlign: 'center', flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}
export function IconBtn({ open, name, label, onPress, color, disabled }: { open?: boolean; name: IconName; label: string; onPress: () => void; color?: string; disabled?: boolean }) {
  const tap = useTap(onPress);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open} disabled={disabled} onPress={tap} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}><Icon name={name} color={color} /></Pressable>;
}
export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: IconName }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} {...(Platform.OS === 'web' ? ({ 'aria-pressed': !!on } as object) : null)} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 10, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: on ? t.ink : t.card, borderWidth: 1, borderColor: on ? t.ink : t.edge, opacity: pressed ? 0.7 : 1 })}>
      {icon && <Icon name={icon} size={16} color={on ? t.onInk : t.mute} />}
      <Text style={{ flexShrink: 1, fontFamily: F.med, fontSize: 15, color: on ? t.onInk : t.ink }}>{label}</Text>
    </Pressable>
  );
}
export function Tabs<V extends string>({ value, options, onChange }: { value: V; options: [V, string][]; onChange: (v: V) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderRadius: 10, borderWidth: 1, borderColor: t.edge, backgroundColor: t.card, padding: 3 }}>
      {options.map(([v, l]) => (
        <Pressable key={v} accessibilityRole="tab" aria-selected={v === value} onPress={() => onChange(v)} style={{ flex: 1, minHeight: 40, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: v === value ? t.ink : 'transparent' }}>
          <Text style={{ fontFamily: F.med, fontSize: 15, color: v === value ? t.onInk : t.mute }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
/** A row of numbers to pick one from. */
export function Nums({ values, value, say, onChange }: { values: number[]; value: number | null; say: string; onChange: (n: number) => void }) {
  const t = useTheme();
  return <View style={{ flexDirection: 'row', gap: 6 }}>{values.map(d => <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${d} ${say}`} aria-selected={value === d} onPress={() => onChange(d)} style={({ pressed }) => ({ flex: 1, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: value === d ? t.ink : t.edge, backgroundColor: value === d ? t.ink : t.card, opacity: pressed ? 0.7 : 1 })}><T k="num" c={value === d ? t.onInk : t.ink}>{d}</T></Pressable>)}</View>;
}
/** Room for two columns: a computer, or a tablet on its side. */
export const useWide = (): boolean => useWindowDimensions().width >= 1000;
/** Two parts of a screen, side by side where there is room and under each other where there is not. */
export function Two({ left, right, share = 1 }: { left: ReactNode; right: ReactNode; /** How much wider the left one is. */ share?: number }) { return useWide() ? <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}><View style={{ flex: share, minWidth: 0, gap: 16 }}>{left}</View><View style={{ flex: 1, minWidth: 0, gap: 16 }}>{right}</View></View> : <>{left}{right}</>; }
/** The top row of a page: the way back, its name, and at most one or two buttons. */
export function Head({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
    {back && <View style={{ marginLeft: -12 }}><IconBtn name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>}
    <View style={{ flex: 1 }}><T k="h1">{title}</T></View>
    {right}
  </View>;
}
export function Screen({ title, back, right, children, footer, edge, gap = 16, top, wide, front }: { /** Keeps the title in front of whatever reaches up behind it. */ front?: boolean; /** Drawn along the top edge of the footer. */ edge?: ReactNode; title: string; back?: boolean; right?: ReactNode; children: ReactNode; footer?: ReactNode; gap?: number; /** Scrolls back up when this changes. */ top?: string; /** Uses the room of a large screen. Goes with Two. */ wide?: boolean }) {
  const t = useTheme(), i = useSafeAreaInsets(), list = useRef<ScrollViewInstance>(null), room = useWide(), big = room && !!wide, most = big ? 1080 : 620;
  useEffect(() => { if (top !== undefined) list.current?.scrollTo({ y: 0, animated: true }); }, [top]);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={list} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'} contentContainerStyle={{ paddingTop: i.top + 10, paddingHorizontal: 16, paddingBottom: 32 + ((back || room) && !footer ? i.bottom : 0), gap, width: '100%', maxWidth: most, alignSelf: 'center' }}>
        <View style={front && { zIndex: 1 }}><Head title={title} back={back} right={right} /></View>
        {children}
      </ScrollView>
      <NotSaved />
      {footer && <View style={{ borderTopWidth: 1, borderColor: t.line, backgroundColor: t.card, paddingHorizontal: 16, paddingTop: 10, paddingBottom: back || room ? 10 + i.bottom : 22 }}>{edge}<View style={{ width: '100%', maxWidth: most - 32, alignSelf: 'center' }}>{big ? <Two left={footer} right={null} /> : footer}</View></View>}
    </KeyboardAvoidingView>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { const t = useTheme(); return <View style={[{ backgroundColor: t.card, borderRadius: 12, padding: 14 }, style]}>{children}</View>; }
export const Line = () => { const t = useTheme(); return <View style={{ height: 1, backgroundColor: t.line }} />; };
export function Row({ open, title, sub, right, onPress, icon, tint }: { open?: boolean; title: string; sub?: string; right?: ReactNode; onPress?: () => void; icon?: IconName; tint?: string }) {
  const body = <>{icon && <Icon name={icon} color={tint} />}<View style={{ flex: 1 }}><T k="med">{title}</T>{!!sub && <T k="mute">{sub}</T>}</View>{right}</>;
  const st: ViewStyle = { minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 };
  return onPress ? <Pressable accessibilityRole="button" aria-expanded={open} onPress={onPress} style={({ pressed }) => [st, { opacity: pressed ? 0.6 : 1 }]}>{body}</Pressable> : <View style={st}>{body}</View>;
}
export function Input({ value, onChange, placeholder, numeric, max = 60, label, multiline, style, onBlur, auto, secret, email, code }: { secret?: 'new' | 'current'; email?: boolean; code?: boolean; value: string; onChange: (s: string) => void; placeholder?: string; numeric?: boolean; max?: number; label: string; multiline?: boolean; style?: StyleProp<TextStyle>; onBlur?: () => void; auto?: boolean }) {
  const t = useTheme(); const [on, setOn] = useState(false);
  return <TextInput accessibilityLabel={label} autoFocus={auto} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={t.mute} maxLength={max} multiline={multiline} selectTextOnFocus={numeric} inputMode={numeric ? 'decimal' : email ? 'email' : code ? 'numeric' : undefined} autoCorrect={false} secureTextEntry={!!secret} autoCapitalize={secret || email ? 'none' : undefined}
    autoComplete={secret === 'new' ? 'new-password' : secret ? 'current-password' : email ? 'email' : code ? 'one-time-code' : undefined} textContentType={secret === 'new' ? 'newPassword' : secret ? 'password' : email ? 'username' : code ? 'oneTimeCode' : undefined}
    onFocus={() => setOn(true)} onBlur={() => { setOn(false); onBlur?.(); }} selectionColor={t.hot}
    style={[{ minWidth: 0, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: on ? t.ink : t.edge, backgroundColor: t.card, color: t.ink, paddingHorizontal: 12, paddingVertical: 10, fontFamily: numeric ? F.num : F.body, fontSize: numeric ? 22 : 16 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, style]} />;
}
export function Stepper({ value, onChange, min = 1, max = 20, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <IconBtn name="remove" label={`Fewer ${label}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - 1))} />
    <View style={{ minWidth: 28, alignItems: 'center' }}><T k="num">{value}</T></View>
    <IconBtn name="add" label={`More ${label}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} />
  </View>;
}
/** Moves a date a day at a time, never into the future. */
export function DayPick({ at, onChange }: { at: number; onChange: (at: number) => void }) {
  const to = (by: number) => { const d = new Date(at); d.setDate(d.getDate() + by); return d.getTime(); }, now = useNow(60000), d = new Date(at), same = d.toDateString() === new Date(now).toDateString();
  return <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -10 }}><IconBtn name="chevron-back" label="A day earlier" onPress={() => onChange(to(-1))} /><View style={{ flex: 1, alignItems: 'center' }}><T k="med" live>{same ? 'Today' : when(at, 'full')}</T></View><IconBtn name="chevron-forward" label="A day later" disabled={same || d.getTime() > now} onPress={() => onChange(Math.min(to(1), Date.now()))} /></View>;
}
export function NotSaved() { const t = useTheme(); return useSaveFailed() ? <View style={{ borderTopWidth: 2, borderColor: t.hot, backgroundColor: t.card, paddingHorizontal: 16, paddingVertical: 10 }}><T k="med" live>{`Not saved. ${NO_ROOM} ${Platform.OS === 'web' ? 'Make a backup in Settings, then delete old entries.' : 'Free some space, then try again.'}`}</T></View> : null; }

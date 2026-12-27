import { router, usePathname, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FORMS } from '../lib/growth';
import { useStore, type Area } from '../lib/store';
import { Face } from './Face';
import { Icon, T, useWide, type IconName } from './kit';
import { F, useTheme } from './theme';

/** The tabs, by the pages that belong to them. */
const HOME: [Href & string, RegExp][] = [['/me', /^\/me/], ['/skills', /^\/skills/], ['/cardio', /^\/(cardio|run|routes|maps)/], ['/fuel', /^\/fuel/], ['/settings', /^\/(settings|account|privacy|licences|credits)/]];
export function fuelName(hide: readonly Area[]): [string, IconName] { return hide.includes('food') ? ['Sleep', 'moon'] : hide.includes('sleep') ? ['Food', 'nutrition'] : ['Fuel', 'nutrition']; }
function Item({ to, on, label, say, children }: { to: Href & string; on: boolean; label: string; say?: string; children: React.ReactNode }) {
  const t = useTheme();
  // Goes back to the tab when it is already open underneath, so the way back stays short.
  return <Pressable accessibilityRole="tab" accessibilityLabel={say ?? label} aria-selected={on} onPress={() => (to === '/settings' ? router.navigate(to) : router.dismissTo(to))} style={s => ({ minHeight: 48, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? t.bg : (s as { hovered?: boolean }).hovered ? t.bg : 'transparent', opacity: s.pressed ? 0.7 : 1 })}>{children}<T k="med" c={on ? t.ink : t.mute}>{label}</T></Pressable>;
}
/** On a computer or a tablet on its side the tabs stand down the left, next to every page. */
export function Rail() {
  const wide = useWide(), path = usePathname(), t = useTheme(), i = useSafeAreaInsets(), { hide, tier } = useStore('hide', 'tier'); if (!wide) return null;
  const at = HOME.find(([, r]) => r.test(path))?.[0] ?? '/', fuel = fuelName(hide), see = (x: Area) => !hide.includes(x);
  const item = (to: Href & string, label: string, icon: IconName) => <Item to={to} on={at === to} label={label}><Icon name={icon} color={at === to ? t.ink : t.mute} /></Item>;
  return <View style={{ width: 208, backgroundColor: t.card, borderRightWidth: 1, borderColor: t.line, paddingTop: i.top + 16, paddingBottom: i.bottom + 12, paddingHorizontal: 12 }}>
    <View accessibilityRole="tablist" style={{ flex: 1, gap: 4 }}>
      <Pressable accessibilityRole="tab" accessibilityLabel="You, your stats" aria-selected={at === '/me'} onPress={() => router.dismissTo('/me')} style={s => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, marginBottom: 12, borderRadius: 12, backgroundColor: at === '/me' || (s as { hovered?: boolean }).hovered ? t.bg : 'transparent', opacity: s.pressed ? 0.7 : 1 })}>
        <Face size={52} on={at === '/me'} /><View style={{ flex: 1 }}><T k="h2">You</T><T k="mute" lines={1}>{FORMS[tier].name}</T></View>
      </Pressable>
      {item('/', 'Lift', 'barbell')}
      {see('skills') && item('/skills', 'Skills', 'git-network-outline')}
      {see('run') && item('/cardio', 'Run', 'footsteps')}
      {(see('food') || see('sleep')) && item('/fuel', fuel[0], fuel[1])}
      <View style={{ flex: 1 }} />
      {item('/settings', 'Settings', 'settings-outline')}
    </View>
    <T k="mute" style={{ paddingHorizontal: 12, paddingTop: 10, fontFamily: F.head, fontSize: 18, lineHeight: 22 }}>Halfset</T>
  </View>;
}

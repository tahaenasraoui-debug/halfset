import { Image, View, type ImageSourcePropType } from 'react-native';
import { FACES } from '../data/muscleArt';
import { useStore } from '../lib/store';
import { useTheme } from './theme';
/** The animal he is now, in a ring. Behind it is a color that every one of the six stands out from. */
export function Face({ size, on }: { size: number; on: boolean }) {
  const t = useTheme(), { tier } = useStore('tier'), face = Math.round(size * 0.74);
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: size > 54 ? 3 : 2, borderColor: on ? t.hot : t.ink, backgroundColor: t.dark ? t.edge : t.hotSoft, alignItems: 'center', justifyContent: 'center' }}><Image source={FACES[tier] as ImageSourcePropType} style={{ width: face, height: face }} /></View>;
}

import { View } from 'react-native';
import { T } from './kit';
import { useTheme } from './theme';
/** Plain bars with a line at the target. The last one is now. */
export function Bars({ values, labels, aim, height = 96, say }: { values: (number | null)[]; labels?: string[]; aim?: number; height?: number; say: string }) {
  const t = useTheme(), top = Math.max(aim ?? 0, ...values.map(v => v ?? 0), 0.001) * 1.08;
  return <View accessible accessibilityRole="image" accessibilityLabel={say} style={{ gap: 4 }}>
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: values.length > 10 ? 4 : 8 }}>
      {!!aim && <View style={{ position: 'absolute', left: 0, right: 0, bottom: (aim / top) * height, height: 1, backgroundColor: t.edge }} />}
      {values.map((v, i) => <View key={i} style={{ flex: 1, height: v ? Math.max(3, (v / top) * height) : 3, borderRadius: 3, backgroundColor: !v ? t.line : i === values.length - 1 || (aim && v >= aim) ? t.hot : t.edge }} />)}
    </View>
    {labels && <View style={{ flexDirection: 'row', gap: values.length > 10 ? 4 : 8 }}>{labels.map((l, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><T k="mute" lines={1} style={{ fontSize: 12, lineHeight: 15 }}>{l}</T></View>)}</View>}
  </View>;
}

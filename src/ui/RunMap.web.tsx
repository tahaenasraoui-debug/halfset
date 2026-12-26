import { View } from 'react-native';
import type { Pt } from '../lib/route';
import { RouteShape } from './RouteShape';
import { useTheme } from './theme';
export function RunMap({ pts, height }: { pts: Pt[]; height: number; follow?: boolean }) { const t = useTheme(); return <View style={{ height, backgroundColor: t.card }}><RouteShape pts={pts} height={height} pad={24} /></View>; }

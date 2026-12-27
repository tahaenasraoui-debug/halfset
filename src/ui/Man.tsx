import { lazy, Suspense, type ComponentProps } from 'react';
import { View } from 'react-native';
import { MUSCLES, type Muscle } from '../data/muscles';
import type { Body as Turn } from './Body';
import type { Living as Alive } from './Living';
import { BodyPair } from './Muscles';

type BodyProps = ComponentProps<typeof Turn>; type LivingProps = ComponentProps<typeof Alive>;
const NONE = {}, Flat = ({ heat, height }: { heat: BodyProps['heat']; height: number }) => <View style={{ height, alignItems: 'center', justifyContent: 'center' }}><BodyPair heat={heat ?? NONE} height={height - 20} /></View>;
// Drawing in 3D takes a big library. A browser fetches it when he is first on screen, not when the app opens, and shows the flat picture until then or when that fails.
const load = () => import('./man3d').catch(() => null);
const Body3D = lazy(() => load().then(m => ({ default: m?.Body ?? (({ heat, height = 380 }: BodyProps) => <Flat heat={heat} height={height} />) })));
const Living3D = lazy(() => load().then(m => ({ default: m?.Living ?? (({ muscles, height }: LivingProps) => <Flat heat={muscles} height={height} />) })));
/** The 3D body with muscles lit up. */
export const Body = (p: BodyProps) => <Suspense fallback={<Flat heat={p.heat} height={p.height ?? 380} />}><Body3D {...p} /></Suspense>;
/** The man on the You page. */
export const Living = (p: LivingProps) => <Suspense fallback={<Flat heat={p.muscles} height={p.height} />}><Living3D {...p} /></Suspense>;
export const lifeKeys = (m: Partial<Record<Muscle, number>>): Record<string, number> => Object.fromEntries(Object.entries(m).flatMap(([k, v]) => MUSCLES[k as Muscle].keys.map(x => [x, v ?? 0])));

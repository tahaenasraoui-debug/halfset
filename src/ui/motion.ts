import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Easing, Platform } from 'react-native';

/** Runs on the drawing side of the phone, so it stays smooth while the app is busy. Browsers have no such side. */
export const NATIVE = Platform.OS !== 'web';
export const OUT = Easing.bezier(0.23, 1, 0.32, 1), SLIDE = Easing.bezier(0.32, 0.72, 0, 1);

let calm = false, asked = false; const told = new Set<() => void>();
const hear = (x: boolean) => { if (x !== calm) { calm = x; told.forEach(f => f()); } };
const listen = (f: () => void) => { told.add(f); if (!asked) { asked = true; AccessibilityInfo.isReduceMotionEnabled().then(hear).catch(() => {}); AccessibilityInfo.addEventListener('reduceMotionChanged', hear); } return () => { told.delete(f); }; };
/** True for people who asked their phone for less motion. Things then fade or simply change. */
export const useCalm = (): boolean => useSyncExternalStore(listen, () => calm, () => false);

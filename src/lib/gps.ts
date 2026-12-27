import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { allowAlarm } from './alarm';
import type { Fix } from './route';

const TASK = 'halfset-run'; let sink: (f: Fix[]) => void = () => {};
const fix = (l: Location.LocationObject): Fix => ({ lat: l.coords.latitude, lon: l.coords.longitude, at: l.timestamp, acc: l.coords.accuracy });
export const onFixes = (f: (x: Fix[]) => void) => { sink = f; };
// Has to exist as soon as the app's code loads: Android may start it with no screen open.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => { if (!error && data?.locations) sink(data.locations.map(fix)); });
export type GpsProblem = 'denied' | 'rough' | 'off' | 'failed';
/** Starts readings that go on with the screen locked. Only ever called from a tap. */
export async function startGps(): Promise<GpsProblem | null> {
  try {
    const p = await Location.requestForegroundPermissionsAsync(); if (!p.granted) return 'denied'; if (p.android?.accuracy === 'coarse') return 'rough';
    if (!(await Location.hasServicesEnabledAsync())) return 'off';
    await allowAlarm(); // Lets Android show that a run is being recorded. Recording works without it.
    await Location.startLocationUpdatesAsync(TASK, { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 3, activityType: Location.ActivityType.Fitness, pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true, foregroundService: { notificationTitle: 'Recording your run', notificationBody: 'GPS stops when you pause or finish.', notificationColor: '#B02A1E', killServiceOnDestroy: false } });
    return null;
  } catch { return 'failed'; }
}
/** Readings before the start, so GPS is awake and the first metres count. Only where location is allowed already: this asks for nothing. Returns what stops it, or null when it may not look. */
export async function warmUp(f: (x: Fix) => void): Promise<(() => void) | null> {
  try {
    const p = await Location.getForegroundPermissionsAsync(); if (!p.granted || p.android?.accuracy === 'coarse' || !(await Location.hasServicesEnabledAsync())) return null;
    Location.getLastKnownPositionAsync({ maxAge: 600000 }).then(l => { if (l) f({ ...fix(l), acc: null }); }).catch(() => {});
    const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0, mayShowUserSettingsDialog: false }, l => f(fix(l))); return () => s.remove();
  } catch { return null; }
}
/** What is wrong while a run is being recorded. No readings alone says nothing: standing still gives none either. */
export async function gpsTrouble(): Promise<GpsProblem | null> {
  try { const p = await Location.getForegroundPermissionsAsync(); if (!p.granted) return 'denied'; if (p.android?.accuracy === 'coarse') return 'rough'; if (!(await Location.hasServicesEnabledAsync())) return 'off'; return (await Location.hasStartedLocationUpdatesAsync(TASK)) ? null : 'failed'; } catch { return null; }
}
export async function stopGps() { try { if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK); } catch {} }
export const gpsRunning = async () => { try { return await Location.hasStartedLocationUpdatesAsync(TASK); } catch { return false; } };

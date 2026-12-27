import { Platform } from 'react-native';
import { noted } from './problems';
/** Some drawing code can take the whole app down on a phone it does not like. A mark is left before it starts and removed once it has drawn.
 *  Still there at the next launch means it never got that far, so that phone gets the plain version. */
export function guard(key: string) {
  const mark = (on: boolean) => { if (Platform.OS === 'web') return; try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch {} };
  let bad = false; try { bad = Platform.OS !== 'web' && localStorage.getItem(key) === '1'; } catch {}
  if (bad) noted(`The app closed while drawing (${key})`, 'last time');
  return { mark, crashed: () => bad, forgive: () => { bad = false; } };
}

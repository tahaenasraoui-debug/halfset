import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useId } from 'react';
import { Platform } from 'react-native';

/** Keeps the screen on while `on`. A browser lets go of it whenever its page is out of sight, so there it is asked for again. */
export function useAwake(on: boolean) {
  const tag = useId();
  useEffect(() => {
    if (!on) return;
    const web = Platform.OS === 'web', ask = () => activateKeepAwakeAsync(tag).catch(() => {}); let last = ask();
    const look = () => { if (document.visibilityState === 'visible') last = ask(); }; if (web) document.addEventListener('visibilitychange', look);
    // Lets go only once it has it. Doing it the other way round fails, and leaves the screen on.
    return () => { if (web) document.removeEventListener('visibilitychange', look); last.then(() => deactivateKeepAwake(tag)).catch(() => {}); };
  }, [on, tag]);
}

import { AppState } from 'react-native';
/** Whether anyone can see the app. With the phone locked a run goes on, but drawing it would only cost battery. */
export const shown = () => AppState.currentState !== 'background';
export const onShown = (f: () => void) => { AppState.addEventListener('change', s => { if (s === 'active') f(); }); };

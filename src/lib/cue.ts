import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
const K = 'halfset:quiet';
/** Says each kilometre out loud during a run, over whatever music is playing. */
export const voiceOn = (): boolean => { try { return localStorage.getItem(K) !== '1'; } catch { return true; } };
export const setVoice = (on: boolean) => { try { if (on) localStorage.removeItem(K); else localStorage.setItem(K, '1'); if (!on) Speech.stop().catch(() => {}); } catch {} };
// Android takes only the bare language here. With "en-US" it falls back to the phone's own language and reads English with, say, a French voice.
const LANG = Platform.OS === 'android' ? 'en' : 'en-US';
export function say(s: string) { if (!voiceOn()) return; try { Speech.speak(s, { language: LANG, useApplicationAudioSession: false }); } catch {} }

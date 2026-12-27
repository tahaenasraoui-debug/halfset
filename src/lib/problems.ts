import { Platform } from 'react-native';
import { BUILD, VERSION } from './version';
/** The last things that went wrong, kept on this phone only, so there is something to send when it matters. */
export interface Problem { at: number; what: string; where: string }
const K = 'halfset:problems', MOST = 20;
export const problems = (): Problem[] => { try { const x = JSON.parse(localStorage.getItem(K) ?? '[]'); return Array.isArray(x) ? x.filter(p => p && typeof p.what === 'string' && typeof p.at === 'number').slice(-MOST) : []; } catch { return []; } };
export function noted(error: unknown, where: string) {
  try {
    const e = error as { message?: unknown; stack?: unknown }, what = String(e?.message ?? error).slice(0, 300), stack = typeof e?.stack === 'string' ? e.stack.split('\n').slice(1, 4).map(l => l.trim().replace(/\(?(?:https?|file):\/\/\S*\/([^/\s)]+)\)?/, '$1').slice(0, 120)).join(' < ') : '';
    const all = problems(), last = all.at(-1); if (last?.what === what && Date.now() - last.at < 60000) return;
    localStorage.setItem(K, JSON.stringify([...all, { at: Date.now(), what, where: [where, stack].filter(Boolean).join(': ').slice(0, 500) }].slice(-MOST)));
  } catch { /* Noting a problem must never be one. */ }
}
export const forgetProblems = () => { try { localStorage.removeItem(K); } catch { /* Nothing to forget. */ } };
export const problemText = (): string => [`Halfset ${VERSION} (${BUILD}), ${Platform.OS} ${String(Platform.Version ?? '')}`.trim(), ...problems().map(p => `${new Date(p.at).toISOString()} ${p.what}\n  ${p.where}`)].join('\n');
let on = false;
/** Notes errors nothing else catches, then lets the app do what it always does with them. */
export function watchProblems() {
  if (on) return; on = true;
  if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.addEventListener('error', e => noted(e.error ?? e.message, 'page')); return; }
  const g = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (f: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils, was = g?.getGlobalHandler();
  g?.setGlobalHandler((e, fatal) => { noted(e, fatal ? 'closed the app' : 'app'); was?.(e, fatal); });
}

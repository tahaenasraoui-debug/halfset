import { FROM, HERE, THIS } from './here';
import { dropMaps } from './mapFiles';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { adopt, get, useStore, useTraining, wipe } from './store';
import { apply, merge, readDoc, toDoc } from './sync';
import { dropToken, readToken, saveToken } from './token';

const URL_ = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
/** Without an address, or with an unencrypted one, the app has no account screen at all. */
export const HAS_SERVER = /^https:\/\/[^/]+/.test(URL_) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(URL_);
export const SITE = URL_;

export interface Account { email: string; /** Last good sync. */ at: number; /** The first sync takes the online split. */ fresh?: boolean }
/** Whose data is on this phone, kept after signing out so it is never mixed into someone else's account unasked. */
const OWNER = 'halfset:owner';
export const owner = () => { try { return localStorage.getItem(OWNER) ?? ''; } catch { return ''; } };
let note = '';
/** Why the sign-in screen is showing. Read once. */
export const takeNote = () => { const n = note; note = ''; return n; };
const K = 'halfset:account', TEXT: Record<string, string> = {
  offline: `No connection. Your workouts are safe ${HERE}.`, slow: 'Too many tries. Wait a little and try again.', wrong: 'That email and password do not match.', code: 'That code is wrong or too old. Ask for a new one.', short: 'Use at least 15 characters. A few words in a row work well.',
  common: 'That password is one of the first anyone would guess. Pick something less common.', email: 'Check the email address.', signin: 'You were signed out. Sign in again.', mails: 'Too many emails were sent to this address. Try again in an hour, or from a Wi-Fi you have signed in from before.', busy: 'The server is busy. Try again in a moment.', big: 'Your data is too large to store online. A backup file still works.', full: 'This phone\'s storage is full, so nothing was changed.', gone: 'That device was already signed out.',
};
export const say = (e: unknown) => TEXT[(e as Error)?.message] ?? `The server had a problem. Your workouts are safe ${HERE}.`;

let acc: Account | null = null; const subs = new Set<() => void>();
try { const x = JSON.parse(localStorage.getItem(K) ?? 'null'); if (x && typeof x.email === 'string') acc = { email: x.email.slice(0, 254), at: Number(x.at) || 0, ...(x.fresh ? { fresh: true } : {}) }; } catch {}
if (Platform.OS === 'web') acc = null; // The key did not survive the reload either.
const put = (a: Account | null) => { acc = a; try { if (a) localStorage.setItem(K, JSON.stringify(a)); else localStorage.removeItem(K); } catch {} subs.forEach(f => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useAccount = (): Account | null => useSyncExternalStore(sub, () => acc, () => acc);

async function call(method: string, path: string, body?: unknown, head: Record<string, string> = {}): Promise<{ status: number; data: any }> {
  const token = await readToken(), stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
  try {
    let r: Response, text: string;
    try { r = await fetch(URL_ + path, { method, signal: stop.signal, credentials: 'omit', headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}), ...head }, body: body === undefined ? undefined : JSON.stringify(body) }); text = await r.text(); } catch { throw new Error('offline'); }
    let data: any = null; try { data = text ? JSON.parse(text) : null; } catch {}
    if (r.status === 401 && data?.error === 'signin' && acc) { note = TEXT.signin; await dropToken(); put(null); }
    if (!r.ok && r.status !== 409) throw new Error(typeof data?.error === 'string' ? data.error : 'server');
    return { status: r.status, data };
  } finally { clearTimeout(timer); }
}
const DEVICE = Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android phone' : 'Browser';
const enter = async (data: any, clean: boolean) => { if (typeof data?.token !== 'string' || typeof data?.email !== 'string') throw new Error('server'); await saveToken(data.token); const back = !clean && owner() === data.email;
  if (clean) { wipe(); dropMaps(); }
  try { localStorage.setItem(OWNER, data.email); } catch {}
  // On a new phone the split saved online wins. Someone signing in again keeps what they changed meanwhile.
  put({ email: data.email, at: 0, ...(back ? {} : { fresh: true }) }); };
const ticket = async (path: string, body: object): Promise<string> => { const t = (await call('POST', path, body)).data?.ticket; if (typeof t !== 'string') throw new Error('server'); return t; };
export const signUp = (email: string, password: string) => ticket('/v1/signup', { email, password });
export const confirm = async (email: string, password: string, code: string, ticket: string, clean = false) => enter((await call('POST', '/v1/confirm', { email, password, code, ticket, device: DEVICE })).data, clean);
export const signIn = async (email: string, password: string, clean = false) => enter((await call('POST', '/v1/signin', { email, password, device: DEVICE })).data, clean);
export const askReset = (email: string) => ticket('/v1/reset', { email });
export const reset = (email: string, code: string, password: string, ticket: string) => call('POST', '/v1/reset/confirm', { email, code, password, ticket });
export const changePassword = (old: string, password: string) => call('POST', '/v1/password', { old, password });
export interface Device { id: string; device: string; seen: number; here: boolean }
export const devices = async (): Promise<Device[]> => { const d = (await call('GET', '/v1/me')).data?.devices; return Array.isArray(d) ? d.filter(x => typeof x?.id === 'string').map(x => ({ id: x.id, device: String(x.device).slice(0, 40), seen: Number(x.seen) || 0, here: x.here === true })) : []; };
export const removeDevice = (id: string) => call('DELETE', `/v1/devices/${encodeURIComponent(id)}`);
/** Everything saved up to now is online when this returns. A sync that was already running may have missed the latest change. */
export async function syncAll() { if (busy) await busy.catch(() => {}); for (let i = 0; i < 4; i++) { await sync(); if (get() === sent) return; } throw new Error('busy'); }
/** Signs out here even when the server cannot be reached. `clean`: the log goes from this phone too, at once. */
export const forget = async (clean = false) => { if (clean) try { localStorage.removeItem(OWNER); } catch {} const told = call('POST', '/v1/signout').then(() => true, () => false);
  if (clean) { note = `Signed out. The log is deleted ${FROM}.`; put(null); wipe(); dropMaps(); await told; } else { const ok = await Promise.race([told, new Promise<boolean>(r => setTimeout(() => r(false), 4000))]); note = `Signed out. Your log is still ${HERE}.${ok ? '' : ` The server could not be reached, so ${THIS} may still show as signed in on your other devices.`}`; put(null); }
  await dropToken(); };
export const deleteAccount = async (password: string) => { await call('DELETE', '/v1/account', { password }); note = `Your account is deleted. Your log is still ${HERE}.`; await dropToken(); put(null); };

let busy: Promise<void> | null = null, sent: unknown = null;
/** Fetch, join, keep, send. If another phone saved in between, do it again with that copy. */
export function sync(): Promise<void> { return (busy ??= run().finally(() => { busy = null; })); }
async function run() {
  if (!acc) throw new Error('signin');
  const me = acc.email;
  for (let i = 0; i < 4; i++) {
    const { data } = await call('GET', '/v1/data'); if (typeof data?.rev !== 'number') throw new Error('server');
    if (!acc || acc.email !== me) return;
    if (data.doc) {
      const now = get(), m = merge(toDoc(now), readDoc(data.doc), !!acc.fresh), next = apply(now, m);
      if (JSON.stringify(toDoc(next)) !== JSON.stringify(toDoc(now)) && !adopt(next)) throw new Error('full');
    }
    const at = get(), mine = JSON.stringify(toDoc(at));
    if (data.doc && JSON.stringify(readDoc(data.doc)) === mine) { sent = at; put({ email: me, at: Date.now() }); return; }
    const r = await call('PUT', '/v1/data', toDoc(at), { 'if-match': `"${data.rev}"` });
    if (r.status !== 409) { if (acc?.email === me) { sent = at; put({ email: me, at: Date.now() }); } return; }
  }
  throw new Error('busy');
}
/** Syncs when the app opens, comes back, or something was saved. Never during a workout. */
export function useAutoSync() {
  const d = useStore('sessions', 'runs', 'weights', 'mine', 'eats', 'foods', 'sleeps', 'trees', 'stamp'), a = useAccount(), on = HAS_SERVER && !!a, open = useTraining();
  useEffect(() => {
    if (!on) return;
    const go = () => { if (!get().active) sync().catch(() => {}); };
    go(); const s = AppState.addEventListener('change', x => { if (x === 'active') go(); }); return () => s.remove();
  }, [on]);
  useEffect(() => {
    if (!on || open || get() === sent) return;
    const t = setTimeout(() => { if (get() !== sent && !get().active) sync().catch(() => {}); }, 4000); return () => clearTimeout(t);
  }, [on, open, d.sessions, d.runs, d.weights, d.mine, d.eats, d.foods, d.sleeps, d.trees, d.stamp]);
}

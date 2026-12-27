import { Directory, File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';
import { backedUp, backupText } from './backup';
import { damaged, get } from './store';

/** A whole backup, made without asking once a day and kept on this phone, in case something is deleted or damaged. */
export interface Copy { name: string; at: number; lifts: number; runs: number; bytes: number }
const K = 'halfset:copied', KEEP = 5, ROOM = 40e6, GAP = 20 * 3600000, NAME = /^copy-(\d{13})-(\d+)-(\d+)\.json$/, home = () => new Directory(Paths.document, 'copies');
interface Mark { /** What was in the last copy, in short. */ sig?: string; /** A folder outside the app that gets one too. */ folder?: string; name?: string; folderAt?: number; bad?: boolean; /** Which of the two files there was written last, and where they are. */ turn?: 1 | 2; files?: { 1?: string; 2?: string } }
const mark = (): Mark => { try { const x = JSON.parse(localStorage.getItem(K) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } }, keep = (m: Mark) => { try { localStorage.setItem(K, JSON.stringify(m)); } catch { /* The next copy tries again. */ } };
export const canCopy = true, canFolder = Platform.OS === 'android';
export function copies(): Copy[] { try { return home().exists ? home().list().flatMap(f => { const m = NAME.exec(f.name); return m ? [{ name: f.name, at: Number(m[1]), lifts: Number(m[2]), runs: Number(m[3]), bytes: f.size ?? 0 }] : []; }).sort((a, b) => b.at - a.at) : []; } catch { return []; } }
export const readCopy = (c: Copy): Promise<string> => new File(home(), c.name).text();
const short = () => { const d = get(); return [d.sessions.length, d.runs.length, d.eats.length, d.sleeps.length, d.weights.length, d.trees.length, d.mine.length, d.foods.length, Object.keys(d.lib.custom).length, d.plan ? JSON.stringify(d.plan.days).length : 0, d.sessions.at(-1)?.id ?? '', d.runs.at(-1)?.id ?? ''].join('.'); };
const some = () => { const d = get(); return d.sessions.length + d.runs.length + d.eats.length + d.sleeps.length + d.weights.length + d.trees.length > 0; };
/** Writes at once, because the phone may stop the app a moment after it goes to the background. Every letter takes at least a byte, so a file with fewer was cut short. */
const fill = (f: File, text: string) => { f.writeSync(text); if ((f.size ?? 0) < text.length) throw new Error('short'); };
/** Two files take turns, so one of them is whole even if writing the other is cut short. Each is made anew, since Android can leave the end of a longer old text behind. */
function toFolder(m: Mark, text: string): Mark {
  if (!m.folder) return m; const turn = m.turn === 1 ? 2 : 1, was = m.files?.[turn];
  try { if (was) { const old = new File(was); if (old.exists) old.delete(); } const f = new Directory(m.folder).createFile(`halfset-backup-${turn}.json`, 'application/json'); fill(f, text); backedUp(); return { ...m, turn, files: { ...m.files, [turn]: f.uri }, folderAt: Date.now(), bad: false }; } catch { return { ...m, bad: true }; }
}
/** Old ones go when there are more than five or they take a lot of room. The one with the most in it stays, in case something was lost without anyone noticing. */
function tidy() {
  const all = copies(), most = [...all].sort((a, b) => b.lifts + b.runs - (a.lifts + a.runs) || b.at - a.at)[0]; let room = 0;
  all.forEach((c, i) => { room += c.bytes; if (c !== most && i > 0 && (i >= KEEP || room > ROOM)) new File(home(), c.name).delete(); });
}
/** Makes today's copy if there is something new to keep. With `now` set to true it is made in any case, before something is replaced. Says whether there is one of what is here. */
export function autoCopy(must = false, now = Date.now()): boolean {
  try {
    if (!some() || damaged()) return false; const sig = short(), m = mark(), last = copies()[0], same = !!last && m.sig === sig;
    if (!must && last && (same || (now - last.at < GAP && now >= last.at))) return same;
    const d = get(), text = backupText(), dir = home(); if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    // Under another name until it is whole.
    const tmp = new File(dir, 'next.part'); if (tmp.exists) tmp.delete(); tmp.create(); fill(tmp, text); tmp.moveSync(new File(dir, `copy-${now}-${d.sessions.length}-${d.runs.length}.json`));
    keep(must ? { ...m, sig } : toFolder({ ...m, sig }, text)); tidy(); return true;
  } catch { return false; /* A full phone is reported where it matters, when the log itself cannot be saved. */ }
}
export const folder = (): { name: string; at: number; bad: boolean } | null => { const m = mark(); return m.folder ? { name: m.name ?? 'Your folder', at: m.folderAt ?? 0, bad: !!m.bad } : null; };
/** Lets someone choose a folder that also gets every copy. Android only, because iPhones forget the choice when the app closes. Says what went wrong, if anything. */
export async function pickFolder(): Promise<string> {
  let d: Directory; try { d = await Directory.pickDirectoryAsync(); } catch { return ''; }
  const files: Mark['files'] = {}; try { for (const f of d.list()) for (const n of [1, 2] as const) if (f instanceof File && f.name.endsWith(`halfset-backup-${n}.json`)) files[n] = f.uri; } catch { /* Nothing of ours there yet. */ }
  let name = ''; try { name = decodeURIComponent(d.uri).split(/[/:]/).filter(Boolean).at(-1) ?? ''; } catch { /* Shown without its name. */ }
  // The one written last stays until the other is whole.
  const at = (n: 1 | 2) => { try { return files[n] ? new File(files[n]!).modificationTime ?? 0 : 0; } catch { return 0; } }, m = toFolder({ ...mark(), folder: d.uri, name: name.slice(0, 40) || undefined, files, turn: at(1) > at(2) ? 1 : 2 }, backupText());
  if (m.bad) return 'Nothing can be saved in that folder. Pick another one.'; keep(m); return '';
}
export const dropFolder = () => { const { sig } = mark(); keep({ sig }); };
export function dropCopies() { try { if (home().exists) home().delete(); } catch { /* Already gone. */ } try { localStorage.removeItem(K); } catch { /* Already gone. */ } }
/** Runs when the app goes to the background, where nobody waits for it. */
export function watchCopies(): () => void { const s = AppState.addEventListener('change', x => { if (x === 'background') autoCopy(); }); return () => s.remove(); }

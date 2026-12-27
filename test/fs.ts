/** A file system in memory that behaves like the one in expo-file-system 58: write() and move() finish later, writeSync() and moveSync() at once, and the same calls throw. */
const fresh = () => ({ disk: new Map<string, string | Uint8Array>(), dirs: new Set<string>(['file:///doc', 'file:///cache']), box: { full: false, /** Cuts the next text after this many letters. */ cut: 0, picked: 'content://docs/tree/primary%3ABackups', gone: false } });
// One disk for everyone, also after the modules are loaded anew.
export const { disk, dirs, box } = ((globalThis as unknown as { fakeDisk?: ReturnType<typeof fresh> }).fakeDisk ??= fresh());
const later = () => new Promise<void>(r => setTimeout(r, 1)), len = (x: string | Uint8Array) => (typeof x === 'string' ? new TextEncoder().encode(x).length : x.length);
const at = (...p: (string | { uri: string })[]) => p.map(x => (typeof x === 'string' ? x : x.uri)).join('/').replace(/([^:/])\/+/g, '$1/').replace(/\/$/, '');
export class File {
  uri: string; constructor(...p: (string | { uri: string })[]) { this.uri = at(...p); }
  get name() { return decodeURIComponent(this.uri).split('/').at(-1)!; }
  get exists() { return disk.has(this.uri); } get size() { return this.exists ? len(disk.get(this.uri)!) : null; } get modificationTime() { return 1; }
  get parentDirectory() { return new Directory(this.uri.slice(0, this.uri.lastIndexOf('/'))); }
  create() { if (this.uri.startsWith('content:')) throw new Error('use createFile'); if (this.exists) throw new Error('already exists'); if (!dirs.has(this.parentDirectory.uri)) throw new Error('no folder'); disk.set(this.uri, ''); }
  writeSync(x: string | Uint8Array) { if (box.full) throw new Error('ENOSPC'); if (box.gone && this.uri.startsWith('content:')) throw new Error('no permission'); if (!this.exists) this.create(); const n = box.cut; box.cut = 0; disk.set(this.uri, n && typeof x === 'string' ? x.slice(0, n) : x); }
  async write(x: string | Uint8Array) { await later(); this.writeSync(x); }
  moveSync(to: File) { if (!this.exists) throw new Error('nothing to move'); if (to.exists) throw new Error('already exists'); disk.set(to.uri, disk.get(this.uri)!); disk.delete(this.uri); this.uri = to.uri; }
  async move(to: File) { this.moveSync(to); }
  delete() { if (!this.exists) throw new Error('does not exist'); disk.delete(this.uri); }
  textSync() { if (!this.exists) throw new Error('does not exist'); return String(disk.get(this.uri)); }
  async text() { await later(); return this.textSync(); }
}
export class Directory {
  uri: string; constructor(...p: (string | { uri: string })[]) { this.uri = at(...p); }
  static async pickDirectoryAsync() { if (!box.picked) throw new Error('cancelled'); dirs.add(box.picked); return new Directory(box.picked); }
  get exists() { return dirs.has(this.uri); } get name() { return this.uri.split('/').at(-1)!; }
  create(o: { intermediates?: boolean; idempotent?: boolean } = {}) { if (this.exists) { if (!o.idempotent) throw new Error('already exists'); return; } dirs.add(this.uri); if (o.intermediates) { let u = this.uri; while (u.lastIndexOf('/') > 8) { dirs.add(u); u = u.slice(0, u.lastIndexOf('/')); } } }
  delete() { if (!this.exists) throw new Error('does not exist'); for (const k of [...disk.keys()]) if (k.startsWith(`${this.uri}/`)) disk.delete(k); for (const d of [...dirs]) if (d === this.uri || d.startsWith(`${this.uri}/`)) dirs.delete(d); }
  list() { if (!this.exists) throw new Error('does not exist'); const own = `${this.uri}/`; return [...disk.keys()].filter(k => k.startsWith(own) && !k.slice(own.length).includes('/')).map(k => new File(k)); }
  createFile(name: string) { if (box.gone) throw new Error('no permission'); let f = `${this.uri}/${name}`, i = 1; while (disk.has(f)) f = `${this.uri}/${name.replace('.json', ` (${i++}).json`)}`; disk.set(f, ''); return new File(f); }
}
export const Paths = { document: new Directory('file:///doc'), cache: new Directory('file:///cache'), availableDiskSpace: 1e9 };

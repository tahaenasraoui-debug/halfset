// node tools/offline.mjs <folder of a web export>
// Writes the list of files into its sw.js, so the browser version can keep itself for later. site/build.mjs runs it.
import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { join, relative, sep } from 'node:path'; import { pathToFileURL } from 'node:url';
const SKIP = new Set(['sw.js', 'metadata.json', 'manifest.json', 'map/LICENSE.txt']);
export function offline(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => relative(dir, join(f.parentPath, f.name)).split(sep).join('/')).filter(f => !SKIP.has(f)).sort();
  const list = Object.fromEntries(files.map(f => [f, createHash('sha256').update(readFileSync(join(dir, f))).digest('hex').slice(0, 8)])), at = join(dir, 'sw.js'), code = readFileSync(at, 'utf8'), next = code.replace(/^const FILES = \{.*\};$/m, () => `const FILES = ${JSON.stringify(list)};`);
  if (next === code && !code.includes(JSON.stringify(list))) throw new Error('sw.js has no place for the list'); writeFileSync(at, next); return files.length;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`${offline(process.argv[2])} files listed for offline use`);

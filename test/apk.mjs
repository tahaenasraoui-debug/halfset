/* Checks a finished APK for what the code shrinker may have removed. Usage: npm run check:apk -- file.apk
   Needs ANDROID_HOME. These classes are started by name, so a build without their constructors cannot read screenshots or crashes on the 3D body. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const apk = process.argv[2], sdk = process.env.ANDROID_HOME; if (!apk || !sdk) { console.error('Give an APK, and set ANDROID_HOME.'); process.exit(2); }
const tools = join(sdk, 'build-tools', readdirSync(join(sdk, 'build-tools')).sort().at(-1)), dir = mkdtempSync(join(tmpdir(), 'apk-'));
const VIEW = 'Lexpo/modules/gl/GLView;'; // the 3D body
const NATIVE = ['Lexpo/modules/location/services/LocationTaskService;', 'Lexpo/modules/taskmanager/TaskManagerModule;', 'Lexpo/modules/notifications/service/NotificationsService;', 'Lorg/maplibre/android/maps/MapView;']; // runs, the rest alarm and the street map
const NEED = [VIEW, ...NATIVE, ...['common/internal/CommonComponentRegistrar', 'vision/common/internal/VisionCommonRegistrar', 'vision/text/internal/TextRegistrar']
  .map(x => `Lcom/google/mlkit/${x};`)], found = new Set();
try {
  execFileSync('unzip', ['-qo', apk, 'classes*.dex', '-d', dir]);
  for (const f of readdirSync(dir)) { let c = ''; for (const l of execFileSync(join(tools, 'dexdump'), [join(dir, f)], { maxBuffer: 2 ** 30, encoding: 'utf8' }).split('\n')) { if (l.includes('Class descriptor')) c = l.split("'")[1]; else if (NEED.includes(c) && /name\s+: '<init>'/.test(l)) found.add(c); } }
} finally { rmSync(dir, { recursive: true, force: true }); }
const files = execFileSync('unzip', ['-Z1', apk], { maxBuffer: 2 ** 26, encoding: 'utf8' });
// Every kind of phone has to get the same native parts, or the app opens on one and crashes on another.
const kinds = {}; for (const m of files.matchAll(/^lib\/([^/]+)\/(.+\.so)$/gm)) (kinds[m[1]] ??= new Set()).add(m[2]); const every = new Set(Object.values(kinds).flatMap(x => [...x])), uneven = Object.entries(kinds).flatMap(([k, x]) => [...every].filter(f => !x.has(f)).map(f => `${k} has no ${f}`));
const bad = [...NEED.filter(c => !found.has(c)).map(c => `cannot start ${c}`), ...['assets/index.android.bundle', 'assets/mlkit-google-ocr-models/', 'libbarhopper', 'libmaplibre.so'].filter(x => !files.includes(x)).map(x => `missing ${x}`), ...((files.match(/\.bin$/gm) ?? []).length >= 2 ? [] : ['missing the 3D body or the food list']), ...uneven];
console.log(bad.length ? bad.map(x => `FAIL ${x}`).join('\n') : 'ok   screenshot reader, 3D view, GPS, alarm and map can start, app code, models, foods and 3D body are in, for ' + Object.keys(kinds).join(' and ')); process.exit(bad.length ? 1 : 0);

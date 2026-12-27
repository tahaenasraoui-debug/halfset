/* Makes the two trailers from the real 3D bear and real screenshots. node tools/trailer.mjs <folder with site-shots> <music file> [work folder]
   With --look it only draws a contact sheet of both, to check before the long run. */
import { chromium } from 'playwright-core'; import { spawn, execFileSync } from 'node:child_process'; import { createServer } from 'node:http'; import { mkdirSync, readFileSync, rmSync } from 'node:fs'; import { join } from 'node:path';
const args = process.argv.slice(2).filter(a => a !== '--look'), look = process.argv.includes('--look'), [shots, music, work = 'trailer/work'] = args, FPS = 30, LEN = 34, PARTS = 3, font = f => `node_modules/@expo-google-fonts/${f}.ttf`;
rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true }); execFileSync('node_modules/.bin/rolldown', ['tools/trailer/stage.ts', '--format', 'esm', '-o', join(work, 'stage.js')], { stdio: 'ignore' });
const html = `<!doctype html><style>@font-face{font-family:C;src:url(/c.ttf)}@font-face{font-family:B;src:url(/b.ttf)}</style><body><script type="module" src="/stage.js"></script>`, files = { '/stage.js': join(work, 'stage.js'), '/c.ttf': font('barlow-condensed/700Bold/BarlowCondensed_700Bold'), '/b.ttf': font('barlow/500Medium/Barlow_500Medium'), '/assets/model/body.bin': 'assets/model/body.bin' };
const srv = createServer((q, r) => { try { if (q.url === '/') return r.setHeader('content-type', 'text/html').end(html); const f = files[q.url] ?? (/^\/shots\/[\w-]+\.png$/.test(q.url) ? join(shots, q.url.slice(7)) : ''); r.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(8160);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => { console.error(e.message); process.exit(1); }); await p.goto('http://localhost:8160/'); await p.waitForFunction('window.start'); await p.evaluate('start()'); return p; };
const SIZE = { horizontal: [1920, 1080], vertical: [1080, 1920] };
if (look) for (const [n, [w, h]] of Object.entries(SIZE)) { const p = await open(w, h); let i = 0; for (const t of [0.5, 2, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10.8, 13.2, 17.5, 19.6, 20.5, 21.6, 22.3, 22.7, 23.15, 24.4, 25.8, 27, 31.5, 32.5, 33.7]) { await p.evaluate(`draw(${t})`); await p.screenshot({ path: join(work, `${n}-${String(i++).padStart(2, '0')}.png`) }); } }
else for (const [n, [w, h]] of Object.entries(SIZE)) {
  const total = FPS * LEN, names = await Promise.all(Array.from({ length: PARTS }, async (_, k) => {
    const p = await open(w, h), out = join(work, `${n}${k}.mp4`), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] }), end = new Promise(r => ff.on('close', r));
    for (let i = Math.round((k * total) / PARTS); i < Math.round(((k + 1) * total) / PARTS); i++) { await p.evaluate(`draw(${i / FPS})`); const pic = await p.screenshot({ type: 'jpeg', quality: 96 }); if (!ff.stdin.write(pic)) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await end; await p.close(); return out;
  }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...names.flatMap(x => ['-i', x]), '-i', music, '-filter_complex', `${names.map((_, i) => `[${i}:v]`).join('')}concat=n=${names.length}[v]`, '-map', '[v]', '-map', `${names.length}:a`, '-c:v', 'libx264', '-crf', '19', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', String(LEN), '-movflags', '+faststart', join(work, `halfset-${n}.mp4`)]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '3.4', '-i', join(work, `halfset-${n}.mp4`), '-frames:v', '1', '-quality', '86', join(work, `poster-${n[0]}.webp`)]); console.log(n, 'done'); // its cover on the website
}
await b.close(); srv.close();

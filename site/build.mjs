// node site/build.mjs            builds site/dist, blank company details are highlighted
// node site/build.mjs --release  stops if anything in company.json that visitors must see is still blank
// node site/build.mjs --github=name/repo  for GitHub Pages: lives in a folder, and leaves out every page that still has a blank
// Add --no-app to skip rebuilding the web app, and --out=folder to build somewhere else.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, globSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { offline } from '../tools/offline.mjs';
import { appData } from './data.mjs';
import { pages, shell } from './pages.mjs';

const here = import.meta.dirname, root = join(here, '..'), C = JSON.parse(readFileSync(join(here, 'company.json'), 'utf8')), opt = f => process.argv.find(a => a === `--${f}` || a.startsWith(`--${f}=`))?.split('=')[1] ?? (process.argv.includes(`--${f}`) ? true : ''), out = resolve(opt('out') || join(here, 'dist'));
const missing = ['domain', 'company', 'address', 'country', 'email'].filter(k => !C[k]), hub = opt('github');
if (opt('release') && missing.length) { console.error(`Fill in ${missing.join(', ')} in site/company.json first.`); process.exit(1); }
if (C.tipUrl && !/^https:\/\//.test(C.tipUrl)) throw new Error('tipUrl must start with https://');
// On GitHub the website is a folder of somebody's address, and there is no server for accounts.
const BASE = hub ? `/${hub.split('/')[1]}` : '';
const rules = n => [...readFileSync(join(root, 'server/Caddyfile'), 'utf8').matchAll(/Content-Security-Policy "([^"]+)"/g)][n][1].replace(/; frame-ancestors [^;]+/, '');
if (hub) Object.assign(C, { repo: `https://github.com/${hub}`, url: `https://${hub.split('/')[0].toLowerCase()}.github.io${BASE}`, accounts: false, rules: rules(1) });
/** Every address on the site starts at its first folder. */
const place = html => (BASE ? html.replace(/\b(href|src|srcset|poster|action)="\/(?!\/)/g, `$1="${BASE}/`) : html);

const keep = join(dirname(out), '.app'); rmSync(keep, { recursive: true, force: true });
if (opt('no-app') && existsSync(join(out, 'app'))) renameSync(join(out, 'app'), keep);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
if (existsSync(keep)) renameSync(keep, join(out, 'app'));
cpSync(join(here, 'static'), out, { recursive: true }); if (existsSync(join(here, 'film'))) cpSync(join(here, 'film'), join(out, 'film'), { recursive: true });
execFileSync('python3', [join(here, 'assets.py'), out], { stdio: 'inherit' });
const data = await appData(); writeFileSync(join(out, 'data.json'), JSON.stringify(data));
const v = createHash('sha256'); for (const f of ['site.css', 'plain.css', 'site.js', 'film.js', 'data.json', 'film/wide/film.json', 'film/tall/film.json']) if (existsSync(join(out, f))) v.update(readFileSync(join(out, f))); const hash = v.digest('hex').slice(0, 8);
// A page with a blank in it is not for visitors yet. Leaving one out can change the text of the others, so look at them twice.
const left = new Set(); if (hub) for (const [k, p] of Object.entries(pages(C, data))) if (p.body.includes('class="todo"') && !['index', 'help', '404'].includes(k)) left.add(k);
const has = k => !left.has(k), P = Object.fromEntries(Object.entries(pages(C, data, has)).filter(([k]) => has(k)));
for (const [k, p] of Object.entries(P)) { const f = join(out, k === 'index' ? 'index.html' : k === '404' ? '404.html' : `${k}/index.html`), html = place(shell(C, k, p, hash, has)); if (hub && html.includes('class="todo"')) throw new Error(`${k} still has a blank`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); }
const at = C.url || (C.domain && `https://${C.domain}`);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nDisallow: ${BASE}/app/\n${at ? `Sitemap: ${at}/sitemap.xml\n` : ''}`);
if (at) writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(P).filter(k => k !== '404').map(k => `<url><loc>${at}${k === 'index' ? '/' : `/${k}/`}</loc></url>`).join('')}</urlset>\n`);
if (!hub && C.domain && C.email) { mkdirSync(join(out, '.well-known')); writeFileSync(join(out, '.well-known/security.txt'), `Contact: mailto:${C.email}\nExpires: ${new Date(Date.now() + 360 * 864e5).toISOString()}\nPreferred-Languages: en\nPolicy: https://${C.domain}/security/\n`); }

const app = join(out, 'app');
if (!opt('no-app')) execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', app, '--clear'], { cwd: root, stdio: 'inherit', env: { ...process.env, WEB_BASE: `${BASE}/app`, EXPO_PUBLIC_TIP_URL: C.tipUrl, EXPO_PUBLIC_API_URL: C.accounts && C.domain ? `https://${C.domain}` : '' } });
if (existsSync(join(app, 'index.html'))) {
  const f = join(app, 'index.html'); let html = readFileSync(f, 'utf8').replace(/href="\/(manifest\.json|icons\/)/g, `href="${BASE}/app/$1`);
  if (hub) {
    // GitHub sends no security rules and answers an unknown address with 404.html, which comes back here through go.js.
    writeFileSync(join(app, 'go.js'), "try { const to = sessionStorage.getItem('halfset-go'); if (to) { sessionStorage.removeItem('halfset-go'); history.replaceState(null, '', to); } } catch {}\n");
    writeFileSync(join(out, 'back.js'), `if (location.pathname.startsWith('${BASE}/app/')) try { sessionStorage.setItem('halfset-go', location.pathname + location.search + location.hash); location.replace('${BASE}/app/'); } catch {}\n`);
    if (!html.includes('go.js')) html = html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${rules(0)}" />\n    <script src="${BASE}/app/go.js"></script>`);
  }
  writeFileSync(f, html); console.log(`${offline(app)} app files listed for offline use`);
  // The fixed pages of the app also get a file of their own, so their address works at once.
  if (hub) for (const r of globSync('**/*.tsx', { cwd: join(root, 'src/app') })) { const to = r.replace(/\(\w+\)\//g, '').replace(/(\/?index)?\.tsx$/, ''); if (to && !/[[_+]/.test(to)) { mkdirSync(dirname(join(app, `${to}.html`)), { recursive: true }); copyFileSync(f, join(app, `${to}.html`)); } }
}
console.log(`Built ${Object.keys(P).length} pages in ${out}.${left.size ? ` Left out because of blanks: ${[...left].join(', ')}.` : missing.length && !hub ? ` Still blank: ${missing.join(', ')}.` : ''}${C.tipUrl ? '' : ' No tip link yet.'}`);
process.exit(0);

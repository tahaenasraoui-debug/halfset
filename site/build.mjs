// node site/build.mjs            builds site/dist, blank company details are highlighted
// node site/build.mjs --release  stops if anything in company.json that visitors must see is still blank
// Add --no-app to skip rebuilding the web app.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { offline } from '../tools/offline.mjs';
import { appData } from './data.mjs';
import { pages, shell } from './pages.mjs';

const here = import.meta.dirname, root = join(here, '..'), out = join(here, 'dist'), C = JSON.parse(readFileSync(join(here, 'company.json'), 'utf8')), flag = f => process.argv.includes(f);
const missing = ['domain', 'company', 'address', 'country', 'email'].filter(k => !C[k]);
if (flag('--release') && missing.length) { console.error(`Fill in ${missing.join(', ')} in site/company.json first.`); process.exit(1); }
if (C.tipUrl && !/^https:\/\//.test(C.tipUrl)) throw new Error('tipUrl must start with https://');
const keep = join(here, '.app'); rmSync(keep, { recursive: true, force: true });
if (flag('--no-app') && existsSync(join(out, 'app'))) renameSync(join(out, 'app'), keep);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
if (existsSync(keep)) renameSync(keep, join(out, 'app'));
cpSync(join(here, 'static'), out, { recursive: true });
execFileSync('python3', [join(here, 'assets.py'), out], { stdio: 'inherit' });
const data = await appData(), P = pages(C, data), v = createHash('sha256').update(readFileSync(join(out, 'site.css'))).update(readFileSync(join(out, 'site.js'))).digest('hex').slice(0, 8), put = (f, s) => { mkdirSync(dirname(join(out, f)), { recursive: true }); writeFileSync(join(out, f), s); };
put('data.json', JSON.stringify(data));
for (const [k, p] of Object.entries(P)) put(k === 'index' || k === '404' ? `${k}.html` : `${k}/index.html`, shell(C, k, p, v));
put('robots.txt', `User-agent: *\nDisallow: /app/\n${C.domain ? `Sitemap: https://${C.domain}/sitemap.xml\n` : ''}`);
if (C.domain) put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(P).filter(k => k !== '404').map(k => `<url><loc>https://${C.domain}/${k === 'index' ? '' : `${k}/`}</loc></url>`).join('')}</urlset>\n`);
if (C.domain && C.email) put('.well-known/security.txt', `Contact: mailto:${C.email}\nExpires: ${new Date(Date.now() + 360 * 864e5).toISOString()}\nPreferred-Languages: en\nPolicy: https://${C.domain}/security/\n`);
if (!flag('--no-app')) execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', join(out, 'app'), '--clear'], { cwd: root, stdio: 'inherit', env: { ...process.env, WEB_BASE: '/app', EXPO_PUBLIC_TIP_URL: C.tipUrl, EXPO_PUBLIC_API_URL: C.accounts && C.domain ? `https://${C.domain}` : '' } });
// The app lives in /app, and its page says where its icons are. Then it learns which files to keep for offline.
if (existsSync(join(out, 'app/index.html'))) { const f = join(out, 'app/index.html'); writeFileSync(f, readFileSync(f, 'utf8').replace(/href="\/(manifest\.json|icons\/)/g, 'href="/app/$1')); console.log(`${offline(join(out, 'app'))} app files listed for offline use`); }
console.log(`Built ${Object.keys(P).length} pages.${missing.length ? ` Still blank: ${missing.join(', ')}.` : ''}${C.tipUrl ? '' : ' No tip link yet.'}`);
process.exit(0);

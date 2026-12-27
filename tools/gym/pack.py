"""Packs the pictures from tools/gym.mjs into the files the website loads, one for every stop and one for every walk in between.
Usage: python3 tools/gym/pack.py <folder with pictures> <site/film/wide or site/film/tall> [--fast]
With --fast the files are larger and done in seconds, to try the page with a rough film."""
import json, os, pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src, out = map(pathlib.Path, sys.argv[1:3]); plan = json.loads((src / 'plan.json').read_text()); tmp = src / 'avif'; tmp.mkdir(exist_ok=True); out.mkdir(parents=True, exist_ok=True)
STAND, WALK, SPEED = 56, 46, 10 if '--fast' in sys.argv else 6 # quality while the camera stands still, and while it moves and everything is blurred anyway


def name(t): a, _, b = str(t).partition('.'); return a.zfill(4) + (f'.{b}' if b else '')


def avif(job):
    t, q = job; a, b = src / f'{name(t)}.png', tmp / f'{name(t)}-{q}-{SPEED}.avif'
    if not b.exists() or b.stat().st_mtime < a.stat().st_mtime:
        part = b.with_suffix('.part'); subprocess.run(['nice', 'avifenc', '-q', str(q), '-s', str(SPEED), '-j', '1', '-y', '420', '--ignore-exif', '--ignore-xmp', a, '-o', part], check=True, stdout=subprocess.DEVNULL); part.rename(b)
    return b.read_bytes()


parts = [(p['name'], [x for t in range(p['from'], p['start']) for x in (t, f'{t}.5')], list(range(p['start'], p['end']))) for p in plan['parts']] + [('party', [], list(range(plan['main'], plan['length'])))]
ready = [p for p in parts if all((src / f'{name(t)}.png').exists() for t in p[1] + p[2])]; page = dict(w=plan['w'], h=plan['h'], fps=18, parts=[], marks=plan['marks'])
with ThreadPoolExecutor(max(2, (os.cpu_count() or 4) - 3)) as pool:
    for who, way, loop in ready:
        entry = dict(name=who, still=len(loop))
        for key, times, q in (('way', way, WALK), ('loop', loop, STAND)):
            if not times: continue
            data = list(pool.map(avif, [(t, q) for t in times])); entry[key] = [len(d) for d in data]; (out / f"{who}{'-way' if key == 'way' else ''}.bin").write_bytes(b''.join(data))
        del entry['still']; page['parts'].append(entry); Image.open(src / f'{name(loop[0])}.png').save(out / f'{who}.webp', quality=82, method=6)
(out / 'film.json').write_text(json.dumps(page, separators=(',', ':')))
print(f"{len(ready)} of {len(parts)} parts, {sum(f.stat().st_size for f in out.glob('*.bin')) / 1e6:.1f} MB", ' '.join(f"{f.stem} {f.stat().st_size // 1000}" for f in sorted(out.glob('*.bin'))))

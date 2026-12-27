"""Turns the app's real screenshots, icon and trailers into the files the website needs. Usage: python3 site/assets.py <out>"""
import pathlib, subprocess, sys
from fontTools.ttLib import TTFont
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent; m = root / 'site/media'; out = pathlib.Path(sys.argv[1])
for d in ('img', 'fonts', 'video'): (out / d).mkdir(parents=True, exist_ok=True)
for name, src in dict(switch='a2', volume='c0', workout='b1', kelso='d-kelso-shrug', runs='e1', live='live', make='make', week='week', you='you', lungs='lungs', band='bandana', skills='skills', food='food', sleep='sleep').items() | {('import', 'f2')}:
    im = Image.open(m / f'{src}.png').convert('RGB'); im.save(out / f'img/{name}.png', optimize=True); im.resize((780, 1688), Image.LANCZOS).save(out / f'img/{name}.webp', quality=84)
Image.open(m / 'b2.png').convert('RGB').crop((0, 0, 975, 1590)).save(out / 'img/log.webp', quality=86)
Image.open(m / 'd-lat-pulldown.png').convert('RGB').crop((0, 0, 975, 1760)).save(out / 'img/pulldown.webp', quality=86)
forms = Image.new('RGBA', (1200, 200))
for i in range(6): forms.paste(Image.open(root / f'assets/muscles/face-{i}.png').convert('RGBA'), (4 + i * 200, 4))
forms.save(out / 'img/forms.webp', quality=90)
icon = Image.open(root / 'assets/icon.png').convert('RGB')
for n in (64, 180, 1024): icon.resize((n, n), Image.LANCZOS).save(out / f'img/icon-{n}.png', optimize=True)
for name, src in {'condensed-700': 'barlow-condensed/700Bold/BarlowCondensed_700Bold', 'barlow-400': 'barlow/400Regular/Barlow_400Regular', 'barlow-600': 'barlow/600SemiBold/Barlow_600SemiBold'}.items():
    f = TTFont(root / f'node_modules/@expo-google-fonts/{src}.ttf'); f.flavor = 'woff2'; f.save(out / f'fonts/{name}.woff2')
(out / 'video/spin.mp4').write_bytes((m / 'spin.mp4').read_bytes())
for k in ('horizontal', 'vertical'):
    src = root / f'trailer/halfset-{k}.mp4'; (out / f'video/halfset-{k}.mp4').write_bytes(src.read_bytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '3.4', '-i', src, '-frames:v', '1', '-quality', '86', out / f'img/poster-{k[0]}.webp'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '29', '-i', root / 'trailer/halfset-horizontal.mp4', '-frames:v', '1', '-vf', 'crop=1920:1008,scale=1200:630', '-q:v', '3', out / 'img/share.jpg'], check=True)

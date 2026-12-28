"""Turns the app's real screenshots, icon and trailers into the files the website needs. Usage: python3 site/assets.py <out>"""
import pathlib, sys, tempfile
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import wide
root = pathlib.Path(__file__).resolve().parent.parent; m = root / 'site/media'; out = pathlib.Path(sys.argv[1])
for d in ('img', 'fonts', 'video'): (out / d).mkdir(parents=True, exist_ok=True)
for name, src in dict(switch='a2', volume='c0', workout='b1', kelso='d-kelso-shrug', runs='e1', live='live', make='make', week='week', you='you', lungs='lungs', band='bandana', skills='skills', food='food', sleep='sleep').items() | {('import', 'f2')}:
    im = Image.open(m / f'{src}.png').convert('RGB'); im.save(out / f'img/{name}.png', optimize=True); im.resize((780, 1688), Image.LANCZOS).save(out / f'img/{name}.webp', quality=84)
Image.open(m / 'b2.png').convert('RGB').crop((0, 0, 975, 1590)).save(out / 'img/log.webp', quality=86)
Image.open(m / 'd-lat-pulldown.png').convert('RGB').crop((0, 0, 975, 1760)).save(out / 'img/pulldown.webp', quality=86)
forms = Image.new('RGBA', (1200, 200))  # the six faces. Their shadow is part of the picture, so a phone has nothing to blur while the film plays
for i in range(6):
    face = Image.new('RGBA', (200, 200)); face.paste(Image.open(root / f'assets/muscles/face-{i}.png').convert('RGBA'), (4, 4)); low = Image.new('L', (200, 200)); low.paste(face.getchannel('A'), (0, 4)); cell = Image.new('RGBA', (200, 200)); cell.putalpha(low.filter(ImageFilter.GaussianBlur(6)).point(lambda a: a * 11 // 20)); cell.alpha_composite(face); forms.paste(cell, (i * 200, 0))
forms.save(out / 'img/forms.webp', quality=90)
icon = Image.open(root / 'assets/icon.png').convert('RGB')
for n in (64, 180, 1024): icon.resize((n, n), Image.LANCZOS).save(out / f'img/icon-{n}.png', optimize=True)
wide.main(root / 'node_modules/@expo-google-fonts/barlow/900Black/Barlow_900Black.ttf', out / 'fonts/halfset-wide.woff2')
for name, src in {'barlow-400': 'barlow/400Regular/Barlow_400Regular', 'barlow-600': 'barlow/600SemiBold/Barlow_600SemiBold'}.items():
    f = TTFont(root / f'node_modules/@expo-google-fonts/{src}.ttf'); f.flavor = 'woff2'; f.save(out / f'fonts/{name}.woff2')
(out / 'video/spin.mp4').write_bytes((m / 'spin.mp4').read_bytes())
for k in ('horizontal', 'vertical'):
    for src, to in ((f'halfset-{k}.mp4', f'video/halfset-{k}.mp4'), (f'poster-{k[0]}.webp', f'img/poster-{k[0]}.webp')): (out / to).write_bytes((root / 'trailer' / src).read_bytes())
# The picture under a shared link: the gym, with the name across its floor.
black = root / 'node_modules/@expo-google-fonts/barlow/900Black/Barlow_900Black.ttf'
with tempfile.TemporaryDirectory() as t:
    wide.main(black, pathlib.Path(t) / 'wide.ttf'); face = ImageFont.truetype(str(pathlib.Path(t) / 'wide.ttf'), 196); gym = Image.open(root / 'site/film/wide/open.webp').convert('RGB').resize((1200, 675), Image.LANCZOS); card = Image.new('RGB', (1200, 630), '#0f1314'); card.paste(gym, (0, -78))
    shade = Image.new('L', (1, 630)); shade.putdata([round(255 * min(1, max(0, (y - 330) / 230))) for y in range(630)]); card.paste(Image.new('RGB', card.size, '#0f1314'), (0, 0), shade.resize(card.size))
    pen = ImageDraw.Draw(card); a, b, c, d = pen.textbbox((0, 0), 'HALFSET', font=face); pen.text((600 - (a + c) / 2, 596 - d), 'HALFSET', font=face, fill='white'); card.save(out / 'img/share.jpg', quality=88, optimize=True)

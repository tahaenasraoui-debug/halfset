"""Makes the wide headline font of the website out of Barlow Black: letters half as wide again, with stems kept as thick as the bars.
A plain stretch would make every upright stroke fat, so the sides are moved back in afterwards.
Barlow is under the SIL Open Font License, so this one is too, under its own name.
Usage: python3 site/wide.py <Barlow Black.ttf> <out.woff2>"""
import math, sys
from array import array
from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

WIDE, THIN, NAME = 1.52, 33, 'Halfset Wide'
CHARS = ''.join(chr(c) for c in range(32, 127)) + '×½€’‘“”…·éèàçü'


def eroded(points, ends, by):
    """Moves every edge inward by `by` times how upright it is. Curves follow their control points."""
    out, start = [], 0
    for end in ends:
        ring = points[start:end + 1]; n = len(ring); start = end + 1
        for i, p in enumerate(ring):
            before = next((ring[i - k] for k in range(1, n) if ring[i - k] != p), p); after = next((ring[(i + k) % n] for k in range(1, n) if ring[(i + k) % n] != p), p); edge = []
            for u, v in ((before, p), (p, after)):
                dx, dy = v[0] - u[0], v[1] - u[1]; l = math.hypot(dx, dy) or 1; nx, ny = -dy / l, dx / l; edge.append((nx, ny, -by * abs(nx) ** 1.2))
            (x1, y1, d1), (x2, y2, d2) = edge; det = x1 * y2 - x2 * y1
            if abs(det) > .3: vx, vy = (d1 * y2 - d2 * y1) / det, (x1 * d2 - x2 * d1) / det
            else: mx, my = x1 + x2, y1 + y2; l = math.hypot(mx, my) or 1; vx, vy = mx / l * (d1 + d2) / 2, my / l * (d1 + d2) / 2
            out.append((p[0] + vx, p[1] + vy))
    return out


def sharp(points, flags, ends):
    """Barlow rounds its corners a little. The small curves would break when the sides move, so they become corners."""
    P, F, E, start = [], [], [], 0
    for end in ends:
        ring = [(points[i], flags[i] & 1) for i in range(start, end + 1)]; start = end + 1; k = next(i for i, (_, on) in enumerate(ring) if on); ring = ring[k:] + ring[:k]; out, i, n = [ring[0]], 0, len(ring)
        while i < n:
            j = i + 1
            while not ring[j % n][1]: j += 1
            a, b, c, d = ring[i][0], ring[j % n][0], ring[(i + 1) % n][0], ring[(j - 1) % n][0]; x = None
            if j - i in (2, 3): # one or two control points between two points on the line
                ux, uy, vx, vy = c[0] - a[0], c[1] - a[1], d[0] - b[0], d[1] - b[1]; det = ux * vy - uy * vx
                if abs(det) > 1e-6: t = ((b[0] - a[0]) * vy - (b[1] - a[1]) * vx) / det; x = (a[0] + t * ux, a[1] + t * uy)
            if x and t > 0 and max(math.dist(a, x), math.dist(b, x)) < 34: out[-1] = (x, 1); out += [(x, 1)] # both ends meet in the corner
            else: out += ring[i + 1:j] + [ring[j % n]]
            i = j
        if out[-1][0] != ring[0][0] and out[0][0] == ring[0][0]: out[0] = out[-1]
        out.pop(); out = [p for q, p in enumerate(out) if not (p[1] and out[q - 1][1] and p[0] == out[q - 1][0])]; q = 0
        while q < len(out): # a corner made of two small curves still has a short edge
            m = len(out); a, b, c, d = (out[(q + z) % m] for z in (-1, 0, 1, 2))
            if m > 4 and a[1] and b[1] and c[1] and d[1] and math.dist(b[0], c[0]) < 20:
                ux, uy, vx, vy = b[0][0] - a[0][0], b[0][1] - a[0][1], c[0][0] - d[0][0], c[0][1] - d[0][1]; det = ux * vy - uy * vx
                if abs(det) > 1e-6:
                    t = ((c[0][0] - a[0][0]) * vy - (c[0][1] - a[0][1]) * vx) / det; x = (a[0][0] + t * ux, a[0][1] + t * uy)
                    if max(math.dist(x, b[0]), math.dist(x, c[0])) < 40: out[q] = (x, 1); del out[(q + 1) % m]; continue
            q += 1
        P += [p for p, _ in out]; F += [on for _, on in out]; E.append(len(P) - 1)
    return P, F, E


def main(src, to):
    f = TTFont(src); s = subset.Subsetter(subset.Options(layout_features=['kern'], name_IDs=['*'], notdef_outline=True, hinting=False)); s.populate(text=CHARS); s.subset(f); glyf, hmtx, shapes = f['glyf'], f['hmtx'], f.getGlyphSet(); flat = {}
    for name in f.getGlyphOrder(): # letters made of parts become one outline
        if glyf[name].isComposite(): rec, pen = DecomposingRecordingPen(shapes), TTGlyphPen(None); shapes[name].draw(rec); rec.replay(pen); flat[name] = pen.glyph()
    for name, g in flat.items(): glyf[name] = g
    for name in f.getGlyphOrder():
        g = glyf[name]; adv, lsb = hmtx[name]
        if g.numberOfContours <= 0: hmtx[name] = (round(adv * 1.25), lsb); continue
        g.recalcBounds(glyf); right = adv - g.xMax; pts, flags, ends = sharp(list(g.coordinates), list(g.flags), g.endPtsOfContours); g.flags, g.endPtsOfContours, g.numberOfContours = array('B', flags), ends, len(ends); new = eroded([(x * WIDE, y) for x, y in pts], ends, THIN); g.coordinates = GlyphCoordinates([(round(x), round(y)) for x, y in new]); g.recalcBounds(glyf)
        g.coordinates.translate((round(lsb * 1.05) - g.xMin, 0)); g.recalcBounds(glyf); hmtx[name] = (round(g.xMax + right * 1.05), g.xMin)
    for look in f['GPOS'].table.LookupList.Lookup if 'GPOS' in f else []: # pairs like AV sit closer, now a little more
        for st in look.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            for r in [r for ps in getattr(st, 'PairSet', None) or [] for r in ps.PairValueRecord] + [r for c in getattr(st, 'Class1Record', None) or [] for r in c.Class2Record]:
                if getattr(r.Value1, 'XAdvance', None): r.Value1.XAdvance = round(r.Value1.XAdvance * 1.3)
    for n in f['name'].names:
        if n.nameID in (1, 3, 4, 6, 16): n.string = NAME.replace(' ', '') if n.nameID == 6 else NAME
    f['OS/2'].usWidthClass = 8; f.flavor = 'woff2' if str(to).endswith('.woff2') else None; f.save(to)


if __name__ == '__main__': main(*sys.argv[1:3])

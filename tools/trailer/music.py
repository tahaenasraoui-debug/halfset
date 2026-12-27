"""Writes the trailer's music from nothing: 34 seconds at 120 beats a minute. A funk groove with electric piano that turns into hard bass when the phones come in.
Bars start on the odd seconds, so every cut in stage.ts lands on a beat. python3 tools/trailer/music.py out.wav"""
import sys, wave
import numpy as np
R, L = 48000, 34; N = R * L; rng = np.random.default_rng(11); TAU = 2 * np.pi
bus = {k: np.zeros((N + R * 4, 2)) for k in ('drums', 'bass', 'keys', 'wet')}
def T(d): return np.arange(int(d * R)) / R
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def put(b, x, at, g=1.0, pan=0.0):
    i = int(max(0, at) * R); bus[b][i:i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.41; bus[b][i:i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.41
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(F / np.sqrt(1 + (f / hi) ** 6) * (1 - 1 / np.sqrt(1 + (f / max(lo, 1)) ** 6) if lo else 1), len(x))
def fade(x, a=0.002, r=0.02): q = np.arange(len(x)) / R; return x * np.minimum(1, q / a) * np.minimum(1, q[::-1] / r)
# Drums
q = T(0.3); KICK = fade(np.tanh(2.2 * np.sin(TAU * (50 * q + 5.5 * (1 - np.exp(-q * 34)))) * np.exp(-q * 12)) + 0.25 * band(rng.standard_normal(len(q)), 1500, 6000) * np.exp(-q * 220))
q = T(0.24); SNARE = fade(0.55 * np.sin(TAU * (190 * q + 1.2 * (1 - np.exp(-q * 60)))) * np.exp(-q * 24) + 0.5 * band(rng.standard_normal(len(q)), 1300, 9500) * np.exp(-q * 19))
q = T(0.22); CLAP = fade(band(rng.standard_normal(len(q)), 900, 5200) * (np.exp(-q * 20) * 0.6 + sum(np.exp(-np.abs(q - d) * 420) for d in (0.004, 0.014, 0.024))))
def hat(d, k): q = T(d); return fade(band(rng.standard_normal(len(q)), 7500, 17000) * np.exp(-q * k), 0.001)
HATS = [hat(0.06, 85) for _ in range(6)]; OPEN = hat(0.26, 13); SHAKE = [hat(0.05, 60) * np.linspace(0.3, 1, int(0.05 * R)) for _ in range(4)]
# Fingers on a bass: bright at first, round right after. A popped note is brighter and shorter.
def bass(n, d, pop=False):
    q = T(d); f = hz(n); k = 9 if pop else 5.2; x = sum(np.sin(TAU * f * h * q + h * 0.3) / h ** 0.85 * np.exp(-q * (k * (h - 1) ** 0.75 + 1.3)) for h in range(1, 15)); x += (0.5 if pop else 0.16) * band(rng.standard_normal(len(q)), 1800, 5200) * np.exp(-q * 190); return fade(np.tanh(1.3 * x), 0.002, 0.03)
# Electric piano: two bells, one of them barking when hit hard.
def rhodes(n, d, hard=0.7):
    q = T(d); f = hz(n); return fade((np.sin(TAU * f * q + (0.5 + 1.5 * hard) * np.exp(-q * 5.5) * np.sin(TAU * f * q)) * np.exp(-q * 1.5) + 0.16 * hard * np.sin(TAU * f * 14 * q) * np.exp(-q * 17)), 0.003, 0.06)
def chord(ns, at, d, g=0.085, hard=0.7):
    for i, n in enumerate(ns): put('keys', rhodes(n, d, hard), at + i * 0.004, g, -0.35 + 0.7 * i / len(ns))
# A muted guitar scratch with a wah opening up.
def scratch(n, open_):
    q = T(0.075); f = hz(n); return fade(band(sum(np.sign(np.sin(TAU * f * m * q)) for m in (1, 1.5)) * np.exp(-q * 34), 500 + 900 * open_, 1500 + 2200 * open_), 0.001, 0.01)
def strings(ns, d):
    q = T(d); x = sum(np.sin(TAU * hz(n) * h * q * (1 + c) + h) / h ** 1.25 * np.exp(-0.05 * h) for n in ns for c in (-0.003, 0.0004, 0.0032) for h in range(1, 9)); return x / len(ns) / 3 * np.minimum(1, q / 0.05) * np.minimum(1, q[::-1] / 0.12)
# The hard-bass donk: a hollow knock with the pitch in the middle of it.
def donk(n, d=0.21): q = T(d); f = hz(n); return fade(np.tanh(1.7 * np.sin(TAU * f * q + 4.6 * np.exp(-q * 30) * np.sin(TAU * f * 2 * q)) * np.exp(-q * 7.5)), 0.001, 0.03)
def lead(n, d):
    q = T(d); f = hz(n) * (1 + 0.004 * np.sin(TAU * 5.5 * q) * np.minimum(1, q / 0.2)); ph = TAU * np.cumsum(np.full(len(q), 1.0) * f) / R; return fade(sum(np.sin(ph * h) / h for h in (1, 3, 5)) * np.exp(-q * 2.2), 0.006, 0.05)
# Am9, D13, Fmaj9, E7 sharp nine. One bar is two seconds.
CH = [(33, [55, 59, 60, 64, 67]), (38, [54, 59, 60, 64, 69]), (29, [57, 60, 64, 67, 72]), (28, [56, 62, 67, 71, 74])]
# Sixteenths: where the bass plays, how far above the root, how long, popped or not.
LINES = [[(0, 0, 3, 0), (3, 0, 1, 0), (6, 12, 1, 1), (7, 10, 1, 0), (10, 7, 2, 0), (12, 10, 1, 0), (13, 12, 1, 1), (15, 7, 1, 0)], [(0, 0, 2, 0), (2, 12, 1, 1), (5, 0, 1, 0), (6, 3, 1, 0), (7, 4, 1, 0), (10, 7, 1, 0), (11, 12, 1, 1), (14, 9, 1, 0), (15, 10, 1, 0)], [(0, 0, 3, 0), (4, 12, 1, 1), (6, 0, 1, 0), (7, 4, 2, 0), (10, 7, 1, 0), (12, 12, 1, 1), (13, 11, 1, 0), (14, 9, 2, 0)], [(0, 0, 2, 0), (3, 0, 1, 0), (4, 12, 1, 1), (6, 10, 1, 0), (8, 3, 1, 0), (9, 4, 2, 0), (12, 7, 1, 0), (13, 8, 1, 0), (14, 10, 1, 0), (15, 11, 1, 1)]]
S16 = 0.125; sw = lambda i: i * S16 + (0.018 if i % 2 else 0) # a little swing
def funk(bar, t0, full, last=False):
    root, ns = CH[bar % 4]
    for i in range(16):
        x = t0 + sw(i)
        if full: put('drums', HATS[i % 6], x, [0.2, 0.09, 0.15, 0.1][i % 4], 0.25)
        put('drums', SHAKE[i % 4], x, 0.08 if i % 2 else 0.13, -0.4)
        if full and i % 4 == 2: put('drums', OPEN, x, 0.17, 0.2)
        if full and i % 4 == 0: put('drums', KICK, x, 0.62)
        if full and i in (4, 12): put('drums', SNARE, x, 0.5); put('drums', CLAP, x, 0.13)
        if full and i in (7, 9, 15): put('drums', SNARE, x, 0.09)
        if full and i in (1, 3, 6, 9, 11, 14): put('keys', scratch(ns[2] + 12, 0.5 + 0.5 * np.sin(i + bar)), x, 0.045, 0.6)
    for i, up, n, pop in LINES[bar % 4]: put('bass', bass(root + up + (12 if root < 31 and up < 5 else 0), n * S16 * 0.95 + 0.03, bool(pop)), t0 + sw(i), 0.3 if pop else 0.36)
    for i, d, h in ((0, 0.7, 0.8), (6, 0.2, 0.5), (10, 0.55, 0.9)): chord(ns, t0 + sw(i), d, hard=h)
# 0 to 3: only keys and shaker, then a fill
chord(CH[2][1], 0, 1.0, 0.11, 0.4); chord(CH[3][1], 1.0, 0.9, 0.11, 0.6); chord(CH[3][1], 2.0, 0.3, 0.11, 0.9); chord([n + 1 for n in CH[3][1]], 2.375, 0.2, 0.1, 0.9)
for i in range(8, 24): put('drums', SHAKE[i % 4], sw(i), 0.05 + 0.006 * i, -0.4)
for x, u in ((1.0, 0), (1.75, 12), (2.0, 0), (2.25, 7), (2.5, 8), (2.625, 10), (2.75, 11), (2.875, 12)): put('bass', bass(28 + 12 + u, 0.16, u == 12), x, 0.32)
for i, x in enumerate((2.5, 2.625, 2.75, 2.8125, 2.875, 2.9375)): put('drums', SNARE, x, 0.2 + 0.05 * i)
for b in range(8): funk(b, 3 + 2 * b, True)
for k, (ns, d) in enumerate((([76, 79], 1.4), ([74, 78], 1.4), ([72, 76], 1.4), ([71, 74, 80], 1.7))): put('wet', strings(ns, d), 11 + 2 * k + 0.25, 0.1)
for t0, tune in ((3, [(4, 76, 2), (6, 79, 1), (7, 81, 3), (11, 79, 1), (12, 76, 3)]), (7, [(4, 72, 2), (6, 76, 1), (7, 79, 3), (12, 81, 1), (13, 79, 1), (14, 76, 2)])):
    for i, n, d in tune: put('wet', lead(n, d * S16 + 0.08), t0 + sw(i), 0.07, 0.15)
q = T(1.0); put('wet', band(rng.standard_normal(len(q)), 900, 9000) * (q ** 2.5), 18.0, 0.3)
for i in range(8): put('drums', SNARE, 18 + i * 0.125, 0.08 + 0.05 * i)
# 19 to 31: hard bass. Kick on every beat, donk between them.
RIFF = [0, 0, 12, 0, 0, 3, 0, 10]
for b in range(6):
    root, ns = CH[b % 4]; t0 = 19 + 2 * b; base = root + (12 if root < 34 else 0)
    for i in range(16):
        x = t0 + i * S16
        if i % 4 == 0: put('drums', KICK, x, 0.78)
        if i % 4 == 2: put('drums', OPEN, x, 0.22, 0.1)
        if i in (4, 12): put('drums', CLAP, x, 0.34)
        put('drums', HATS[i % 6], x, 0.07, 0.3)
        if i % 4 in (2, 3): put('bass', donk(base + 12 + RIFF[i // 2] - (0 if i % 4 == 2 else 0), 0.21 if i % 4 == 2 else 0.12), x, 0.5 if i % 4 == 2 else 0.3)
        if i % 4 == 0: put('bass', donk(base, 0.12), x + 0.06, 0.2)
    chord(ns, t0 + 0.25, 0.2, 0.08, 1); chord(ns, t0 + 0.75, 0.2, 0.08, 1); chord(ns, t0 + 1.375, 0.4, 0.08, 1)
    for i, n, d in ([(0, 81, 1), (2, 81, 1), (3, 79, 1), (6, 76, 2), (10, 79, 1), (12, 81, 2)], [(0, 78, 1), (2, 78, 1), (3, 76, 1), (6, 74, 2), (10, 76, 1), (12, 78, 2)], [(0, 76, 1), (2, 76, 1), (3, 79, 1), (6, 81, 2), (10, 84, 1), (12, 81, 2)], [(0, 80, 1), (2, 80, 1), (3, 83, 1), (6, 86, 2), (10, 83, 1), (12, 80, 1), (14, 83, 1)])[b % 4]: put('wet', lead(n, d * S16 + 0.05), t0 + i * S16, 0.085, -0.1)
for i in range(4): put('drums', SNARE, 30.5 + i * 0.125, 0.25 + 0.07 * i)
# 31 to 34: one bar of the groove and a last stab
funk(0, 31, True); chord([57, 60, 64, 67, 71, 76], 33.0, 1.0, 0.12, 1); put('bass', bass(33, 0.9), 33.0, 0.42); put('drums', KICK, 33.0, 0.7); put('drums', SNARE, 33.0, 0.35)
# The bass and keys duck a little under every kick.
duck = np.ones(N + R * 4)
for x in np.arange(3, 33, 0.5): i = int(x * R); q = T(0.2); duck[i:i + len(q)] = np.minimum(duck[i:i + len(q)], 1 - 0.45 * np.exp(-q * 16))
trem = 1 + 0.16 * np.sin(TAU * 4 * np.arange(N + R * 4) / R)
wet = bus['wet'] * duck[:, None] + 0.35 * bus['keys']; echo = np.zeros_like(wet)
for d, g in ((0.1875, 0.3), (0.375, 0.2), (0.5625, 0.1)): k = int(d * R); echo[k:] += wet[:-k, ::-1] * g
q = T(0.7); room = np.stack([band(rng.standard_normal(len(q)), 300, 6500) * np.exp(-q * 8) for _ in range(2)], 1); room /= np.sqrt((room ** 2).sum(0)); M = N + R * 4; send = wet + bus['drums'] * 0.12
rev = np.stack([np.fft.irfft(np.fft.rfft(send[:, c], M + len(q)) * np.fft.rfft(room[:, c], M + len(q)), M + len(q))[:M] for c in (0, 1)], 1)
keys = bus['keys'] * duck[:, None]; keys[:, 0] *= trem; keys[:, 1] *= 2 - trem
def tilt(b, lo, bright, at): # cuts the rumble and lifts everything above `at`
    F = np.fft.rfft(b, axis=0); f = np.fft.rfftfreq(len(b), 1 / R); return np.fft.irfft(F * ((1 - 1 / np.sqrt(1 + (f / lo) ** 4)) * (1 + (bright - 1) / np.sqrt(1 + (at / np.maximum(f, 1)) ** 3)))[:, None], len(b), axis=0)
bus['bass'] = tilt(bus['bass'], 38, 4.5, 700) * 0.62; bus['drums'] = tilt(bus['drums'], 32, 3.6, 3500) * 0.85; keys = tilt(keys, 150, 2.6, 1100) * 1.5; echo = tilt(echo, 200, 1.5, 1500)
bus['wet'] = tilt(bus['wet'], 180, 1.8, 1500) * 1.25
y = (bus['drums'] + bus['bass'] * duck[:, None] + keys + bus['wet'] * duck[:, None] + echo * 0.5 + rev * 0.16)[:N]
y *= np.minimum(1, (L - np.arange(N) / R) / 0.5)[:, None]; y = np.tanh(y * 1.05); y *= 0.72 / np.abs(y).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((y * 32767).astype('<i2').tobytes())

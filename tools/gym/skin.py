"""Gives the six animals of the website film a real body: closed, smooth and furry instead of an anatomy model.
Takes the app's own muscles, swells them for each animal, wraps a skin around them, and adds paws, shorts and a belt.
Usage: python3 tools/gym/skin.py <body.bin> <bind.json> <out folder> [animal numbers]"""
import json, pathlib, sys, time
import numpy as np
from scipy import ndimage as nd, sparse
from scipy.spatial import cKDTree

H = 0.0075  # size of one cell in metres
FINE = .005 / H  # blurs were tuned with cells of 5 mm
HIPS, SPINE, CHEST, NECK, HEAD, HAND, HAND_R, FOOT, FOOT_R = 0, 1, 2, 3, 4, 8, 12, 15, 18
J = dict(head=(0, 1.53, -.01), hand=(.262, .855, .015), fore=(.228, 1.112, -.036), thigh=(.088, .855, -.01), shin=(.08, .44, -.018), foot=(.078, .07, -.04))
# grow: how far the muscles swell. fat: soft layer over them in metres. soft: how blurred the muscles are.
ANIMALS = [
    dict(name='cat', grow=-.75, fat=.000, soft=1.5, paw=.92, head=1.62, neck=.05, fur=(232, 146, 62), belly=(250, 226, 190), dark=(178, 92, 30), shorts=(36, 92, 98)),
    dict(name='dog', grow=-.15, fat=.001, soft=1.3, paw=1, head=1.55, neck=.056, fur=(205, 146, 82), belly=(240, 218, 184), dark=(176, 116, 60), shorts=(200, 52, 40)),
    dict(name='seal', grow=.15, fat=.010, soft=2.0, paw=1.04, head=1.46, neck=.094, fur=(142, 160, 172), belly=(214, 224, 228), dark=(92, 108, 120), shorts=(240, 190, 52)),
    dict(name='black bear', grow=.6, fat=.004, soft=1.3, paw=1.14, head=1.46, neck=.078, fur=(58, 53, 56), belly=(82, 74, 74), dark=(38, 34, 36), shorts=(226, 230, 228)),
    dict(name='brown bear', grow=.95, fat=.007, soft=1.3, paw=1.2, head=1.42, neck=.086, fur=(134, 84, 48), belly=(166, 114, 74), dark=(96, 58, 32), shorts=(34, 48, 74)),
    dict(name='polar bear', grow=1.35, fat=.008, soft=1.2, paw=1.28, head=1.4, neck=.09, fur=(240, 238, 230), belly=(250, 248, 242), dark=(222, 218, 206), shorts=(206, 48, 36)),
]
KEYS = dict(chest_up='pectoralis_major_clavicular', chest_mid='pectoralis_major_sternocostal pectoralis_major_abdominal', fdelt='deltoid_anterior', sdelt='deltoid_lateral', rdelt='deltoid_posterior', cuff='infraspinatus teres_minor supraspinatus', serratus='serratus_anterior',
    lats='latissimus_dorsi teres_major', upback='trapezius_middle rhomboid_major rhomboid_minor', lowtrap='trapezius_upper', uptrap='trapezius_lower levator_scapulae', erectors='iliocostalis_lumborum iliocostalis_thoracis longissimus_thoracis spinalis_thoracis multifidus_lumborum quadratus_lumborum',
    biceps='biceps_brachii_long biceps_brachii_short', brachialis='brachialis', brachiorad='brachioradialis_muscle', triceps='triceps_long triceps_lateral triceps_medial',
    forearm='flexor_carpi_radialis palmaris_longus_muscle humeral_head_of_flexor_carpi_ulnaris ulnar_head_of_flexor_carpi_ulnaris humero_ulnar_head_of_flexor_digitorum_superficialis radial_head_of_flexor_digitorum_superficialis flexor_digitorum_profundus extensor_digitorum ulnar_head_of_extensor_carpi_ulnaris humeral_head_of_extensor_carpi_ulnaris extensor_carpi_radialis_longus extensor_carpi_radialis_brevis extensor_digiti_minimi superficial_head_of_pronator_teres',
    quads='vastus_lateralis vastus_medialis vastus_intermedius rectus_femoris', hams='biceps_femoris_long biceps_femoris_short semitendinosus semimembranosus', glutes='gluteus_maximus gluteus_medius gluteus_minimus tensor_fasciae_latae', adductors='adductor_magnus adductor_longus adductor_brevis gracilis pectineus', calves='gastrocnemius_lateral gastrocnemius_medial soleus', abs='rectus_abdominis external_oblique internal_oblique')
NAMES = list(KEYS); WHICH = {k: i for i, v in enumerate(KEYS.values()) for k in v.split()}


def read(f):
    b = open(f, 'rb').read(); n = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + n]); at = (4 + n + 3) // 4 * 4; d = dict(h)
    def take(t, k):
        nonlocal at; a = np.frombuffer(b, dtype=t, count=k, offset=at); at += a.nbytes; return a
    d['pos'] = take('<i2', h['v'] * 3).reshape(-1, 3) / 32767; d['nor'] = take('<i2', h['v'] * 3).reshape(-1, 3) / 32767; d['puff'] = take('<u2', h['vBody']) / 65535
    d['paint'] = take('<u2', (h['v'] - h['vBody']) * 3).reshape(-1, 3) / 65535; d['idx'] = take('<u2', h['i']).astype(np.int64); take('<i2', h['ov'] * 6); take('<u2', h['oi'])
    d['bone'] = take('u1', h['v'] * 4).reshape(-1, 4).astype(int); d['pull'] = take('u1', h['v'] * 4).reshape(-1, 4) / 255; return d


def nets(f):
    """The surface where f is 0, inside is above 0, as four-cornered faces (naive surface nets)."""
    s = f > 0; nx, ny, nz = f.shape; c = np.stack([s[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]); n = c.sum(0); cells = np.argwhere((n > 0) & (n < 8)); num = -np.ones((nx - 1, ny - 1, nz - 1), int); num[tuple(cells.T)] = np.arange(len(cells))
    corners = np.array([(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]); val = np.stack([f[tuple((cells + o).T)] for o in corners], 1); tot = np.zeros((len(cells), 3)); cnt = np.zeros(len(cells))
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(corners[a] - corners[b]).sum() != 1: continue
            va, vb = val[:, a], val[:, b]; m = (va > 0) != (vb > 0); t = np.where(m, va / np.where(m, va - vb, 1), 0)[:, None]; tot += np.where(m[:, None], corners[a] + t * (corners[b] - corners[a]), 0); cnt += m
    pts = cells + tot / cnt[:, None]; quads = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; lo = [slice(None)] * 3; hi = [slice(None)] * 3; lo[ax] = slice(0, -1); hi[ax] = slice(1, None); d = s[tuple(lo)].astype(int) - s[tuple(hi)].astype(int); e = np.argwhere(d != 0); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < f.shape[u] - 1) & (e[:, v] < f.shape[v] - 1)]; sign = d[tuple(e.T)]
        def at(du, dv): q = e.copy(); q[:, u] -= du; q[:, v] -= dv; return num[tuple(q.T)]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); q[sign < 0] = q[sign < 0][:, ::-1]; quads.append(q)
    return pts, np.concatenate(quads)


def soft_union(shape, lo, balls):
    """Distance to a group of stretched balls that melt together. Each ball: center, axes (3x3), radii."""
    out = np.full(shape, -9.0, np.float32)
    for c, A, r in balls:
        r = np.array(r); m = r.max() * 2.2; a = np.maximum(((c - m - lo) / H).astype(int), 0); b = np.minimum(((c + m - lo) / H).astype(int) + 1, shape)
        if (b <= a).any(): continue
        g = np.stack(np.meshgrid(*[np.arange(a[i], b[i]) * H + lo[i] for i in range(3)], indexing='ij'), -1) - c; q = g @ A.T / r; l = np.linalg.norm(q, axis=-1); d = -(l - 1) * r.min(); w = tuple(slice(a[i], b[i]) for i in range(3)); o = out[w]; k = .014; h = np.clip(.5 + .5 * (d - o) / k, 0, 1); out[w] = np.where(o < -1, d, d * h + o * (1 - h) + k * h * (1 - h))
    return out


def build(d, M, a, tier):
    t0 = time.time(); at = np.array(d['at']); n = d['vBody']; big = a['grow']; V = d['pos'][:n] + d['nor'][:n] * (d['puff'] * .03 * big)[:, None]; bone, pull = d['bone'], d['pull']
    # The head stands on the same neck, only bigger, because that looks friendlier.
    h = d['heads'][tier]; hs = slice(h['v'], h['v'] + h['vn']); big_head = a['head']; base = np.array((0, 1.43, -.03)) + at; H0 = d['pos'][hs].copy(); under = np.clip((1.505 + at[1] - H0[:, 1]) / .045, 0, 1); under = under * under * (3 - 2 * under); slim = 1 - (1 - (a['neck'] - .004) / (.07 * big_head)) * under; H0[:, 0] *= slim; H0[:, 2] = (H0[:, 2] - at[2] + .02) * slim + at[2] - .02; Hp = (H0 - base) * big_head + base
    # Bigger eyes, together with their glint.
    box = [(p, slice(p['v'] - h['v'], p['v'] - h['v'] + p['vn'])) for p in h['parts'] if p['key'] == '_animalbit']; middle = lambda k: (Hp[k].min(0) + Hp[k].max(0)) / 2
    for m in [middle(k) for p, k in box if p['tint'][0] == '#1C1D1F' and p['vn'] > 200]:
        for p, k in box:
            if p['vn'] > 200 and np.linalg.norm(middle(k) - m) < .024: Hp[k] = (Hp[k] - m) * 1.3 + m
    pose = lambda p, bo, pu: np.einsum('nk,nkij,nj->ni', pu, M[bo], np.c_[p, np.ones(len(p))])[:, :3]
    P = pose(V, bone[:n], pull[:n]); HP = pose(Hp, bone[hs], pull[hs])
    faces, keep = [], np.zeros(n, bool); lab = np.full(n, -1)
    ends = np.isin(bone[:n], [HAND, HAND_R, FOOT, FOOT_R, 9 - 1, 12, 15, 18]); far = (ends * pull[:n]).sum(1) > .35
    for p in d['parts']:
        f = d['idx'][p['i']:p['i'] + p['in']].reshape(-1, 3) + p['v']; s = slice(p['v'], p['v'] + p['vn']); lab[s] = WHICH.get(p['key'], -1)
        if p['key'] == '_head_hands_feet': continue
        f = f[~far[f].any(1)]; faces.append(f); keep[np.unique(f)] = True
    F = np.concatenate(faces); high = (V[:, 1] - at[1] > 1.5) & (np.abs(V[:, 0]) < .12); F = F[~high[F].any(1)]
    def sprinkle(P, F, gap):
        A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; area = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; k = np.maximum(1, np.ceil(area / gap ** 2 * 1.6)).astype(int); i = np.repeat(np.arange(len(F)), k); r = np.random.default_rng(1).random((len(i), 2)); fl = r.sum(1) > 1; r[fl] = 1 - r[fl]; return np.concatenate([P[np.unique(F)], A[i] + r[:, :1] * (B - A)[i] + r[:, 1:] * (C - A)[i]])
    S = sprinkle(P, F, H * .8); pad = .07; lo = S.min(0) - pad; lo[1] = min(lo[1], at[1] - pad); hi = np.maximum(S.max(0), HP.max(0)) + pad; hi[0] = max(hi[0], .98); lo[0] = min(lo[0], -.98); shape = tuple(np.ceil((hi - lo) / H).astype(int) + 1)
    hit = np.zeros(shape, bool); hit[tuple(np.round((S - lo) / H).astype(int).T)] = True
    def wrap(r, hit=hit):
        out = nd.distance_transform_edt(~hit, sampling=H) > r; l, _ = nd.label(out); air = l == l[0, 0, 0]; return (nd.distance_transform_edt(~air, sampling=H) - nd.distance_transform_edt(air, sampling=H)).astype(np.float32) - r
    f = nd.gaussian_filter(wrap(.013) + np.float32(.002 + a['fat']), a['soft'] * FINE)
    # A neck that flows from the shoulders into the head.
    p0 = (M[CHEST] @ np.r_[np.array((0, 1.35, -.05)) + at, 1])[:3]; p1 = (M[CHEST] @ np.r_[base + np.array((0, .062, .01)) * big_head, 1])[:3]; g = [(np.arange(shape[i]) * H + lo[i]).astype(np.float32).reshape([-1 if k == i else 1 for k in range(3)]) for i in range(3)]
    u = p1 - p0; t = np.clip(sum((g[i] - p0[i]) * u[i] for i in range(3)) / (u @ u), 0, 1); dist = np.sqrt(sum((g[i] - p0[i] - t * u[i]) ** 2 for i in range(3))); neck = (.074 + .5 * a['neck']) * (1 - t) ** 1.5 + a['neck'] * (1 - (1 - t) ** 1.5) - dist; k = .055; h1 = np.clip(.5 + .5 * (neck - f) / k, 0, 1); f = neck * h1 + f * (1 - h1) + k * h1 * (1 - h1)
    # Paws, in the space of the turned bones.
    j = lambda k, r: (np.array(J[k]) * (-1 if r else 1, 1, 1)) + at; balls, s = [], a['paw']
    for r in (False, True):
        m = -1 if r else 1; b = HAND + 4 * r; R = M[b][:3, :3]; c = lambda v: (M[b] @ np.r_[v, 1])[:3]; hand = j('hand', r); down = j('hand', r) - j('fore', r); down /= np.linalg.norm(down); z = np.array((0, 0, 1.)); z -= down * (z @ down); z /= np.linalg.norm(z); x = np.cross(down, z); B = np.stack([x, down, z]) @ R.T
        balls.append((c(hand + down * .052 * s), B, (.036 * s, .056 * s, .05 * s)))
        for i, u in enumerate((-1.5, -.5, .5, 1.5)): balls.append((c(hand + down * (.098 - .006 * abs(u)) * s + z * u * .0235 * s), B, (.0225 * s, .024 * s, .0165 * s)))
        balls.append((c(hand + down * .045 * s + z * .05 * s + x * m * .004), B, (.019 * s, .03 * s, .019 * s)))
        b = FOOT + 3 * r; R = M[b][:3, :3]; foot = j('foot', r); fl = at[1]; E = np.eye(3) @ R.T; w = .92 + .1 * s
        balls.append((c(np.array((foot[0], fl + .045, foot[2] + .055))), E, (.05 * w, .05 * w, .115 * w))); balls.append((c(np.array((foot[0], fl + .05, foot[2] - .012))), E, (.043 * w, .056 * w, .052 * w)))
        for u in (-1.5, -.5, .5, 1.5): balls.append((c(np.array((foot[0] + u * .0245 * w, fl + .027, foot[2] + (.152 - .009 * abs(u)) * w))), E, (.0165 * w, .027 * w, .029 * w)))
    paws = soft_union(shape, lo, balls); k = .016; h1 = np.clip(.5 + .5 * (paws - f) / k, 0, 1); f = paws * h1 + f * (1 - h1) + k * h1 * (1 - h1)
    Y = np.arange(shape[1]) * H + lo[1]; f = np.minimum(f, (Y - at[1])[None, :, None] + .001) # flat soles
    # Shorts and belt: a looser, smoother wrap between the waist and the middle of the thighs.
    cut = tuple(slice(max(0, int((c1 - lo[i]) / H)), min(shape[i], int((c2 - lo[i]) / H))) for i, (c1, c2) in enumerate(((-.5, .5), (at[1] + .3, at[1] + 1.3), (-9, 9)))); lo2 = lo + np.array([c.start for c in cut]) * H; near, fc = hit[cut], f[cut]
    G = np.stack(np.meshgrid(*[np.arange(near.shape[i]) * H + lo2[i] for i in range(3)], indexing='ij'), -1).astype(np.float32); loose = nd.gaussian_filter(np.maximum(wrap(.045, near) + .002 + a['fat'], fc), 2.6 * FINE)
    leg = np.zeros(near.shape, np.float32)
    for r in (False, True):
        T, K = [(M[13 + 3 * r] @ np.r_[j(q, r), 1])[:3] for q in ('thigh', 'shin')]; t = (G - T) @ (K - T) / ((K - T) @ (K - T)); side = G[..., 0] < 0 if r else G[..., 0] >= 0; leg[side] = t[side]
    hem, waist = .47, 1.035 + at[1]; shorts = np.minimum(np.minimum(loose + .007 + .012 * np.clip(leg / hem, 0, 1), (hem - leg) * .4), waist - G[..., 1]); shorts = np.minimum(shorts, .87 - np.abs(G[..., 0]) * 2.4)
    mid = 1.075 + at[1]; belt = np.minimum(nd.gaussian_filter(np.maximum(wrap(.05, near) + .002 + a['fat'], fc), 2.2 * FINE) + .011, .052 - np.abs(G[..., 1] - mid)); belt = np.minimum(belt, .3 - np.abs(G[..., 0]))
    body = np.isin(np.arange(n), np.unique(F)); tree = cKDTree(P[body]); idx = np.flatnonzero(body); mus = np.flatnonzero(body & (lab >= 0)); mtree = cKDTree(P[mus]); out = {}
    def finish(f, name, blur, spread, lo, skin=False):
        p, q = nets(f); p = p * H + lo; g = np.stack(np.gradient(f, H), -1); nn = -np.stack([nd.map_coordinates(g[..., i], ((p - lo) / H).T, order=1) for i in range(3)], 1); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
        dd, ii = tree.query(p, k=16); w = np.exp(-(dd / spread) ** 2 / 2) + 1e-6; W = np.zeros((len(p), 19)); bi, bw = bone[idx[ii]], pull[idx[ii]]
        for a1 in range(16):
            for b1 in range(4): W[np.arange(len(p)), bi[:, a1, b1]] += w[:, a1] * bw[:, a1, b1]
        W /= W.sum(1)[:, None]; e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); E = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(p), len(p))); E = ((E + E.T) > 0).astype(float) + sparse.eye(len(p)); E = sparse.diags(1 / np.asarray(E.sum(1)).ravel()) @ E
        if skin: # paws hang on their own bone
            for r in (False, True):
                for b, frm, to, L in ((HAND + 4 * r, 'fore', 'hand', .05), (FOOT + 3 * r, 'shin', 'foot', .06)):
                    A0, B0 = [(M[(7 if frm == 'fore' else 14) + (4 if frm == 'fore' else 3) * r] @ np.r_[j(z, r), 1])[:3] for z in (frm, to)]; u = (B0 - A0) / np.linalg.norm(B0 - A0); s = (p - B0) @ u; close = np.linalg.norm(p - B0, axis=1) < .26; own = close & (s > -L)
                    if b in (FOOT, FOOT_R): own = close & (p[:, 1] < at[1] + .115)
                    W[own] = 0; W[own, b] = 1
        for _ in range(blur): W = E @ W
        top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1)[:, None]; L = np.einsum('nk,nkij->nij', tw, M[top]); rest = np.einsum('nij,nj->ni', np.linalg.inv(L), np.c_[p, np.ones(len(p))])[:, :3]; rn = np.einsum('nji,nj->ni', L[:, :3, :3], nn); rn /= np.linalg.norm(rn, axis=1)[:, None]
        o = dict(p=rest, n=rn, bone=top, pull=tw, q=q)
        if skin:
            dd, ii = mtree.query(p, k=10); w = np.exp(-(dd / .012) ** 2 / 2) + 1e-9; w /= w.sum(1)[:, None]; mw = np.zeros((len(p), len(NAMES))); mw *= 1
            for a1 in range(10): mw[np.arange(len(p)), lab[mus[ii[:, a1]]]] += w[:, a1]
            mw *= dd[:, :1] < .05
            for _ in range(2): mw = E @ mw
            o['mw'] = mw; o['hidden'] = nd.map_coordinates(shorts, ((p - lo2) / H).T, order=1, cval=-1); o['belted'] = nd.map_coordinates(belt, ((p - lo2) / H).T, order=1, cval=-1) if tier >= 4 else np.full(len(p), -1.); o['posed'] = p; o['pn'] = nn
        out[name] = o
    finish(f, 'skin', 2, .014, lo, True); finish(shorts, 'shorts', 7, .03, lo2); finish(belt, 'belt', 7, .03, lo2)
    # Colors. A lighter belly, socks and paws, stripes for the cat and spots for the seal.
    s = out['skin']; r = s['p'] - at; c = lambda k: np.array(a[k]) / 255; arm = np.isin(s['bone'][:, 0], [6, 7, 8, 10, 11, 12]); legs = np.isin(s['bone'][:, 0], [13, 14, 15, 16, 17, 18]); torso = ~arm & ~legs
    sm = lambda x, a1, b1: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a1) / (b1 - a1), 0, 1)); front = sm(s['n'][:, 2], .15, .75) * sm(-np.abs(r[:, 0]), -.135, -.06) * torso * sm(r[:, 1], .9, .98); col = c('fur') * (1 - front[:, None]) + c('belly') * front[:, None]
    inner = np.isin(s['bone'][:, 0], [8, 12, 15, 18]) * 1.0
    if tier == 0:
        wave = np.where(arm, np.sin(np.abs(r[:, 1]) * 95), np.where(legs, np.sin(r[:, 1] * 80), np.sin(r[:, 1] * 74 + np.abs(r[:, 0]) * 16))); st = sm(wave, .35, .75) * (1 - front) * np.where(torso, sm(-s['n'][:, 2], -.55, .0), 1) * (1 - inner); col = col * (1 - .62 * st[:, None]) + c('dark') * .62 * st[:, None]; sock = inner[:, None]; col = col * (1 - sock) + c('belly') * sock
    if tier == 1: sock = inner[:, None]; col = col * (1 - sock) + c('belly') * sock
    if tier == 2:
        rng = np.random.default_rng(5); back = np.flatnonzero((s['n'][:, 2] < .35) & (r[:, 1] > .5)); sp = r[rng.choice(back, 150, False)]; rad = rng.uniform(.009, .021, 150); dist = np.min(np.linalg.norm(r[:, None] - sp[None], axis=2) - rad[None], 1); st = sm(-dist, -.004, .002) * (1 - front); col = col * (1 - .6 * st[:, None]) + c('dark') * .6 * st[:, None]; col = col * (1 - .35 * inner[:, None]) + c('dark') * .35 * inner[:, None]
    if tier >= 3: k1 = [0, 0, 0, .5, .55, .25][tier]; col = col * (1 - k1 * inner[:, None]) + c('dark') * k1 * inner[:, None]
    s['col'] = col
    q = s['q']; under = np.maximum(s['hidden'], s['belted']); s['q'] = q[~(under > .005)[q].all(1)]; s['gloss'] = np.where(under > -.005, .5, 0) # no hair that pokes through cloth
    # The head as it is in the app, only bigger, with its own colors.
    hc = np.ones((h['vn'], 3)); hq = []
    for p in h['parts']:
        k = slice(p['v'] - h['v'], p['v'] - h['v'] + p['vn']); tint = np.array([int(p['tint'][0][i:i + 2], 16) for i in (1, 3, 5)]) / 255; hc[k] = d['paint'][p['v'] - n:p['v'] - n + p['vn']] * tint; hq.append(d['idx'][p['i']:p['i'] + p['in']].reshape(-1, 3) + p['v'] - h['v']); hc[k] = c('fur') if p['key'] == '_animalneck' else hc[k]
    furry = {'#E59A4B', '#B87D42', '#3E393A', '#8C5B36', '#FBF8F0'}; gloss = np.concatenate([np.full(p['vn'], 0 if p['key'] != '_animalbit' or p['tint'][0] in furry else 1.0 if int(p['tint'][0][1:3], 16) < 60 else .5) for p in h['parts']]); hq = np.concatenate(hq)
    print(a['name'], len(s['p']), 'points', round(time.time() - t0, 1), 's', 'height', round((s['p'][:, 1].max() - at[1]), 3)); return out, dict(p=Hp, n=d['nor'][hs], bone=bone[hs], pull=pull[hs], q=hq, col=hc, gloss=gloss, top=(h['top'] - base[1]) * big_head + base[1])


def save(f, out, head, a, at):
    """A small header, then float32 points and normals, bytes for the rest."""
    parts, blob = [], bytearray()
    def add(x): i = len(blob); blob.extend(x.tobytes()); blob.extend(b'\0' * (-len(blob) % 4)); return i
    for name, o in {**out, 'head': head}.items():
        q = o['q']; tri = q if q.shape[1] == 3 else np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); used = np.unique(tri); new = -np.ones(len(o['p']), int); new[used] = np.arange(len(used)); tri = new[tri]; g = lambda x: x[used]
        e = dict(name=name, v=len(used), i=tri.size, p=add(g(o['p']).astype('<f4')), n=add(g(o['n']).astype('<f4')), bone=add(g(o['bone']).astype('u1')), pull=add(np.round(g(o['pull']) * 255).astype('u1')), q=add(tri.astype('<u4')))
        if 'col' in o: e['col'] = add(np.round(np.clip(g(o['col']), 0, 1) * 255).astype('u1'))
        if 'gloss' in o: e['gloss'] = add((g(o['gloss']) * 255).astype('u1'))
        if 'mw' in o: e['mw'] = add(np.round(np.clip(g(o['mw']), 0, 1) * 255).astype('u1'))
        parts.append(e)
    head_ = json.dumps(dict(name=a['name'], at=list(at), top=head['top'], shorts=a['shorts'], fur=a['fur'], muscles=NAMES, parts=parts)).encode(); head_ += b' ' * (-(4 + len(head_)) % 4); open(f, 'wb').write(len(head_).to_bytes(4, 'little') + head_ + bytes(blob))


if __name__ == '__main__':
    d = read(sys.argv[1]); M = np.array(json.load(open(sys.argv[2]))).reshape(-1, 4, 4); out = pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
    for i in [int(x) for x in sys.argv[4:]] or range(6): o, h = build(d, M, ANIMALS[i], i); save(out / f'animal-{i}.bin', o, h, ANIMALS[i], d['at'])

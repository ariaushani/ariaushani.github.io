# A site: a list of pieces, each made by a function of geo.py and placed somewhere, from which the three levels of detail are made.
import math, inspect, random, numpy as np, geo, mats
from geo import V, unit
from contextlib import contextmanager
from math import sin, cos, pi

class Piece:
    __slots__ = ('fn', 'a', 'kw', 'T', 'part', 'tint', 'wear', 'lod', 'area', 'cache', 'floor', 'want')

class Site:
    def __init__(s, name, metre, size, budget=(12500, 2000, 320), seed=1):
        s.name, s.metre, s.size, s.budget, s.rnd = name, metre, size, budget, random.Random(seed)
        s.pieces, s.T, s.part, s.lod, s.tint = [], np.eye(4), -1, None, None
        s.parts, s.spots, s.want = [], {}, 1      # want: how dearly the next pieces are kept when triangles run short
    # ---- Where the next pieces go
    @contextmanager
    def at(s, x=0, y=0, z=0, ry=0, k=1, rx=0, rz=0, lod=None, tint=None, mirror=False):
        old, ol, ot = s.T, s.lod, s.tint; s.T = s.T @ mat(x, y, z, ry, k, rx, rz, mirror)
        if lod is not None: s.lod = lod
        if tint is not None: s.tint = tint
        try: yield s
        finally: s.T, s.lod, s.tint = old, ol, ot
    # A part that moves. The pivot is given where we stand now; pieces placed inside belong to it.
    @contextmanager
    def moving(s, name, pivot=(0, 0, 0), axis=(0, 1, 0), kind='rotor', parent=None, **more):
        p = s.T @ np.array([*pivot, 1.0]); a = unit(s.T[:3, :3] @ np.array(axis, float))
        s.parts.append(dict(name=name, pivot=np.array(p[:3]) * s.metre, axis=np.array(a), kind=kind, parent=s.part if parent is None else parent, **more)); old = s.part; s.part = len(s.parts) - 1
        try: yield s
        finally: s.part = old
    def spot(s, kind, x, y, z): p = s.T @ np.array([x, y, z, 1.0]); p = [round(float(v) * s.metre, 4) for v in p[:3]]; s.spots.setdefault(kind, []).append(p if s.part < 0 else (p, s.part))
    def r(s, a=0, b=1): return s.rnd.uniform(a, b)
    def pick(s, *a): return s.rnd.choice(a)
    # ---- Pieces: s.box(…), s.lathe(…) and so on, straight from geo.py, with a place.
    def put(s, fn, *a, at=(0, 0, 0), ry=0, rx=0, rz=0, k=1, tint=None, wear=0, lod=None, floor=None, **kw):
        p = Piece(); p.fn, p.a, p.kw = fn, a, kw; p.T = s.T @ mat(at[0], at[1], at[2], ry, k, rx, rz); p.part = s.part
        p.tint = tint if tint is not None else s.tint if s.tint is not None else s.rnd.uniform(.35, .65); p.wear = wear; p.lod = lod if lod is not None else s.lod; p.cache = {}; p.area = None; p.floor = floor; p.want = s.want; s.pieces.append(p); return p
    def __getattr__(s, k):
        if k.startswith('_') or not hasattr(geo, k): raise AttributeError(k)
        fn = getattr(geo, k); return lambda *a, **kw: s.put(fn, *a, **kw)
    def build(s, p, q):
        if q in p.cache: return p.cache[q]
        g = geo.Mesh(); kw = dict(p.kw)
        if 'q' in inspect.signature(p.fn).parameters: kw['q'] = q
        if q and p.fn is geo.box: kw['ch'] = 0
        R = p.T[:3, :3]; k = abs(np.linalg.det(R)) ** (1 / 3); geo.SIZE = s.metre * 260 * k; p.fn(g, *p.a, **kw)
        P = np.array(g.P).reshape(-1, 3) @ R.T + p.T[:3, 3]; N = np.array(g.N).reshape(-1, 3) @ R.T / k; F = np.array(g.F, int).reshape(-1, 3)
        gn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ar = np.linalg.norm(gn, axis=1); flip = (gn * N[F].sum(1)).sum(1) < 0; F[flip] = F[flip][:, ::-1]; ok = ar > 1e-6; F = F[ok]
        area = float(np.abs(gn[ok]).sum(0).max() / 4) if ok.any() else 0
        p.cache[q] = (P, N, g.M, g.S, F, area); return p.cache[q]
    def level(s, q):
        out = []; n = 0; B = s.budget[q]; free = []
        for p in s.pieces:
            if p.area is None: p.area = s.build(p, 0)[5]
            if p.lod == 0 and q == 2: continue
            if p.lod is not None and p.lod >= 2: out.append(p); n += len(s.build(p, q)[4])
            else: free.append(p)
        s.raw = n + sum(len(s.build(p, q)[4]) for p in free)
        if s.raw > B or q:
            free.sort(key=lambda p: -p.area * (p.want if q == 0 else 1) / max(1, len(s.build(p, q)[4])) ** .35 * (.45 if p.lod == 0 and q else 1))
            for p in free:
                c = len(s.build(p, q)[4])
                if n + c <= B: out.append(p); n += c
        else: out += free
        P, N, M, S, W, K, F = [], [], [], [], [], [], []; at = 0
        for p in out:
            p_, n_, m_, s_, f_, _ = s.build(p, q); k = len(p_); ids = [mats.ident(v) for v in m_]
            for i, v in zip(ids, s_):       # what the spare byte says depends on the material
                l = mats.LOOK[i]
                if mats.SOLID[i]: b = 255 if v is None else 255 * v
                elif l in mats.FLOOR: b = round((p.floor or mats.FLOOR[l]) * np.linalg.norm(p.T[:3, 1]) * s.metre * 1000)
                elif mats.NAME[i] == 'container': b = int(p.tint * 1e4) % 6 * 50
                else: b = 128 + (p.tint - .5) * 150
                S.append(min(255, max(0, b)))
            P.append(p_); N.append(n_); M += ids; W += [p.wear] * k; K += [p.part] * k; F.append(f_ + at); at += k
        P, N, F = np.concatenate(P) * s.metre, np.concatenate(N), np.concatenate(F); L = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(L, 1e-9)
        return dict(P=P, N=N, M=np.array(M), S=np.array(S, float), W=np.array(W, float), A=np.array(K), T=F)

def mat(x, y, z, ry=0, k=1, rx=0, rz=0, mirror=False):
    c, s = cos(ry), sin(ry); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); c, s = cos(rx), sin(rx); X = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); c, s = cos(rz), sin(rz); Z = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    T = np.eye(4); T[:3, :3] = Y @ X @ Z * k
    if mirror: T[:3, :3] = T[:3, :3] @ np.diag([-1, 1, 1])
    T[:3, 3] = x, y, z; return T

# ---- How much sky each point sees, by casting rays.
def occlusion(L, ground_ids=mats.GROUND, reach=.16, rays=40):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    P, N, F, M = L['P'], L['N'], L['T'], L['M']; tree = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(i) for i in f) for f in F])
    ga = pi * (3 - 5 ** .5); D = []
    for i in range(rays): r = math.sqrt((i + .5) / rays); D.append((r * cos(i * ga), r * sin(i * ga), math.sqrt(1 - (i + .5) / rays)))
    D = np.array(D); eps = 4e-4; out = np.ones(len(P)); isg = np.isin(M, ground_ids); cover = np.zeros(len(P), bool)
    # The same point and direction is asked only once.
    key, first, inv = np.unique(np.round(np.concatenate([P * 20000, N * 40], 1)).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); val = np.ones(len(first)); cov = np.zeros(len(first), bool)
    for k, i in enumerate(first):
        n = N[i]; t = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t) or 1; b = np.cross(n, t); W = D[:, :1] * t + D[:, 1:2] * b + D[:, 2:] * n; o = Vector(P[i] + n * eps); hit = 0; back = 0
        for w in W:
            h, hn, _, d = tree.ray_cast(o, Vector(w), reach)
            if h is not None:
                hit += 1 - (d / reach) ** 1.5 * .8
                if hn.dot(Vector(w)) > 0: back += 1
        val[k] = 1 - hit / rays; cov[k] = back > rays * .45
    out = val[inv]; cover = cov[inv]
    # Ground hidden under a building would spread black round it: take the light of the neighbours instead.
    for _ in range(3):
        s, c = np.zeros(len(P)), np.zeros(len(P))
        for a, b in ((0, 1), (1, 2), (2, 0)):
            for x, y in ((F[:, a], F[:, b]), (F[:, b], F[:, a])): ok = ~cover[y]; np.add.at(s, x[ok], out[y[ok]]); np.add.at(c, x[ok], 1)
        fix = cover & isg & (c > 0); out[fix] = s[fix] / c[fix] * .8; cover = cover & ~fix
    out[isg] = np.maximum(out[isg], .3); return np.clip(out, .06, 1)

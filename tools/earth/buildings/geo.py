# Small geometry kit for sites. Everything is written in metres, +y up, +z forward; a site is scaled to tiles when it is written out.
# A mesh is lists of points, normals, materials and triangles. Triangles are turned the right way round at the end, from the normals.
import math, numpy as np
from math import sin, cos, pi, sqrt, atan2, hypot
TAU = 2 * pi

def V(*a): return np.array(a, float)
def unit(v):
    v = np.asarray(v, float); l = np.linalg.norm(v); return v / l if l > 1e-12 else v
def lerp(a, b, t): return a + (b - a) * t
def smooth(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)

# ---- Noise that is the same every time.
def _h(ix, iy, seed):
    n = (int(ix) * 374761393 + int(iy) * 668265263 + int(seed) * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0
def noise(x, y, seed=0):
    ix, iy = math.floor(x), math.floor(y); fx, fy = x - ix, y - iy; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return lerp(lerp(_h(ix, iy, seed), _h(ix + 1, iy, seed), fx), lerp(_h(ix, iy + 1, seed), _h(ix + 1, iy + 1, seed), fx), fy)
def fbm(x, y, seed=0, n=3):
    a, s, t = .5, 0, 0
    for i in range(n): s += a * noise(x, y, seed + i * 17); t += a; a *= .5; x *= 2.03; y *= 2.03
    return s / t

class Mesh:
    def __init__(g): g.P, g.N, g.M, g.F, g.S = [], [], [], [], []
    def v(g, p, n, m, s=None): g.P.append((float(p[0]), float(p[1]), float(p[2]))); g.N.append((float(n[0]), float(n[1]), float(n[2]))); g.M.append(m); g.S.append(s); return len(g.P) - 1
    def t(g, a, b, c): g.F.append((a, b, c))
    def q(g, a, b, c, d): g.F.append((a, b, c)); g.F.append((a, c, d))
    # A flat face from points in order round its edge (convex).
    def face(g, pts, m, n=None, s=None):
        if n is None:
            a, b, c = np.asarray(pts[0], float), np.asarray(pts[1], float), np.asarray(pts[2], float); n = unit(np.cross(b - a, c - a))
        i = [g.v(p, n, m, s) for p in pts]
        for k in range(1, len(i) - 1): g.t(i[0], i[k], i[k + 1])
        return i

SIZE = 1.0     # how large a metre is drawn, 1 = as on a site of 1/260; small round things get fewer sides
def seg(n, q, r=None):
    if r is not None: n = min(n, max(4, round(3 + 4.7 * sqrt(r * SIZE))))
    return n if q == 0 else max(5, int(n * .55)) if q == 1 else max(5, int(n * .4))
LIFT = [1, 3, 6]        # flat things lie higher over the ground when seen from afar, or they would flicker

# ---- Boxes and prisms
def box(g, w, h, d, m, top=None, ch=0, bottom=False, y=0, x=0, z=0, sides='xXzZ', topm=True):
    top = top or m; X, Z = w / 2, d / 2
    if ch <= 0:
        F = {'X': ([(X, 0, -Z), (X, 0, Z), (X, h, Z), (X, h, -Z)], (1, 0, 0)), 'x': ([(-X, 0, -Z), (-X, 0, Z), (-X, h, Z), (-X, h, -Z)], (-1, 0, 0)),
             'Z': ([(-X, 0, Z), (X, 0, Z), (X, h, Z), (-X, h, Z)], (0, 0, 1)), 'z': ([(-X, 0, -Z), (X, 0, -Z), (X, h, -Z), (-X, h, -Z)], (0, 0, -1))}
        for k in sides: P, n = F[k]; g.face([(a + x, b + y, c + z) for a, b, c in P], m, n)
        if topm: g.face([(-X + x, h + y, -Z + z), (X + x, h + y, -Z + z), (X + x, h + y, Z + z), (-X + x, h + y, Z + z)], top, (0, 1, 0))
        if bottom: g.face([(-X + x, y, -Z + z), (X + x, y, -Z + z), (X + x, y, Z + z), (-X + x, y, Z + z)], m, (0, -1, 0))
        return
    # Bevelled: the slanted strips share the corners of the flat faces, so the light rolls over the edge.
    ch = min(ch, X * .45, Z * .45, h * .45); vid = {}
    for sx in (-1, 1):
        for sy in (0, 1):
            for sz in (-1, 1):
                by = ch if (sy or bottom) else 0; Y = h - by if sy else by; ye = h if sy else 0
                vid['x', sx, sy, sz] = g.v((x + sx * X, y + Y, z + sz * (Z - ch)), (sx, 0, 0), m)
                vid['z', sx, sy, sz] = g.v((x + sx * (X - ch), y + Y, z + sz * Z), (0, 0, sz), m)
                if sy or bottom: vid['y', sx, sy, sz] = g.v((x + sx * (X - ch), y + ye, z + sz * (Z - ch)), (0, 1 if sy else -1, 0), top if sy else m)
    for s in (-1, 1):
        g.q(vid['x', s, 0, -1], vid['x', s, 0, 1], vid['x', s, 1, 1], vid['x', s, 1, -1]); g.q(vid['z', -1, 0, s], vid['z', 1, 0, s], vid['z', 1, 1, s], vid['z', -1, 1, s])
        for t in (-1, 1): g.q(vid['x', s, 0, t], vid['z', s, 0, t], vid['z', s, 1, t], vid['x', s, 1, t])
    for sy in ((0, 1) if bottom else (1,)):
        g.q(vid['y', -1, sy, -1], vid['y', 1, sy, -1], vid['y', 1, sy, 1], vid['y', -1, sy, 1])
        for s in (-1, 1):
            g.q(vid['y', s, sy, -1], vid['y', s, sy, 1], vid['x', s, sy, 1], vid['x', s, sy, -1]); g.q(vid['y', -1, sy, s], vid['y', 1, sy, s], vid['z', 1, sy, s], vid['z', -1, sy, s])
            for t in (-1, 1): g.t(vid['x', s, sy, t], vid['y', s, sy, t], vid['z', s, sy, t])

# A flat-roofed building: walls, a low rim, and the roof lying inside it.
def flat(g, w, h, d, wall, roof, rim=.9, rw=.6, trim=None, q=0):
    if q >= 1: return box(g, w, h, d, wall, roof)
    trim = trim or wall; X, Z, x, z = w / 2, d / 2, w / 2 - rw, d / 2 - rw; box(g, w, h, d, wall, topm=False)
    o, i = [(-X, -Z), (X, -Z), (X, Z), (-X, Z)], [(-x, -z), (x, -z), (x, z), (-x, z)]
    for k in range(4):
        a, b, c, e = o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]
        g.face([(a[0], h, a[1]), (b[0], h, b[1]), (c[0], h, c[1]), (e[0], h, e[1])], trim, (0, 1, 0))
        n = unit((-(e[0] + c[0]), 0, -(e[1] + c[1]))); g.face([(e[0], h, e[1]), (c[0], h, c[1]), (c[0], h - rim, c[1]), (e[0], h - rim, e[1])], trim, n)
    g.face([(p[0], h - rim, p[1]) for p in i], roof, (0, 1, 0))

# Ear clipping for footprints of any shape. Points as (x, z).
def ears(P):
    n = len(P); A = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); idx = list(range(n)) if A > 0 else list(range(n))[::-1]; out = []
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    guard = 0
    while len(idx) > 3 and guard < 5000:
        guard += 1
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]
            if cr(P[a], P[b], P[c]) <= 1e-9: continue
            if any(cr(P[a], P[b], P[k]) >= 0 and cr(P[b], P[c], P[k]) >= 0 and cr(P[c], P[a], P[k]) >= 0 for k in idx if k not in (a, b, c)): continue
            out.append((a, b, c)); idx.pop(i); break
        else: break
    if len(idx) == 3: out.append(tuple(idx))
    return out
def _out(poly, i):    # outward normal of the edge i -> i+1 in the plane
    n = len(poly); A = sum(poly[k][0] * poly[(k + 1) % n][1] - poly[(k + 1) % n][0] * poly[k][1] for k in range(n)); a, b = poly[i], poly[(i + 1) % n]
    dx, dy = b[0] - a[0], b[1] - a[1]; l = hypot(dx, dy) or 1; s = 1 if A > 0 else -1; return s * dy / l, -s * dx / l
# A footprint (x, z) pulled up from y0 to y1.
def slab(g, poly, y0, y1, wall, top=None, cap=True):
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]; nx, nz = _out(poly, i); g.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], wall, (nx, 0, nz))
    if cap:
        id = [g.v((p[0], y1, p[1]), (0, 1, 0), top or wall) for p in poly]
        for a, b, c in ears(poly): g.t(id[a], id[b], id[c])
# A cross-section (x, y) pulled along z from -d/2 to d/2. `m` may be a list, one for each edge. Edges listed in `skip` are left out.
def prism(g, poly, d, m, cap=None, smoothed=False, caps=True, skip=()):
    n = len(poly); D = d / 2; ms = m if isinstance(m, (list, tuple)) else [m] * n; en = [_out(poly, i) for i in range(n)]
    for i in range(n):
        if i in skip: continue
        a, b = poly[i], poly[(i + 1) % n]; na = nb = en[i]
        if smoothed:
            pn, nn = en[i - 1], en[(i + 1) % n]
            if pn[0] * na[0] + pn[1] * na[1] > .6: na = unit((pn[0] + na[0], pn[1] + na[1]))
            if nn[0] * nb[0] + nn[1] * nb[1] > .6: nb = unit((nn[0] + nb[0], nn[1] + nb[1]))
        A, B = (na[0], na[1], 0), (nb[0], nb[1], 0)
        g.q(g.v((a[0], a[1], -D), A, ms[i]), g.v((b[0], b[1], -D), B, ms[i]), g.v((b[0], b[1], D), B, ms[i]), g.v((a[0], a[1], D), A, ms[i]))
    if caps:
        T = ears(poly); cm = cap or ms[0]
        for s in (-1, 1):
            id = [g.v((p[0], p[1], s * D), (0, 0, s), cm) for p in poly]
            for a, b, c in T: g.t(id[a], id[b], id[c])
# The same along any direction: section laid across a line.
def gable(g, w, h, d, rise, wall, roof, over=.5, thick=.45, q=0, vent=0, ridge=0):
    X = w / 2; D = d / 2
    for s in (-1, 1):
        g.face([(s * X, 0, -D), (s * X, 0, D), (s * X, h, D), (s * X, h, -D)], wall, (s, 0, 0))
        g.face([(-X, 0, s * D), (X, 0, s * D), (X, h, s * D), (ridge, h + rise, s * D), (-X, h, s * D)], wall, (0, 0, s))
    o = over if q == 0 else 0; t = thick if q == 0 else 0
    for s in (-1, 1):
        run = X - s * ridge; sl = rise / run; ex, ey = s * (X + o), h - o * sl; n = unit((s * rise, run, 0)); O = D + o
        g.face([(ridge, h + rise + t, -O), (ex, ey + t, -O), (ex, ey + t, O), (ridge, h + rise + t, O)], roof, n)
        if q == 0:
            g.face([(ex, ey + t, -O), (ex, ey + t, O), (ex, ey, O), (ex, ey, -O)], roof, (s, 0, 0))
            for e in (-1, 1): g.face([(ridge, h + rise + t, e * O), (ex, ey + t, e * O), (ex, ey, e * O), (ridge, h + rise, e * O)], roof, (0, 0, e))
    if vent and q == 0: box(g, w * .1 + .6, vent, d * .82, roof, y=h + rise - .1, x=ridge)
def saw(g, w, h, d, n, rise, wall, roof, glass, q=0):
    # Teeth follow each other along x; the glass looks towards -x (north light).
    X, D, s = w / 2, d / 2, w / n; pts = [(-X, 0)]
    for i in range(n): pts += [(-X + i * s, h), (-X + i * s, h + rise)] if i else [(-X, h + rise)]
    pts += [(X, h), (X, 0)]
    if q >= 2: return prism(g, [(-X, 0), (-X, h + rise * .5), (X, h + rise * .5), (X, 0)], d, [wall, roof, wall, wall], wall, skip=(3,))
    prism(g, pts, d, wall, wall, skip=range(len(pts)))
    for e in (-1, 1): g.face([(e * X, 0, -D), (e * X, 0, D), (e * X, h, D), (e * X, h, -D)], wall, (e, 0, 0))
    for i in range(n):
        x0, x1 = -X + i * s, -X + (i + 1) * s; g.face([(x0, h, -D), (x0, h, D), (x0, h + rise, D), (x0, h + rise, -D)], glass, (-1, 0, 0))
        g.face([(x0, h + rise, -D), (x0, h + rise, D), (x1, h, D), (x1, h, -D)], roof, unit((rise, s, 0)))
        if q == 0:
            for k in range(1, max(2, int(d / 9))): z = -D + d * k / max(2, int(d / 9)); g.face([(x0 - .12, h, z - .2), (x0 - .12, h, z + .2), (x0 - .12, h + rise, z + .2), (x0 - .12, h + rise, z - .2)], wall, (-1, 0, 0))
def arch(g, w, h, d, m, n=12, end=None, q=0, inset=1.2, ribs=0):
    k = seg(n, q); p = [(-w / 2 * cos(pi * i / k), h * sin(pi * i / k) ** .82) for i in range(k + 1)]; prism(g, p, d, m, end or m, True, skip=(k,))
    if q == 0 and ribs:
        for i in range(ribs + 1):
            z = -d / 2 + d * i / ribs; pr = [(x * 1.02, y * 1.02) for x, y in p]; W = .35
            for j in range(k):
                a, b = pr[j], pr[j + 1]; na, nb = unit((a[0] / w / w, a[1] / h / h * 1, 0)), unit((b[0] / w / w, b[1] / h / h, 0)); g.q(g.v((a[0], a[1], z - W), na, m), g.v((b[0], b[1], z - W), nb, m), g.v((b[0], b[1], z + W), nb, m), g.v((a[0], a[1], z + W), na, m))

# ---- Round things. `prof` is a list of (radius, height); `m` one material or one for each stretch.
def lathe(g, prof, m, n=16, q=0, sharp=.72, x=0, z=0, a0=0, turn=TAU, squash=1):
    n = seg(n, q, max(p[0] for p in prof)); S = len(prof) - 1; ms = m if isinstance(m, (list, tuple)) else [m] * S; en = []
    for i in range(S): dr, dy = prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]; l = hypot(dr, dy) or 1; en.append((dy / l, -dr / l))
    full = abs(turn - TAU) < 1e-6; cs = [(cos(a0 + turn * k / n), sin(a0 + turn * k / n)) for k in range(n + 1)]
    for i in range(S):
        na = nb = en[i]
        if i > 0 and en[i - 1][0] * na[0] + en[i - 1][1] * na[1] > sharp: na = unit((en[i - 1][0] + na[0], en[i - 1][1] + na[1]))
        if i < S - 1 and en[i + 1][0] * nb[0] + en[i + 1][1] * nb[1] > sharp: nb = unit((en[i + 1][0] + nb[0], en[i + 1][1] + nb[1]))
        (r0, y0), (r1, y1) = prof[i][:2], prof[i + 1][:2]; A, B = [], []; k = n if full else n + 1
        for c, s in cs[:k]:
            if r0 > 1e-6: A.append(g.v((x + r0 * c, y0, z + r0 * s * squash), (na[0] * c, na[1], na[0] * s), ms[i]))
            if r1 > 1e-6: B.append(g.v((x + r1 * c, y1, z + r1 * s * squash), (nb[0] * c, nb[1], nb[0] * s), ms[i]))
        if not A: A = [g.v((x, y0, z), (0, na[1], 0), ms[i])]
        if not B: B = [g.v((x, y1, z), (0, nb[1], 0), ms[i])]
        for j in range(n):
            j1 = (j + 1) % n if full else j + 1
            if len(A) == 1: g.t(A[0], B[j], B[j1])
            elif len(B) == 1: g.t(A[j], A[j1], B[0])
            else: g.q(A[j], A[j1], B[j1], B[j])
def dome(r, h, y, k=4): return [(r * cos(pi / 2 * i / k), y + h * sin(pi / 2 * i / k)) for i in range(k + 1)]

# ---- Lines: pipes, bars, trusses.
def _frame(d):
    d = unit(d); u = V(0, 1, 0) if abs(d[1]) < .95 else V(1, 0, 0); r = unit(np.cross(u, d)); return d, r, np.cross(d, r)
def fillet(pts, r):
    P = [np.asarray(p, float) for p in pts]; out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); k = min(r, la * .45, lc * .45); out += [b + (a - b) / la * k, b + (c - b) / lc * k]
    return out + [P[-1]]
def tube(g, pts, r, m, n=6, q=0, bend=None, caps=False):
    P = fillet(pts, bend if bend is not None else r * 2.2) if q == 0 and len(pts) > 2 and bend != 0 else [np.asarray(p, float) for p in pts]; n = n if q == 0 else 4 if q == 1 else 3; rows = []; r0 = None
    for i, p in enumerate(P):
        d = unit((P[i] - P[i - 1] if i else V(0, 0, 0)) + 0) + unit((P[i + 1] - P[i]) if i < len(P) - 1 else V(0, 0, 0)); d = unit(d)
        if r0 is None: _, r0, _ = _frame(d)
        r0 = unit(r0 - d * np.dot(r0, d)); u = np.cross(d, r0); rows.append([g.v(p + (r0 * cos(TAU * k / n) + u * sin(TAU * k / n)) * r, r0 * cos(TAU * k / n) + u * sin(TAU * k / n), m) for k in range(n)])
        if caps and q == 0 and i in (0, len(P) - 1): g.face([p + (r0 * cos(TAU * k / n) + u * sin(TAU * k / n)) * r for k in range(n)], m, -d if i == 0 else d)
    for a, b in zip(rows, rows[1:]):
        for k in range(n): g.q(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
def bar(g, a, b, w, m, h=None, sides=4, caps=False, up=None):
    a, b = np.asarray(a, float), np.asarray(b, float); h = h or w; d, r, u = _frame(b - a)
    if up is not None: r = unit(np.cross(np.asarray(up, float), d)); u = np.cross(d, r)
    c = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)] if sides == 4 else [(-.5, -.4), (.5, -.4), (0, .6)]; P = [r * x * w + u * y * h for x, y in c]; k = len(c)
    for i in range(k):
        o = unit(P[i] + P[(i + 1) % k]); g.face([a + P[i], a + P[(i + 1) % k], b + P[(i + 1) % k], b + P[i]], m, o)
    if caps: g.face([a + p for p in P], m, -d); g.face([b + p for p in P], m, d)
# A lattice mast or boom between two points; `wa`, `wb` its width at each end, `n` bays.
def lattice(g, a, b, wa, wb, n, m, leg=.4, brace=.22, sides=4, q=0, up=None, zig=True):
    a, b = np.asarray(a, float), np.asarray(b, float); d, r, u = _frame(b - a)
    if up is not None: r = unit(np.cross(np.asarray(up, float), d)); u = np.cross(d, r)
    if q >= 1:
        W = (wa + wb) / 2 * .55; return bar(g, a, b, W if q == 1 else W, m, sides=3 if sides == 3 else 4)
    c = [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)] if sides == 4 else [(-.5, -.4), (.5, -.4), (0, .5)]; k = len(c)
    at = lambda i, t: a + (b - a) * t + (r * c[i % k][0] + u * c[i % k][1]) * lerp(wa, wb, t)
    for i in range(k): bar(g, at(i, 0), at(i, 1), leg, m, sides=4 if leg > .5 else 3)
    for j in range(n):
        t0, t1 = j / n, (j + 1) / n
        for i in range(k):
            f = (i + j) % 2 if zig else 0; bar(g, at(i + f, t0), at(i + 1 - f, t1), brace, m, sides=3)
            if j: bar(g, at(i, t0), at(i + 1, t0), brace, m, sides=3)

# ---- Ground. A disc of land laid out as a bent square grid, so that the triangles are even in size.
def disc(u, v):
    if u == 0 and v == 0: return 0, 0
    if abs(u) > abs(v): r, t = u, pi / 4 * v / u
    else: r, t = v, pi / 2 - pi / 4 * u / v
    return r * cos(t), r * sin(t)
def ground(g, R, m, n=30, q=0, seed=1, rough=.10, h=None, fade=.34, rim=0, shape=None, square=0, patch=None, power=None):
    power = (.45 if m == 'grass' else 1) if power is None else power      # grass only tints the land: the land may be steppe, sand or snow
    n = n if q == 0 else max(8, int(n * .42)) if q == 1 else 6; id = {}; y0 = [.1, .2, .4][q]
    def pos(i, j):
        u, v = 2 * i / n - 1, 2 * j / n - 1; x, z = disc(u, v)
        if square: x, z = lerp(x, u, square), lerp(z, v, square)
        a = atan2(z, x); k = 1 + rough * (2 * fbm(cos(a) * 1.3 + 7, sin(a) * 1.3 + 3, seed, 2) - 1) * 1.6 - rough * .4
        if shape: k *= shape(a)
        e = max(abs(u), abs(v)); j2 = 0 if e > .99 or q else (.35 / n)
        return x * R * k + (noise(i * 3.1, j * 7.7, seed) - .5) * R * j2, z * R * k + (noise(i * 5.3, j * 1.7, seed + 5) - .5) * R * j2, e
    H = h or (lambda x, z: 0)
    def Y(x, z, e): return y0 + (H(x, z) * smooth((1 - e) / fade * 1.3) if h else 0)
    for i in range(n + 1):
        for j in range(n + 1):
            x, z, e = pos(i, j); y = Y(x, z, e); k = R * .012
            nx, nz = (H(x - k, z) - H(x + k, z)), (H(x, z - k) - H(x, z + k)); w = smooth((1 - e) / fade)
            N = unit((nx * w, 2 * k, nz * w)); s = smooth((1 - e) / fade) * power; mm = patch(x, z) if patch else m
            id[i, j] = g.v((x, y, z), N, mm or m, s)
    for i in range(n):
        for j in range(n):
            a, b, c, d = id[i, j], id[i + 1, j], id[i + 1, j + 1], id[i, j + 1]
            if (i + j) % 2: g.t(a, b, c); g.t(a, c, d)
            else: g.t(a, b, d); g.t(b, c, d)
# A soft patch of another ground lying on it, whose edge melts away.
LOOSE = dict(coal='asphalt', ore='soil', ore_pale='sand', pale='sand', rock='gravel', spoil='gravel')     # what these leave on the ground: only 'ground' stuffs can melt away
def blob(g, rx, rz, m, q=0, seed=1, n=20, y=.15, h=None, core=.35, power=1.0):
    m = LOOSE.get(m, m); power *= .62 if m == 'grass' else 1
    y = y * LIFT[q]
    n = n if q == 0 else 9; c = g.v((0, y + (h(0, 0) if h else 0), 0), (0, 1, 0), m, power); last = None
    for k, s in ((core, power), (.62, power * .8), (.84, power * .38), (1.04, 0)) if q == 0 else ((core, power), (1, 0)):
        row = []
        for i in range(n):
            a = TAU * i / n; w = k * (1 + .45 * (fbm(cos(a) * 1.1 + 4, sin(a) * 1.1 + 9, seed, 2) - .5) * 2); x, z = cos(a) * rx * w, sin(a) * rz * w; row.append(g.v((x, y + (h(x, z) if h else 0), z), (0, 1, 0), m, s))
        for i in range(n):
            if last is None: g.t(c, row[i], row[(i + 1) % n])
            else: g.q(last[i], last[(i + 1) % n], row[(i + 1) % n], row[i])
        last = row
def spline(pts, k=5, closed=False):
    P = [np.asarray(p, float) for p in pts]; out = []; n = len(P)
    if k <= 1: return P
    for i in range(n if closed else n - 1):
        a, b, c, d = (P[(i - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]) if closed else (P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)])
        for j in range(k): t = j / k; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + ([] if closed else [P[-1]])
# A road or any flat band along points (x, z). `soft` lets the edges melt away; `h` is the ground under it.
def band(g, pts, w, m, y=.4, h=None, closed=False, soft=False, across=1, ends=0, q=0):
    y = y * LIFT[q]
    P = [np.asarray(p, float) for p in pts]; n = len(P); rows = []; ks = [(-1, 0), (-.72, 1), (.72, 1), (1, 0)] if soft else [(-1 + 2 * i / across, None) for i in range(across + 1)]
    for i in range(n):
        a = P[i - 1] if i or closed else P[i]; b = P[(i + 1) % n] if i < n - 1 or closed else P[i]; d1, d2 = unit(P[i] - a), unit(b - P[i]); d = unit(d1 + d2); c = max(.5, float(np.dot(d, d1 if np.linalg.norm(d1) else d2)))
        side = V(-d[1], d[0]) * w / 2 / c; row = []
        for k, s in ks:
            p = P[i] + side * k; yy = y + (h(p[0], p[1]) if h else 0); N = (0, 1, 0)
            if h: e = 1.5; N = unit((h(p[0] - e, p[1]) - h(p[0] + e, p[1]), 2 * e, h(p[0], p[1] - e) - h(p[0], p[1] + e)))
            row.append(g.v((p[0], yy, p[1]), N, m, 0 if ends and not closed and (i == 0 and ends[0] or i == n - 1 and ends[1]) else s))
        rows.append(row)
    for i in range(n if closed else n - 1):
        a, b = rows[i], rows[(i + 1) % n]
        for k in range(len(ks) - 1): g.q(a[k], a[k + 1], b[k + 1], b[k])
def pad(g, w, d, m, y=.3, nx=1, nz=1, h=None, soft=0, q=0):
    # `soft` metres at the edge melt away, and the corners are round
    y = y * LIFT[q]; nx, nz = (nx, nz) if q == 0 else (1, 1); soft *= 1.7
    xs = [-w / 2 + w * i / nx for i in range(nx + 1)]; zs = [-d / 2 + d * i / nz for i in range(nz + 1)]
    if soft: a, b = min(soft * .5, w * .2), min(soft * .5, d * .2); xs = [-w / 2 - soft + a] + [x * (1 - 2 * a / w) for x in xs] + [w / 2 + soft - a]; zs = [-d / 2 - soft + b] + [z * (1 - 2 * b / d) for z in zs] + [d / 2 + soft - b]
    X, Z = len(xs) - 1, len(zs) - 1; id = []
    for i, x in enumerate(xs):
        row = []
        for j, z in enumerate(zs):
            ex, ez = i in (0, X), j in (0, Z); px, pz = x, z
            if soft and ex and ez: px, pz = x - math.copysign(soft * .45, x), z - math.copysign(soft * .45, z)
            row.append(g.v((px, y + (h(px, pz) if h else 0), pz), (0, 1, 0), m, (0 if ex or ez else 1) if soft else None))
        id.append(row)
    for i in range(X):
        for j in range(Z):
            a, b, c, e = id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]
            if (i == 0) == (j == 0) if (i in (0, X - 1) and j in (0, Z - 1)) else True: g.t(a, b, c); g.t(a, c, e)
            else: g.t(a, b, e); g.t(b, c, e)
# A loose heap: cone with the material's own slope, softened and uneven. `long` stretches it into a ridge.
SKIRT = dict(rock='gravel', spoil='gravel', ore='soil', ore_pale='sand', pale='sand', coal='asphalt', soil='soil', wheat='soil')
def heap(g, r, hh, m, q=0, seed=1, n=18, long=0, flat_top=0, soft=True, skirt=None):
    big = r > 20; n = seg(int(n * (1.5 if big else 1)), q); base = SKIRT.get(m, 'gravel') if skirt is None else skirt; L = long / 2
    rings = [(1.02, -.03), (.86, .17), (.66, .42), (.44, .70), (.2, .93)] if q == 0 else [(1, 0), (.5, .62)] if q == 1 else [(1, 0)]
    if flat_top and q == 0: rings = [(1.02, -.03), (.9, .24), (.76, .56), (.62, .95), (.5, 1)]
    ax = lambda c: math.copysign(min(1, abs(c) * 3), c) * L; sl = hh / r; rows = []; lump = .2 if big else .11
    if q < 2 and base:      # what has run off lies round it and thins out
        A, B = [], []
        for i in range(n): a = TAU * i / n; c, s = cos(a), sin(a); w = 1 + .25 * (fbm(c * 1.5 + 5, s * 1.5, seed, 2) - .5) * 2; A.append(g.v((ax(c) + c * r * w * .9, .12 * LIFT[q], s * r * w * .9), (0, 1, 0), base, 1)); B.append(g.v((ax(c) + c * (r * w * 1.12 + 5), .12 * LIFT[q], s * (r * w * 1.12 + 5)), (0, 1, 0), base, 0))
        for i in range(n): g.q(A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])
    P = []
    for ri, (k, y) in enumerate(rings):
        row = []
        for i in range(n):
            a = TAU * i / n; c, s = cos(a), sin(a); w = k * (1 + .25 * (fbm(c * 1.5 + 5, s * 1.5, seed, 2) - .5) * 2 + lump * (noise(c * 4 + ri * .25, s * 4, seed + 3) - .5) * (1.2 - k * .5)); row.append(V(ax(c) + c * r * w, hh * y * (1 + (.14 * (noise(c * 2.2 + ri, s * 2.2, seed + 9) - .5) if y > .1 else 0)), s * r * w))
        P.append(row)
    top = [V(-L * .8, hh, 0), V(L * .8, hh * .96, 0)] if long and q < 2 else [V(0, hh, 0)]
    for ri, row in enumerate(P):
        nx = P[ri + 1] if ri + 1 < len(P) else None; ids = []
        for i in range(n):
            u = (nx[i] if nx else top[0] if len(top) == 1 or row[i][0] < 0 else top[1]) - row[i]; t = row[(i + 1) % n] - row[i - 1]; N = np.cross(t, u); N = N if N[1] > 0 else -N; o = V(row[i][0] - ax(cos(TAU * i / n)), 0, row[i][2]); N = unit(unit(N) + unit(o * sl / max(1e-6, np.linalg.norm(o)) + V(0, 1, 0)) * .5); ids.append(g.v(row[i], N, m, 1))
        rows.append(ids)
    for a, b in zip(rows, rows[1:]):
        for i in range(n): g.q(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])
    T = [g.v(p, (0, 1, 0), m, 1) for p in top]; last = rows[-1]
    for i in range(n):
        j = (i + 1) % n; ta, tb = (T[0], T[0]) if len(T) == 1 else (T[1] if P[-1][i][0] > 0 else T[0], T[1] if P[-1][j][0] > 0 else T[0]); g.t(last[i], last[j], tb)
        if ta != tb: g.t(last[i], ta, tb)

# ---- Trees
def leafy(g, r, h, m, trunk, q=0, seed=1, n=8):
    # A lumpy closed crown; the paint makes holes in it, so a smaller dark crown stands inside.
    n = n if q == 0 else 5 if q == 1 else 4; y0 = h * .26; cy = y0 + (h - y0) * .5; H = (h - y0) / 2
    if q == 0: lathe(g, [(r * .1, 0), (r * .06, h * .5)], trunk, 4)
    def crown(k, n, rows, lump, mm):
        R = []
        for i in range(1, rows):
            t = pi * i / rows; row = []
            for j in range(n):
                a = TAU * (j + i % 2 * .5) / n + seed; w = k * (1 + lump * (noise(cos(a) * 1.9 + seed * 3.1, sin(a) * 1.9 + t * 2.2, seed) - .5) * 2); p = V(cos(a) * sin(t) * r * w, cy - cos(t) * H * w * (1 if i > 1 else .8), sin(a) * sin(t) * r * w); row.append(g.v(p, unit((p[0], (p[1] - cy) * r / H + r * .15, p[2])), mm))
            R.append(row)
        b, top = g.v((0, cy - H * k * .75, 0), (0, -1, 0), mm), g.v((r * .1, cy + H * k, 0), (0, 1, 0), mm)
        for A, B in zip(R, R[1:]):
            for j in range(n): g.t(A[j], A[(j + 1) % n], B[j]); g.t(A[(j + 1) % n], B[(j + 1) % n], B[j])
        for j in range(n): g.t(R[-1][j], R[-1][(j + 1) % n], top); g.t(R[0][j], R[0][(j + 1) % n], b)
    crown(1, n, 5 if q == 0 else 3, .34, m)
    if q == 0: crown(.72, 5, 3, .1, 'leaf')
def conifer(g, r, h, m, trunk, q=0, seed=1):
    n = 7 if q == 0 else 4; tiers = [(1, .12, .55), (.78, .36, .78), (.5, .62, 1)] if q == 0 else [(1, .1, 1)]
    if q == 0: lathe(g, [(r * .12, 0), (r * .1, h * .2)], trunk, 4)
    for k, a, b in tiers: lathe(g, [(r * k, h * a), (0, h * b)], m, n, 0, a0=seed + a)

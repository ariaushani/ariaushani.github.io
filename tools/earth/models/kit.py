"""Shared Blender kit for Foothold: Earth. Read README.md beside this file first.

Axes are the game's: +z forward, +y up, +x to the left hand of a driver. Build in any unit (metres are handy); build() scales to tiles.
"""
import sys, os, re, json, gzip, struct, math, time
import numpy as np
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = '/home/user/ariaushani.github.io/play/earth'
OUT = GAME + '/models'
PI = math.pi

def read_table():
    text = open(GAME + '/paint.js').read()
    text = text.split('// table:start')[1].split('// table:end')[0]
    return json.loads(text[text.index('['):text.rindex(']') + 1])

TABLE = read_table()
ID = {row[0]: i for i, row in enumerate(TABLE)}          # name -> number stored per vertex

def hexlin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

# ---- small matrices
def move(x, y, z): m = np.eye(4); m[:3, 3] = (x, y, z); return m
def scale(x, y=None, z=None): m = np.eye(4); m[0, 0] = x; m[1, 1] = x if y is None else y; m[2, 2] = x if z is None else z; return m
def turn(axis, deg):
    a = np.array(axis, float); a /= np.linalg.norm(a); t = math.radians(deg); c, s = math.cos(t), math.sin(t); x, y, z = a
    m = np.eye(4); m[:3, :3] = [[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]]
    return m
def frame(a, b, up=(0, 1, 0)):
    """Matrix whose +z runs from a to b, origin at a."""
    a, b = np.array(a, float), np.array(b, float); z = b - a; z /= np.linalg.norm(z); up = np.array(up, float)
    if abs(z @ up) > .999: up = np.array([0, 0, 1.]) if abs(z[1]) > .9 else np.array([0, 1., 0])
    x = np.cross(up, z); x /= np.linalg.norm(x); y = np.cross(z, x); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, z, a; return m


class _Ctx:
    def __init__(self, enter, leave): self.enter, self.leave = enter, leave
    def __enter__(self): return self.enter()
    def __exit__(self, *a): self.leave()


class Kit:
    """One model at one level of detail (lod 0 near, 1 middle, 2 far)."""
    def __init__(self, lod, unit):
        self.lod, self.unit = lod, unit            # unit: rough length of the whole thing, picks how round things are
        self.fine, self.mid = lod == 0, lod <= 1
        self.chunks, self.parts, self.spots = [], [], {}
        self.M, self.mat, self.part_i, self.mirrors, self.spare, self.wear_on = np.eye(4), 'paint', -1, [], 128, True

    # ---- contexts: `with k.at(...)`, `with k.use('steel')`, `with k.part(...)`, `with k.mirror()`, `with k.tint(140)`
    def _set(self, key, value):
        old = getattr(self, key)
        return _Ctx(lambda: setattr(self, key, value), lambda: setattr(self, key, old))
    def at(self, pos=(0, 0, 0), rot=None, size=None):
        """pos, then rot = (axis, degrees) or a list of them (first is outermost), then size (number or triple)."""
        m = self.M @ move(*pos)
        if rot is not None:
            for r in (rot if isinstance(rot, list) else [rot]): m = m @ turn(*r)
        if size is not None: m = m @ (scale(*size) if hasattr(size, '__len__') else scale(size))
        return self._set('M', m)
    def by(self, matrix): return self._set('M', self.M @ matrix)
    def use(self, mat): return self._set('mat', mat)
    def tint(self, v): return self._set('spare', int(v))
    def mirror(self):
        """Everything inside is made twice: as written, and mirrored in x of the frame you are in. Parts too."""
        M = self.M; R = M @ scale(-1, 1, 1) @ np.linalg.inv(M)
        return self._set('mirrors', self.mirrors + [R])
    def part(self, name, kind='still', pivot=(0, 0, 0), axis=(0, 1, 0), **more):
        """A thing that moves. pivot and axis in the current frame. kind: turret barrel wheel rotor dish track still. Nested parts hang on the outer one."""
        p = (self.M @ np.array([*pivot, 1.]))[:3]; a = self.M[:3, :3] @ np.array(axis, float); a /= np.linalg.norm(a)
        self.parts.append(dict(name=name, kind=kind, pivot=p, axis=a, parent=self.part_i, **more))
        return self._set('part_i', len(self.parts) - 1)
    def spot(self, name, p):
        """muzzle, smoke, flag, lamps, door, wake ... : places other modules use. May be called several times for one name."""
        q = (self.M @ np.array([*p, 1.]))[:3]
        for R in self._copies(): self.spots.setdefault(name, []).append(((R @ np.array([*q, 1.]))[:3], self.part_i))
    def _copies(self):
        out = [np.eye(4)]
        for R in self.mirrors: out = out + [R @ m for m in out]
        return out

    # ---- how many sides a round thing of radius r gets at this level
    def seg(self, r, least=0):
        n = 7 + 58 * math.sqrt(max(r, 0) * abs(np.linalg.det(self.M[:3, :3])) ** (1 / 3) / self.unit)
        n = [n, n * .5, n * .28][self.lod]
        return max(int(round(n)), [6, 5, 4][self.lod], least)

    # ---- the base: any polygons
    def mesh(self, verts, faces, mat=None, bevel=0, smooth=None, mats=None, worn=None, spare=None, segs=1, tints=None):
        """verts: list of (x, y, z); faces: lists of indices, seen from outside anticlockwise. bevel (in current units) is made at lod 0 only.
        smooth: degrees under which edges are shaded round (default: 1 flat, 62 if bevelled). mats, worn, tints: per face, instead of one for all."""
        if not faces: return
        verts = np.asarray(verts, float); mid = ID[mat or self.mat]
        det = np.linalg.det(self.M[:3, :3])
        W = verts @ self.M[:3, :3].T + self.M[:3, 3]
        if det < 0: faces = [list(f)[::-1] for f in faces]
        if smooth is None: smooth = 62 if (bevel and self.lod == 0) else 1
        c = _solid(W, faces, [ID[m] for m in mats] if mats else [mid] * len(faces), bevel * abs(det) ** (1 / 3) if self.lod == 0 else 0, smooth, worn, segs,
                   tints if tints is not None else [self.spare if spare is None else int(spare)] * len(faces))
        c['part'] = self.part_i
        self.chunks.append((c, list(self.mirrors)))

    # ---- solids
    def box(self, c, s, mat=None, bevel=None, top=None, shift=(0, 0), **kw):
        """Box round c with full sizes s. top=(kx, kz) scales the upper face, shift moves it (x, z). bevel defaults to 6% of the thinnest side."""
        x, y, z = np.array(s, float) / 2; kx, kz = top or (1, 1); dx, dz = shift; c = np.array(c, float)
        v = [(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z), (-x * kx + dx, y, -z * kz + dz), (x * kx + dx, y, -z * kz + dz), (x * kx + dx, y, z * kz + dz), (-x * kx + dx, y, z * kz + dz)]
        f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        self.mesh(np.array(v) + c, f, mat, bevel=.06 * 2 * min(x, y, z) if bevel is None else bevel, **kw)
    def hull(self, points, mat=None, bevel=None, **kw):
        """Convex hull of points, bevelled: turrets, noses, armour. Give corner points only."""
        P = np.array(points, float); bm = bmesh.new()
        for p in P: bm.verts.new(p)
        r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.5), verts=bm.verts, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update()
        v, f = [tuple(q.co) for q in bm.verts], [[q.index for q in fa.verts] for fa in bm.faces]; bm.free()
        ext = P.max(0) - P.min(0)
        self.mesh(v, f, mat, bevel=.04 * min(ext) if bevel is None else bevel, **kw)
    def prism(self, outline, x0, x1, mat=None, bevel=None, axis='x', caps=(True, True), top=None, **kw):
        """Extrude a closed outline (may be concave). axis 'x': outline is (z, y), from x0 to x1. 'y': (x, z), from height x0 to x1. 'z': (x, y).
        top=(ku, kv, du, dv): the outline at x1 is scaled and moved."""
        o = np.array(outline, float); n = len(o); area = sum(o[i][0] * o[(i + 1) % n][1] - o[(i + 1) % n][0] * o[i][1] for i in range(n))
        if area < 0: o = o[::-1]
        ku, kv, du, dv = top or (1, 1, 0, 0); o2 = o * (ku, kv) + (du, dv)
        put = {'x': lambda q, t: (t, q[1], q[0]), 'y': lambda q, t: (q[0], t, q[1]), 'z': lambda q, t: (q[0], q[1], t)}[axis]
        lo, hi = min(x0, x1), max(x0, x1)
        if x0 > x1: o, o2 = o2, o
        v = [put(q, lo) for q in o] + [put(q, hi) for q in o2]; flip = axis != 'z'
        f = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        if caps[0]: f.append(list(range(n))[::-1])
        if caps[1]: f.append(list(range(n, 2 * n)))
        if flip: f = [q[::-1] for q in f]
        ext = np.ptp(np.array(v), axis=0)
        self.mesh(v, f, mat, bevel=.05 * min(ext) if bevel is None else bevel, **kw)
    def loft(self, rings, mat=None, caps=(True, True), closed=True, smooth=50, mats=None, worn=None, **kw):
        """Skin over rings of points (same number each, anticlockwise seen from the end you are heading to). mats: per ring gap, or function (gap, side) -> name."""
        n = len(rings[0]); v = [p for r in rings for p in r]; f, fm, fw = [], [], []; m0 = mat or self.mat
        for i in range(len(rings) - 1):
            for j in range(n if closed else n - 1):
                j2 = (j + 1) % n; q = [i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j]
                f.append(q); fm.append((mats(i, j) if callable(mats) else mats[i]) if mats else m0); fw.append(worn[i] if worn else 0)
        if caps[0]: f.append(list(range(n))[::-1]); fm.append(fm[0] if mats else m0); fw.append(0)
        if caps[1]: f.append(list(range((len(rings) - 1) * n, len(rings) * n))); fm.append(fm[(len(rings) - 2) * n] if mats else m0); fw.append(0)
        self.mesh(v, f, mat, smooth=smooth, mats=fm, worn=fw, **kw)
    def lathe(self, profile, at=(0, 0, 0), axis=(0, 1, 0), mat=None, seg=None, caps=(True, True), mats=None, worn=None, smooth=46, arc=None, **kw):
        """Turn a profile [(radius, distance along axis)] round the axis through `at`. mats: per gap. Radius 0 closes to a point."""
        r = max(p[0] for p in profile); n = seg or self.seg(r); F = frame(at, np.array(at, float) + np.array(axis, float))
        cs = [(math.cos(2 * PI * j / n), math.sin(2 * PI * j / n)) for j in range(n)]
        rings = [[(F @ np.array([c * p[0], s * p[0], p[1], 1.]))[:3] for c, s in cs] for p in profile]
        self.loft(rings, mat, caps=(caps[0] and profile[0][0] > 1e-9, caps[1] and profile[-1][0] > 1e-9), smooth=smooth, mats=mats, worn=worn, **kw)
    def cyl(self, a, b, r, r2=None, mat=None, seg=None, bevel=None, caps=(True, True), **kw):
        """Round bar from a to b."""
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); r2 = r if r2 is None else r2
        e = min(.12 * min(r, r2), .2 * L) if bevel is None else bevel
        if self.lod or e <= 0: pr, wo = [(r, 0), (r2, L)], [0]
        else: pr, wo = [(r - e, 0), (r, e), (r2, L - e), (r2 - e, L)], [1, 0, 1]
        if not caps[0] and len(pr) == 4: pr, wo = pr[1:], wo[1:]; pr[0] = (r, 0)
        if not caps[1] and len(wo) > 1: pr, wo = pr[:-1], wo[:-1]; pr[-1] = (r2, L)
        self.lathe(pr, a, b - a, mat, seg, caps, worn=wo, **kw)
    def ball(self, c, r, mat=None, seg=None, squash=(1, 1, 1), half=False, **kw):
        n = seg or self.seg(r); m = max(3, n // 2); lo = 0 if half else -PI / 2
        rows = max(2, m // 2) if half else m
        pr = [(r * math.cos(lo + (PI / 2 - lo) * i / rows), r * math.sin(lo + (PI / 2 - lo) * i / rows)) for i in range(rows + 1)]
        pr[-1] = (0, r)
        if not half: pr[0] = (0, -r)
        with self.at(c, size=squash): self.lathe(pr, mat=mat, seg=n, smooth=80, caps=(half, False), **kw)
    def tube(self, pts, r, mat=None, seg=None, caps=(True, True), **kw):
        """Pipe through points."""
        P = [np.array(p, float) for p in pts]; n = seg or self.seg(r); rings = []; F = frame(P[0], P[1]); x, y = F[:3, 0], F[:3, 1]
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); d = d / np.linalg.norm(d); k = 1
            if 0 < i < len(P) - 1:
                a = P[i] - P[i - 1]; a = a / np.linalg.norm(a); k = 1 / max(.5, abs(a @ d))
            x = x - d * (x @ d); x /= np.linalg.norm(x); y = np.cross(d, x)
            rings.append([p + (x * math.cos(2 * PI * j / n) + y * math.sin(2 * PI * j / n)) * r * k for j in range(n)])
        self.loft(rings, mat, caps=caps, **kw)
    def quad(self, a, b, c, d, mat=None, both=False, **kw):
        """One flat face, anticlockwise seen from outside."""
        self.mesh([a, b, c, d], [(0, 1, 2, 3)] + ([(3, 2, 1, 0)] if both else []), mat, **kw)
    def strip(self, a, b, w, mat='gap', n=(0, 1, 0), lift=None, **kw):
        """A flat line of width w lying on a surface with normal n: panel gaps, markings."""
        a, b, n = np.array(a, float), np.array(b, float), np.array(n, float); n /= np.linalg.norm(n); s = np.cross(n, b - a); s = s / np.linalg.norm(s) * w / 2; u = n * (self.unit * .0006 if lift is None else lift)
        self.quad(a - s + u, b - s + u, b + s + u, a + s + u, mat, **kw)
    def ring(self, at, axis, r, w, mat='gap', lift=None, seg=None, **kw):
        """A flat ring lying on a surface."""
        n = seg or self.seg(r); F = frame(at, np.array(at, float) + np.array(axis, float)); u = self.unit * .0006 if lift is None else lift
        rings = [[(F @ np.array([math.cos(2 * PI * j / n) * q, math.sin(2 * PI * j / n) * q, u, 1.]))[:3] for j in range(n)] for q in (r + w / 2, r - w / 2)]
        self.loft(rings, mat, caps=(False, False), **kw)

    # ---- fittings
    def rail(self, pts, h, r, mat='pipe', gap=None, bars=2, closed=False, up=(0, 1, 0)):
        """Hand rail: posts and bars."""
        P = [np.array(p, float) for p in pts]; up = np.array(up, float)
        if closed: P.append(P[0])
        for i in range(bars): self.tube([p + up * h * (i + 1) / bars for p in P], r, mat, seg=4)
        for a, b in zip(P, P[1:]):
            n = max(1, int(round(np.linalg.norm(b - a) / (gap or h * 1.5))))
            for i in range(n + (0 if closed or b is not P[-1] else 1)): q = a + (b - a) * i / n; self.cyl(q, q + up * h, r, mat=mat, seg=4, bevel=0, caps=(False, False))
    def ladder(self, a, b, w, r, mat='pipe', side=(1, 0, 0), step=None):
        a, b, s = np.array(a, float), np.array(b, float), np.array(side, float) * w / 2
        for q in (-1, 1): self.cyl(a + s * q, b + s * q, r, mat=mat, seg=4, bevel=0)
        L = np.linalg.norm(b - a); n = max(2, int(L / (step or w * .8)))
        for i in range(1, n): c = a + (b - a) * i / n; self.cyl(c - s, c + s, r * .8, mat=mat, seg=4, bevel=0, caps=(False, False))
    def truss(self, a, b, w, r, mat='pipe', w2=None, bays=None, up=(0, 1, 0)):
        """Square lattice mast or boom from a to b, w wide (w2 at the end), made of round bars."""
        F = frame(a, b, up); L = float(np.linalg.norm(np.array(b, float) - np.array(a, float))); w2 = w if w2 is None else w2; n = bays or max(2, int(L / ((w + w2) / 2)))
        def c(i, t): s = (w + (w2 - w) * t) / 2; x, y = [(-s, -s), (s, -s), (s, s), (-s, s)][i % 4]; return (F @ np.array([x, y, L * t, 1.]))[:3]
        for i in range(4): self.cyl(c(i, 0), c(i, 1), r, mat=mat, seg=4, bevel=0)
        for j in range(n):
            for i in range(4):
                a1, b1 = (i, i + 1) if (j + i) % 2 else (i + 1, i)
                self.cyl(c(a1, j / n), c(b1, (j + 1) / n), r * .6, mat=mat, seg=3, bevel=0, caps=(False, False))
                if self.fine: self.cyl(c(i, j / n), c(i + 1, j / n), r * .6, mat=mat, seg=3, bevel=0, caps=(False, False))
    def wheel(self, c, r, w, style='truck', mat=None, part=None, bolts=None):
        """Wheel turning round x, outer face towards +x. style 'road' (tank road wheel), 'truck', 'air', 'sprocket'. Makes a part of kind wheel."""
        c = np.array(c, float); name = part or 'wheel'; m = mat or 'paint_dark'
        with self.part(name, 'wheel', c, (1, 0, 0), r=r), self.at(c):
            X = (1, 0, 0); n = self.seg(r, 8 if self.lod < 2 else 6)
            if self.lod == 2: self.cyl((-w / 2, 0, 0), (w / 2, 0, 0), r, mat='rubber', seg=6); return
            if style == 'truck':
                n = min(n, 18)
                t = r * .13 if self.fine else 0
                pr = [(r * .55, -w / 2), (r - t * .6, -w / 2), (r, -w / 2 + t), (r, w / 2 - t), (r - t * .6, w / 2), (r * .62, w / 2 * .98), (r * .60, w * .28), (r * .52, w * .2), (r * .30, w * .24), (r * .26, w * .5), (0, w * .5)]
                self.lathe(pr, (0, 0, 0), X, seg=n, mats=['rubber'] * 5 + ['black', m, m, m, m])
                if self.fine:
                    k = bolts or 8
                    for i in range(k): a = 2 * PI * i / k; self.cyl((w * .2, math.cos(a) * r * .4, math.sin(a) * r * .4), (w * .27, math.cos(a) * r * .4, math.sin(a) * r * .4), r * .035, mat='steel', seg=5, bevel=0)
                    k = max(14, n)
                    for i in range(k):      # tread blocks break the outline a little
                        a = 2 * PI * (i + .5) / k
                        with self.at(rot=(X, math.degrees(a))): self.box((0, 0, r), (w * .92, r * .13, r * .035), 'rubber', bevel=0)
            elif style == 'road':
                n = min(n, 14); o = [(r * .95, -w / 2), (r, -w * .38), (r, w * .38), (r * .95, w / 2), (r * .82, w / 2), (r * .74, w * .38), (r * .36, w * .24), (r * .28, w * .50), (0, w * .56)] if self.fine else [(r, -w / 2), (r, w / 2), (r * .8, w / 2), (r * .3, w * .3), (0, w * .5)]
                self.lathe(o, (0, 0, 0), X, seg=n, mats=['rubber'] * (4 if self.fine else 2) + [m] * (4 if self.fine else 2), caps=(False, False), worn=[0, 0, 0, 0, 1, 0, 0, 1] if self.fine else None)
                if self.fine and bolts:
                    for i in range(bolts): a = 2 * PI * i / bolts; self.cyl((w * .25, math.cos(a) * r * .5, math.sin(a) * r * .5), (w * .34, math.cos(a) * r * .5, math.sin(a) * r * .5), r * .045, mat='gun', seg=5, bevel=0, caps=(False, True))
            elif style == 'sprocket':
                k = 11
                for s in (-1, 1):
                    o = []
                    for i in range(k * 4): a = 2 * PI * i / (k * 4); q = r if i % 4 in (0, 1) else r * .84; o.append((math.cos(a) * q, math.sin(a) * q))
                    x = s * w * .34
                    if self.fine: self.prism(o, x - w * .06, x + w * .06, 'track', bevel=0)
                self.lathe([(r * .78, -w * .4), (r * .78, w * .42), (r * .6, w * .46), (r * .3, w * .5), (0, w * .5)] if self.fine else [(r * .9, -w * .4), (r * .9, w * .42), (0, w * .5)], (0, 0, 0), X, mat=m, seg=n)
            else:
                t = r * .25
                self.lathe([(r * .5, -w / 2), (r - t, -w / 2), (r, -w / 2 + t * .7), (r, w / 2 - t * .7), (r - t, w / 2), (r * .55, w / 2), (r * .5, w * .3), (0, w * .34)], (0, 0, 0), X, seg=n, mats=['rubber'] * 5 + [m, m])
    def track(self, x, w, circles, t, pitch, part='track', mat='track', teeth=True, horns=False):
        """Track belt in the y-z plane round circles [(z, y, r)], anticlockwise or not, w wide at x, t thick. Links really run: a part of kind track."""
        pts = []
        for z, y, r in circles:
            n = 48
            for i in range(n): a = 2 * PI * i / n; pts.append((z + math.cos(a) * r, y + math.sin(a) * r))
        o = _hull2(pts); o = _even(o, pitch if self.fine else (np.sum(np.linalg.norm(np.diff(np.vstack([o, o[:1]]), axis=0), axis=1)) / [1, 26, 12][self.lod]))
        n = len(o); real = float(np.linalg.norm(o[1] - o[0])) if self.fine else pitch
        with self.part(part, 'track', (x, np.mean(o[:, 1]), np.mean(o[:, 0])), (1, 0, 0), pitch=real):
            tang = np.roll(o, -1, 0) - np.roll(o, 1, 0); tang /= np.linalg.norm(tang, axis=1)[:, None]; nor = np.stack([tang[:, 1], -tang[:, 0]], 1)     # outwards for anticlockwise in (z, y)
            if self.fine and teeth:
                for i in range(n):
                    p, d, u = o[i], tang[i], nor[i]; a = p - d * real * .43; b = p + d * real * .43; g = real * .12; code = _angle(d)
                    q = [a, b, b + u * t * .55, b - d * g * 1.6 + u * t, a + d * g * 1.6 + u * t, a + u * t * .55]
                    v = [(xx, s[1], s[0]) for xx in (x - w / 2, x + w / 2) for s in q]
                    f = [[j, (j + 1) % 6, 6 + (j + 1) % 6, 6 + j] for j in range(1, 6)] + [[6, 0, 1, 7], [6, 7, 8, 9, 10, 11] if x > 0 else [5, 4, 3, 2, 1, 0]]          # the end towards the hull is never seen
                    self.mesh(v, f, mat, spare=code, worn=[0, 1, 1, 1, 0, 0, 0, 0])
                    if horns: self.box((x, (p[1] - u[1] * t * .5), (p[0] - u[0] * t * .5)), (w * .09, t * 1.1, t * 1.1), mat, bevel=0, spare=code)
            else:
                rings = [[(xx, s[1], s[0]) for xx, s in ((x - w / 2, p), (x + w / 2, p), (x + w / 2, p + u * t), (x - w / 2, p + u * t))] for p, u in zip(o, nor)]; rings.append(rings[0])
                v = [q for r in rings for q in r]; f = []; tt = []
                for i in range(n):
                    for j in range(4): j2 = (j + 1) % 4; f.append([i * 4 + j, i * 4 + j2, (i + 1) * 4 + j2, (i + 1) * 4 + j][::-1]); tt.append(_angle(tang[i]))
                f = [f[i] for i in range(len(f)) if self.lod < 2 or i % 4 != 0]; tt = [tt[i] for i in range(len(tt)) if self.lod < 2 or i % 4 != 0]
                self.mesh(v, _outward(v, f), mat, smooth=40, tints=tt)
    def hatch(self, c, r, h, mat='paint_dark', n=(0, 1, 0)):
        c = np.array(c, float); n = np.array(n, float); self.cyl(c, c + n * h, r, mat=mat, bevel=h * .4)
        if self.fine: s = np.cross(n, (0, 0, 1.)); s = s if np.linalg.norm(s) > .1 else np.array([1., 0, 0]); s /= np.linalg.norm(s); self.tube([c + n * h - s * r * .4, c + n * h * 1.8 - s * r * .3, c + n * h * 1.8 + s * r * .3, c + n * h + s * r * .4], r * .05, 'gun', seg=4)
    def antenna(self, p, h, r, lean=(0, 0)):
        if self.mid: p = np.array(p, float); self.cyl(p, p + (0, h * .08, 0), r * 3, mat='black', seg=5, bevel=0); self.cyl(p, p + (lean[0], h, lean[1]), r, r * .5, mat='black', seg=3, bevel=0)


def _angle(d): return int(round(math.atan2(d[1], d[0]) / (2 * PI) * 255)) % 255        # (z, y) way along a belt as a byte
def _hull2(pts):
    pts = sorted(set((round(a, 6), round(b, 6)) for a, b in pts)); lo, up = [], []
    cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    for p in pts:
        while len(lo) > 1 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) > 1 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return np.array(lo[:-1] + up[:-1])
def _even(o, step):
    c = np.vstack([o, o[:1]]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); n = max(8, int(round(d[-1] / step))); s = np.linspace(0, d[-1], n + 1)[:-1]
    return np.stack([np.interp(s, d, c[:, 0]), np.interp(s, d, c[:, 1])], 1)
def _outward(v, f):
    """Turn faces of one closed solid so that they look outwards."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]; fs = []
    for q in f:
        try: fs.append(bm.faces.new([vs[i] for i in q]))
        except ValueError: fs.append(None)
    vol = 0; V = np.array(v, float); c = V.mean(0)
    for q in f:
        for i in range(1, len(q) - 1): vol += np.dot(V[q[0]] - c, np.cross(V[q[i]] - c, V[q[i + 1]] - c))
    bm.free(); return f if vol > 0 else [list(q)[::-1] for q in f]


def _solid(V, faces, mats, bevel, smooth, worn, segs, tints):
    """Polygons -> triangles with normals, materials and wear; edges bevelled if asked."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in V]; lay = bm.faces.layers.int.new('w'); tin = bm.faces.layers.int.new('t')
    for i, f in enumerate(faces):
        q = [vs[j] for j in f]; q = [a for n, a in enumerate(q) if (a.co - q[n - 1].co).length > 1e-9]
        if len(set(q)) < 3: continue
        try: fa = bm.faces.new(q)
        except ValueError: continue
        fa.material_index = mats[i]; fa[lay] = int(bool(worn[i])) if worn is not None and i < len(worn) else 0; fa[tin] = int(tints[i])
    if bevel > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bm.normal_update()
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(22)]
        if es:
            new = bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True, material=-1)
            for f in new['faces']: f[lay] = 1
    else: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-9)
    bm.normal_update(); bm.verts.index_update(); bm.faces.index_update(); bm.faces.ensure_lookup_table()
    cos = math.cos(math.radians(smooth)); P, N, T, M, Wr, Sp = [], [], [], [], [], []
    areas = [f.calc_area() for f in bm.faces]; key = {}
    from mathutils.geometry import tessellate_polygon
    for f in bm.faces:
        if areas[f.index] < 1e-14: continue
        ids = []
        for v in f.verts:
            n = Vector((0, 0, 0))
            for g in v.link_faces:
                if g is f or g.normal.dot(f.normal) > cos: n += g.normal * areas[g.index]
            n = n.normalized() if n.length > 1e-12 else f.normal
            k = (v.index, round(n.x, 2), round(n.y, 2), round(n.z, 2), f.material_index, f[lay], f[tin]); i = key.get(k)
            if i is None: i = key[k] = len(P); P.append(tuple(v.co)); N.append(tuple(n)); M.append(f.material_index); Wr.append(f[lay]); Sp.append(f[tin])
            ids.append(i)
        if len(ids) == 3: T.append(ids)
        elif len(ids) == 4:
            a, b, c, d = (v.co for v in f.verts); T += [[ids[0], ids[1], ids[2]], [ids[0], ids[2], ids[3]]] if (a - c).length <= (b - d).length * 1.0001 and _quad_ok(a, b, c, d, f.normal) else [[ids[0], ids[1], ids[3]], [ids[1], ids[2], ids[3]]]
        else:
            for t in tessellate_polygon([[v.co for v in f.verts]]):
                a, b, c = (f.verts[j].co for j in t); t = list(t)
                if (b - a).cross(c - a).dot(f.normal) < 0: t.reverse()
                T.append([ids[j] for j in t])
    bm.free()
    return dict(P=np.array(P, float).reshape(-1, 3), N=np.array(N, float).reshape(-1, 3), T=np.array(T, int).reshape(-1, 3), M=np.array(M, int), W=np.array(Wr, float), S=np.array(Sp, int))
def _quad_ok(a, b, c, d, n): return (b - a).cross(c - a).dot(n) >= 0 and (c - a).cross(d - a).dot(n) >= 0


# ---- Putting a level together
def assemble(k):
    parts = [dict(p) for p in k.parts]; P, N, T, M, W, S, A = [], [], [], [], [], [], []; base = 0; made = {}
    def copy_part(i, R, tag):                       # the mirrored twin of a part, made once
        if i < 0: return -1
        if (i, tag) in made: return made[(i, tag)]
        q = k.parts[i]
        if q.get('one'): return i                   # a part on the mirror line stays single
        p = dict(q); p['pivot'] = (R @ np.array([*q['pivot'], 1.]))[:3]; p['axis'] = -(R[:3, :3] @ q['axis']); p['name'] = q['name'] + '_r'; p['parent'] = copy_part(q['parent'], R, tag) if q['parent'] in inside else q['parent']
        parts.append(p); made[(i, tag)] = len(parts) - 1; return made[(i, tag)]
    # a part belongs to the mirror if everything in it was made inside the mirror
    outside = set()
    for c, mir in k.chunks:
        if not mir: outside.add(c['part'])
    inside = {i for i in range(len(k.parts)) if i not in outside}
    for i in list(inside):                          # parents of plain parts are plain
        pass
    for c, mir in k.chunks:
        copies = [(np.eye(4), '')]
        for n, R in enumerate(mir): copies = copies + [(R @ m, tag + str(n)) for m, tag in copies]
        for R, tag in copies:
            det = np.linalg.det(R[:3, :3]); pt = c['part']
            if tag and pt >= 0 and pt in inside: pt = copy_part(pt, R, tag)
            P.append(c['P'] @ R[:3, :3].T + R[:3, 3]); N.append(c['N'] @ R[:3, :3].T); T.append((c['T'][:, ::-1] if det < 0 else c['T']) + base)
            M.append(c['M']); W.append(c['W']); S.append(c['S']); A.append(np.full(len(c['P']), pt)); base += len(c['P'])
    m = dict(P=np.vstack(P), N=np.vstack(N), T=np.vstack(T), M=np.concatenate(M), W=np.concatenate(W), S=np.concatenate(S), A=np.concatenate(A))
    return m, parts

_dirs = {}
def _hemi(n):
    if n not in _dirs:
        i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * PI * (3 - math.sqrt(5)); _dirs[n] = np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], 1)
    return _dirs[n]

def occlusion(P, N, tree, reach, eps, rays, ground):
    """Share of the sky each point sees (0..1), and whether it sits inside another solid."""
    out = np.ones(len(P)); inside = np.zeros(len(P), bool); D = _hemi(rays); cast = tree.ray_cast
    for i in range(len(P)):
        n = N[i]; t = np.cross(n, (0, 0, 1.) if abs(n[2]) < .9 else (1., 0, 0)); t /= np.linalg.norm(t); b = np.cross(n, t); d = D[:, :1] * t + D[:, 1:2] * b + D[:, 2:] * n; o = P[i] + n * eps; occ = 0; back = 0; O = Vector(o)
        for q in d:
            h = cast(O, Vector(q), reach); dist = h[3] if h[0] is not None else None
            if dist is not None and h[1].dot(Vector(q)) > 0: back += 1; continue
            if ground is not None and q[1] < -1e-4 and o[1] >= ground:
                g = (o[1] - ground) / -q[1]
                if g < reach and (dist is None or g < dist): dist = g; occ += .55 * (1 - (dist / reach) ** .6); continue       # the ground is brighter than the thing's own shadow side
            if dist is not None: occ += 1 - (dist / reach) ** .6
        out[i] = 1 - occ / max(1, rays - back); inside[i] = back > rays * .45
    return out, inside

def shade(m, unit, lod, ground=0., rays=(40, 28, 20), limit=None, refine=None, reach=.22, cull=True):
    """Drops faces nobody can see, adds vertices where the shading needs them, bakes occlusion."""
    air = np.isin(m['M'][m['T'][:, 0]], [ID[q] for q in ('blur', 'blade', 'fence', 'net', 'flag', 'lattice')])          # thin or see-through things throw no shade here
    tree = BVHTree.FromPolygons([tuple(p) for p in m['P']], [tuple(int(i) for i in t) for t in (m['T'][~air] if (~air).any() else m['T'])]); eps = unit * 4e-4; R = unit * reach; n = rays[lod]
    ao, ins = occlusion(m['P'], m['N'], tree, R, eps, n, ground)
    if cull:
        cand = np.where(ins[m['T']].all(1))[0]
        if len(cand):
            Q = m['P'][m['T'][cand]]; FN = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); FN /= np.maximum(np.linalg.norm(FN, axis=1), 1e-12)[:, None]; gone = np.ones(len(cand), bool)
            for w in [(1 / 3, 1 / 3)] + [((3 * i + s) / 12, (3 * j + s) / 12) for s in (1, 2) for i in range(4) for j in range(4 - i - (s - 1))]:       # the whole face has to be buried: corners alone miss a gap in the middle
                live = np.where(gone)[0]
                if not len(live): break
                _, ci = occlusion(Q[live, 0] * (1 - w[0] - w[1]) + Q[live, 1] * w[0] + Q[live, 2] * w[1], FN[live], tree, unit, eps, 24, None); gone[live[~ci]] = False
            keep = np.ones(len(m['T']), bool); keep[cand[gone]] = False; m['T'] = m['T'][keep]
    rounds = (3, 1, 0)[lod] if refine is None else refine; limit = limit or (11000, 1900, 400)[lod]
    for _ in range(rounds):
        P, T = m['P'], m['T']; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); L = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
        E = E[L > unit * (.02, .05, .1)[lod]]; E = np.unique(np.sort(E, 1), axis=0)
        if not len(E) or len(T) >= limit: break
        mp = (P[E[:, 0]] + P[E[:, 1]]) / 2; mn = m['N'][E[:, 0]] + m['N'][E[:, 1]]; mn /= np.maximum(np.linalg.norm(mn, axis=1), 1e-9)[:, None]
        a, i2 = occlusion(mp, mn, tree, R, eps, n, ground); ea = ao[E]; i0 = ins[E]; both = i0.all(1); mean = np.where(i0[:, 0], ea[:, 1], np.where(i0[:, 1], ea[:, 0], ea.mean(1)))
        want = np.abs(a - mean) * np.minimum(1, np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1) / (unit * .06)); want[i2 & both] = 0; want[i0.any(1) & ~i2] += .12
        order = np.argsort(-want); order = order[want[order] > (.09, .16, .2)[lod]][:max(0, (limit - len(T)) // 2)]
        if not len(order): break
        pk = lambda q: tuple(np.round(q / (unit * 1e-5)).astype(int)); chosen = {tuple(sorted((pk(P[E[j, 0]]), pk(P[E[j, 1]])))) for j in order}
        cut = {}; newv = dict(P=[], N=[], M=[], W=[], S=[], A=[]); nao, nin = [], []; base = len(P)
        for j in range(len(E)):
            e0, e1 = E[j]
            if tuple(sorted((pk(P[e0]), pk(P[e1])))) in chosen:
                cut[(int(e0), int(e1))] = base + len(nao); newv['P'].append(mp[j]); newv['N'].append(mn[j]); newv['M'].append(m['M'][e0]); newv['W'].append((m['W'][e0] + m['W'][e1]) / 2); newv['S'].append((m['S'][e0] + m['S'][e1]) // 2); newv['A'].append(m['A'][e0]); nao.append(a[j]); nin.append(i2[j])
        nt = []
        for t in T:
            a0, b0, c0 = (int(q) for q in t); ab, bc, ca = (cut.get((min(x, y), max(x, y))) for x, y in ((a0, b0), (b0, c0), (c0, a0))); k = sum(q is not None for q in (ab, bc, ca))
            if k == 0: nt.append((a0, b0, c0))
            elif k == 3: nt += [(a0, ab, ca), (ab, b0, bc), (ca, bc, c0), (ab, bc, ca)]
            else:
                while ab is None or (k == 2 and ca is not None and bc is None and ab is not None): a0, b0, c0, ab, bc, ca = b0, c0, a0, bc, ca, ab        # turn until ab is cut (and with two cuts: ab and bc)
                if k == 1: nt += [(a0, ab, c0), (ab, b0, c0)]
                else: nt += [(ab, b0, bc), (a0, ab, bc), (a0, bc, c0)]
        m['P'] = np.vstack([P, newv['P']]); m['N'] = np.vstack([m['N'], newv['N']])
        for q in 'MWSA': m[q] = np.concatenate([m[q], newv[q]])
        m['T'] = np.array(nt); ao = np.concatenate([ao, nao]); ins = np.concatenate([ins, nin])
    # points hidden inside another solid take the shade of what they join, or they would darken the open part of their face
    T = m['T']
    for _ in range(3):
        if not ins.any(): break
        s = np.zeros(len(ao)); c = np.zeros(len(ao))
        for x, y in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): ok = ~ins[T[:, y]]; np.add.at(s, T[ok, x], ao[T[ok, y]]); np.add.at(c, T[ok, x], 1)
        fix = ins & (c > 0); ao[fix] = s[fix] / c[fix] * .8; ins = ins & ~fix
        if not fix.any(): break
    m['O'] = np.clip(ao, 0, 1) ** 1.15
    used = np.zeros(len(m['P']), bool); used[m['T']] = True; at = np.cumsum(used) - 1
    for q in 'PNMWSAO': m[q] = m[q][used]
    m['T'] = at[m['T']]; return m

def write(name, levels, parts=(), spots=None, out=None, extra=None):
    """The file itself, from plain arrays. levels: 3 dicts with P (n,3) N (n,3) T (m,3) M material id, O occlusion 0..1, W wear 0..1, S spare 0..255, A part (-1 none).
    parts: dicts name kind pivot axis parent and what else; spots: {name: [(point, part)]} or {name: [points]}. All in tiles."""
    allp = np.vstack([l['P'] for l in levels]); ext = float(np.abs(allp).max()) or 1; lo, hi = levels[0]['P'].min(0), levels[0]['P'].max(0); r5 = lambda v: [round(float(q), 5) for q in v]
    sp = {}
    for key, v in (spots or {}).items():
        sp[key] = [(r5(p[0]) + ([int(p[1])] if p[1] >= 0 else [])) if isinstance(p, tuple) and len(p) == 2 else r5(p) for p in v]
    head = dict(name=name, size=r5([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]), low=r5(lo), high=r5(hi), scale=round(ext, 6), parts=[{**{q: v for q, v in p.items() if q not in ('pivot', 'axis', 'one')}, 'pivot': r5(p['pivot']), 'axis': r5(p['axis'])} for p in parts], spots=sp, levels=[], **(extra or {}))
    blobs = []; at = 0
    for l in levels:
        n, t = len(l['P']), len(l['T']); pos = np.zeros((n, 4), '<i2'); pos[:, :3] = np.round(l['P'] / ext * 32767); pos[:, 3] = l['A']
        nor = np.zeros((n, 4), 'i1'); nn = l['N'] / np.maximum(np.linalg.norm(l['N'], axis=1), 1e-9)[:, None]; nor[:, :3] = np.round(nn * 127)
        mat = np.stack([l['M'], np.round(l['O'] * 255), np.round(np.asarray(l['W'], float) * 255), l['S']], 1).clip(0, 255).astype('u1'); idx = l['T'].astype('<u2' if n < 65536 else '<u4').tobytes(); idx += b'\0' * (-len(idx) % 4)
        b = pos.tobytes() + nor.tobytes() + mat.tobytes() + idx; head['levels'].append(dict(verts=n, tris=t, at=at)); at += len(b); blobs.append(b)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); raw = struct.pack('<I', len(h)) + h + b''.join(blobs)
    os.makedirs(out or OUT, exist_ok=True); path = f'{out or OUT}/{name}.bin'; z = gzip.compress(raw, 9, mtime=0); open(path, 'wb').write(z)
    if (out or OUT) == OUT: names = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.bin')); open(OUT + '/index.json', 'w').write(json.dumps(names))      # what the game loads
    print(f"{name}: " + ' / '.join(f"{l['tris']} tris {l['verts']} verts" for l in head['levels']) + f", {len(z) / 1024:.0f} KB, size " + ' x '.join(f'{q:.3f}' for q in head['size']), flush=True)
    return path

def build(name, fn, length=None, width=None, height=None, factor=None, ground=0., center=True, unit=None, out=None, extra=None, limits=(None, None, None), **kw):
    """Calls fn(k) for the three levels, scales so that the model is `length` (z), `width` (x) or `height` (y) tiles (or by `factor`), bakes and writes.
    ground: height of the ground (in the units you build in) that shades the underside, None for things that fly or sail."""
    t0 = time.time(); levels = []; f = factor; u = unit; parts = spots = None; off = np.zeros(3)
    if u is None:                                    # a first quick pass at the lowest level to learn how big it is
        k = Kit(2, 10.); fn(k); m, _ = assemble(k); u = float(np.ptp(m['P'], axis=0).max())
    for lod in range(3):
        k = Kit(lod, u); fn(k); m, ps = assemble(k)
        if lod == 0:
            lo, hi = m['P'].min(0), m['P'].max(0); ext = hi - lo
            if f is None: f = length / ext[2] if length else width / ext[0] if width else height / ext[1] if height else 1
            if center: off = np.array([0, 0, -(lo[2] + hi[2]) / 2])
        m = shade(m, u, lod, ground, limit=limits[lod], **kw); m['P'] = (m['P'] + off) * f; levels.append(m)
        if lod == 0: parts, spots = ps, k.spots
        else:                                       # lower levels may leave parts out: match the rest by name
            names = {}; 
            for i, p in enumerate(parts): names.setdefault(p['name'], []).append(i)
            seen = {}; to = []
            for p in ps:
                c = names.get(p['name'], [-1]); j = seen.get(p['name'], 0); seen[p['name']] = j + 1; to.append(c[min(j, len(c) - 1)])
            m['A'] = np.array([to[a] if a >= 0 else -1 for a in m['A']])
    for p in parts:
        p['pivot'] = (p['pivot'] + off) * f
        for q in ('pitch', 'r', 'stride'):
            if q in p: p[q] = round(p[q] * f, 6)
    spots = {q: [((v + off) * f, a) for v, a in s] for q, s in spots.items()}
    path = write(name, levels, parts, spots, out, extra); print(f'  {time.time() - t0:.1f} s', flush=True); return path

def read(path):
    raw = gzip.decompress(open(path, 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + n]); at = 4 + n; out = []
    for l in head['levels']:
        o = at + l['at']; v, t = l['verts'], l['tris']; pos = np.frombuffer(raw, '<i2', v * 4, o).reshape(-1, 4); o += v * 8; nor = np.frombuffer(raw, 'i1', v * 4, o).reshape(-1, 4); o += v * 4; mat = np.frombuffer(raw, 'u1', v * 4, o).reshape(-1, 4); o += v * 4
        idx = np.frombuffer(raw, '<u2' if v < 65536 else '<u4', t * 3, o).reshape(-1, 3); out.append(dict(P=pos[:, :3] / 32767 * head['scale'], A=pos[:, 3], N=nor[:, :3] / 127, M=mat[:, 0], O=mat[:, 1] / 255, W=mat[:, 2] / 255, S=mat[:, 3], T=idx))
    return head, out

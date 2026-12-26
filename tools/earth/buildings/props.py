# Things that stand about on every site. All in metres, placed with s.at(…).
import math, geo
from geo import V, lerp, spline, dome, unit, noise
from math import sin, cos, pi, hypot, atan2

def car(s, x, z, ry=0, m=None, lod=0):
    m = m or s.pick('white', 'white', 'dark', 'unit', 'red', 'blue', 'unit')
    with s.at(x, .1, z, ry, lod=lod): s.box(1.8, .62, 4.4, m, at=(0, .3, 0), ch=.2); s.put(cabin, 1.55, .62, 2.3, 'glass', m, at=(0, .92, -.2))
def cabin(g, w, h, d, m, top): # tapering upper part of a car
    a = [(-w / 2, 0, -d / 2), (w / 2, 0, -d / 2), (w / 2, 0, d / 2), (-w / 2, 0, d / 2)]; b = [(x * .8, h, z * .62 - .15) for x, _, z in a]
    for i in range(4): g.face([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], m, unit(((a[i][0] + a[(i + 1) % 4][0]), .7, (a[i][2] + a[(i + 1) % 4][2]))))
    g.face(b, top, (0, 1, 0))
def wheels(s, xs, zs, r=.55, w=.5, m='rubber'):     # one roller for each axle: from outside it is two wheels
    X = max(xs) + w / 2
    for z in zs: s.lathe([(0, -X), (r, -X), (r, X), (0, X)], m, 8, at=(0, r, z), rz=pi / 2, lod=0)
def truck(s, x, z, ry=0, load='container', cab=None, lod=0):
    cab = cab or s.pick('white', 'red', 'blue', 'unit')
    with s.at(x, .1, z, ry, lod=lod):
        s.box(2.5, 2.4, 2.3, cab, at=(0, .8, 5.6), ch=.25); s.box(2.3, .8, .1, 'glass', at=(0, 2.0, 6.76)); s.box(2.5, .35, 13, 'dark', at=(0, .75, -.6))
        if load == 'container': s.box(2.5, 2.6, 9.6, 'container', at=(0, 1.1, -1.4), ch=.08)
        elif load == 'tank': s.lathe([(0, -4.8), (.9, -4.6), (1.2, -4.2), (1.2, 4.2), (.9, 4.6), (0, 4.8)], 'tank', 10, at=(0, 2.35, -1.4), rx=pi / 2)
        elif load == 'box': s.box(2.5, 2.9, 9.4, 'white', at=(0, 1.1, -1.4), ch=.1)
        wheels(s, (-1.05, 1.05), (5.3, -.6, -4.2, -5.6))
def tracks(s, w, l, h, tw, m='rubber'):
    for x in (-w / 2 + tw / 2, w / 2 - tw / 2): s.prism([(-l / 2 + h * .5, 0), (l / 2 - h * .5, 0), (l / 2, h * .5), (l / 2 - h * .35, h), (-l / 2 + h * .35, h), (-l / 2, h * .5)], tw, m, smoothed=True, at=(x, 0, 0), ry=pi / 2)
# A big mining lorry, about 13 m long at k = 1.
def hauler(s, x, y, z, ry=0, load='spoil', k=1, rx=0, lod=0):
    with s.at(x, y, z, ry, k, rx, lod=lod):
        s.box(3.2, 1.2, 11, 'yellow', at=(0, 1.9, 0)); s.box(6.4, .35, 2.4, 'yellow', at=(0, 3.5, 4.6)); s.box(2.6, 1.7, 1.9, 'yellow', at=(-1.6, 3.8, 4.4), ch=.15); s.box(2.65, .8, 1.5, 'glass', at=(-1.6, 4.4, 4.7)); s.box(6, 1.6, .5, 'dark', at=(0, 1.9, 5.7))
        s.prism([(-6.2, 4.2), (-5.6, 2.6), (2.4, 2.5), (3.4, 5.4), (6.0, 5.6), (6.0, 5.9), (3.0, 5.9)], 6.4, 'yellow', ry=-pi / 2); s.heap(2.9, 1.5, load, long=3.4, n=10, soft=False, at=(0, 4.9, -1.4), ry=pi / 2)
        wheels(s, (-2.5, 2.5), (3.9,), 1.55, 1.2); wheels(s, (-2.2, 2.2), (-3.0,), 1.55, 2.2)
# A tracked excavator whose upper part turns.
def digger(s, x, y, z, ry=0, k=1, swing=.5, name='crane', m='yellow', lod=0):
    with s.at(x, y, z, ry, k, lod=lod):
        tracks(s, 5.6, 7.6, 1.5, 1.3)
        with s.at(ry=swing):
            with s.moving(name, (0, 1.6, 0), (0, 1, 0), 'swing', swing=.55, rate=.035, phase=(x * .37 + z * .11) % 1):
                s.lathe([(1.5, 1.3), (1.5, 1.9)], 'dark', 10); s.box(5, 2.2, 6.4, m, at=(0, 1.9, -1.4), ch=.3); s.box(1.7, 2.4, 2.2, 'glass', at=(-1.6, 1.9, 2.6), ch=.12); s.box(1.75, .15, 2.3, m, at=(-1.6, 4.3, 2.6)); s.box(4.8, 1.2, 1.4, 'dark', at=(0, 2.1, -4.8), ch=.2)
                s.bar((.6, 2.6, 2), (.6, 8.2, 7.2), 1.0, m, 1.3); s.bar((.6, 8.6, 6.6), (.6, 5.6, 12.4), .8, m, 1.0); s.bar((.6, 3.4, 2.6), (.6, 7.4, 4.6), .35, 'steel'); s.bar((.6, 9.4, 5.6), (.6, 8.4, 9), .3, 'steel')
                s.prism([(-1.2, 0), (.6, -1.6), (1.6, -.6), (1.2, .9), (0, 1)], 2.4, 'dark', at=(.6, 4.8, 12.2), ry=-pi / 2)

# ---- Industry
def tank(s, x, z, r, h, kind='cone', m='tank', stairs=True, ring=None, pipe=None):
    with s.at(x, 0, z):
        if kind == 'float': s.lathe([(r, 0), (r, h), (r * .985, h), (r * .985, h * .78)], [m, m, 'steel'], 24); s.lathe([(r * .985, h * .78), (r * .9, h * .76), (0, h * .78)], ['dark', 'unit'], 24); s.lathe([(r * 1.03, h * .9), (r * 1.03, h * .94)], m, 24, lod=0); s.bar((-r * .8, h * .8, 0), (-r, h, 0), .5, 'galv', lod=0)
        elif kind == 'dome': s.lathe([(r, 0), (r, h)] + dome(r, r * .36, h, 4)[1:], m, 26)
        else: s.lathe([(r, 0), (r, h), (0, h + r * .16)], m, 24); s.lathe([(r * 1.012, h * .66), (r * 1.012, h * .69)], 'unit', 24, lod=0) if r > 9 else None
        if stairs:
            a0 = s.r(0, 6); n = 6; p = [(cos(a0 + i * .18) * (r + .7), .3 + h * i / n, sin(a0 + i * .18) * (r + .7)) for i in range(n + 1)]
            for i in range(n): s.bar(p[i], p[i + 1], .9, 'galv', .3, sides=3, lod=0)
            for i in range(n): s.bar((p[i][0] * 1.02, p[i][1] + 1.1, p[i][2] * 1.02), (p[i + 1][0] * 1.02, p[i + 1][1] + 1.1, p[i + 1][2] * 1.02), .1, 'yellow', sides=3, lod=0)
        s.box(1.2, .5, 1.2, 'unit', at=(r * .3, h + (r * .1 if kind == 'cone' else 0), r * .2), lod=0)
# An earth or concrete wall round tanks, to hold a spill.
def bund(s, x, z, w, d, m='concrete', h=1.5, t=.6):
    for a, b, l, k in ((0, d / 2, w, 0), (0, -d / 2, w, 0), (w / 2, 0, d, 1), (-w / 2, 0, d, 1)): s.box(l + t if not k else t, h, t if not k else d - t, m, at=(x + a, 0, z + b), lod=0)
def ball(s, x, z, r, m='tank', legs=8):
    with s.at(x, 0, z):
        c = r * 1.35; s.lathe([(r * sin(pi * i / 7), c - r * cos(pi * i / 7)) for i in range(8)], m, 16); s.lathe([(r * 1.02, c - .25), (r * 1.02, c + .25)], 'galv', 16, lod=0)
        for i in range(legs): a = 2 * pi * i / legs; s.bar((cos(a) * r * .98, 0, sin(a) * r * .98), (cos(a) * r * .98, c, sin(a) * r * .98), .45, 'white', lod=0); b = a + 2 * pi / legs; s.bar((cos(a) * r * .98, .5, sin(a) * r * .98), (cos(b) * r * .98, c * .8, sin(b) * r * .98), .16, 'galv', sides=3, lod=0)
        s.tube([(0, c + r, 0), (0, c + r + 1.4, 0), (r * 1.2, c + r + 1.4, 0), (r * 1.2, 0, 0)], .22, 'galv', lod=0)
def bullet(s, x, z, r, l, ry=0, m='tank', y=1.4, plain=False):
    if plain: return s.lathe([(0, -l / 2), (r * .8, -l / 2 + r * .15), (r, -l / 2 + r * .6), (r, l / 2 - r * .6), (r * .8, l / 2 - r * .15), (0, l / 2)][1:5], m, 7, at=(x, y + r, z), ry=ry, rx=pi / 2, lod=0)
    with s.at(x, 0, z, ry):
        e = dome(r, r * .6, l / 2 - r * .6, 2 if r < 4 else 3); s.lathe([(a, -b) for a, b in e[::-1]] + e, m, 14, at=(0, y + r, 0), rx=pi / 2)
        for k in (-.3, .3): s.box(r * 1.5, y + r * .5, .6, 'concrete', at=(0, 0, l * k), lod=0)
        s.box(.8, .8, .8, 'unit', at=(0, y + 2 * r - .1, 0), lod=0)
# A tall process column with platforms, ladder and the pipe that comes down its side.
def column(s, x, z, r, h, m='steel', decks=4, waist=None, a=0, lod=None):
    with s.at(x, 0, z, a, lod=lod):
        p = [(r * 1.25, 0), (r * 1.1, 2.4), (r, 2.8)]
        if waist: p += [(r, h * waist), (r * .72, h * waist + r * 1.1), (r * .72, h - r * .5)]; t = r * .72
        else: p += [(r, h - r * .6)]; t = r
        p += [(t * .75, h - t * .22), (t * .25, h), (0, h)]; s.lathe(p, m, 14)
        for i in range(decks):
            y = 6 + (h - 9) * (i + .6) / decks; rr = t if waist and y > h * waist else r; a0 = i * 2.2; s.put(deck, rr, rr + 1.3, y, a0, 3.6, lod=0)
        s.bar((0, 1, r + .5), (0, h, (t if waist else r) + .5), .55, 'galv', .12, lod=0)
        s.tube([(0, h - .2, 0), (0, h + 1.8, 0), (r + .9, h + 1.8, 0), (r + .9, 3.5, 0), (r + 5, 3.5, 0)], .42, 'galv', 5, lod=0, bend=0); s.tube([(-r, h * .55, 0), (-r - 1, h * .55, 0), (-r - 1, 3, 0), (-r - 4, 3, 0)], .3, 'galv', 4, lod=0, bend=0)
def deck(g, r0, r1, y, a0, turn, q=0, n=6):
    for i in range(n):
        a, b = a0 + turn * i / n, a0 + turn * (i + 1) / n; A, B = (cos(a), sin(a)), (cos(b), sin(b))
        g.face([(A[0] * r0, y, A[1] * r0), (A[0] * r1, y, A[1] * r1), (B[0] * r1, y, B[1] * r1), (B[0] * r0, y, B[1] * r0)], 'galv', (0, 1, 0))
        g.face([(A[0] * r1, y - .25, A[1] * r1), (B[0] * r1, y - .25, B[1] * r1), (B[0] * r1, y + 1.0, B[1] * r1), (A[0] * r1, y + 1.0, A[1] * r1)], 'yellow', (A[0], 0, A[1]))
def stack(s, x, z, r, h, m='concrete', bands=0, smoke=True, lamp=True, top=.62, flue=False, band='red', n=16):
    with s.at(x, 0, z):
        k = 7; p = [(r * lerp(1.12, top, (i / k) ** .8), h * i / k) for i in range(k + 1)]; ms = [m] * k
        if bands: k2 = bands * 2; q0 = h * .55; p = [(r * lerp(1.12, top, (i / 4 * .55) ** .8), q0 * i / 4) for i in range(5)] + [(r * lerp(1.12, top, (.55 + .45 * i / k2) ** .8), q0 + (h - q0) * i / k2) for i in range(1, k2 + 1)]; ms = [m] * 4 + [band if i % 2 else 'white' for i in range(k2)]
        t = p[-1][0]; s.lathe(p + [(t * .84, h), (t * .8, h - r * 1.5)], ms + ['dark', 'dark'], n, keep=None) if False else s.lathe(p + [(t * .84, h), (t * .8, h - r * 1.5)], ms + ['dark', 'dark'], n)
        for y in (.5, .93): rr = r * lerp(1.12, top, y ** .8); s.lathe([(rr, h * y - .5), (rr + 1.1, h * y - .3), (rr + 1.1, h * y + .9), (rr + 1.0, h * y + .9), (rr + 1.0, h * y - .1), (rr, h * y - .1)], 'galv', n, lod=0)
        s.bar((0, 1, r * 1.14 + .2), (0, h, t + .4), .5, 'galv', .15, lod=0)
    if smoke: s.spot('smoke', x, h, z)
    if lamp: s.spot('lamps', x, h * .95, z + r)
def cooling(s, x, z, r, h, m='concrete', smoke=True, n=28):
    with s.at(x, 0, z):
        y0 = h * .075; prof = []
        for i in range(10):
            t = i / 9; y = lerp(y0, h, t); w = (t - .74) / .74; prof.append((r * math.sqrt(.36 + .60 * w * w) if t < .74 else r * math.sqrt(.36 + .55 * ((t - .74) / .74) ** 2), y))
        t = prof[-1]; s.lathe(prof + [(t[0] * 1.015, h), (t[0] * 1.015, h + .8), (t[0] * .97, h + .8)] + [(a * .965, b) for a, b in prof[::-1][:7]], [m] * 9 + [m, m, m] + ['concrete'] * 7, n)
        k = 20
        for i in range(k):
            a = 2 * pi * i / k; c = 2 * pi * (i + .5) / k; R0, R1 = r * 1.0, prof[0][0]
            for e in (a, a + 2 * pi / k): s.bar((cos(c) * R0 * 1.01, 0, sin(c) * R0 * 1.01), (cos(e) * R1, y0, sin(e) * R1), .9, m, lod=0)
        s.lathe([(r * 1.09, 0), (r * 1.09, 1.8), (r * 1.06, 1.8), (r * 1.06, .9)], 'concrete', n); s.lathe([(r * 1.06, .9), (0, .9)], 'water', n); s.lathe([(r * .92, 1), (r * .90, y0 * 1.1)], 'dark', 16, lod=1)
        s.lathe([(prof[4][0] * .95, h * .36), (0, h * .37)], 'dark', 16)
    if smoke: s.spot('smoke', x, h, z)
    s.spot('lamps', x, h + 1, z + r * .6)
# Pipes side by side on portal frames.
def rack(s, x0, z0, x1, z1, y=5, n=5, w=5, decks=1, r=.36, step=12):
    l = hypot(x1 - x0, z1 - z0); a = atan2(x1 - x0, z1 - z0)
    with s.at((x0 + x1) / 2, 0, (z0 + z1) / 2, a):
        k = max(2, int(l / step) + 1)
        for i in range(k):
            z = -l / 2 + l * i / (k - 1)
            for sx in (-1, 1): s.box(.5, y + (decks - 1) * 2.6, .5, 'galv', at=(sx * w / 2, 0, z), topm=False, lod=0)
            for d in range(decks): s.box(w + .4, .4, .4, 'galv', at=(0, y - .5 + d * 2.6, z), lod=0)
        for d in range(decks):
            for i in range(n): rr = r * s.pick(.6, .8, 1, 1.25); s.tube([(-w / 2 + .5 + (w - 1) * i / (n - 1), y - .1 + d * 2.6 + rr, -l / 2), (-w / 2 + .5 + (w - 1) * i / (n - 1), y - .1 + d * 2.6 + rr, l / 2)], rr, s.pick('galv', 'steel', 'tank', 'galv', 'unit'), 5, lod=0)
        s.put(only, 1, w, .9, l, 'galv', y - .3, lod=1)
def only(g, at, w, h, d, m, y, q=0):      # stands in for many small things at one level
    if q == at: geo.box(g, w, h, d, m, y=y)
# A closed belt on trestles from one height to another.
def belt(s, a, b, w=3.4, h=2.8, m='sheet', every=14, roof=None, legs=True):
    a, b = V(*a), V(*b); s.bar(a, b, w, m, h)
    d = b - a; l = hypot(d[0], d[2]); n = int(l / every); al = atan2(d[0], d[2])
    if legs:
        for i in range(n + 1):
            p = a + d * ((i + .5) / (n + 1)); y = p[1] - h / 2
            if y < 2: continue
            with s.at(p[0], 0, p[2], al):
                for sx in (-1, 1): s.bar((sx * (w / 2 + y * .07), 0, 0), (sx * w * .42, y, 0), .5, 'galv', lod=0)
                for j in range(max(1, int(y / 6))): t0, t1 = j / max(1, int(y / 6)), (j + 1) / max(1, int(y / 6)); s.bar((-lerp(w / 2 + y * .07, w * .42, t0), y * t0, 0), (lerp(w / 2 + y * .07, w * .42, t1), y * t1, 0), .25, 'galv', sides=3, lod=0)
def flare(s, x, z, h, guyed=True, lean=0):
    with s.at(x, 0, z):
        s.lattice((0, 0, 0), (0, h * .94, 0), 4.6, 1.6, 9, 'red', .32, .16, 3); s.tube([(0, 0, 0), (0, h, 0)], .42, 'steel', 6); s.lathe([(.5, h - .8), (1.0, h - .2), (.9, h + 1.4), (.6, h + 1.4)], ['dark', 'dark', 'dark'], 8, lod=0)
    s.spot('flare', x, h + 1.6, z); s.spot('lamps', x, h * .9, z)
def mast(s, x, z, h=18, heads=2):
    with s.at(x, 0, z, s.r(0, 3), lod=0): s.lathe([(.3, 0), (.14, h)], 'galv', 5); s.box(2.6, .35, .5, 'galv', at=(0, h - .2, 0)); [s.box(.7, .5, .35, 'lamp', at=(k, h - .1, .25), bottom=True) for k in (-.9, .9)[:heads]]
    s.spot('lamps', x, h, z)
def fence(s, pts, h=2.6, step=9, closed=True, lod=0):
    P = pts + ([pts[0]] if closed else [])
    for a, b in zip(P, P[1:]):
        s.put(panel, a, b, h, lod=lod); l = hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(l / step))
        for i in range(n): t = i / n; s.box(.18, h * 1.06, .18, 'galv', at=(lerp(a[0], b[0], t), 0, lerp(a[1], b[1], t)), topm=False, lod=0)
def panel(g, a, b, h, m='fence'):       # seen from both sides
    d = unit((b[0] - a[0], b[1] - a[1])); P = [(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], h, b[1]), (a[0], h, a[1])]
    for e in (-1, 1): g.face([(x + d[1] * e * .03, y, z - d[0] * e * .03) for x, y, z in P], m, (d[1] * e, 0, -d[0] * e))
def wall(s, pts, h=3, t=.5, m='concrete', closed=True, lod=1):
    P = pts + ([pts[0]] if closed else [])
    for a, b in zip(P, P[1:]): s.bar((a[0], h / 2, a[1]), (b[0], h / 2, b[1]), t, m, h, lod=lod, caps=True)
def acs(s, w, d, y, n=6, fans=True, ry=0):    # roof plant within w × d
    for i in range(n):
        x, z = s.r(-w / 2, w / 2) * .8, s.r(-d / 2, d / 2) * .8; a, b, h = s.r(1.8, 4.2), s.r(1.6, 3), s.r(1.1, 2.2); s.box(a, h, b, 'unit', at=(x, y, z), ch=.1, lod=0)
        if fans: s.lathe([(b * .36, h + .02), (b * .36, h + .3), (b * .3, h + .3), (b * .3, h + .1), (0, h + .1)], ['unit', 'unit', 'dark', 'dark'], 8, at=(x, y, z), lod=0)
def door(s, x, z, ry, w=4, h=4.5, m='unit'):    # a gate laid on a wall
    with s.at(x, 0, z, ry, lod=0): s.box(w + .5, h + .3, .12, 'dark', at=(0, 0, .02)); s.box(w, h, .22, m, at=(0, .02, .02))
def pylon(s, x, z, ry, h=34, k=1):
    with s.at(x, 0, z, ry, k):
        s.lattice((0, 0, 0), (0, h * .55, 0), 6, 2.2, 4, 'galv', .32, .16); s.lattice((0, h * .55, 0), (0, h, 0), 2.2, .7, 4, 'galv', .26, .13, lod=0)
        for y, w in ((.62, 7), (.76, 5.6), (.9, 4.4)):
            for e in (-1, 1): s.bar((0, h * y - .5, 0), (e * w, h * y + .3, 0), .22, 'galv', sides=3, lod=0); s.bar((0, h * y + 1.4, 0), (e * w, h * y + .3, 0), .16, 'galv', sides=3, lod=0); s.bar((e * w, h * y + .3, 0), (e * w, h * y - 1.5, 0), .22, 'glass', sides=3, lod=0)
def wires(s, pts, sag=2.5, k=5, r=.07):    # hanging cables between points
    for a, b in zip(pts, pts[1:]):
        a, b = V(*a), V(*b); p = [a + (b - a) * i / k - V(0, sag * 4 * (i / k) * (1 - i / k), 0) for i in range(k + 1)]
        for u, v in zip(p, p[1:]): s.bar(u, v, r * 2, 'dark', sides=3, lod=0)
def transformer(s, x, z, ry=0, k=1):
    with s.at(x, 0, z, ry, k):
        s.box(4.6, 3.6, 2.8, 'unit', at=(0, .5, 0), ch=.15)
        for e in (-1, 1): s.box(4.2, 2.6, 1.0, 'grille', at=(0, .9, e * 2), top='unit', lod=0)
        s.lathe([(.55, -1.8), (.55, 1.8)], 'unit', 8, at=(.4, 5.2, 0), rx=pi / 2, lod=0)
        for i in (-1.4, 0, 1.4): s.lathe([(.28, 0), (.12, 1.9)], 'brick', 6, at=(i, 4.1, .4), lod=0)
def yard(s, x, z, w, d, ry=0, bays=3):    # high-voltage switchyard
    with s.at(x, 0, z, ry):
        s.pad(w, d, 'gravel', .3, 3, 2)
        for i in range(bays + 1):
            zz = -d / 2 + 3 + (d - 6) * i / bays
            for e in (-1, 1): s.box(1.1, 11, 1.1, 'lattice', at=(e * w * .42, 0, zz), topm=False, lod=0)
            s.box(w * .86, 1.1, .9, 'lattice', at=(0, 10.2, zz), bottom=True, lod=1)
        for i in range(5):
            xx = -w * .34 + w * .68 * i / 4; s.bar((xx, 9.8, -d / 2 + 3), (xx, 9.8, d / 2 - 3), .12, 'steel', sides=3, lod=0)
            for j in range(bays): zz = -d / 2 + 3 + (d - 6) * (j + .5) / bays; s.lathe([(.35, 0), (.22, 1.6), (.3, 1.8), (.12, 4.6)], ['concrete', 'brick', 'brick'], 5, at=(xx, 0, zz), lod=0)
        transformer(s, -w * .22, d * .5 - 6.5, 0, 1.1); transformer(s, w * .22, d * .5 - 6.5, 0, 1.1); s.box(6, 3.2, 3.6, 'concrete', at=(w * .33, 0, -d * .5 + 4), top='bitumen', ch=.1); fence(s, [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)], step=6)
def tree(s, x, z, r=3.4, h=None, kind='leaf', y=0, lod=0):
    h = h or r * 2.3 * s.r(.85, 1.2)
    if kind == 'pine': s.conifer(r * .8, h * 1.25, 'pine', 'trunk', seed=s.r(0, 6), at=(x, y, z), lod=lod)
    else: s.leafy(r, h, s.pick('leaf', 'leaf', 'leaf2') if kind == 'leaf' else kind, 'trunk', seed=int(s.r(0, 99)), at=(x, y, z), lod=lod)
def trees(s, pts, r=3.4, kind='leaf', lod=0):
    for x, z in pts: tree(s, x + s.r(-1, 1), z + s.r(-1, 1), r * s.r(.75, 1.25), None, kind, 0, lod)
# A row of parked cars on marked bays.
def carpark(s, x, z, w, d, ry=0, fill=.7, rows=2):
    with s.at(x, 0, z, ry):
        s.pad(w, d, 'asphalt', .4, 3, 2); n = int(w / 2.9)
        for r in range(rows):
            zz = -d / 2 + 2.9 + (d - 5.8) * r / max(1, rows - 1)
            s.put(strokes, [((-n * 1.45 + i * 2.9, zz - 2.5), (-n * 1.45 + i * 2.9, zz + 2.5)) for i in range(n + 1)], .2, 'line', .5, lod=0)
            s.want = 6
            for i in range(n):
                if s.r() < fill: car(s, -n * 1.45 + 1.45 + i * 2.9, zz + s.r(-.3, .3), s.pick(0, pi))
            s.want = 1
def np_len3(d): return math.sqrt(float(d[0]) ** 2 + float(d[1]) ** 2 + float(d[2]) ** 2)
def np_len(d): return math.hypot(float(d[0]), float(d[1]))
def dashes(s, pts, m='line', w=.4, on=4, off=8, y=.6, h=None):
    P = [V(*p) for p in pts]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + np_len(b - a))
    at = lambda t: next(((P[i] + (P[i + 1] - P[i]) * ((t - L[i]) / (L[i + 1] - L[i] or 1))) for i in range(len(P) - 1) if t <= L[i + 1]), P[-1]); t = off * 1.5; out = []
    while t + on < L[-1] - off * 1.5: out.append((at(t), at(t + on))); t += on + off
    s.put(strokes, out, w, m, y, h, lod=0)
def strokes(g, segs, w, m, y, h=None, q=0):      # many short painted lines [(a, b[, width])], points (x, z)
    for a, b, *k in segs:
        a, b = V(*a), V(*b); d = unit(b - a); o = V(-d[1], d[0]) * (k[0] if k else w) / 2; H = lambda p: y + (h(p[0], p[1]) if h else 0); g.face([(p[0], H(p), p[1]) for p in (a - o, a + o, b + o, b - o)], m, (0, 1, 0))
def road(s, pts, w=7, m='asphalt', k=4, y=.45, marks=True, h=None, shoulder='gravel', closed=False):
    P = spline(pts, k, closed)
    if not closed:       # an end near the rim runs out into the land; one that meets another road stays whole
        far = [np_len(P[i]) > .72 * s.size / s.metre for i in (0, -1)]
        if far[0]: P = tail(P, w * 3.4)
        if far[1]: P = tail(P[::-1], w * 3.4)[::-1]
        ends = tuple(far)
    else: ends = (0, 0)
    if shoulder: s.band(P, w * 1.55, shoulder, .22, h, closed, True, lod=1, ends=ends)
    loose = m in ('soil', 'gravel', 'mud', 'sand'); s.band(P, w * (1.35 if loose else 1), m, y, h, closed, soft=loose, ends=ends)
    if marks: dashes(s, P + [P[0]] if closed else P[1 if ends[0] else 0:-1 if ends[1] else None], h=h)
def tail(P, l):      # a point `l` along from the start, nothing before it but the start itself: the piece that fades
    left = l
    for i in range(1, len(P)):
        d = float(np_len(P[i] - P[i - 1]))
        if d > left + .5: return [P[0], P[i - 1] + (P[i] - P[i - 1]) * (left / d)] + P[i:]
        left -= d
        if left < .5: return [P[0]] + P[i:]
    return P
# An open steel frame with floors, vessels and pipes in it: what most of a process plant looks like.
def frame(s, x, z, w, d, h, floors=3, nx=3, nz=2, ry=0, m='galv', fill=True, legs='rust', deckm='grille'):
    with s.at(x, 0, z, ry):
        for i in range(nx):
            for j in range(nz): s.box(.55, h, .55, legs, at=(-w / 2 + w * i / (nx - 1), 0, -d / 2 + d * j / (nz - 1)), lod=0)
        for f in range(1, floors + 1):
            y = h * f / floors; s.box(w + 1, .35, d + 1, deckm, at=(0, y - .35, 0), bottom=True, lod=1)
            for e in (-1, 1): s.box(w + 1.2, .12, .12, 'yellow', at=(0, y + 1, e * (d / 2 + .5)), lod=0); s.box(.12, .12, d + 1.2, 'yellow', at=(e * (w / 2 + .5), y + 1, 0), lod=0)
            for i in range(nx - 1):
                a, b = -w / 2 + w * i / (nx - 1), -w / 2 + w * (i + 1) / (nx - 1)
                if (i + f) % 2: s.bar((a, y - h / floors, d / 2), (b, y - .4, d / 2), .28, m, sides=3, lod=0)
            if fill:
                for i in range(int(w * d / 90) + 1):
                    px, pz, r = s.r(-.36, .36) * w, s.r(-.3, .3) * d, s.r(1.1, 1.9); k = s.r()
                    if k < .4: bullet(s, px, pz, r, s.r(5, 8), s.pick(0, pi / 2), s.pick('steel', 'tank', 'unit'), y - h / floors + .3, True)
                    elif k < .75: s.lathe([(r, 0), (r, h / floors * .7)] + dome(r, r * .5, h / floors * .7, 2)[1:], s.pick('steel', 'tank', 'unit'), 10, at=(px, y - h / floors if f > 1 else 0, pz), lod=0)
                    else: s.box(r * 2, 1.8, r * 1.4, 'unit', at=(px, y, pz), ch=.1, lod=0)
        s.box(1.1, h, 2.6, 'galv', at=(w / 2 + 1.2, 0, -d / 4), lod=1) if h > 14 else None
def aircooler(s, x, z, w, d, y=7, n=4, ry=0):    # a bank of fans on legs
    with s.at(x, 0, z, ry):
        s.box(w, 1.6, d, 'unit', at=(0, y, 0), bottom=True, ch=.12)
        for i in range(n):
            xx = -w / 2 + w * (i + .5) / n; r = min(w / n, d) * .42; s.lathe([(r, 0), (r, .5), (r * .9, .5), (r * .9, .1), (0, .12)], ['unit', 'unit', 'dark', 'dark'], 12, at=(xx, y + 1.6, 0), lod=0)
        for i in range(n + 1):
            for e in (-1, 1): s.box(.35, y, .35, 'galv', at=(-w / 2 + .3 + (w - .6) * i / n, 0, e * (d / 2 - .3)), topm=False, lod=0)
def furnace(s, x, z, ry=0, k=1, h=46):
    with s.at(x, 0, z, ry, k):
        s.box(11, 11, 19, 'iron_dark', at=(0, 2.5, 0), ch=.3); s.prism([(-5.5, 13.5), (-1.8, 18.5), (1.8, 18.5), (5.5, 13.5)], 15, 'unit', lod=1); s.box(12.4, .3, 21, 'galv', at=(0, 8, 0), lod=0, bottom=True); stack(s, 0, 0, 1.5, h, 'steel', smoke=True, top=.85, n=12)
        for i in range(6): s.box(.5, 11, .5, 'rust', at=(5.6, 2.5, -9 + i * 3.6), lod=0); s.box(.5, 11, .5, 'rust', at=(-5.6, 2.5, -9 + i * 3.6), lod=0)
        for a in (-4.5, 4.5):
            for b in (-8, 0, 8): s.box(.8, 2.5, .8, 'concrete', at=(a, 0, b), lod=0)
def house(s, x, z, w, d, h, ry=0, wall='flats', roof='bitumen', floor=None, units=3, ch=0, lod=None, rim=1.0):
    with s.at(x, 0, z, ry):
        s.flat(w, h, d, wall, roof, rim, trim='concrete' if wall in ('flats', 'office', 'plant') else None, floor=floor, lod=lod)
        if units: acs(s, w, d, h - rim, units)
        s.box(3, 2.8, 3.4, 'concrete', at=(w * .28, h - rim, -d * .2), top='bitumen', ch=.1, lod=0)
def shed(s, x, z, w, d, h, rise=2.5, ry=0, wall='sheet', roof='sroof', doors=1, vent=1.2, lights=0, dw=4.6, dh=4.8, base=None):
    with s.at(x, 0, z, ry):
        s.gable(w, h, d, rise, wall, roof, vent=vent)
        if base: s.box(w + .16, base, d + .16, 'concrete', topm=False, lod=0)
        n = doors
        for i in range(n): door(s, -w / 2 + w * (i + .5) / n, d / 2, 0, min(dw, w / n * .7), min(dh, h * .85), s.pick('unit', 'sheetblue', 'white'))
        if lights:          # roof lights, pale strips
            sl = atan2(rise, w / 2); L = hypot(rise, w / 2)
            for e in (-1, 1):
                for i in range(lights): zz = -d / 2 + d * (i + .5) / lights; a, b = .25, .7; n_ = unit((e * rise, w / 2, 0)); s.put(facet, [(e * w / 2 * (1 - t), h + rise * t + .56, zz + q * .9) for t, q in ((a, -1), (a, 1), (b, 1), (b, -1))], 'white', n_, lod=0)
def facet(g, pts, m, n): g.face(pts, m, n)
# ---- Fields and pits
def np_dot(a, b): return a[0] * b[0] + a[1] * b[1]
def np_cross(a, b): return V(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def field(g, quad, m, h=0, y=.3, nx=3, nz=3, q=0):    # four corners (x, z); a crop of height h with its own edges
    if q: nx = nz = 1; y *= geo.LIFT[q]
    P = lambda u, v: tuple(lerp(lerp(quad[0][k], quad[1][k], u), lerp(quad[3][k], quad[2][k], u), v) for k in (0, 1)); id = {}
    for i in range(nx + 1):
        for j in range(nz + 1): x, z = P(i / nx, j / nz); id[i, j] = g.v((x, y + h, z), (0, 1, 0), m, 1)
    for i in range(nx):
        for j in range(nz): g.q(id[i, j], id[i + 1, j], id[i + 1, j + 1], id[i, j + 1])
    if h and q < 2:
        c = (sum(p[0] for p in quad) / 4, sum(p[1] for p in quad) / 4)
        for a, b in zip(quad, quad[1:] + quad[:1]):
            d = unit((b[1] - a[1], a[0] - b[0])); d = d if np_dot(d, (a[0] - c[0], a[1] - c[1])) > 0 else -d
            g.face([(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], y + h, b[1]), (a[0], y + h, a[1])], m, (d[0], 0, d[1]))
def inset(quad, d):
    cx, cz = sum(p[0] for p in quad) / 4, sum(p[1] for p in quad) / 4; return [(x + (cx - x) * d / hypot(cx - x, cz - z) * 1.3, z + (cz - z) * d / hypot(cx - x, cz - z) * 1.3) for x, z in quad]
# An open pit in a hill of its own making. `cut` is the way out, where rim and benches fall to the ground; benches run round the rest.
def pit(g, R, rim, benches, faces, outer, floor, cut=0, width=.55, q=0, seed=1, n=46, ex=1.15, steep=.42):
    n = n if q == 0 else 22 if q == 1 else 12; benches = benches if q == 0 else max(2, benches // 2) if q == 1 else 1
    def low(a): d = abs((a - cut + pi) % (2 * pi) - pi); return geo.smooth((d - width * .45) / width)
    def wob(a, k): return 1 + .13 * (2 * geo.fbm(cos(a) * 1.6 + 3, sin(a) * 1.6 + 8, seed) - 1) + .05 * (2 * noise(cos(a) * 5 + k * .7, sin(a) * 5, seed + 2) - 1)
    f = lambda t: (lambda a: .4 + rim * t * low(a)); at = lambda y: (lambda a: y)
    if q < 2: prof = [(1.06, at(.15), outer, 0), (.96, f(.02), outer, .8), (.90, f(.20), outer, 1), (.80, f(.62), outer, 1), (.72, f(.95), outer, 1), (.67, f(1), outer, 1)]
    else: prof = [(1.04, at(.4), outer, 0), (.94, f(.05), outer, 1), (.70, f(1), outer, 1)]
    r = .65; lo = .16; step = (r - lo) / benches
    for b in range(benches):
        t0, t1 = 1 - b / benches, 1 - (b + 1) / benches; r1 = r - step * steep; m = faces[b % len(faces)]
        prof += [(r, f(t0), m, 1), (r1, f(t1), m, 1), (r1 - .002, f(t1), floor, 1)]; r -= step; prof.append((r + .004, f(t1), floor, 1))
    rows = []
    for k, (rr, y, m, s) in enumerate(prof):
        row = []
        for i in range(n): a = 2 * pi * i / n; w = wob(a, k * .35) * rr * R * (1 + (.09 * (2 * noise(cos(a) * 7 + 3, sin(a) * 7 + rr * 3, seed + 6) - 1) if rr > .7 else 0)); row.append(V(cos(a) * w * ex, y(a), sin(a) * w))
        rows.append((row, m, s))
    open_ = [low(2 * pi * i / n) < .12 for i in range(n)]
    for (A, _, sa), (B, m, sb) in zip(rows, rows[1:]):
        N, id = [], {}
        for i in range(n): k = unit(np_cross(A[(i + 1) % n] - A[i - 1], B[i] - A[i])); N.append(k if k[1] > 0 else -k)
        def vat(i, e, mm):
            if (i, e, mm) not in id: id[i, e, mm] = g.v((B if e else A)[i], N[i], mm, sb if e else sa)
            return id[i, e, mm]
        for i in range(n): j = (i + 1) % n; mm = floor if open_[i] and open_[j] and m != outer else m; g.q(vat(i, 0, mm), vat(j, 0, mm), vat(j, 1, mm), vat(i, 1, mm))
    last = rows[-1][0]; c = g.v((0, .4, 0), (0, 1, 0), floor, 1); id = [g.v(p, (0, 1, 0), floor, 1) for p in last]
    for i in range(n): g.t(id[i], id[(i + 1) % n], c)
# Railway: bed and two rails; and what runs on them.
def rail(s, pts, k=4, lod=1):
    P = spline(pts, k); s.band(P, 5, 'gravel', .5, None, False, True, lod=lod); s.band(P, 2.7, 'wood', .75, lod=0)
    for e in (-.75, .75):
        Q = []
        for i, p in enumerate(P): a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; d = unit(b - a); Q.append((p[0] - d[1] * e, p[1] + d[0] * e))
        s.band(Q, .28, 'bare', 1.0, lod=0)
def wagon(s, x, z, ry, load='coal', m='rust', y=.9):
    with s.at(x, y, z, ry, lod=0):
        s.box(2.8, .5, 12.4, 'dark', at=(0, .6, 0))
        if load == 'tank': s.lathe([(.9, -5.6), (1.45, -5.2), (1.45, 5.2), (.9, 5.6)], 'dark', 9, at=(0, 2.5, 0), rx=pi / 2)
        elif load == 'box': s.box(2.9, 2.9, 12, 'container', at=(0, 1.1, 0), ch=.1)
        elif load != 'flat': s.box(2.9, 2.1, 12, m, at=(0, 1.1, 0), top=load); s.box(1.9, .5, 11, load, at=(0, 3.1, 0), ch=.4)
def loco(s, x, z, ry, m='blue', y=.9):
    with s.at(x, y, z, ry, lod=0): s.box(2.6, .8, 17, 'dark', at=(0, .5, 0)); s.box(2.2, 2.5, 12, m, at=(0, 1.2, -1.6), ch=.2); s.box(2.8, 3.1, 3.2, m, at=(0, 1.2, 6), ch=.25); s.box(2.86, .8, 2.4, 'glass', at=(0, 3.0, 6.2)); s.box(2.4, 1.1, 2, m, at=(0, 1.2, 8), ch=.2)
# Pump jack. The beam nods, the cranks turn; both at the same rate.
def pumpjack(s, x, z, ry=0, k=1.6, phase=0, i=0, m='yellow'):
    rate = .14
    with s.at(x, .3, z, ry, k):
        s.box(3.2, .5, 11, 'concrete', at=(0, 0, -.8), lod=1); s.box(1.8, .9, 9, 'dark', at=(0, .5, -.8), lod=0)
        for e in (-1, 1): s.bar((e * 1.7, .6, 1.8), (0, 8.0, .1), .38, m, lod=1); s.bar((e * 1.7, .6, -1.9), (0, 8.0, -.1), .38, m, lod=0); s.bar((e * 1.2, 3.2, 1.2), (e * 1.2, 3.2, -1.3), .22, m, sides=3, lod=0)
        s.box(1.6, 1.8, 2.4, 'unit', at=(0, 1.2, -4.6), ch=.15, lod=0); s.box(2, 1.4, 1.8, 'green', at=(0, 1.2, -7), ch=.15, lod=0); s.box(.25, 2.2, 3, 'grille', at=(1.1, .9, -5.8), lod=0)
        s.lathe([(.5, 0), (.5, 1.6), (.3, 1.8), (.3, 2.6)], 'red', 7, at=(0, 0, 5.0), lod=0); s.tube([(0, 2.4, 5), (0, 5.4, 5.05)], .07, 'bare', 4, lod=0); s.box(1.6, .3, 1.6, 'concrete', at=(0, 0, 5), lod=0)
        with s.moving(f'beam{i}', (0, 8.2, 0), (1, 0, 0), 'swing', swing=.26, rate=rate, phase=phase):
            s.box(.6, .95, 9.6, m, at=(0, 8.0, -.05), bottom=True, ch=.1, lod=1)
            s.prism([(-.9, .2), (-.3, -1.9), (.3, -1.9), (.62, 0), (.3, 1.9), (-.3, 1.9)], .85, m, at=(0, 8.3, 4.6), ry=-pi / 2, lod=1); s.box(1.0, .5, .5, 'dark', at=(0, 7.7, -4.7), lod=0)
        with s.moving(f'crank{i}', (0, 2.6, -4.6), (1, 0, 0), 'rotor', rate=rate, phase=phase):
            for e in (-1, 1): s.box(.35, 3.2, .7, m, at=(e * 1.25, 1.6, -4.6), bottom=True, lod=0); s.prism([(-1.25, -1.6), (1.25, -1.6), (1.0, -.5), (-1.0, -.5)], .55, 'dark', at=(e * 1.35, 2.6, -4.6), ry=pi / 2, lod=0)
        for e in (-1, 1): s.bar((e * .95, 3.6, -4.65), (e * .5, 8.1, -4.7), .16, 'dark', sides=3, lod=0)
# Belt stacker on rails with a long boom over a heap.
def stacker(s, x, y, z, ry=0, l=34, k=1):
    with s.at(x, y, z, ry, k):
        s.box(8, 1.4, 10, 'yellow', ch=.2)
        for a in (-3.4, 3.4): s.bar((a, 1.4, -4), (0, 13, -1), .6, 'yellow', lod=0); s.bar((a, 1.4, 4), (0, 13, -1), .6, 'yellow', lod=0)
        s.lattice((0, 8, -10), (0, 14, l), 2.4, 1.6, 9, 'yellow', .32, .18); s.box(3.4, 2.6, 5, 'dark', at=(0, 6.6, -11), bottom=True, ch=.2); s.bar((0, 18, -2), (0, 14.5, l * .8), .22, 'galv', sides=3, lod=0); s.bar((0, 18, -2), (0, 9, -10), .22, 'galv', sides=3, lod=0); s.bar((0, 12, -1), (0, 18, -2), .7, 'yellow', lod=0); s.box(2, 2.2, 2, 'glass', at=(2.4, 9, 2), lod=0, bottom=True)
def cells(s, x, z, n, w=13, d=14, h=10, ry=0, smoke=0):       # low cooling towers with fans, in a row
    with s.at(x, 0, z, ry):
        s.box(n * w, h, d, 'sheetbeige', ch=.2); s.box(n * w + .3, 2.6, d + .3, 'grille', at=(0, .8, 0), topm=False, lod=1)
        for i in range(n): s.lathe([(w * .42, h), (w * .36, h + 1.2), (w * .4, h + 3.2), (w * .37, h + 3.2), (w * .33, h + 1.2), (0, h + 1.4)], ['sheetbeige'] * 3 + ['dark'] * 2, 14, at=((i - (n - 1) / 2) * w, 0, 0))
        for i in range(smoke): s.spot('smoke', (i - (smoke - 1) / 2) * w * n / smoke, h + 4, 0)
def pole(s, x, z, h=14): s.lathe([(.16, 0), (.08, h)], 'white', 5, at=(x, 0, z), lod=0); s.spot('flag', x, h, z)
def tower(s, x, z, h=9, ry=0, k=1):       # a guard tower
    with s.at(x, 0, z, ry, k):
        for a in (-1, 1):
            for b in (-1, 1): s.bar((a * 1.9, 0, b * 1.9), (a * 1.3, h, b * 1.3), .3, 'galv', lod=0)
        s.box(3.0, h, 3.0, 'lattice', topm=False, lod=1); s.box(4, 1.2, 4, 'sheetgreen', at=(0, h, 0), bottom=True); s.box(3.6, 1.1, 3.6, 'glass', at=(0, h + 1.2, 0)); s.box(4.8, .4, 4.8, 'roofdark', at=(0, h + 2.3, 0), bottom=True, ch=.15); s.box(.5, .5, .7, 'lamp', at=(1.6, h + 2.8, 1.8), lod=0)
    s.spot('lamps', x, (h + 3) * k, z)
def igloo(s, x, z, ry=0, w=15, l=20, h=5.5, m='soil', front='concrete'):       # earth-covered store
    with s.at(x, 0, z, ry): s.arch(w, h, l, m, 10, front); s.box(w * 1.1, h * .95, 1, front, at=(0, 0, l / 2 + .2), ch=.1); door(s, 0, l / 2 + .75, 0, 4.6, 3.6, 'unit'); [s.box(.6, 2.6, 5, front, at=(e * w * .4, 0, l / 2 + 2.8), lod=0) for e in (-1, 1)]
def bowl(g, r, m, back, q=0):
    n, k = (18, 4) if q == 0 else (8, 2) if q == 1 else (6, 1); pr = [(r * i / k, r * .28 * (i / k) ** 2) for i in range(k + 1)]; geo.lathe(g, pr[::-1], m, n, 0); geo.lathe(g, [(a, b - .025 * r) for a, b in pr], back, n, 0)
def dish(s, x, y, z, r, ry=0, up=.7, m='white', back='unit'):       # a parabolic aerial looking `up` radians above the horizon
    with s.at(x, y, z, ry):
        s.lathe([(r * .28, 0), (r * .2, r * .7)], 'unit', 8, lod=1)
        with s.at(0, r * .8, 0, 0, 1, pi / 2 - up):
            s.put(bowl, r, m, back); s.box(r * .16, r * .14, r * .16, 'unit', at=(0, r * .7, 0), lod=0, bottom=True); s.box(r * .5, r * .3, r * .5, 'unit', at=(0, -r * .3, 0), lod=0, bottom=True)
            for a in (0, 2.1, 4.2): s.bar((cos(a) * r * .8, r * .2, sin(a) * r * .8), (0, r * .75, 0), r * .03, 'galv', sides=3, lod=0)
def tent(s, x, z, w, l, h=3, ry=0, m='canvas'):
    with s.at(x, .1, z, ry): s.gable(w, h * .55, l, h * .5, m, m, over=.25, thick=.1); s.box(1.6, h * .7, .1, 'dark', at=(0, 0, l / 2 + .05), lod=0)
def crane_tower(s, x, z, h=52, jib=44, ry=0, name='crane1', phase=0, k=1, m='yellow', swing=.7):
    with s.at(x, 0, z, ry, k):
        s.box(5, 1.2, 5, 'concrete', lod=1); s.lattice((0, 1, 0), (0, h, 0), 2.1, 2.1, int(h / 5), m, .32, .18, lod=2)
        with s.moving(name, (0, h, 0), (0, 1, 0), 'swing', swing=swing, rate=.012, phase=phase):
            s.box(2.5, 1.4, 2.5, 'dark', at=(0, h, 0), bottom=True, lod=1); s.lattice((0, h + 2.2, 0), (0, h + 2.4, jib), 1.7, 1.2, 10, m, .28, .16, 3, lod=2); s.bar((0, h + 2.0, 0), (0, h + 2.0, -jib * .33), 1.7, m, .5, lod=1); s.lattice((0, h + 1, 0), (0, h + 9, 0), 1.4, .5, 3, m, .28, .16, lod=1)
            for a in (jib * .72, jib * .4, -jib * .28): s.bar((0, h + 8.9, 0), (0, h + 3.2, a), .2, 'dark', sides=3, lod=1)
            s.box(2.2, 3.2, 3.4, 'concrete', at=(0, h - .8, -jib * .29), bottom=True, lod=1); s.box(1.6, 2, 2, 'glass', at=(1.7, h + .4, 1.4), bottom=True, lod=1); s.bar((0, h + 1.8, jib * .6), (0, h * .45, jib * .6), .16, 'dark', sides=3, lod=1); s.box(1.8, 1.2, 4, 'rust', at=(0, h * .45 - 1, jib * .6), bottom=True, lod=1)
        s.spot('lamps', 0, h + 9, 0)
def bin_(s, x, z, r, h):      # grain silo
    with s.at(x, 0, z): s.lathe([(r, 0), (r, h), (r * .22, h + r * .62), (r * .22, h + r * .62 + .7), (0, h + r * .62 + .8)], 'steel', 16); s.bar((r + .3, 0, 0), (r + .3, h, 0), .4, 'galv', .1, lod=0)
def tractor(s, x, z, ry=0, m='green', tow='plough', y=.5):
    with s.at(x, y, z, ry, 1.25, lod=0):
        s.box(1.1, 1.1, 2.4, m, at=(0, 1.0, 1.3), ch=.15); s.box(1.6, 1.7, 1.6, 'glass', at=(0, 1.3, -.7), ch=.1); s.box(1.7, .15, 1.7, m, at=(0, 3.0, -.7)); wheels(s, (-.95, .95), (-.9,), .95, .55); wheels(s, (-.8, .8), (1.9,), .6, .4)
        if tow == 'plough': s.box(4.6, .3, 1.8, 'red', at=(0, .5, -3.6)); [s.box(.15, .8, 1, 'steel', at=(-2 + i, .0, -3.8)) for i in range(5)]
        elif tow: s.box(2.3, 1.2, 4.6, 'green', at=(0, 1, -4.4), top='wheat'); wheels(s, (-1, 1), (-5,), .6, .4)
def combine(s, x, z, ry, y=1.2):
    with s.at(x, y, z, ry, 1.3, lod=0): s.box(2.8, 2.2, 5.6, 'green', at=(0, 1, -.8), ch=.25); s.box(2, 1.6, 1.4, 'glass', at=(0, 2.4, 2.2), ch=.15); s.box(6.4, .9, 1.2, 'yellow', at=(0, .2, 4), ch=.1); s.bar((1.5, 3.2, 0), (4.6, 4.2, -1), .35, 'yellow'); wheels(s, (-1.3, 1.3), (1.5,), .9, .6); wheels(s, (-1, 1), (-2.8,), .6, .4)
def crane_ped(s, x, y, z, l, name, phase, ry):      # deck crane on a pillar
    with s.at(x, y, z):
        s.lathe([(1.9, 0), (1.6, 9)], 'yellow', 10)
        with s.at(ry=ry):
            with s.moving(name, (0, 9, 0), (0, 1, 0), 'swing', swing=.6, rate=.014, phase=phase): s.box(4.4, 3.4, 5.6, 'yellow', at=(0, 9, -.6), ch=.2, bottom=True); s.box(1.6, 2, 1.8, 'glass', at=(-1.9, 10.6, 2.4), bottom=True, lod=0); s.lattice((0, 11, 2), (0, 11 + l * .72, l * .8), 2, 1, 9, 'yellow', .28, .16, 3); s.bar((0, 17, -2.6), (0, 11 + l * .72, l * .8), .16, 'dark', sides=3, lod=0); s.bar((0, 12, -2.4), (0, 17, -2.6), .5, 'yellow', lod=0); s.bar((0, 11 + l * .72, l * .8), (0, 7, l * .8), .14, 'dark', sides=3, lod=0); s.box(.9, 1.2, .9, 'red', at=(0, 6, l * .8), bottom=True, lod=0)
def xmas(s, x, z, k=1):       # a gas wellhead
    with s.at(x, 0, z, 0, k):
        s.lathe([(.55, 0), (.55, 1.2), (.35, 1.2), (.35, 3.6)], ['blue', 'unit', 'yellow'], 7, lod=1); [s.box(1.0, .5, 1.0, m, at=(0, y, 0), lod=0, ch=.08, bottom=True) for y, m in ((1.0, 'red'), (1.8, 'yellow'), (2.7, 'red'))]; s.bar((-1.3, 2.1, 0), (1.3, 2.1, 0), .3, 'yellow', lod=0)
        for e in (-1, 1): s.lathe([(.5, 0), (.5, .1)], 'red', 7, at=(e * 1.35, 2.1, 0), rz=pi / 2, lod=0)
        s.lathe([(.4, 3.6), (.15, 4.2)], 'galv', 6, lod=0)
# Dirt and wear that lies thinly over a yard.
def stains(s, pts, m='soil', r=18, power=.5):
    for i, (x, z) in enumerate(pts): s.blob(r * s.r(.6, 1.5), r * s.r(.4, 1), m, at=(x, .05 + i % 3 * .03, z), ry=s.r(0, 3), seed=int(s.r(0, 999)), power=power, n=9, lod=0)
# ---- Army things
def berm(g, pts, w, h, m='soil', top=None, q=0, closed=False, y=.1):     # an earth bank along points (x, z); its feet melt into the ground
    P = [V(*p) for p in pts]; n = len(P); prof = [(-.62, 0, 0), (-.42, .22, 1), (-.13, 1, 1), (.13, 1, 1), (.42, .22, 1), (.62, 0, 0)] if q == 0 else [(-.5, 0, 1), (0, 1, 1), (.5, 0, 1)]; rows = []
    for i in range(n):
        d = unit((P[(i + 1) % n] if i < n - 1 or closed else P[i]) - (P[i - 1] if i or closed else P[i])); o = V(-d[1], d[0]); e = .45 if i in (0, n - 1) and not closed else 1; k = 1 + .16 * (noise(P[i][0] * .4, P[i][1] * .4, 3) - .5) * 2
        rows.append([(V(P[i][0] + o[0] * a * w, y + h * b * e * k, P[i][1] + o[1] * a * w), o, s) for a, b, s in prof])
    N = [(-.3, 1), (-.7, 1), (-.45, 1), (.45, 1), (.7, 1), (.3, 1)] if q == 0 else [(-.7, 1), (0, 1), (.7, 1)]; id = [[g.v(p, unit((o[0] * N[j][0], N[j][1], o[1] * N[j][0])), m, s) for j, (p, o, s) in enumerate(r)] for r in rows]
    for i in range(n if closed else n - 1):
        for j in range(len(prof) - 1): k = (i + 1) % n; g.q(id[i][j], id[i][j + 1], id[k][j + 1], id[k][j])
def sandbags(g, pts, h=1.1, w=.8, rows=3, l=1.0, y=.1, q=0):       # a low wall of filled bags
    P = [V(*p) for p in pts]
    for a, b in zip(P, P[1:]):
        L = np_len(b - a); d = unit(b - a); ry = math.atan2(d[0], d[1])
        if q: M = geo.Mesh(); geo.box(M, w, h, L, 'sandbag'); add_mesh(g, M, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, ry); continue
        n = max(1, round(L / l)); hh = h / rows
        for r in range(rows):
            for i in range(n):
                t = (i + (.5 if r % 2 else 0) + .5) / n
                if t > 1: continue
                p = a + (b - a) * t; M = geo.Mesh(); geo.box(M, w * (1 - r * .12), hh * 1.05, L / n * .97, 'sandbag', ch=hh * .35); add_mesh(g, M, p[0], y + r * hh, p[1], ry)
def add_mesh(g, M, x, y, z, ry):
    c, s = cos(ry), sin(ry); o = len(g.P); R = lambda p: (p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c)
    for p, n, m, sp in zip(M.P, M.N, M.M, M.S): p = R(p); g.v((p[0] + x, p[1] + y, p[2] + z), R(n), m, sp)
    g.F += [tuple(i + o for i in f) for f in M.F]
def arcpts(x, z, r, a0, a1, n=9): return [(x + cos(lerp(a0, a1, i / n)) * r, z + sin(lerp(a0, a1, i / n)) * r) for i in range(n + 1)]
def panzer(s, x, z, ry=0, k=1, gun=True, m='camo', lod=0):      # a tank seen from afar: hull, tracks, turret, gun
    with s.at(x, .3, z, ry, k, lod=lod):
        s.prism([(-3.4, .5), (-3.5, 1.4), (-2.9, 1.9), (2.2, 1.9), (3.7, 1.3), (3.2, .5)], 3.4, m, ry=-pi / 2); tracks(s, 3.5, 7, 1.15, .6)
        if gun: s.slab([(-1.4, -1.6), (1.4, -1.6), (1.6, .3), (.8, 1.7), (-.8, 1.7), (-1.6, .3)], 1.9, 2.75, m); s.bar((0, 2.35, 1.6), (0, 2.45, 6.4), .2, 'gun', sides=4); s.lathe([(.4, 2.75), (.4, 2.95), (0, 2.95)], 'camo2', 6, at=(.6, 0, -.5))
def lorry(s, x, z, ry=0, k=1, m='camo', body='canvas', lod=0):      # army truck
    with s.at(x, .1, z, ry, k, lod=lod):
        s.box(2.3, .4, 7.6, 'dark', at=(0, .8, 0)); s.box(2.4, 1.6, 1.7, m, at=(0, 1.1, 2.7), ch=.2); s.box(2.2, .7, .1, 'glass', at=(0, 1.8, 3.57)); s.box(2.1, .9, 1.0, m, at=(0, 1.0, 3.9), ch=.15) if body != 'flat' else None
        if body == 'canvas': s.box(2.4, .9, 4.8, m, at=(0, 1.15, -1.2)); s.prism([(-1.2, 0), (-1.2, 1.1), (-.8, 1.6), (.8, 1.6), (1.2, 1.1), (1.2, 0)], 4.8, 'canvas', at=(0, 2.05, -1.2))
        elif body == 'tank': s.lathe([(.8, -2.5), (1.15, -2.3), (1.15, 2.3), (.8, 2.5)], m, 9, at=(0, 2.2, -1.1), rx=pi / 2)
        elif body == 'box': s.box(2.4, 2.2, 4.8, m, at=(0, 1.15, -1.2), ch=.1)
        wheels(s, (-.95, .95), (2.8, -1.4, -2.9), .55, .45)
def jet(s, x, z, ry=0, k=1, y=0, m='navy', lod=0):       # a parked fighter
    with s.at(x, y, z, ry, k, lod=lod):
        s.lathe([(0, 8), (.45, 6.2), (.8, 3.5), (1.0, 0), (1.0, -5), (.8, -7), (.6, -7.4)][::-1], m, 8, at=(0, 1.9, 0), rx=pi / 2); s.box(.9, .7, 2.6, 'canopy', at=(0, 2.4, 3.4), ch=.3)
        for e in (-1, 1): s.slab([(e * .8, 2.6), (e * 5, -3.2), (e * 5, -4.4), (e * .8, -4)], 1.8, 1.98, m); s.slab([(e * .8, -4.8), (e * 3, -7), (e * 3, -7.9), (e * .8, -6.8)], 1.8, 1.94, m); s.prism([(-7.6, 0), (-7.9, 3), (-6.9, 3), (-4.6, 0)], .16, m, at=(e * .75, 2.3, 0), ry=-pi / 2, rz=0)
        for a, b in ((0, 4), (-1.1, -1.5), (1.1, -1.5)): s.box(.3, 1.4, .5, 'dark', at=(a, 0, b))
def stackc(s, x, z, nx, nz, hmax, ry=0, gap=.35, lod=0, y=.3):      # container stacks
    with s.at(x, y, z, ry):
        for i in range(nx):
            for j in range(nz):
                for k in range(s.rnd.randint(1, hmax)): s.box(2.5, 2.6, 6.1, 'container', at=((i - (nx - 1) / 2) * (2.5 + gap), k * 2.62, (j - (nz - 1) / 2) * (6.1 + gap)), lod=lod if k == 0 or lod == 0 else 0)
def portal(s, x, y, z, ry, h, l, name, phase, m='yellow', k=1):       # a harbour crane that turns on a portal
    with s.at(x, y, z, ry, k):
        for a in (-1, 1):
            for b in (-1, 1): s.bar((a * 5, 0, b * 5), (a * 2.2, h * .45, b * 2.2), 1.0, m, lod=1); s.box(1.6, 1.1, 3, 'dark', at=(a * 5, 0, b * 5), lod=0)
            s.bar((a * 4.2, h * .13, -4.2), (a * 4.2, h * .13, 4.2), .6, m, lod=0); s.bar((-4.2, h * .13, a * 4.2), (4.2, h * .13, a * 4.2), .6, m, lod=0)
        s.box(6, 1, 6, m, at=(0, h * .45, 0), bottom=True); s.lathe([(1.7, h * .45), (1.5, h * .6)], 'unit', 10)
        with s.moving(name, (0, h * .6, 0), (0, 1, 0), 'swing', swing=.8, rate=.01, phase=phase):
            s.box(5.6, 4.4, 9, m, at=(0, h * .6, -2), bottom=True, ch=.25); s.box(2, 2.4, 2.2, 'glass', at=(-2.4, h * .6 + 2.2, 3.2), bottom=True, lod=0); s.box(4.6, 2.8, 3, 'concrete', at=(0, h * .6, -7.6), bottom=True, lod=0); s.lattice((0, h * .6 + 4, 1), (0, h * .62 + l * .72, l * .72), 2.2, 1, 10, m, .34, .18, 3)
            s.bar((0, h * .6 + 4, -3), (0, h * .6 + 14, -2), .9, m, lod=0); s.bar((0, h * .6 + 14, -2), (0, h * .62 + l * .72, l * .72), .2, 'dark', sides=3, lod=0); s.bar((0, h * .62 + l * .72, l * .72), (0, h * .3, l * .72), .16, 'dark', sides=3, lod=0); s.box(1, 1.4, 1, 'red', at=(0, h * .3 - 1.4, l * .72), bottom=True, lod=0)
    s.spot('lamps', x, y + (h * .62 + l * .72) * k * .6, z)

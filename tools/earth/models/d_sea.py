"""Ships. Metres; the waterline is y = 0. +x is the port (left) side."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from d_land import body, mg

def shell(k, rows, side='navy', top='deck'):
    """Hull and weather deck. rows from bow to stern: (z, half beam at the deck, height of the deck, half beam at the water, draught)."""
    if k.lod == 2: rows = [r for i, r in enumerate(rows) if i % 2 == 0 or i == len(rows) - 1]
    rings = []
    for z, bd, yd, bw, d in rows:
        h = [(bd, yd), (bw + (bd - bw) * .42, yd * .52), (bw + (bd - bw) * .06, yd * .11), (bw, -.0 - yd * .02), (bw * .92, -d * .55), (bw * .45, -d), (0, -d * 1.02)] if k.fine else [(bd, yd), (bw, yd * .06), (bw * .8, -d * .7), (0, -d)] if k.mid else [(bd, yd), (bw, 0), (0, -d)]
        rings.append([(x, y, z) for x, y in h] + [(-x, y, z) for x, y in h[-2::-1]])
    n = len(rings[0]); m = (n + 1) // 2; low = 3 if k.fine else 1
    def mats(i, j):
        if j == n - 1: return top
        a = j if j < m - 1 else n - 2 - j; return side if a < (2 if k.fine else 1) else 'black' if a == 2 and k.fine else 'hull_red'
    k.loft(rings, side, mats=mats, smooth=42)
def line(k, pts, w, mat='white', y=None, lift=.08):
    """Painted lines on a deck through (x, z) at height y."""
    for a, b in zip(pts, pts[1:]): k.strip((a[0], y, a[1]), (b[0], y, b[1]), w, mat, lift=lift)
def circle(k, x, z, r, w, y, mat='white', lift=.08): k.ring((x, y, z), (0, 1, 0), r, w, mat, lift=lift, seg=[28, 16, 8][k.lod])
DIGIT = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'}
def number(k, text, at, h, right, up, mat='white', lift=.08):
    """Block figures painted on a surface: at = lower left corner, right and up = unit ways."""
    a, r, u = (np.array(q, float) for q in (at, right, up)); w = h * .5; t = h * .16; seg = dict(a=((0, 1), (1, 1)), b=((1, 1), (1, .5)), c=((1, .5), (1, 0)), d=((0, 0), (1, 0)), e=((0, 0), (0, .5)), f=((0, .5), (0, 1)), g=((0, .5), (1, .5))); n = np.cross(r, u)
    for i, c in enumerate(text):
        o = a + r * i * h * .78
        for s in DIGIT[c]:
            p, q = (np.array(v) for v in seg[s]); P, Q = (o + r * v[0] * w + u * v[1] * (h - t) for v in (p, q)); d = (Q - P) / np.linalg.norm(Q - P) * t / 2; k.strip(P - d, Q + d, t, mat, n=n, lift=lift)
def plate(k, text, H, z, y, h, side, mat='white'):
    """A number painted on the hull: middle at z, foot at height y. side 1 = port."""
    def on(z, y):
        R = H[::-1]; Z = [r[0] for r in R]; bd, yd, bw = (float(np.interp(z, Z, [r[i] for r in R])) for i in (1, 2, 3)); return np.array([side * float(np.interp(y / yd, [0, .11, .52, 1], [bw, bw + (bd - bw) * .06, bw + (bd - bw) * .42, bd])), y, z])
    for i, c in enumerate(text):
        m = z - side * (i - (len(text) - 1) / 2) * .78 * h; a, b = on(m + side * h / 4, y), on(m - side * h / 4, y); r = (b - a) / np.linalg.norm(b - a); u = on(m, y + h) - on(m, y); number(k, c, a, h, r, u / np.linalg.norm(u), mat, lift=.30)
def ciws(k, x, y, z, s=1.6, back=False):
    """Close-in gun: white dome over a barrel cluster."""
    with k.part('ciws', 'turret', (x, y, z)):
        k.cyl((x, y, z), (x, y + .5 * s, z), .8 * s, mat='navy'); k.box((x, y + 1.0 * s, z), (.9 * s, 1.1 * s, .9 * s), 'navy', bevel=.08); k.cyl((x, y + 1.4 * s, z), (x, y + 2.1 * s, z), .5 * s, mat='white', seg=[10, 7, 5][k.lod]); k.ball((x, y + 2.1 * s, z), .5 * s, 'white', half=True, seg=[10, 7, 5][k.lod]); 
        if k.mid: k.cyl((x, y + 1.1 * s, z + .4 * s), (x, y + 1.15 * s, z + 1.7 * s), .14 * s, mat='gun', seg=6, bevel=0)
def gun(k, y, z, s=1.0, L=8.0, kind='turret'):
    """Deck gun in a faceted housing."""
    with k.part('turret', 'turret', (0, y, z)):
        k.cyl((0, y, z), (0, y + .5 * s, z), 2.2 * s, mat='navy')
        body(k, [(1.0 * s, z + 2.7 * s), (1.9 * s, z + 1.2 * s), (2.0 * s, z - 2.2 * s), (1.3 * s, z - 2.9 * s)], y + .4 * s, [(.7 * s, z + .9 * s), (1.1 * s, z + .2 * s), (1.2 * s, z - 1.7 * s), (.8 * s, z - 2.1 * s)], y + 3.0 * s, 'navy', bevel=.1)
        with k.part('gun', 'barrel', (0, y + 1.75 * s, z + 1.0 * s), (1, 0, 0)):
            k.cyl((0, y + 1.75 * s, z + 1.0 * s), (0, y + 1.75 * s, z + 3.2 * s), .32 * s, mat='navy'); k.cyl((0, y + 1.75 * s, z + 2.4 * s), (0, y + 1.75 * s, z + L * s), .20 * s, .16 * s, mat='gun', seg=[10, 7, 5][k.lod]); k.spot('muzzle', (0, y + 1.75 * s, z + L * s + .1))
def cells(k, x0, z0, nx, nz, s, y, h=.5):
    """Missile hatches: a raised block with a grid of lids."""
    k.box((x0, y + h / 2, z0), (nx * s + .8, h, nz * s + .8), 'navy', bevel=.1)
    if not k.mid: return
    if not k.fine: k.box((x0, y + h + .02, z0), (nx * s, .06, nz * s), 'grey', bevel=0); return
    for i in range(nx):
        for j in range(nz): k.box((x0 + (i - (nx - 1) / 2) * s, y + h + .05, z0 + (j - (nz - 1) / 2) * s), (s * .82, .12, s * .82), 'grey', bevel=0, spare=100 + (i * 7 + j * 13) % 50)
def boat(k, p, L=7, s=1):
    x, y, z = p; w = L * .16; k.loft([[(x + a, y + b, zz) for a, b in ((q * w, .5), (q * w * .6, 0), (-q * w * .6, 0), (-q * w, .5))] for zz, q in ((z - L / 2, .9), (z + L * .2, 1), (z + L * .5, .15))], 'grey', smooth=40)
    if k.fine:
        for d in (-1, 1): k.tube([(x + d * w, y + .5, z - L / 2), (x + d * w, y + .5, z + L * .22), (x, y + .65, z + L * .52)], .28, 'black', seg=6)
        k.box((x, y + .9, z - .6), (.8, .8, 1), 'grey')
def standard(k, p, h=5):
    """Mast with the national flag at the stern."""
    x, y, z = p
    if not k.mid: return
    k.cyl((x, y, z), (x, y + h, z), .09, mat='pipe', seg=5, bevel=0); n = 6 if k.fine else 2; w, t = h * .62, h * .40; v = [(x, y + h - .2 - t * j, z - w * i / n) for i in range(n + 1) for j in range(2)]; f = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(n)]
    for i in range(n): a = [v[q] for q in f[i]]; k.mesh(a, [(0, 1, 2, 3), (3, 2, 1, 0)], 'flag', spare=int(255 * (i + .5) / n))
def mast(k, z, y0, y1, w=2.2, yards=2, mat='navy'):
    """Tripod mast leaning aft, with yards, a turning radar and domes."""
    h = y1 - y0; top = (0, y1, z - h * .22)
    if k.mid:
        k.cyl((0, y0, z), top, w * .22, w * .10, mat=mat, seg=8)
        with k.mirror(): k.cyl((w, y0, z - h * .42), (0, y0 + h * .72, z - h * .16), w * .13, mat=mat, seg=6, bevel=0)
        for i in range(yards):
            t = .52 + i * .24; c = (0, y0 + h * t, z - h * .22 * t); k.cyl((-w * (2.2 - i * .7), c[1], c[2]), (w * (2.2 - i * .7), c[1], c[2]), .11, mat=mat, seg=5, bevel=0); k.box((0, c[1], c[2]), (w * 1.3, .22, w * 1.0), mat, bevel=.05)
            if k.fine:
                with k.mirror():
                    for q in (.5, .85): k.cyl((w * (2.2 - i * .7) * q, c[1], c[2]), (w * (2.2 - i * .7) * q, c[1] + 1.1, c[2]), .10, mat='white', seg=5, bevel=0)
    else: k.cyl((0, y0, z), top, w * .4, w * .2, mat=mat, seg=4)
    k.cyl(top, (top[0], top[1] + h * .10, top[2]), .35, mat='radome', seg=[8, 6, 4][k.lod]); k.spot('lamps', (top[0], top[1] + h * .11, top[2]))
    if k.mid:
        y = y0 + h * .40; q = z + w * .5
        with k.part('radar', 'dish', (0, y, q), (0, 1, 0), rate=.4): k.cyl((0, y - .3, q), (0, y + .5, q), .2, mat='gun', seg=6, bevel=0); k.box((0, y + .8, q), (w * 1.9, .55, .3), 'radome', bevel=.06)
def rails(k, rows, skip=lambda z: False, r=.05, h=1.1):
    if not k.fine: return
    with k.mirror():
        run = []
        for z, bd, yd in rows:
            if skip(z):
                if len(run) > 1: k.rail(run, h, r, 'pipe', gap=4.5, bars=2)
                run = []
            else: run.append((bd - .15, yd, z))
        if len(run) > 1: k.rail(run, h, r, 'pipe', gap=4.5, bars=2)
def panes(k, pts, y0, y1, mat='glass', n=None):
    """Window band round half a bridge: pts [(x, z)] outline, a little outside the wall."""
    with k.mirror():
        for a, b in zip(pts, pts[1:]):
            A, B = np.array([a[0], y0, a[1]]), np.array([b[0], y0, b[1]]); d = np.array([0, y1 - y0, 0]); out = np.array([a[0] + b[0], 0, a[1] + b[1] - 2 * pts[-1][1]]); nrm = np.cross(B - A, d); P = [A, B, B + d, A + d]; k.mesh(P if nrm @ out > 0 else P[::-1], [(0, 1, 2, 3)], mat)

# ---------------------------------------------------------------- destroyer
def destroyer(k):
    H = [(78, .35, 11.0, .05, .8), (73, 2.6, 10.3, .7, 4.5), (64, 5.4, 9.4, 2.4, 6), (52, 7.8, 8.6, 4.8, 6.4), (38, 9.2, 7.9, 7.2, 6.4), (18, 10.0, 7.3, 9.1, 6.4), (-8, 10.2, 7.0, 9.8, 6.4), (-36, 10.0, 6.8, 9.6, 6.0), (-58, 9.5, 6.7, 8.9, 4.0), (-77, 8.7, 6.7, 7.9, 1.6)]
    shell(k, H); rails(k, [(z, b, y) for z, b, y, _, _ in H if z < 70], lambda z: False)
    gun(k, 8.75, 56, 1.15, 9.5); cells(k, 0, 41.5, 4, 8, 1.35, 7.9, .7)
    if k.mid: k.prism([(49.2, 8.4), (49.6, 8.4), (49.6, 9.9)], -6, 6, 'navy', bevel=0)
    # forward block with radar faces on its slanted corners, bridge on top
    body(k, [(3.4, 33), (9.3, 26.5), (9.6, 8), (7.0, 2)], 7.2, [(2.8, 30.5), (7.0, 25.2), (7.4, 9), (5.6, 4)], 17.2, 'navy', bevel=.18)
    body(k, [(2.6, 29.6), (7.9, 24.0), (8.6, 21.5), (6.6, 12), (4, 10)], 17.2, [(2.4, 29.0), (7.0, 23.8), (7.6, 21.5), (6.0, 12.5), (3.6, 10.5)], 21.0, 'navy', bevel=.15)
    for s in (-1, 1):                                                              # the eight-sided radar faces
        a, b, c = np.array([3.4 * s, 7.2, 33]), np.array([9.3 * s, 7.2, 26.5]), np.array([2.8 * s, 17.2, 30.5]); u = (b - a) / np.linalg.norm(b - a); n = np.cross(u, c - a) * s; n /= np.linalg.norm(n); n = n if n[2] > 0 else -n; m = (a + b) / 2 + (0, 5.6, -1.35); v = np.cross(n, u); v = v if v[1] > 0 else -v
        o = [m + (u * math.cos(t) + v * math.sin(t)) * 2.35 + n * .55 for t in [PI / 8 + i * PI / 4 for i in range(8)]]; q = np.cross(o[1] - o[0], o[2] - o[0]) @ n; k.mesh(o if q > 0 else o[::-1], [list(range(8))], 'radome')
    panes(k, [(0, 29.55), (2.52, 29.45), (7.62, 24.0), (8.25, 21.5), (7.2, 15)], 18.9, 20.1)
    mast(k, 17, 21, 43, 2.8)
    # funnels in pairs with dark tops, boats and missile tubes between them
    for z in (-3.5, -23):
        body(k, [(4.3, z + 5.5), (4.8, z - 5)], 7, [(3.0, z + 3.2), (3.2, z - 4.4)], 17.6, 'navy', bevel=.2); k.box((0, 16.6, z - .7), (6.6, 1.3, 7.9), 'accent', bevel=0, top=(.95, .97))
        if k.mid:
            k.box((0, 17.9, z - .7), (5.0, .7, 6.2), 'black', bevel=.1)
            for x in (-1.2, 1.2): k.cyl((x, 17.8, z + .6), (x, 19.4, z + .1), .95, mat='burnt', seg=10); k.cyl((x, 19.38, z + .11), (x, 19.44, z + .1), .8, mat='black', seg=10, bevel=0)
            with k.mirror(): k.box((4.25, 11.4, z), (.5, 4.0, 5.0), 'grille', bevel=0, shift=(-.5, 0))
        k.spot('smoke', (0, 19.5, z))
    k.box((0, 9.2, -13), (9.5, 4.6, 9), 'navy', bevel=.2)
    if k.mid:
        for s, r in ((1, 38), (-1, -38)):
            for i in range(4):
                with k.at((0, 12.0, -11 - s * 1.6), ((0, 1, 0), 90 * s)): k.cyl((-.8 + (i % 2) * 1.1, .4 + (i // 2) * 1.0, -2.2), (-.8 + (i % 2) * 1.1, 2.6 + (i // 2) * 1.0, 3.6), .42, mat='grey', seg=8)
        with k.mirror(): boat(k, (7.6, 8.4, -13), 8.5); k.tube([(9.0, 7, -9.5), (9.0, 11.5, -9.5), (7.4, 12.4, -10.5)], .22, 'grey', seg=5); k.box((8.6, 8.2, -27), (1.4, 1.2, 4.4), 'grey', bevel=.15)
    # aft house: hangar with two doors, cells on its roof
    body(k, [(8.6, -29), (8.8, -48)], 6.8, [(7.4, -30), (7.6, -47.4)], 14.2, 'navy', bevel=.18); cells(k, 0, -36, 8, 4, 1.35, 14.1, .6)
    if k.mid:
        with k.mirror(): k.box((3.6, 9.6, -47.9), (5.0, 5.0, .4), 'grey', bevel=0, shift=(0, .3)); k.box((5.5, 15, -44.5), (2.2, 1.6, 2.6), 'navy', bevel=.12)
        body(k, [(2.2, -25.5), (2.4, -31)], 14, [(1.7, -26), (1.8, -30.5)], 20, 'navy', bevel=.12); k.ball((0, 21.0, -28.4), 1.3, 'radome')
    ciws(k, 0, 17.2, 31.0 - 5.5 + 5, 1.5) if False else ciws(k, 0, 14.6, -44.2, 1.6)
    ciws(k, 0, 9.0 if False else 17.25, 8.2, 1.45)
    if k.mid:
        with k.mirror(): k.cyl((4.4, 21, 16), (4.4, 22.4, 16), .5, mat='navy', seg=8); k.ball((4.4, 23.2, 16), 1.05, 'radome', seg=[12, 7, 5][k.lod])
        # flight deck markings
        y = 6.72; circle(k, 0, -62, 5.2, .45, y); circle(k, 0, -62, 1.2, .3, y); line(k, [(-7.4, -50.5), (7.4, -50.5), (6.9, -74.5), (-6.9, -74.5), (-7.4, -50.5)], .35, y=y); line(k, [(0, -50.5), (0, -74.5)], .3, y=y)
    k.box((0, 14.24, -30.9), (6.0, .06, 1.8), 'accent', bevel=0)
    if k.fine:
        plate(k, '58', H, 60, 4.6, 2.8, 1); plate(k, '58', H, 60, 4.6, 2.8, -1)
        for z in (68, 60, 45, 30): 
            with k.mirror(): k.cyl((np.interp(-z, [-73, -64, -52, -38, -18], [2, 4.6, 6.8, 8.4, 9.2]), np.interp(-z, [-73, -64, -52, -38, -18], [10.2, 9.35, 8.55, 7.85, 7.3]), z), (np.interp(-z, [-73, -64, -52, -38, -18], [2, 4.6, 6.8, 8.4, 9.2]), np.interp(-z, [-73, -64, -52, -38, -18], [10.9, 10.05, 9.25, 8.55, 8.0]), z), .25, mat='black', seg=6, bevel=0)
        k.box((0, 9.9, 68.5), (1.4, .7, 2.0), 'grey'); k.tube([(0, 11.0, 77.4), (0, 15.5, 77.0)], .08, 'pipe', seg=4)
        with k.mirror():
            for z in (24, 19, 14): k.box((8.55, 12.4, z), (.1, 1.9, .9), 'grey', bevel=0, shift=(-.38, 0))
            k.ladder((7.62, 14.2, 11.0), (6.6, 21, 11.6), .7, .05); k.cyl((3.0, 21, 13), (3.0, 27, 12.4), .09, mat='white', seg=5)
        number(k, '58', (3.0, 6.72, -76.2), 3.0, (-1, 0, 0), (0, 0, 1), lift=.1) if False else None
    standard(k, (0, 6.7, -76.6), 6.5)
    k.spot('flag', (0, 13, -76.6)); k.spot('wake', (0, 0, 76)); k.spot('wake', (0, 0, -77)); k.spot('stand', (0, 6.75, -62)); k.spot('fire', (0, 14, 0)); k.spot('launch', (0, 8.7, 41)); k.spot('launch', (0, 14.8, -36))

# ---------------------------------------------------------------- corvette: small, faceted, one mast
def corvette(k):
    H = [(45, .3, 7.4, .05, .6), (41, 2.1, 6.9, .6, 2.6), (34, 4.2, 6.2, 2.2, 3.4), (22, 6.0, 5.5, 4.4, 3.6), (4, 6.6, 5.0, 6.0, 3.6), (-18, 6.6, 4.8, 6.2, 3.4), (-34, 6.2, 4.7, 5.8, 2.4), (-44, 5.8, 4.7, 5.3, 1.2)]
    shell(k, H); rails(k, [(z, b, y) for z, b, y, _, _ in H if 40 > z], r=.04, h=1.0)
    gun(k, 5.85, 28, .82, 8.5); cells(k, 0, 19.6, 4, 2, 1.25, 5.5, .45)
    body(k, [(2.4, 16.5), (6.2, 11), (6.45, -14), (5.6, -17)], 5.0, [(1.6, 11.8), (4.3, 8.4), (4.6, -13), (4.2, -15)], 11.2, 'navy', bevel=.14)
    body(k, [(1.6, 11.6), (4.5, 8.2), (4.6, 2), (3.4, .5)], 11.2, [(1.5, 11.0), (3.9, 7.8), (4.0, 2.4), (3.0, 1)], 14.2, 'navy', bevel=.12)
    panes(k, [(0, 11.45), (1.6, 11.42), (4.3, 8.05), (4.45, 3.5)], 12.5, 13.5)
    body(k, [(1.9, 5.6), (2.1, -.2)], 14, [(.8, 3.6), (.8, 1.4)], 23.5, 'navy', bevel=.12); k.cyl((0, 23.4, 2.4), (0, 27.5, 2.3), .30, .16, mat='navy', seg=6)
    if k.mid:
        for s in (-1, 1): a = np.array([1.52 * s, 17.4, 2.7]); k.box(a, (.14, 2.6, 2.6), 'radome', bevel=0, shift=(-.12 * s, 0))
        k.quad((-1.2, 16.0, 5.28), (1.2, 16.0, 5.28), (.95, 18.6, 4.76), (-.95, 18.6, 4.76), 'radome')
        with k.part('radar', 'dish', (0, 24.3, 2.4), (0, 1, 0), rate=.5): k.box((0, 24.6, 2.4), (3.4, .5, .3), 'radome', bevel=.05)
        k.cyl((-1.9, 21.5, 2.4), (1.9, 21.5, 2.4), .09, mat='navy', seg=5, bevel=0); k.ball((0, 12.8, -5), 1.1, 'radome')
        # missile tubes amidships, crosswise
        for s in (-1, 1):
            for i in range(4):
                with k.at((0, 11.1, -8.6 - s * 1.3), ((0, 1, 0), 90 * s)): k.cyl((-.55 + (i % 2) * .85, .2 + (i // 2) * .8, -1.6), (-.55 + (i % 2) * .85, 1.6 + (i // 2) * .8, 2.8), .33, mat='grey', seg=7)
        with k.mirror(): k.box((5.6, 7.7, -5), (.3, 2.6, 5.5), 'black', bevel=0, shift=(-.6, 0)); k.box((3.1, 7.0, -17.2 + 1.2), (3.4, 3.6, .3), 'grey', bevel=0) if k.fine else None
        y = 4.72; circle(k, 0, -29, 3.9, .32, y); circle(k, 0, -29, .9, .22, y); line(k, [(-4.7, -19.5), (4.7, -19.5), (4.4, -40), (-4.4, -40), (-4.7, -19.5)], .25, y=y)
        k.cyl((0, 11.2, -12.2), (0, 12.7, -12.6), 1.0, .85, mat='black', seg=8)
    k.box((0, 11.24, -1.5), (5.6, .06, 1.6), 'accent', bevel=0); ciws(k, 0, 11.2, -13.6 - .4, 1.0)
    if k.fine:
        plate(k, '24', H, 31.5, 3.0, 1.9, 1); plate(k, '24', H, 31.5, 3.0, 1.9, -1)
        with k.mirror(): boat(k, (5.35, 6.2, -5), 5.0) if False else None; k.box((5.9, 7.0, 6), (.1, 1.7, .8), 'grey', bevel=0, shift=(-.3, 0)); k.cyl((2.6, 14.2, 3), (2.6, 18.5, 2.6), .06, mat='white', seg=5)
        k.box((0, 7.0, 37.6), (.9, .5, 1.3), 'grey')
    with k.mirror():
        if k.mid: k.box((3.65, 12.2, -11.5), (1.0, .8, 1.0), 'navy', bevel=.08)
    standard(k, (0, 4.7, -43.6), 4.6); k.spot('flag', (0, 9, -43.6)); k.spot('wake', (0, 0, 44)); k.spot('wake', (0, 0, -44)); k.spot('smoke', (0, 13, -12.4)); k.spot('fire', (0, 11, -2)); k.spot('stand', (0, 4.75, -29)); k.spot('lamps', (0, 27.6, 2.3)); k.spot('launch', (0, 6, 19.6)); k.spot('launch', (0, 12, -8.6))

# ---------------------------------------------------------------- submarine, on the surface
def submarine(k):
    n = [30, 16, 9][k.lod]; cy = -3.3; pr = [(0, 53), (1.6, 52.6), (3.0, 51.2), (4.2, 48.5), (5.0, 44.5), (5.25, 40), (5.25, -14), (4.9, -24), (3.9, -35), (2.6, -44), (1.3, -50.5), (.75, -52.5)]
    pr = pr if k.fine else [pr[i] for i in (0, 2, 3, 5, 6, 8, 10, 11)] if k.mid else [pr[i] for i in (0, 3, 5, 6, 9, 11)]
    k.lathe([(r, z) for r, z in pr[::-1]], (0, cy, 0), (0, 0, 1), 'hull_black', seg=n, smooth=60)
    # flat walking deck along the back, sail, planes
    k.loft([[(x, y, z) for x, y in ((w, cy + 5.05 * h), (w * .82, cy + 5.05 * h + .62), (-w * .82, cy + 5.05 * h + .62), (-w, cy + 5.05 * h))] for z, w, h in ((-33, .25, .78), (-26, 1.5, .925), (-12, 1.9, .98), (34, 1.9, .98), (42, 1.5, .96), (46.5, .25, .87))], 'hull_black', smooth=35)
    sail = lambda y, q, dz: [(math.copysign(abs(math.cos(t)) ** 1.0, math.cos(t)) * 1.45 * q, y, 16 + dz + (math.sin(t) * (6.2 if math.sin(t) > 0 else 7.0)) * (.86 + .14 * q)) for t in [2 * PI * i / [18, 10, 6][k.lod] for i in range([18, 10, 6][k.lod])]]
    k.loft([sail(1.4, 1.25, 0)[::-1], sail(2.3, 1.02, 0)[::-1], sail(8.0, .92, -.5)[::-1], sail(8.5, .74, -.55)[::-1]], 'hull_black', smooth=50)
    with k.mirror():
        k.hull([(1.2, 5.5, 18.3), (1.2, 5.5, 15.7), (5.6, 5.5, 17.2), (5.6, 5.5, 15.8), (1.2, 5.75, 18.0), (1.2, 5.75, 16), (5.6, 5.62, 17.0), (5.6, 5.62, 15.9)], 'hull_black', bevel=.05); k.hull([(.8, cy - .15, -43.5), (.8, cy - .15, -49), (7.0, cy - .1, -47.2), (7.0, cy - .1, -49.6), (.8, cy + .15, -43.7), (.8, cy + .15, -49), (7.0, cy + .1, -47.3), (7.0, cy + .1, -49.6)], 'hull_black', bevel=.05)
        k.box((1.40, 6.5, 13.5), (.12, 1.3, 1.6), 'accent', bevel=0, shift=(-.02, 0))
    for s in (1, -1): k.hull([(x, cy + s * y, z) for x, y, z in ((-.22, 1, -43.5), (.22, 1, -43.5), (-.22, 1, -49), (.22, 1, -49), (-.16, 6.6 if s > 0 else 5.4, -46.6), (.16, 6.6 if s > 0 else 5.4, -46.6), (-.16, 6.6 if s > 0 else 5.4, -49.6), (.16, 6.6 if s > 0 else 5.4, -49.6))], 'hull_black', bevel=.06)
    if k.mid:
        for z, h, r in ((18.3, 12.6, .18), (16.6, 14.0, .14), (15.0, 11.2, .30), (13.2, 12.0, .12)): k.cyl((0, 8.3, z), (0, h, z), r, mat='gun', seg=7); k.cyl((0, h, z), (0, h + .5, z), r * 1.6, mat='black', seg=7, bevel=0) if k.fine else None
        k.quad((-.55, 8.52, 19.9), (.55, 8.52, 19.9), (.55, 8.52, 21.0), (-.55, 8.52, 21.0), 'black') if False else k.box((0, 8.45, 19.8), (1.2, .2, 1.4), 'black', bevel=0)
    if k.fine:
        y = cy + 5.05 * .98 + .63
        for z in (31, 5, -9): k.hatch((0, y - .02, z), .55, .1, 'gun')
        for i in range(6):
            with k.mirror(): k.box((.95, y, -1.4 - i * 0 + 0, )[:3] if False else (.95, y + .01, 3 - i * 2.6), (.95, .05, 1.7), 'gap', bevel=0) if i > 6 else None
        for z in (27, 24, 0, -4): k.cyl((1.4, y, z), (1.4, y + .35, z), .12, mat='gun', seg=6, bevel=0); k.cyl((-1.4, y, z), (-1.4, y + .35, z), .12, mat='gun', seg=6, bevel=0)
        k.strip((1.5, y, -10), (1.5, y, 33), .05, 'grey', lift=.02); k.strip((-1.5, y, -10), (-1.5, y, 33), .05, 'grey', lift=.02); k.tube([(0, 8.4, 9.2), (0, 4.8, -47.3 + 30)], .03, 'gun', seg=3) if False else None
        number(k, '7', (1.62, 3.4, 18.6), 1.6, (0, 0, -1), (-.05, 1, 0), lift=.02) if False else None
    with k.part('prop', 'rotor', (0, cy, -53), (0, 0, 1), rate=.6):
        k.lathe([(0, -1.6), (.5, -.9), (.75, 0)], (0, cy, -52.4), (0, 0, 1), 'steel', seg=[10, 7, 5][k.lod], caps=(False, True))
        for i in range(7 if k.mid else 4):
            with k.at((0, cy, -53), [((0, 0, 1), i * 360 / (7 if k.mid else 4)), ((0, 1, 0), 0)]): k.mesh([(-.25, .5, .3), (.25, .5, -.3), (1.1, 1.9, -.7), (1.0, 2.9, -.4), (.35, 3.0, .1), (-.15, 1.8, .5)], [(0, 1, 2, 3, 4, 5), (5, 4, 3, 2, 1, 0)], 'steel')
    k.spot('wake', (0, 0, 50)); k.spot('wake', (0, 0, -48)); k.spot('muzzle', (0, cy, 53)); k.spot('smoke', (0, 3, -20)); k.spot('fire', (0, 2, 0)); k.spot('lamps', (0, 14.2, 16.6))

# ---------------------------------------------------------------- aircraft carrier
def jet(k, x, y, z, yaw, fold=False, tint=128):
    """A parked aircraft, small and simple: 17 m long."""
    with k.at((x, y, z), ((0, 1, 0), yaw)), k.tint(tint):
        if not k.mid: k.mesh([(0, 1.9, 8), (-1.4, 1.9, -7), (1.4, 1.9, -7), (0, 1.8, 2.5), (-5, 1.8, -3.5), (5, 1.8, -3.5), (0, 1.8, -5.5)], [(1, 2, 0)[::-1], (4, 6, 3)[::-1], (5, 3, 6)[::-1]], 'grey'); return
        k.hull([(0, 1.7, 8.6), (.9, 1.5, 3), (-.9, 1.5, 3), (.6, 2.7, 3.2), (-.6, 2.7, 3.2), (1.5, 1.4, 0), (-1.5, 1.4, 0), (1.2, 2.5, -2), (-1.2, 2.5, -2), (1.1, 1.6, -8), (-1.1, 1.6, -8), (1.0, 2.2, -8), (-1.0, 2.2, -8)], 'grey', bevel=0, smooth=30)
        w = 3.6 if fold else 5.8
        with k.mirror():
            k.mesh([(1.2, 2.0, 1.4), (1.2, 2.0, -3.9), (w, 1.95, -3.7), (w, 1.95, -1.6), (1.2, 2.2, 1.4), (1.2, 2.2, -3.9), (w, 2.05, -3.7), (w, 2.05, -1.6)], [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (2, 1, 5, 6)], 'grey')
            if fold: k.mesh([(3.6, 2.0, -1.6), (3.6, 2.0, -3.7), (3.2, 4.2, -3.6), (3.2, 4.2, -2.4)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'grey')
            k.mesh([(1.0, 2.0, -5.6), (1.0, 2.0, -8.2), (3.4, 2.0, -9.2), (3.4, 2.0, -8.0)], [(0, 1, 2, 3)[::-1], (0, 1, 2, 3)], 'grey'); k.mesh([(1.0, 2.2, -4.2), (1.0, 2.2, -7.6), (1.9, 4.8, -8.2), (1.9, 4.8, -6.9)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'grey')
            if k.fine: k.cyl((1.6, 0, -2.2), (1.6, 1.6, -2.2), .2, mat='black', seg=5, bevel=0)
        if k.fine: k.cyl((0, 0, 5), (0, 1.6, 5), .16, mat='black', seg=5, bevel=0)
        k.hull([(0, 2.7, 5.2), (.42, 2.6, 3.6), (-.42, 2.6, 3.6), (0, 3.15, 3.8), (0, 3.1, 2.2), (.3, 2.6, 1.4), (-.3, 2.6, 1.4)], 'canopy', bevel=0, smooth=60)
def carrier(k):
    H = [(164, 1.0, 17.4, .4, 3), (156, 9, 17.4, 2.2, 9), (140, 13, 17.4, 6.5, 11), (112, 17, 17.4, 12.5, 11.5), (70, 19.5, 17.4, 18, 11.5), (0, 20.5, 17.4, 20, 11.5), (-80, 20.5, 17.4, 20, 11.5), (-130, 20, 17.4, 18.5, 9), (-163, 18.5, 17.4, 16.5, 4)]
    shell(k, H, top='navy')
    D = [(-12, 167), (12, 167), (17.5, 158), (20, 120), (21.5, 86), (38.5, 58), (39.5, 40), (39.5, -92), (35, -110), (29, -128), (25, -166), (-21, -166), (-23, -150), (-34, -128), (-36, -110), (-36, 32), (-33, 54), (-25, 88), (-18, 122), (-14, 156)]
    k.prism(D, 17.3, 19.6, 'navy', axis='y', bevel=.25)
    if k.mid: k.prism([(x * .60, z * .955) for x, z in D], 9.5, 17.35, 'navy', axis='y', bevel=0, top=(1 / .62, 1 / .97, 0, 0), caps=(True, False))
    y = 19.62; k.prism([(x * .985, z * .995) for x, z in D], 19.55, y, 'deck', axis='y', bevel=0, caps=(False, True))
    # angled landing deck
    a = np.array([-7.5, -160]); b = np.array([27.5, 57]); d = (b - a) / np.linalg.norm(b - a); s = np.array([d[1], -d[0]]); P = lambda t, o: tuple(a + (b - a) * t + s * o); L = .06
    if k.mid:
        for o, e in ((-13.5, 1.0), (13.5, .92)): line(k, [P(.0, o), P(e, o)], .9, y=y, lift=L)
        for i in range(14 if k.fine else 7): t = i / (14 if k.fine else 7); line(k, [P(t + .01, 0), P(t + (.045 if k.fine else .09), 0)], .9, 'yellow', y=y, lift=L)
        line(k, [P(0, -13.5), P(0, 13.5)], .9, y=y, lift=L); k.quad(*[(p[0], y + .03, p[1]) for p in (P(.0, -13.5), P(1.0, -13.5), P(1.0, 13.5), P(.0, 13.5))][::1], 'asphalt', spare=255) if False else None
    else: line(k, [P(0, 0), P(1, 0)], 1.6, 'white', y=y, lift=L)
    # catapults: slot, wear, blast shields
    for x0, z0, x1, z1 in ((-9.5, 72, -7, 160), (10.5, 74, 7.5, 160), (22, -28, 31.5, 60), (32.5, -34, 37, 44)):
        if k.mid:
            line(k, [(x0, z0), (x1, z1)], 1.9, 'black', y=y, lift=L); line(k, [(x0, z0), (x1, z1)], .35, 'steel', y=y, lift=L * 1.6); g = np.array([x1 - x0, z1 - z0], float); g /= np.linalg.norm(g); q = (x0 - g[0] * 9, z0 - g[1] * 9)
            with k.at((q[0], y, q[1]), ((0, 1, 0), math.degrees(math.atan2(g[0], g[1])))): k.box((0, .10, 0), (10.5, .16, 4.4), 'grey', bevel=0)
            if k.fine:
                for o in (-1.6, 1.6): line(k, [(x0 + o, z0), (x1 + o, z1)], .22, y=y, lift=L)
    # wires, lifts, foul line, numbers
    if k.mid:
        for t in (.17, .215, .26, .305) if k.fine else (.2, .3): line(k, [P(t, -12.5), P(t, 12.5)], .30, 'steel', y=y, lift=.12)
        for x0, x1, z0, z1 in ((-35.4, -20, 40, 18), (-35.4, -20, 8, -14), (-35.4, -20, -84, -106), (23, 38.8, -78, -100)): line(k, [(x0, z0), (x1, z0), (x1, z1), (x0, z1), (x0, z0)], .55, 'yellow', y=y, lift=L)
    if k.fine:
        for i in range(26): t = i / 26; line(k, [P(t, -16), P(t + .022, -16)], .5, 'red' if i % 2 else 'white', y=y, lift=L)
        number(k, '84', (5.4, y, 143), 8.6, (-1, 0, 0), (0, 0, 1), lift=.05)
        for i in range(5): line(k, [P(.03 + i * .012, -11), P(.03 + i * .012, 11)], .5, 'white', y=y, lift=L)
    # island, starboard
    with k.at((-27.5, 0, -46)):
        I = lambda w, l, y0, y1, dz=0, kx=.96, kz=.97, mat='navy': k.box((0, (y0 + y1) / 2, dz), (w, y1 - y0, l), mat, bevel=.22, top=(kx, kz))
        I(9.5, 34, 19.5, 27.5); I(10.2, 25, 27.5, 32, 1.5); I(11.4, 19, 32, 35.6, 3); I(10.6, 16, 35.6, 39.4, 2.5); I(6.5, 9, 39.4, 43.5, -1)
        for yy, w, l, dz in ((33.9, 11.42, 19, 3), (37.6, 10.62, 16, 2.5)):
            if k.mid: k.box((0, yy, dz), (w, 1.35, l + .02), 'glass', bevel=0)
        k.box((0, 29.8, 1.5), (10.35, 2.0, 25.1), 'accent', bevel=0) if k.mid else None
        k.box((0, 39.45, 5.5), (6.6, .1, 4), 'accent', bevel=0)
        if k.mid:
            for sx in (-1, 1): k.box((sx * 3.32, 41.4, -1), (.14, 2.6, 5.2), 'radome', bevel=0)
            k.cyl((0, 43.4, -1), (0, 64, -1.8), 1.0, .4, mat='navy', seg=8); k.cyl((0, 63.8, -1.8), (0, 67, -1.8), .55, mat='radome', seg=7)
            for yy, w in ((50, 13), (54.5, 10), (59, 6.5)): k.cyl((-w / 2, yy, -1.3), (w / 2, yy, -1.3), .22, mat='navy', seg=5, bevel=0); k.box((0, yy, -1.3), (3.6, .35, 3.0), 'navy', bevel=0)
            with k.part('radar', 'dish', (0, 45.2, 4.5), (0, 1, 0), rate=.25): k.cyl((0, 39.4, 4.5), (0, 44.6, 4.5), .5, mat='navy', seg=6, bevel=0); k.box((0, 46, 4.5), (8.5, 2.4, .8), 'radome', bevel=.1)
            k.ball((2.6, 40.9, 8.0), 1.5, 'radome', half=False); k.ball((-3.4, 41, -8), 1.6, 'radome'); k.box((0, 41.5, -11.5), (4.5, 5, 6), 'navy', bevel=.15); k.box((0, 44.3, -11.5), (3.6, .8, 5), 'burnt', bevel=0)
        else: k.cyl((0, 43, -1), (0, 66, -1.8), 1.2, .5, mat='navy', seg=4)
        if k.fine:
            number(k, '84', (4.95, 21.6, -10.5), 4.6, (0, 0, 1), (0, 1, 0), lift=.1) if False else number(k, '84', (4.87, 21.4, 3.5), 5, (0, 0, -1), (-.02, 1, 0), lift=.14)
            for dz in range(-14, 16, 4): k.box((4.86, 24.9, dz), (.1, 1.0, .8), 'glass', bevel=0)
            for yy, w, l, dz in ((32.05, 11.8, 21, 3), (35.65, 11.6, 19.4, 3)): k.rail([(-w / 2, yy, dz - l / 2), (w / 2, yy, dz - l / 2), (w / 2, yy, dz + l / 2), (-w / 2, yy, dz + l / 2)], 1.2, .06, 'pipe', gap=4, closed=True)
    # galleries, close-in guns, boats under the edge
    if k.mid:
        for x, z in ((36, -118), (-30, 98), (24, 104), (-28, -146)): k.box((x, 15.6, z), (8, 1.2, 12), 'navy', bevel=.2); ciws(k, x + (1.5 if x > 0 else -1.5), 16.2, z, 1.9)
    if k.fine:
        for sx, zs in ((1, range(-70, 40, 22)), (-1, range(-130, 30, 32))):
            for z in zs: k.box((sx * 33.5, 14.8, z), (4.5, 2.4, 9), 'navy', bevel=.2); k.box((sx * 35.8, 14.8, z), (.1, 1.4, 5), 'black', bevel=0)
        for z in range(-120, 130, 36): k.box((19.9 if abs(z) < 90 else 18.3, 9, z), (.5, 2.4, 6), 'black', bevel=0); k.box((-19.9 if abs(z) < 90 else -18.3, 9, z), (.5, 2.4, 6), 'black', bevel=0)
        k.rail([(-20, 17.5, -164.5), (24, 17.5, -164.5)], 1.6, .08, 'pipe', gap=6)
    # aircraft on deck
    park = [(-26, y, -150, 60), (-25, y, -136, 60), (-28.5, y, -120, 62), (-29, y, -3 + 0, 70), (-28, y, 14, 72), (-27, y, 52, 74), (-24.5, y, 66, 74), (-21, y, 80, 76), (-18, y, 95, 78), (-14, y, 112, 84), (17, y, 112, -100), (17.5, y, 98, -100), (29.5, y, -118, -62)]
    for i, (x, yy, z, w) in enumerate(park if k.mid else park[::2]): jet(k, x, yy, z, w, True, 105 + (i * 37) % 60)
    if k.fine:
        for x, z in ((-16, 30), (-15, -60), (-14, -90), (12, 100)): k.box((x, y + .8, z), (1.8, 1.2, 3.4), 'yellow', bevel=.15); k.box((x, y + 1.5, z - .6), (1.4, .6, 1.2), 'black', bevel=.1)
        jet(k, -16.5, y, -28, 10); 
    standard(k, (-6, 19.6, -164.5), 9); k.spot('flag', (-6, 28, -164)); k.spot('wake', (0, 0, 158)); k.spot('wake', (0, 0, -160)); k.spot('smoke', (-27.5, 44, -58)); k.spot('fire', (0, 20, 20)); k.spot('lamps', (-27.5, 67, -47.8))
    for x, z in ((29, -60), (29, -38), (30, -14), (6, 30), (6, 8)): k.spot('stand', (x, y, z))
    k.spot('runway', (a[0], y, a[1])); k.spot('runway', (b[0], y, b[1])); k.spot('launch', (-7, y, 160)); k.spot('launch', (7.5, y, 160))

# ---------------------------------------------------------------- landing ship
def transport(k):
    H = [(100, .8, 17, .2, 2), (94, 6.0, 16.6, 1.6, 6), (82, 11, 16, 6, 7), (64, 14.5, 15.4, 11, 7), (30, 16, 15, 15, 7), (-20, 16, 15, 15.5, 7), (-26, 16, 14.9, 15.5, 7), (-70, 16, 14.8, 15.4, 6.5), (-99, 15.5, 14.8, 15, 5)]
    shell(k, H); rails(k, [(z, b, y) for z, b, y, _, _ in H if 95 > z], r=.06, h=1.2)
    # block of the superstructure, the whole width, faces leaning in
    body(k, [(5, 62), (15.6, 50), (15.9, -30), (15.4, -32)], 14.8, [(4, 57.5), (12.6, 46.5), (13, -30), (12.8, -31)], 25, 'navy', bevel=.3)
    body(k, [(4, 55), (12.9, 44), (12.6, 30), (10, 26)], 25, [(3.6, 53), (11.4, 43), (11.2, 30), (9, 27)], 32.5, 'navy', bevel=.25); panes(k, [(0, 54.15), (3.9, 54.05), (12.35, 43.5), (12.3, 32)], 28.8, 30.8)
    body(k, [(8, 8), (10.5, 4), (10.5, -26), (9, -29)], 25, [(7, 7), (9, 3), (9, -25), (8, -28)], 30.5, 'navy', bevel=.25)
    for z, hh in ((34, 60), (-13, 55)):                                              # closed eight-sided masts
        y0 = 32 if z > 0 else 30; n = 8; r = lambda q: [(q * math.cos(t), q * math.sin(t)) for t in [PI / 8 + i * PI / 4 for i in range(n)]]; h = hh - y0
        k.loft([[(x, yy, z + zz) for x, zz in r(q)[::-1]] for yy, q in ((y0, 5.2), (y0 + h * .55, 4.1), (hh, 2.7))], 'navy', smooth=1, mats=['navy', 'radome']); k.cyl((0, hh, z), (0, hh + 5, z), .35, mat='navy', seg=5); k.spot('lamps', (0, hh + 5, z))
    if k.mid:
        for x in (-5.5, 5.5): k.box((x, 32.2, -21), (4.4, 3.6, 7), 'navy', bevel=.2, top=(.85, .85)); k.box((x, 34.2, -21), (3.0, .7, 4.6), 'burnt', bevel=0)
        k.box((0, 19.6, -31.8), (15, 8.6, .5), 'grey', bevel=0); k.box((8.2, 28, -30), (3, 5, 2), 'navy', bevel=.2)
        # flight deck with two spots, stern gate
        y = 14.86
        for z in (-50, -80): circle(k, 0, z, 7, .55, y); circle(k, 0, z, 1.6, .4, y); k.spot('stand', (0, y, z))
        line(k, [(-12.5, -34), (12.5, -34), (12.5, -97), (-12.5, -97), (-12.5, -34)], .5, y=y); line(k, [(0, -34), (0, -97)], .4, y=y)
        k.box((0, 7.4, -99.2), (23, 12.5, .8), 'grey', bevel=.15)
        ciws(k, 0, 25.1, 57 - 5.6 + 1.2 - 0, 1.8) if False else None
        # crane and boats amidships
        with k.mirror():
            k.box((14.6, 20, 12), (1.6, 6.5, 22), 'black', bevel=0, shift=(-1.2, 0)); boat(k, (14.6, 18.2, 14), 11); boat(k, (14.6, 18.2, 1.5) if k.fine else (14.6, 18.2, 4), 9)
        k.cyl((0, 25, 17), (0, 32, 17), 1.3, mat='yellow', seg=8); k.truss((0, 31, 17), (0, 34, -1), 1.6, .16, 'yellow')
    k.box((0, 25.06, 19) if False else (0, 30.56, -10 + 4), (12, .1, 5), 'accent', bevel=0)
    with k.mirror(): k.box((15.05, 21.5, -20), (.2, 3.0, 10), 'accent', bevel=0, shift=(-.75, 0)); ciws(k, 10.4, 25, 45 - 3 + 0 if False else 24 - 2, 1.7) if k.mid else None
    gun(k, 15.7, 74, 1.1, 7.5)
    if k.fine:
        plate(k, '31', H, 72, 9.0, 4.2, 1); plate(k, '31', H, 72, 9.0, 4.2, -1)
        with k.mirror():
            for z in range(-26, 44, 9): k.box((14.55, 20.4, z), (.1, 1.4, 1.0), 'glass', bevel=0) if not -2 < z < 26 else None
            for z in (88, 78, 66): k.cyl((np.interp(z, [64, 82, 94], [13.4, 10, 5]), 15.5, z), (np.interp(z, [64, 82, 94], [13.4, 10, 5]), 17.0, z), .4, mat='black', seg=6, bevel=0)
        k.box((0, 16.9, 88), (3, 1.2, 4), 'grey')
        for x in (-6, 0, 6): k.box((x, 15.7, -36 + .5), (3.0, 1.6, 0.1), 'grey', bevel=0)
    standard(k, (13, 14.8, -97.5), 8); k.spot('flag', (13, 22, -97)); k.spot('wake', (0, 0, 97)); k.spot('wake', (0, 0, -99)); k.spot('smoke', (0, 35, -21)); k.spot('fire', (0, 26, 5)); k.spot('door', (0, 0, -104))

ALL = dict(destroyer=(destroyer, 1.3 / 156), corvette=(corvette, .8 / 90), submarine=(submarine, 1.0 / 107), carrier=(carrier, 2.4 / 334), transport=(transport, 1.25 / 200))
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: build(n, ALL[n][0], factor=ALL[n][1], ground=None, center=False, limits=(12000, 2600, 520) if n == 'carrier' else (9500, 2000, 450), reach=.08)

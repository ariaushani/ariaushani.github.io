"""Aircraft. Metres. The undercarriage is a part of kind 'gear': drawn only while `run` is 0 (parked). They stand on y = 0."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def sgn(v, p): return math.copysign(abs(v) ** p, v)
def tubeform(k, rows, mat='paint', n=None, smooth=55, mats=None, caps=(True, True), every=None):
    """Fuselage: rows (z, half width, y of the widest line, top, bottom, sharp above, sharp below). sharp 1 = round, above 1 = a crease along the side, below 1 = boxy."""
    n = n or [20, 12, 8][k.lod]; rows = rows if k.mid or not every else rows[::every] + ([rows[-1]] if (len(rows) - 1) % every else []); rings = []
    for z, w, y, t, b, pt, pb in rows:
        r = []
        for j in range(n):
            a = 2 * PI * j / n; c, s = math.cos(a), math.sin(a); up = s >= 0; p = pt if up else pb; r.append((w * sgn(c, p), y + (t - y if up else y - b) * sgn(s, 1 if p >= 1 else p), z))
        rings.append(r)
    if rings[0][0][2] > rings[-1][0][2]: rings.reverse()
    k.loft(rings, mat, smooth=smooth, mats=mats, caps=caps)
def wing(k, rows, mat='paint', smooth=50, up=(0, 1, 0), mats=None):
    """Wing or fin: rows (place of the leading edge (x, y, z), chord, thickness as a share of the chord). `up` is the thick direction."""
    u = np.array(up, float); u /= np.linalg.norm(u); sh = [(0, 0), (.06, .55), (.30, 1), (.65, .72), (1, .03), (.65, -.55), (.30, -.8), (.06, -.45)] if k.fine else [(0, 0), (.3, 1), (1, 0), (.3, -.8)] if k.mid else [(0, 0), (.35, .8), (1, 0), (.35, -.8)]
    rings = [[np.array(p, float) + np.array([0, 0, -c * a]) + u * c * t * .5 * b for a, b in sh] for p, c, t in rows]
    a = np.array(rings[1][0]) - np.array(rings[0][0]); q = np.cross(np.array(rings[0][2]) - np.array(rings[0][0]), np.array(rings[0][len(sh) // 2]) - np.array(rings[0][0]))
    if np.dot(a, q) < 0: rings = [r[::-1] for r in rings]
    k.loft(rings, mat, smooth=smooth, mats=mats)
def leg(k, p, h, r, w, twin=False, door=True, back=0):
    """Undercarriage leg from p down to the ground."""
    x, y, z = p; k.cyl((x, y, z), (x, r, z + back), .075 * h / 1.5, mat='white', seg=6, bevel=0)
    for d in ((-.62, .62) if twin else (0,)): k.cyl((x + d * w * 1.3 - w / 2, r, z + back), (x + d * w * 1.3 + w / 2, r, z + back), r, mat='rubber', seg=[12, 8, 6][k.lod], bevel=.1 * r)
    if k.fine: k.cyl((x - w * .55, r, z + back), (x + w * .55, r, z + back), r * .5, mat='white', seg=8, bevel=0); k.cyl((x, y * .9, z), (x, y * .55, z + .5), .04, mat='steel', seg=5, bevel=0)
    if door and k.fine: k.box((x + w * .9, y - h * .22, z), (.03, h * .42, .75), 'white', bevel=0)
def nozzle(k, c, r, L, tilt=0):
    n = [18, 10, 7][k.lod]
    with k.at(c, ((1, 0, 0), tilt)):
        k.lathe([(r * .74, -L * .3), (r * .70, -L * .97), (r * .78, -L), (r * .98, -L * .4), (r, 0)] if k.mid else [(r * .78, -L), (r, 0)], (0, 0, 0), (0, 0, 1), 'burnt', seg=n, caps=(False, False), smooth=50); k.cyl((0, 0, -L * .42), (0, 0, -L * .38), r * .8, mat='black', seg=n, bevel=0)
        if k.fine:
            for i in range(n): a = 2 * PI * i / n; k.strip((math.cos(a) * r * .985, math.sin(a) * r * .985, -L * .42), (math.cos(a) * r * .79, math.sin(a) * r * .79, -L * .98), r * .05, 'gap', n=(math.cos(a), math.sin(a), 0), lift=.006)
        k.spot('flame', (0, 0, -L))
def missile(k, c, L, r, mat='round', fin=.22):
    n = [9, 6, 4][k.lod]; k.lathe([(r * .8, -L / 2), (r, -L / 2 + .1), (r, L / 2 - r * 3), (r * .55, L / 2 - r), (0, L / 2)] if k.mid else [(r, -L / 2), (0, L / 2)], c, (0, 0, 1), mat, seg=n, smooth=60)
    if k.mid:
        for i in range(4):
            with k.at(c, ((0, 0, 1), 45 + 90 * i)):
                k.quad((r, 0, -L / 2 + .05), (r + fin, 0, -L / 2 + .05), (r + fin, 0, -L / 2 + .28), (r, 0, -L / 2 + .5), 'grey', both=True)
                if k.fine: k.quad((r, 0, L * .12), (r + fin * .7, 0, L * .12), (r + fin * .5, 0, L * .12 + .15), (r, 0, L * .12 + .35), 'grey', both=True)
def pylon(k, x, y, z, h, L): k.box((x, y - h / 2, z), (.09, h, L), 'paint_dark', bevel=.01, top=(1, 1.25))
def bomb(k, c, s=1):
    x, y, z = c; k.lathe([(.05, -1.1 * s), (.17, -.55 * s), (.2, .0), (.19, .5 * s), (.10, .95 * s), (0, 1.08 * s)] if k.mid else [(.15, -1 * s), (.2, .3 * s), (0, 1.08 * s)], c, (0, 0, 1), 'paint_dark', seg=[10, 7, 4][k.lod], smooth=60)
    if k.mid:
        for i in range(4):
            with k.at(c, ((0, 0, 1), 45 + 90 * i)): k.quad((.08, 0, -1.15 * s), (.27, 0, -1.15 * s), (.27, 0, -.9 * s), (.12, 0, -.75 * s), 'paint_dark', both=True)
        k.lathe([(.202, 0), (.202, .07)], (x, y, z + .2), (0, 0, 1), 'yellow', seg=[10, 7, 4][k.lod], caps=(False, False))
def skin(k, pts, mat, way):
    """A painted patch: its points turned so that it faces `way`."""
    P = [np.array(p, float) for p in pts]; n = np.cross(P[1] - P[0], P[2] - P[0]); k.mesh(P if np.dot(n, way) > 0 else P[::-1], [list(range(len(P)))], mat)
def disc(k, c, axis, r, hub=.12):
    """The blurred disc a fast rotor leaves, shown while it runs. A part of its own, for the shader needs its middle."""
    n = [28, 18, 10][k.lod]
    with k.part('blur', 'disc', c, axis):
        F = frame(c, np.array(c, float) + np.array(axis, float)); rings = [[(F @ np.array([math.cos(2 * PI * j / n) * q, math.sin(2 * PI * j / n) * q, 0, 1.]))[:3] for j in range(n)] for q in (r, r * hub)]
        k.loft(rings, 'blur', caps=(False, False), smooth=1); k.loft(rings[::-1], 'blur', caps=(False, False), smooth=1)

# ---------------------------------------------------------------- air superiority fighter: twin canted tails, chined nose
def fighter(k):
    tubeform(k, [(9.5, .02, 2.0, 2.03, 1.97, 1.5, 1.2), (9.0, .19, 2.0, 2.16, 1.86, 1.4, 1.2), (8.0, .44, 2.01, 2.40, 1.70, 1.35, 1.2), (6.6, .72, 2.05, 2.66, 1.56, 1.35, 1.2), (5.2, .92, 2.10, 2.80, 1.48, 1.3, 1.1), (3.8, 1.02, 2.14, 2.86, 1.42, 1.2, .9), (2.0, 1.05, 2.18, 2.92, 1.38, 1.0, .7), (-1.0, 1.1, 2.18, 2.90, 1.36, 1.0, .7), (-4.0, 1.15, 2.18, 2.76, 1.42, 1.0, .7), (-6.6, 1.1, 2.16, 2.58, 1.62, 1.0, .8), (-8.2, .75, 2.12, 2.34, 1.86, 1.0, 1), (-9.3, .14, 2.10, 2.17, 2.03, 1.0, 1)], n=[24, 14, 8][k.lod], every=2)
    with k.mirror():
        # intakes and engine boxes, slanted
        q = lambda z, a, b, t, u, o=.22: [(b, u + (t - u) * .42, z + o), (b - .28, t, z + o * 1.6), (a, t + .06, z + o * 1.6), (a, u, z - o), (b - .34, u, z - o)]
        rows = [q(4.55, .86, 1.72, 2.42, 1.36), q(2.6, .9, 1.92, 2.52, 1.30, 0), q(-1.0, .8, 1.95, 2.58, 1.30, 0), q(-4.6, .5, 1.72, 2.60, 1.42, 0), q(-7.4, .3, 1.42, 2.52, 1.62, 0), q(-8.5, .22, 1.22, 2.42, 1.72, 0)]
        k.loft(rows[::-1] if k.mid else [rows[5], rows[3], rows[1], rows[0]], 'paint', smooth=34)
        if k.mid: r = rows[0]; c = np.mean(r, 0); skin(k, [c + (np.array(p) - c) * .86 + (0, 0, .012) for p in r], 'black', (0, 0, 1))
        wing(k, [((1.5, 2.14, 3.4), 9.2, .05), ((1.95, 2.14, 2.2), 8.3, .046), ((6.45, 2.08, -2.55), 2.5, .042), ((6.8, 2.075, -3.1), 1.5, .03)])
        wing(k, [((1.2, 2.1, -5.4), 3.5, .05), ((4.3, 2.06, -8.25), 1.55, .04), ((4.5, 2.055, -8.6), .9, .03)])
        cant = turn((0, 0, 1), -27)[:3, :3]; up = cant @ np.array([1., 0, 0]); f = lambda h: np.array([1.42, 2.42, 0]) + cant @ np.array([0, h, 0.])
        wing(k, [((f(0)[0], f(0)[1], -3.7), 3.9, .05), ((f(2.75)[0], f(2.75)[1], -6.05), 1.95, .045), ((f(3.0)[0], f(3.0)[1], -6.5), 1.3, .03)], up=up)
        for s in (-1, 1): a, b = f(1.9) + up * .075 * s, f(2.45) + up * .062 * s; skin(k, [(a[0], a[1], -5.45), (a[0], a[1], -7.8), (b[0], b[1], -7.95), (b[0], b[1], -5.9)], 'accent', up * s)
        nozzle(k, (.66, 2.08, -8.35), .56, 1.05)
        if k.mid:
            for x, z in ((3.35, -1.2), (4.75, -2.3)): pylon(k, x, 2.08, z, .28, 1.5); missile(k, (x, 1.76, z + .1), 3.1, .075)
        if k.fine:
            missile(k, (1.15, 1.18, .2), 3.4, .085); pylon(k, 1.15, 1.36, .2, .16, 1.2); k.cyl((6.8, 2.08, -3.4), (6.86, 2.08, -3.4), .04, mat='lamp_green', seg=6, bevel=0)
            for p, r in (((2.2, 2.33, -4.55), (6.1, 2.14, -4.45)), ((5.0, 2.19, -3.75), (4.95, 2.18, -4.75)), ((2.6, 2.35, -.35), (6.3, 2.13, -3.2))): k.strip(p, r, .035, 'gap', lift=.012)
            for z in (1.2, -2.6): k.strip((.9, 2.70, z), (1.6, 2.60, z), .03, 'gap', lift=.03)
            k.box((1.5, 2.62, -3.2), (.4, .02, 1.0), 'grille', bevel=0); k.strip((1.12, 2.13, 5.0), (.62, 2.1, 7.6), .02, 'gap', lift=.02)
        k.box((3.9, 2.255, -2.35), (1.5, .012, .55), 'accent', bevel=0)
        with k.part('gear_main', 'gear', (1.5, 1.9, -2.2)): leg(k, (1.55, 1.7, -2.2), 1.5, .42, .26)
    tubeform(k, [(7.15, .05, 2.52, 2.56, 2.45, 1, 1), (6.5, .33, 2.58, 2.98, 2.45, 1, 1), (5.6, .46, 2.66, 3.30, 2.5, 1, 1), (4.7, .47, 2.72, 3.36, 2.5, 1, 1), (3.7, .38, 2.78, 3.20, 2.6, 1, 1), (2.6, .12, 2.84, 2.96, 2.7, 1, 1)], 'canopy', n=[18, 10, 6][k.lod], smooth=80, every=2)
    if k.fine:
        k.tube([(-.485, 2.66, 4.4), (-.38, 3.10, 4.4), (0, 3.36, 4.4), (.38, 3.10, 4.4), (.485, 2.66, 4.4)], .028, 'paint_dark', seg=5); k.cyl((0, 2.0, 9.4), (0, 2.0, 10.15), .022, mat='steel', seg=5, bevel=0)
        k.strip((0, 2.93, 1.6), (0, 2.90, -1.6), .03, 'gap', lift=.012); k.box((0, 2.93, .3), (.55, .015, 1.1), 'paint_dark', bevel=0); k.box((0, 2.83, -4.2), (.10, .20, .5), 'paint_dark', bevel=.02); k.cyl((0, 2.15, -9.25), (0, 2.15, -9.32), .05, mat='lamp', seg=6, bevel=0)
    with k.part('gear_nose', 'gear', (0, 1.8, 5.6), one=1): leg(k, (0, 1.6, 5.6), 1.5, .32, .2)
    for p in ((0, 2.1, -9.4), (6.85, 2.08, -3.4), (-6.85, 2.08, -3.4)): k.spot('lamps', p)
    for s in (1, -1): k.spot('trail', (6.85 * s, 2.08, -4.5)); k.spot('muzzle', (3.35 * s, 1.75, .5)); k.spot('muzzle', (4.75 * s, 1.75, .5))
    k.spot('fire', (0, 2.6, -4)); k.spot('smoke', (0, 2.2, -8.8))

# ---------------------------------------------------------------- strike aircraft: canards, delta, one tall fin, full of bombs
def strike(k):
    tubeform(k, [(8.1, .02, 2.35, 2.38, 2.32, 1, 1), (7.4, .22, 2.33, 2.55, 2.12, 1, 1), (6.4, .42, 2.32, 2.80, 1.92, 1, 1), (5.2, .55, 2.34, 2.98, 1.80, 1, 1), (3.8, .62, 2.38, 3.10, 1.74, 1, 1), (2.2, .80, 2.40, 3.16, 1.68, .9, .8), (0, 1.12, 2.36, 3.14, 1.62, .85, .7), (-2.5, 1.20, 2.34, 3.06, 1.62, .85, .7), (-5, 1.12, 2.34, 2.94, 1.70, .9, .75), (-6.8, .98, 2.34, 2.82, 1.84, .9, .8)], n=[22, 12, 8][k.lod], every=2)
    with k.mirror():
        q = lambda z, a, b, t, u: [(b, (t + u) / 2 + .1, z), (b - .12, t, z), (a, t + .05, z), (a, u, z), (b - .2, u, z)]
        k.loft([q(-1.5, .7, 1.2, 2.5, 1.68), q(.8, .55, 1.27, 2.55, 1.62), q(3.0, .50, 1.22, 2.52, 1.62), q(3.75, .56, 1.12, 2.46, 1.66)], 'paint', smooth=36)
        if k.mid: skin(k, q(3.77, .62, 1.05, 2.40, 1.72), 'black', (0, 0, 1))
        wing(k, [((.9, 2.12, 2.1), 7.7, .042), ((1.5, 2.10, .95), 6.55, .042), ((5.15, 1.98, -4.05), 1.75, .045), ((5.45, 1.97, -4.6), 1.1, .03)])
        wing(k, [((.75, 2.72, 4.75), 1.9, .06), ((2.55, 2.80, 3.1), .85, .05), ((2.7, 2.81, 2.85), .45, .04)])
        nozzle(k, (.47, 2.32, -6.6), .46, 1.0); k.box((3.0, 2.235, -2.5), (1.5, .012, .6), 'accent', bevel=0)
        if k.mid:
            pylon(k, 1.9, 2.05, -.9, .34, 2.2); k.lathe([(.05, -2.4), (.26, -1.6), (.36, -.4), (.36, .9), (.24, 2.0), (0, 2.7)], (1.9, 1.52, -.6), (0, 0, 1), 'paint', seg=[14, 8, 5][k.lod], smooth=60)
            pylon(k, 3.05, 2.02, -2.0, .28, 1.6); pylon(k, 4.05, 2.02, -3.0, .28, 1.6); bomb(k, (4.05, 1.62, -2.85), 1.15); missile(k, (5.5, 1.97, -4.4), 2.9, .07)
            for d in (-.24, .24): bomb(k, (3.05 + d, 1.58, -1.85), 1.05)
        if k.fine:
            missile(k, (1.0, 1.55, -3.6), 3.4, .085)
            for a, b in (((1.5, 2.27, -5.05), (5.0, 2.03, -5.15)), ((3.25, 2.15, -5.1), (3.25, 2.12, -5.65)), ((1.3, 2.26, .4), (5.1, 2.03, -4.35))): k.strip(a, b, .035, 'gap', lift=.014)
            for z in (1.4, -.6, -3.4): k.strip((.55, 3.07, z), (1.1, 2.72, z), .028, 'gap', n=(.7, .7, 0), lift=.03)
            k.box((.62, 3.02, -4.0), (.35, .02, 1.0), 'grille', bevel=0)
        with k.part('gear_main', 'gear', (1.0, 1.9, -1.8)): leg(k, (1.05, 1.75, -1.8), 1.5, .40, .26)
    wing(k, [((0, 2.95, -1.6), 5.0, .05), ((0, 4.6, -4.35), 2.5, .05), ((0, 5.15, -5.35), 1.35, .045)], up=(1, 0, 0))
    for s in (-1, 1): skin(k, [(s * .078, 4.1, -3.65), (s * .078, 4.1, -6.65), (s * .066, 4.6, -6.82), (s * .066, 4.6, -4.42)], 'accent', (s, 0, 0))
    tubeform(k, [(6.0, .04, 2.80, 2.84, 2.75, 1, 1), (5.4, .30, 2.86, 3.24, 2.75, 1, 1), (4.5, .42, 2.94, 3.56, 2.8, 1, 1), (3.3, .43, 3.0, 3.62, 2.85, 1, 1), (2.2, .34, 3.04, 3.44, 2.9, 1, 1), (.9, .10, 3.08, 3.18, 2.95, 1, 1)], 'canopy', n=[18, 10, 6][k.lod], smooth=80, every=2)
    if k.mid: k.box((0, 1.32, -1.4), (.34, .34, 3.0), 'paint', bevel=.08); k.box((-.62, 1.52, 2.6), (.26, .26, 1.7), 'paint_dark', bevel=.07); k.box((-.62, 1.52, 3.46), (.2, .2, .03), 'lens', bevel=0)
    if k.fine:
        for z in (4.15, 3.0): k.tube([(-.44, 2.94, z), (-.34, 3.40, z), (0, 3.62, z), (.34, 3.40, z), (.44, 2.94, z)], .026, 'paint_dark', seg=5)
        k.cyl((0, 2.35, 8.0), (0, 2.35, 8.85), .024, mat='steel', seg=5, bevel=0); k.tube([(-.35, 2.8, 5.6), (-.48, 3.05, 5.95), (-.48, 3.10, 6.9)], .045, 'steel', seg=6); k.box((0, 5.1, -6.72), (.1, .14, .3), 'paint_dark', bevel=.02)
    with k.part('gear_nose', 'gear', (0, 2.0, 4.7), one=1): leg(k, (0, 1.85, 4.7), 1.6, .30, .18, twin=True)
    for s in (1, -1):
        k.spot('lamps', (5.5 * s, 2, -5)); k.spot('trail', (5.5 * s, 1.97, -5.6))
        for x in (3.05, 4.05, 1.9): k.spot('muzzle', (x * s, 1.5, -2))
    k.spot('fire', (0, 2.8, -3)); k.spot('smoke', (0, 2.4, -7))

# ---------------------------------------------------------------- flying wing
def bomber(k):
    # leading and trailing edge by distance from the middle; heights above and below the centre plane
    X = [0, 1.2, 2.6, 4.0, 5.5, 7.4, 9.5, 12, 15, 20, 24.6, 26.2] if k.fine else [0, 2.6, 5.5, 9.5, 15, 24.6, 26.2] if k.mid else [0, 5.5, 9.5, 15, 25.8]
    lead = lambda x: 10.4 - .70 * x - (0 if x > 1.2 else (1.2 - x) * .25); trail = lambda x: float(np.interp(x, [0, 5.5, 9.5, 15, 24.6, 26.2], [-8.9, -5.0, -7.8, -3.95, -10.7, -8.05]))
    top = lambda x: float(np.interp(x, [0, 1.2, 2.6, 4.0, 5.5, 7.4, 9.5, 12, 15, 20, 24.6, 26.2], [2.05, 1.95, 1.62, 1.55, 1.36, 1.0, .72, .56, .44, .28, .15, .03])); low = lambda x: float(np.interp(x, [0, 2.6, 5.5, 9.5, 15, 24.6, 26.2], [1.25, 1.2, 1.0, .55, .35, .12, .02]))
    cs = [0, .035, .10, .20, .34, .50, .68, .85, 1] if k.fine else [0, .12, .35, .7, 1] if k.mid else [0, .3, 1]; prof = lambda c: (4 * c * (1 - c)) ** .62 * (1.12 - .42 * c); py = 2.75
    def pt(x, c, s=1, lift=0): return (x, py + (top(x) if s > 0 else -low(x)) * prof(c) + lift, lead(x) + (trail(x) - lead(x)) * c)
    rings = []
    for x in [-x for x in X[:0:-1]] + X: a = abs(x); r = [pt(a, c, 1) for c in cs] + [pt(a, c, -1) for c in cs[-2:0:-1]]; rings.append([(math.copysign(p[0], x) if x else 0, p[1], p[2]) for p in r])
    k.loft(rings[::-1], 'paint', smooth=52)
    def patch(x0, x1, c0, c1, mat, up=.03, skew=0, m=3):
        """A piece of the upper skin painted differently."""
        m = m if k.fine else 2; v = [pt(x0 + (x1 - x0) * i / m, c0 + (c1 - c0) * j / m + skew * (i / m), 1, up) for i in range(m + 1) for j in range(m + 1)]; f = [[i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1] for i in range(m) for j in range(m)]
        q = np.cross(np.array(v[f[0][1]]) - np.array(v[f[0][0]]), np.array(v[f[0][2]]) - np.array(v[f[0][0]])); k.mesh(v, f if q[1] > 0 else [g[::-1] for g in f], mat, smooth=60)
    with k.mirror():
        patch(.10, .80, .085, .125, 'canopy', skew=.012, up=.05); patch(12.5, 14.0, .10, .62, 'accent', up=.04)
        if k.mid:
            patch(.88, 1.45, .10, .15, 'canopy', skew=.03, up=.05); patch(3.0, 5.25, .20, .235, 'black', up=.05, m=2); patch(3.3, 5.1, .66, .86, 'burnt', up=.035)
            for i in range(3): x = 3.0 + i * .75; skin(k, [pt(x, .20, 1, .05), pt(x + .75, .20, 1, .05), pt(x + .375, .165, 1, .05)], 'black', (0, 1, 0))      # sawtooth intakes
        if k.fine:
            for x in (3.0, 5.25): k.strip(pt(x, .235, 1, .02), pt(x, .66, 1, .02), .07, 'gap')
            for a, b, c in ((15.6, 19.8, .80), (20.2, 24.2, .78), (10.2, 14.4, .82)):
                k.strip(pt(a, c, 1, .03), pt(b, c, 1, .03), .08, 'gap')
                for x in (a, b): k.strip(pt(x, c, 1, .03), pt(x, .985, 1, .03), .07, 'gap')
            for x in (2.2, 6.6):
                m = [pt(x, c, 1, .025) for c in (.15, .35, .55, .8)]
                for p, q in zip(m, m[1:]): k.strip(p, q, .05, 'gap')
        with k.part('gear_main', 'gear', (6.2, 2.4, -1.5)): leg(k, (6.0, 2.1, -1.0), 2.0, .55, .42, twin=True); leg(k, (6.0, 2.1, -2.4), 2.0, .55, .42, twin=True, door=False)
        k.spot('muzzle', (1.2, 1.4, .5)); k.spot('trail', (26, 2.75, -9)); k.spot('lamps', (25.8, 2.75, -8.3))
    with k.part('gear_nose', 'gear', (0, 2.2, 5.6), one=1): leg(k, (0, 1.9, 5.6), 1.9, .45, .35, twin=True)
    k.spot('fire', (0, 4, -2)); k.spot('smoke', (0, 3, -8))

# ---------------------------------------------------------------- long-winged drone
def uav(k):
    tubeform(k, [(5.6, .05, 2.30, 2.38, 2.2, 1, 1), (5.2, .34, 2.30, 2.72, 1.98, 1, 1), (4.4, .52, 2.32, 2.98, 1.86, 1, 1), (3.3, .57, 2.32, 3.02, 1.82, 1, 1), (2.0, .50, 2.28, 2.82, 1.82, 1, 1), (.4, .46, 2.24, 2.64, 1.84, 1, 1), (-2.0, .46, 2.24, 2.66, 1.84, 1, 1), (-3.8, .42, 2.26, 2.68, 1.90, 1, 1), (-4.7, .30, 2.28, 2.56, 2.0, 1, 1), (-5.0, .18, 2.28, 2.44, 2.10, 1, 1)], n=[18, 10, 6][k.lod], every=2)
    with k.mirror():
        wing(k, [((.3, 2.18, .95), 1.65, .15), ((3.6, 2.22, .72), 1.35, .14), ((9.4, 2.42, .30), .72, .12), ((9.95, 2.50, .10), .42, .10)])
        e = np.array([math.cos(math.radians(36)), math.sin(math.radians(36)), 0]); u = np.array([-e[1], e[0], 0]); f = lambda h: np.array([.25, 2.38, 0]) + e * h
        wing(k, [((f(0)[0], f(0)[1], -3.3), 1.35, .11), ((f(2.7)[0], f(2.7)[1], -3.95), .75, .10)], up=u)
        for s in (1, -1): a, b = f(1.7) + u * .058 * s, f(2.45) + u * .05 * s; skin(k, [(a[0], a[1], -3.78), (b[0], b[1], -3.95), (b[0], b[1], -4.62), (a[0], a[1], -4.65)], 'accent', u * s)
        k.box((7.2, 2.45, .05), (1.3, .012, .5), 'accent', bevel=0)
        if k.mid:
            pylon(k, 2.1, 2.12, .3, .22, 1.0); bomb(k, (2.1, 1.80, .35), 1.05); pylon(k, 3.5, 2.16, .2, .16, .9)
            for dx in (-.16, .16): missile(k, (3.5 + dx, 1.95, .3), 1.65, .075, 'paint_dark', fin=.12)
        if k.fine: k.strip((3.9, 2.32, -.35), (9.2, 2.46, -.18), .025, 'gap', lift=.012); k.strip((.8, 2.28, -.35), (3.6, 2.30, -.35), .025, 'gap', lift=.012)
        with k.part('gear_main', 'gear', (.4, 1.9, -.6)): leg(k, (.95, 1.95, -.6), 1.6, .26, .16, door=False)
        k.spot('muzzle', (3.5, 1.9, 1.2)); k.spot('muzzle', (2.1, 1.8, 1)); k.spot('lamps', (9.95, 2.5, 0))
    wing(k, [((0, 1.95, -3.6), 1.15, .10), ((0, 1.15, -4.0), .7, .09)], up=(1, 0, 0)); k.ball((0, 1.72, 4.25), .27, 'paint_dark', squash=(1, 1.1, 1))
    if k.mid: k.ball((0, 1.68, 4.40), .15, 'lens'); k.box((0, 2.86, -2.9), (.42, .28, 1.2), 'paint', bevel=.08); k.box((0, 2.87, -2.29), (.32, .2, .02), 'black', bevel=0)
    if k.fine: k.cyl((0, 2.9, 1.3), (0, 3.15, 1.3), .03, mat='black', seg=5); k.box((0, 2.72, -1.0), (.10, .10, .4), 'paint_dark', bevel=.02); k.strip((-.4, 2.80, 2.2), (.4, 2.80, 2.2), .02, 'gap', lift=.03)
    with k.part('gear_nose', 'gear', (0, 2.0, 3.4), one=1): leg(k, (0, 1.95, 3.5), 1.6, .24, .15, door=False)
    with k.part('prop', 'rotor', (0, 2.28, -5.15), (0, 0, 1), rate=11):                      # pusher propeller
        k.lathe([(0, -.45), (.12, -.3), (.18, 0)], (0, 2.28, -5.0), (0, 0, 1), 'paint_dark', seg=[12, 8, 5][k.lod], caps=(False, True))
        for i in range(4):
            with k.at((0, 2.28, -5.15), [((0, 0, 1), 90 * i), ((1, 0, 0), 28)]): k.quad((.10, -.06, 0), (1.32, -.05, 0), (1.36, .03, 0), (.10, .08, 0), 'blade', both=True)
    disc(k, (0, 2.28, -5.16), (0, 0, 1), 1.38); k.spot('fire', (0, 2.5, -3)); k.spot('smoke', (0, 2.4, -5))

# ---------------------------------------------------------------- attack helicopter
def heli(k):
    tubeform(k, [(6.1, .10, 1.9, 2.05, 1.70, .8, .8), (5.7, .36, 1.9, 2.25, 1.45, .7, .7), (4.6, .48, 1.95, 2.42, 1.25, .7, .65), (3.0, .54, 2.0, 2.65, 1.15, .7, .6), (1.4, .60, 2.05, 2.9, 1.12, .7, .6), (-.6, .62, 2.1, 2.95, 1.15, .7, .6), (-2.2, .52, 2.15, 2.8, 1.30, .75, .65), (-3.4, .34, 2.2, 2.62, 1.62, .8, .8), (-6.0, .24, 2.35, 2.62, 1.98, .9, .9), (-8.4, .16, 2.55, 2.76, 2.3, 1, 1)], n=[20, 12, 8][k.lod], every=2)
    for z0, z1, y0, y1, w in ((5.2, 3.35, 2.3, 3.0, .44), (3.45, 1.55, 2.55, 3.52, .47)):       # two stepped cockpits with flat panes
        k.hull([(s * w, y0, z0) for s in (-1, 1)] + [(s * w, y0 + .05, z1) for s in (-1, 1)] + [(s * w * .72, y1 - .08, z0 - .85) for s in (-1, 1)] + [(s * w * .72, y1, z1 + .15) for s in (-1, 1)], 'glass', bevel=.02)
        if k.fine:
            for s in (-1, 1): k.tube([(s * w, y0, z0), (s * w * .73, y1 - .07, z0 - .85), (s * w * .73, y1 + .005, z1 + .15), (s * w, y0 + .05, z1)], .032, 'paint', seg=5); k.tube([(s * w * 1.005, y0 + .05, z0 - .8), (s * w * .73, y1 - .07, z0 - .85)], .026, 'paint', seg=5)
            k.tube([(-w * .72, y1 - .07, z0 - .85), (w * .72, y1 - .07, z0 - .85)], .03, 'paint', seg=5); k.tube([(0, y0 + .02, z0), (0, y1 - .07, z0 - .85)], .02, 'paint', seg=4)
    with k.mirror():
        # engines on the shoulders, stub wings with their load, wheels
        k.loft([[(x, y, z) for x, y in ((.50 + w, 2.55 - h), (.50 + w, 2.55 + h), (.50, 2.55 + h * 1.15), (.42, 2.55 - h))] for z, w, h in ((-2.3, .30, .20), (-1.4, .50, .34), (.6, .56, .38), (1.35, .48, .34))], 'paint', smooth=30)
        if k.mid: k.quad((.52, 2.28, 1.36), (.95, 2.28, 1.36), (.95, 2.84, 1.36), (.52, 2.88, 1.36), 'black'); k.cyl((.78, 2.62, -2.1), (1.05, 2.72, -2.9), .20, .24, mat='burnt', bevel=0); k.cyl((1.045, 2.718, -2.88), (1.052, 2.722, -2.91), .19, mat='black', bevel=0)
        wing(k, [((.5, 1.95, .95), 1.5, .16), ((2.65, 1.82, .62), 1.05, .14)]); k.box((1.5, 2.035, .1), (.9, .012, .5), 'accent', bevel=0)
        if k.mid:
            pylon(k, 2.35, 1.84, .1, .22, .9); pylon(k, 1.45, 1.88, .1, .22, .9); n = [14, 8, 5][k.lod]; k.cyl((1.45, 1.42, -.75), (1.45, 1.42, .95), .26, mat='paint_dark', seg=n); k.cyl((1.45, 1.42, .94), (1.45, 1.42, .965), .22, mat='black', seg=n, bevel=0); k.box((2.35, 1.46, .1), (.06, .55, 1.1), 'gun', bevel=0)
            for dx in (-.17, .17):
                for y in (1.62, 1.30): missile(k, (2.35 + dx, y, .1), 1.6, .085, 'paint_dark', fin=.10)
            if k.fine:
                for i in range(7): a = 2 * PI * i / 6; q = 0 if i == 6 else .145; k.ring((1.45 + math.cos(a) * q, 1.42 + math.sin(a) * q, .97), (0, 0, 1), .05, .016, 'steel', lift=.004, seg=7)
        k.cyl((.45, 1.4, 1.5), (1.02, .38, 1.35), .07, mat='paint_dark', seg=6); k.cyl((.9, .36, 1.35), (1.14, .36, 1.35), .36, mat='rubber', seg=[14, 8, 6][k.lod], bevel=.05)
        if k.fine: k.cyl((1.02, .4, 1.35), (.55, 1.5, .5), .045, mat='steel', seg=6); k.box((.565, 1.85, 4.0), (.015, .35, .9), 'paint_dark', bevel=.0); k.strip((.63, 1.3, .0), (.63, 2.5, .0), .025, 'gap', n=(1, 0, 0), lift=.012); k.box((.60, 2.0, -1.4), (.03, .55, .7), 'paint_dark', bevel=.01)
        wing(k, [((.12, 2.45, -7.7), .85, .12), ((1.55, 2.45, -7.85), .65, .12)]); k.spot('muzzle', (1.45, 1.42, 1.0)); k.spot('muzzle', (2.35, 1.46, .95))
    k.cyl((0, 1.55, 6.15), (0, 2.12, 6.15), .30, mat='paint_dark', seg=[14, 8, 6][k.lod])        # nose sight, chin gun
    if k.mid: k.box((0, 1.70, 6.42), (.34, .20, .06), 'lens', bevel=.01); k.box((0, 1.98, 6.40), (.30, .16, .06), 'lens', bevel=.01)
    with k.part('gun', 'turret', (0, 1.15, 3.9)), k.part('barrel', 'barrel', (0, 1.0, 3.9), (1, 0, 0)):
        k.box((0, .95, 3.8), (.26, .28, .8), 'gun', bevel=.03); k.cyl((0, .92, 4.1), (0, .92, 5.6), .045, mat='gun', seg=[8, 6, 4][k.lod])
        if k.fine: k.cyl((0, .92, 5.35), (0, .92, 5.62), .075, mat='gun', seg=8)
    wing(k, [((0, 2.5, -7.3), 1.5, .13), ((0, 4.25, -8.35), .85, .12)], up=(1, 0, 0))            # fin, tail rotor, tail wheel
    if k.mid:
        for s in (-1, 1): skin(k, [(s * .10, 3.3, -7.88), (s * .10, 3.3, -8.85), (s * .09, 3.75, -9.0), (s * .09, 3.75, -8.12)], 'accent', (s, 0, 0))
    k.cyl((-.08, .22, -8.35), (.08, .22, -8.35), .22, mat='rubber', seg=[12, 8, 5][k.lod]); k.cyl((0, .22, -8.35), (0, 2.4, -8.15), .05, mat='paint_dark', seg=5)
    with k.part('tail', 'rotor', (.30, 3.75, -8.55), (1, 0, 0), rate=7):
        k.cyl((.0, 3.75, -8.55), (.36, 3.75, -8.55), .09, mat='gun', seg=8)
        for i in range(4):
            with k.at((.30, 3.75, -8.55), [((1, 0, 0), 90 * i + 20), ((0, 1, 0), 14)]): k.box((0, .75, 0), (.03, 1.3, .20), 'blade', bevel=0)
    disc(k, (.32, 3.75, -8.55), (1, 0, 0), 1.42)
    # mast and main rotor: four long blades that droop a little
    k.hull([(s * x, y, z) for s in (-1, 1) for x, y, z in ((.5, 2.85, 1.3), (.5, 2.85, -2.0), (.28, 3.35, .75), (.28, 3.3, -1.2))], 'paint', bevel=.04); k.cyl((0, 3.2, -.2), (0, 4.02, -.2), .13, mat='gun', seg=[10, 7, 5][k.lod])
    with k.part('rotor', 'rotor', (0, 4.0, -.2), (0, 1, 0), rate=3.1):
        k.cyl((0, 3.9, -.2), (0, 4.08, -.2), .30, mat='gun', seg=[12, 8, 5][k.lod])
        for i in range(4):
            with k.at((0, 4.0, -.2), ((0, 1, 0), 90 * i + 38)):
                if k.mid: k.box((0, 0, .6), (.16, .12, .9), 'gun', bevel=.02)
                w = .27; ring = lambda z, y, q=1: [(-w * q, y, z), (0, y - .03, z), (w * q, y, z), (0, y + .035, z)]
                k.loft([ring(z, y) for z, y in [(.9, .0), (3.6, -.06), (6.6, -.20), (7.3, -.25)]] + ([ring(7.45, -.26, .55)] if k.fine else []), 'blade', smooth=50)
                if k.mid: k.strip((0, -.18, 6.75), (0, -.19, 7.0), .52, 'yellow', lift=.045)
    disc(k, (0, 3.94, -.2), (0, 1, 0), 7.4, .1)
    if k.mid: k.ball((0, 4.42, -.2), .34, 'radome', squash=(1, .75, 1))
    k.spot('fire', (0, 2.9, -1)); k.spot('smoke', (0, 2.8, -2.5)); k.spot('lamps', (0, 4.3, -8.6))

ALL = dict(fighter=(fighter, .55 / 18.9), strike=(strike, .50 / 15.9), bomber=(bomber, .95 / 52.4), uav=(uav, .62 / 20), heli=(heli, .50 / 17.0))
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: build(n, ALL[n][0], factor=ALL[n][1], ground=None, limits=(8500, 1900, 420))

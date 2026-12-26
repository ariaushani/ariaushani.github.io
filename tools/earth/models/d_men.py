"""Soldiers and missiles. Metres; a man of 1.8 m is .12 tiles tall."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
M = .0667

def limb(k, pts, radii, mat='cloth', n=None, flat=1, caps=(True, True), folds=0):
    """A round, tapering limb through joints; radii one per point. flat < 1 makes it narrower front to back."""
    P = [np.array(p, float) for p in pts]; n = n or [9, 6, 4][k.lod]; rings = []
    if folds and k.fine:                              # cloth bunches towards the joint: rings a little wider and narrower by turns, each leaning its own way
        Q, r2 = [], []; m = len(P) - 1
        for i in range(m):
            for j in range(4): f = j / 4; w = (i + f) / m; Q.append(P[i] + (P[i + 1] - P[i]) * f); r2.append((radii[i] + (radii[i + 1] - radii[i]) * f) * (1 + (.085 if (i * 4 + j) % 2 else -.045) * folds * (.35 + w)))
        P, radii = Q + [P[-1]], r2 + [radii[-1]]
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); x = np.cross((0, 0, 1.) if abs(d[2]) < .85 else (0, 1., 0), d); x /= np.linalg.norm(x); y = np.cross(d, x)
        lean = d * (radii[i] * .28 * math.sin(i * 2.4)) if folds and k.fine and 0 < i < len(P) - 1 else d * 0
        rings.append([p + (x * math.cos(2 * PI * j / n) + y * math.sin(2 * PI * j / n) * flat) * radii[i] + lean * math.cos(2 * PI * j / n + i) for j in range(n)])
    k.loft(rings, mat, caps=caps, smooth=75)
def slab(k, rows, mat, n=None, p=2.6):
    """Trunk of the body: rows of (half width, half depth, y, z) with rounded square sections."""
    n = n or [14, 8, 6][k.lod]; f = lambda v: math.copysign(abs(v) ** (2 / p), v)
    k.loft([[(w * f(math.cos(2 * PI * j / n)), y, z - d * f(math.sin(2 * PI * j / n))) for j in range(n)] for w, d, y, z in rows], mat, smooth=75)

def rifle(k, a, b, special=False, up=(0, 1, 0)):
    """Rifle with the butt at a, pointing at b. About .85 m."""
    F = frame(a, b, up); s = 1.12
    with k.by(F), k.at(size=s):
        if not k.mid: k.box((0, 0, .38), (.05, .09, .8), 'gun'); return
        k.box((0, -.015, .10), (.036, .10, .18), 'gun', bevel=.008); k.box((0, .0, .30), (.045, .075, .26), 'gun', bevel=.008); k.box((0, .005, .52), (.048, .058, .24), 'black', bevel=.01)
        k.cyl((0, .008, .62), (0, .008, .80), .010, mat='gun', seg=6, bevel=0); k.box((0, -.10, .33), (.028, .16, .06), 'black', bevel=.006, shift=(0, -.03)); k.box((0, -.08, .20), (.03, .10, .04), 'black', bevel=.006, shift=(0, .02))
        if k.fine: k.box((0, .068, .30), (.034, .045, .12), 'black', bevel=.008); k.cyl((0, .07, .355), (0, .07, .365), .015, mat='lens', seg=8, bevel=0); k.cyl((0, -.01, .56), (0, -.115, .55), .012, mat='black', seg=6)
        k.cyl((0, .008, .77 if special else .79), (0, .008, .97 if special else .84), .021 if special else .014, mat='black', seg=7, bevel=0)

def man(k, legs, up=(0, 0, 0), lean=0, aim=False, special=False, parts=False):
    """legs: for left (+x) and right: hip, knee, ankle, and which way the foot points (degrees down). up: shift of the upper body, lean: forward tilt."""
    for i, (hip, knee, ankle, toe) in enumerate(legs):
        s = 'l' if i == 0 else 'r'; hip, knee, ankle = (np.array(q, float) for q in (hip, knee, ankle)); cm = [k.part('leg_' + s, 'leg', hip, (1, 0, 0), swing=.52, phase=.5 * i, stride=1.55), k.part('knee_' + s, 'knee', knee, (1, 0, 0), swing=.75, phase=.5 * i + .32, stride=1.55)] if parts else None
        def upper(): limb(k, [hip + (0, .06, 0), hip + (knee - hip) * .35, knee + (0, .01, 0)], [.100, .094, .068], n=[10, 6, 4][k.lod], folds=.8)
        def lower():
            limb(k, [knee + (0, .03, 0), knee + (ankle - knee) * .35 + (0, 0, -.012), ankle + (ankle - knee) * -.22], [.066, .071, .066], folds=1); f = turn((1, 0, 0), toe); d = f[:3, :3] @ np.array([0, 0, 1.])
            u = (knee - ankle) / np.linalg.norm(knee - ankle); limb(k, [ankle + u * .15, ankle + u * .02], [.052, .056], 'black')
            with k.at(ankle, ((1, 0, 0), toe)): k.box((0, -.035, .055), (.095, .10, .27), 'black', bevel=.03, top=(.8, .75), shift=(0, -.03))
            if k.fine: k.box(knee + (0, -.01, .055), (.11, .14, .05), 'gear', bevel=.02)
        if parts:
            with cm[0]:
                upper()
                with cm[1]: lower()
        else: upper(); lower()
    with k.at(up, ((1, 0, 0), lean)):
        slab(k, [(.155, .115, .86, 0), (.172, .125, .95, 0), (.158, .112, 1.06, 0), (.19, .13, 1.28, .005), (.185, .115, 1.43, 0), (.10, .08, 1.50, .0)], 'cloth')
        slab(k, [(.176, .128, .955, 0), (.178, .13, 1.01, 0)], 'gear')                                                   # belt
        slab(k, [(.172, .142, 1.10, .005), (.198, .165, 1.16, .008), (.205, .168, 1.36, .008), (.165, .15, 1.45, 0)] if not special else [(.165, .14, 1.13, .005), (.18, .165, 1.18, .008), (.18, .168, 1.36, .008), (.13, .15, 1.44, 0)], 'gear')
        if k.fine:
            for x in (-.11, -.035, .04, .115): k.box((x, 1.17, .185), (.064, .15, .055), 'gear', bevel=.012)
            for x in (-.19, .19): k.box((x, 1.0, .02), (.06, .15, .13), 'gear', bevel=.015)
            k.box((.09, 1.36, .175), (.09, .06, .03), 'black', bevel=.008); k.box((-.12, 1.0, .125), (.12, .11, .05), 'gear', bevel=.015)
        # pack
        if special:
            k.box((0, 1.27, -.205), (.25, .30, .10), 'gear', bevel=.025); k.box((0, 1.33, -.262), (.12, .10, .012), 'accent', bevel=0)
            if k.fine: k.cyl((-.10, 1.42, -.2), (-.11, 1.92, -.24), .005, mat='black', seg=4, bevel=0)
        else:
            k.box((0, 1.24, -.27), (.34, .46, .22), 'gear', bevel=.05, segs=2 if k.fine else 1, top=(.86, .8)); k.box((0, 1.475, -.26), (.22, .012, .12), 'accent', bevel=0)
            if k.fine: k.cyl((-.19, .99, -.28), (.19, .99, -.28), .065, mat='canvas', seg=9); k.box((0, 1.17, -.39), (.22, .20, .05), 'gear', bevel=.02); k.box((.19, 1.2, -.27), (.05, .2, .13), 'gear', bevel=.02)
        # head
        head = (-.035, -.012, .03) if aim else (0, -.022, .0)
        with k.at(head, ((0, 0, 1), 8 if aim else 0)):
            limb(k, [(0, 1.46, -.005), (0, 1.57, .01)], [.060, .056], 'skin' if not special else 'black'); k.lathe([(.098, 1.475), (.078, 1.515), (.072, 1.548), (.055, 1.55)], (0, 0, 0), (0, 1, 0), 'cloth', seg=[10, 6, 5][k.lod], caps=(False, True)); k.ball((0, 1.645, .022), .092, 'skin' if not special else 'black', seg=[12, 8, 5][k.lod], squash=(.9, 1.15, 1.05))
            hs = [16, 9, 6][k.lod]; k.lathe([(.128, 1.655), (.134, 1.675), (.130, 1.72), (.105, 1.775), (.06, 1.805), (0, 1.812)], (0, 0, 0), (0, 1, 0), 'cloth', seg=hs, smooth=80, caps=(True, False)) if not special else k.lathe([(.120, 1.675), (.122, 1.70), (.116, 1.75), (.09, 1.79), (.05, 1.808), (0, 1.812)], (0, 0, 0), (0, 1, 0), 'cloth', seg=hs, smooth=80, caps=(True, False))
            if k.fine:
                k.box((0, 1.655, .108), (.13, .045, .03), 'lens' if not special else 'black', bevel=.012); k.box((0, 1.60, -.115) if not special else (0, 1.63, -.10), (.16, .06, .03), 'cloth', bevel=.01)
                with k.mirror(): k.box((.118, 1.655, .0), (.035, .085, .07), 'black' if special else 'cloth', bevel=.015)
                k.tube([(.112, 1.665, .02), (.092, 1.60, .055), (.045, 1.553, .085), (-.045, 1.553, .085), (-.092, 1.60, .055), (-.112, 1.665, .02)], .008, 'black', seg=4)
                if not special: k.box((0, 1.63, .120), (.026, .035, .025), 'skin', bevel=.008); k.lathe([(.137, 0), (.137, .012)], (0, 1.672, 0), (0, 1, 0), 'gear', seg=16, caps=(False, False))
                if special:                          # night goggles, turned up
                    k.box((0, 1.765, .112), (.05, .05, .04), 'black', bevel=.008)
                    for x in (-.055, -.02, .02, .055): k.cyl((x, 1.79, .10), (x * 1.15, 1.80, .19), .017, mat='black', seg=7, bevel=0); k.cyl((x * 1.15, 1.80, .19), (x * 1.15, 1.80, .192), .013, mat='lens', seg=7, bevel=0)
            if special and k.mid: k.box((0, 1.76, .115), (.10, .05, .05), 'black', bevel=.01)
        # arms and rifle
        if aim: a, b, gr, fo, el, er = (-.12, 1.44, .10), (-.10, 1.455, .95), (-.115, 1.375, .325), (-.095, 1.415, .62), (.10, 1.19, .36), (-.31, 1.24, .13)
        elif special: a, b, gr, fo, el, er = (-.13, 1.38, .13), (.02, 1.27, .97), (-.10, 1.29, .34), (-.03, 1.29, .62), (.17, 1.14, .32), (-.30, 1.17, .06)
        else: a, b, gr, fo, el, er = (-.17, 1.30, .17), (.27, 1.06, .72), (-.09, 1.18, .30), (.10, 1.12, .50), (.265, 1.14, .15), (-.285, 1.14, .03)
        rifle(k, a, b, special)
        if k.fine:                                    # sling round the neck and the left shoulder, back to the fore-end
            A, B = np.array(a), np.array(a) + (np.array(b) - np.array(a)) * .62
            k.tube([A + (0, .03, 0), (-.125, 1.385, .172), (-.118, 1.440, .152), (-.105, 1.474, .100), (-.085, 1.500, .0), (-.03, 1.505, -.085), (.05, 1.505, -.085), (.098, 1.496, .0), (.122, 1.468, .105), (.136, 1.43, .160), (.146, 1.34, .186), B + (.015, .015, 0)], .008, 'black', seg=4)
        for s, sh, elb, hand in ((1, (.205, 1.41, .0), el, fo), (-1, (-.205, 1.41, .0), er, gr)):
            sh, elb, hand = (np.array(q, float) for q in (sh, elb, hand)); limb(k, [sh + (-.035 * s, .02, 0), sh + (.008 * s, -.015, 0), (sh + elb) / 2, elb], [.060, .074, .060, .050], folds=.6); limb(k, [elb, elb + (hand - elb) * .32, hand - (hand - elb) * .22], [.052, .054, .038], folds=.9); limb(k, [hand - (hand - elb) * .24, hand], [.040, .036], 'black' if special else 'gear'); k.ball(hand, .044, 'black' if special else 'gear', seg=[8, 6, 4][k.lod])
            if s > 0 and k.mid: k.box(sh + (.062, -.05, 0), (.03, .075, .07), 'accent', bevel=0)
        k.spot('muzzle', np.array(a) + (np.array(b) - np.array(a)) / np.linalg.norm(np.array(b) - np.array(a)) * .98)

STAND = [((.095, .92, 0), (.115, .50, .035), (.125, .09, .02), 0), ((-.095, .92, 0), (-.125, .50, .01), (-.15, .09, -.10), 0)]
def swung(a, b):
    """A stride: thigh forward by a degrees, knee bent by b."""
    out = []
    for s, (t, n) in ((1, a), (-1, b)):
        t, n = math.radians(t), math.radians(n); h = np.array([.095 * s, .90, 0]); q = h + np.array([.01 * s, -math.cos(t) * .42, math.sin(t) * .42]); e = q + np.array([0, -math.cos(t - n) * .41, math.sin(t - n) * .41]); out.append((h, q, e, math.degrees(n - t) * .75))
    low = min(o[2][1] for o in out) - .09; return [(h - (0, low, 0), q - (0, low, 0), e - (0, low, 0), f) for h, q, e, f in out], (0, -low - .0 - .02, .0)
def walker(k, a, b):
    legs, d = swung(a, b); man(k, legs, up=(0, legs[0][0][1] - .92, 0), lean=4)
KNEEL = [((.10, .50, -.02), (.13, .50, .40), (.13, .09, .36), 0), ((-.09, .50, -.05), (-.14, .075, -.02), (-.15, .19, -.40), 58)]

def soldier(k): man(k, STAND, parts=True)
def soldier_walk1(k): walker(k, (28, 8), (-14, 30))
def soldier_walk2(k): walker(k, (-14, 30), (28, 8))
def soldier_fire(k): man(k, KNEEL, up=(0, -.42, -.03), lean=5, aim=True)
def special(k): man(k, STAND, special=True, parts=True)

# ---------------------------------------------------------------- missiles, lying along z, nose ahead; their middle on y = 0
def fins(k, z0, z1, r, out, sweep, t=.03, n=4, turn0=45, mat='round'):
    for i in range(n):
        with k.at(rot=((0, 0, 1), turn0 + i * 360 / n)): k.mesh([(r * .9, -t, z0), (r * .9, -t, z1), (out, -t * .4, z1 - .0), (out, -t * .4, z0 - sweep), (r * .9, t, z0), (r * .9, t, z1), (out, t * .4, z1), (out, t * .4, z0 - sweep)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)
def m_cruise(k):
    n = [18, 10, 6][k.lod]; k.lathe([(.05, -2.75), (.17, -2.7), (.26, -2.2), (.26, 1.9), (.25, 2.2), (.19, 2.55), (.10, 2.75), (0, 2.82)] if k.mid else [(.15, -2.75), (.26, -2.2), (.26, 2.0), (0, 2.82)], (0, 0, 0), (0, 0, 1), 'round', seg=n, smooth=60)
    with k.mirror(): k.mesh([(.22, .02, .35), (.22, .02, -.15), (1.32, .02, -.35), (1.32, .02, -.05), (.22, .07, .35), (.22, .07, -.15), (1.32, .04, -.35), (1.32, .04, -.05)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7)], 'grey')
    fins(k, -2.1, -2.55, .22, .62, .2, mat='grey'); k.box((0, -.31, -1.0), (.24, .16, .9), 'grey', bevel=.04, top=(1, 1)); 
    if k.mid: k.box((0, -.33, -.54), (.18, .11, .02), 'black', bevel=0); k.lathe([(.262, 0), (.262, .16)], (0, 0, 1.3), (0, 0, 1), 'accent', seg=n, caps=(False, False)); k.cyl((0, 0, -2.76), (0, 0, -2.7), .13, mat='black', seg=8, bevel=0)
    if k.fine:
        for z in (-1.6, -.3, .9, 1.7, 2.1): k.lathe([(.2612, 0), (.2612, .015)], (0, 0, z), (0, 0, 1), 'gap', seg=n, caps=(False, False))
    k.spot('smoke', (0, 0, -2.8))
def m_ballistic(k):
    n = [22, 12, 7][k.lod]; k.lathe([(.34, -3.7), (.42, -3.55), (.46, -3.3), (.46, .6), (.44, .9), (.33, 2.0), (.18, 3.0), (.07, 3.5), (0, 3.62)] if k.mid else [(.4, -3.7), (.46, -3.2), (.46, .7), (0, 3.6)], (0, 0, 0), (0, 0, 1), 'round', seg=n, smooth=50)
    fins(k, -2.7, -3.5, .42, .85, .45, t=.05, mat='grey')
    if k.mid: k.lathe([(.30, 0), (.36, -.35)], (0, 0, -3.65), (0, 0, 1), 'burnt', seg=n, caps=(False, False)); k.cyl((0, 0, -3.72), (0, 0, -3.68), .30, mat='black', seg=n, bevel=0); k.lathe([(.462, 0), (.462, .3)], (0, 0, .1), (0, 0, 1), 'accent', seg=n, caps=(False, False)); k.lathe([(.462, 0), (.462, .12)], (0, 0, -2.3), (0, 0, 1), 'black', seg=n, caps=(False, False))
    if k.fine:
        for z in (-1.2, .62): k.lathe([(.4615, 0), (.4615, .02)], (0, 0, z), (0, 0, 1), 'gap', seg=n, caps=(False, False))
        with k.mirror(): k.box((.45, 0, -1.2), (.07, .12, 3.2), 'grey', bevel=.02)
    k.spot('smoke', (0, 0, -3.8))
def m_sam(k):
    n = [16, 9, 6][k.lod]; k.lathe([(.16, -2.6), (.2, -2.5), (.2, 1.5), (.16, 2.0), (.08, 2.45), (0, 2.6)] if k.mid else [(.2, -2.6), (.2, 1.5), (0, 2.6)], (0, 0, 0), (0, 0, 1), 'round', seg=n, smooth=50)
    fins(k, -1.9, -2.45, .18, .5, .3, mat='grey'); fins(k, .3, -.7, .18, .38, .7, mat='grey')
    if k.mid: k.lathe([(.202, 0), (.202, .12)], (0, 0, .8), (0, 0, 1), 'accent', seg=n, caps=(False, False)); k.cyl((0, 0, -2.62), (0, 0, -2.58), .13, mat='black', seg=8, bevel=0)
    k.spot('smoke', (0, 0, -2.7))

ALL = dict(soldier=(soldier, M, 0.), soldier_walk1=(soldier_walk1, M, 0.), soldier_walk2=(soldier_walk2, M, 0.), soldier_fire=(soldier_fire, M, 0.), special=(special, M, 0.), m_cruise=(m_cruise, .042, None), m_ballistic=(m_ballistic, .046, None), m_sam=(m_sam, .035, None))
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: f, s, g = ALL[n]; build(n, f, factor=s, ground=g, center=False, limits=(5200, 1000, 300) if g is not None else (1600, 500, 200))

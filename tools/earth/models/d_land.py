"""Land forces. Metres; 1 m = .038 tiles, so a tank with its gun is about .37 long."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
M = .038

def body(k, low, y0, high, y1, mat='paint', bevel=.05, **kw):
    """Armoured shape, the same left and right: half outlines [(x, z)] at two heights (y0 and y1 may be lists, one height a corner)."""
    a = lambda y, i: y[i] if hasattr(y, '__len__') else y
    k.hull([(s * x, a(y0, i), z) for i, (x, z) in enumerate(low) for s in (-1, 1)] + [(s * x, a(y1, i), z) for i, (x, z) in enumerate(high) for s in (-1, 1)], mat, bevel, **kw)

def running(k, x, w, road, r, y, drive, idle, link=.17, thick=.075, rollers=()):
    """Wheels and belt of a tracked vehicle, one side; use inside k.mirror(). road: z of each road wheel. drive, idle: (z, y, r)."""
    for i, z in enumerate(road): k.wheel((x, y, z), r, w * .8, 'road', part='road')
    k.wheel((x, drive[1], drive[0]), drive[2], w * .8, 'sprocket', part='drive'); k.wheel((x, idle[1], idle[0]), idle[2], w * .8, 'road', part='idle')
    if k.fine:
        for z, yy in rollers: k.cyl((x - w * .3, yy, z), (x + w * .3, yy, z), .1, mat='rubber', seg=8)
    k.track(x, w, [(z, y, r) for z in road] + [drive, idle], thick, link)

def light(k, p, r=.09, mat='lamp', guard=True):
    x, y, z = p; k.cyl((x, y, z - .1), (x, y, z), r, mat='gun', bevel=0); k.cyl((x, y, z), (x, y, z + .012), r * .82, mat=mat, bevel=0)
    if guard and k.fine: k.tube([(x - r * 1.4, y - r, z + .02), (x - r * 1.4, y + r * 1.4, z + .05), (x + r * 1.4, y + r * 1.4, z + .05), (x + r * 1.4, y - r, z + .02)], .012, 'paint_dark', seg=4)
    k.spot('lamps', p)
def hooks(k, x, y, z, s=1):
    k.tube([(x, y - .07, z), (x, y - .07, z + .12 * s), (x, y + .07, z + .12 * s), (x, y + .07, z)], .035, 'gun', seg=5)
def tarp(k, c, s, mat='gear'):
    """A tied roll or bag."""
    x, y, z = s; k.box(c, s, mat, bevel=min(s) * .3, segs=2)
    if k.fine:
        for t in (-.28, .28): k.box((c[0] + t * x, c[1], c[2]), (.03, y * 1.04, z * 1.04), 'black', bevel=0)
def mg(k, p, L=1.3, s=1):
    """Machine gun on its mount, pointing ahead."""
    x, y, z = p
    k.box((x, y, z), (.12 * s, .16 * s, .55 * s), 'gun'); k.cyl((x, y + .02, z + .25 * s), (x, y + .02, z + L * s), .028 * s, mat='gun', seg=6)
    if k.fine: k.cyl((x, y + .02, z + .3 * s), (x, y + .02, z + .75 * s), .045 * s, mat='gun', seg=6); k.box((x + .16 * s, y - .02, z + .02), (.17 * s, .2 * s, .3 * s), 'paint_dark'); k.cyl((x, y - .3 * s, z), (x, y, z), .05 * s, mat='gun', seg=6)

# ---------------------------------------------------------------- main battle tank
def tank(k):
    # hull: belly, sponsons with a long flat glacis, engine deck
    k.prism([(-3.72, .62), (-3.8, 1.2), (3.45, 1.2), (3.72, .98), (3.05, .48), (-3.3, .48)], -1.2, 1.2, 'paint_dark', bevel=.04)
    k.prism([(-3.86, 1.12), (-3.9, 1.66), (-1.4, 1.70), (1.55, 1.58), (3.62, 1.22), (3.78, 1.05), (3.6, .98), (-3.7, .98)], -1.24, 1.24, 'paint', bevel=.04)
    with k.mirror():
        k.prism([(-3.86, 1.16), (-3.9, 1.64), (-1.4, 1.68), (1.55, 1.56), (3.4, 1.24), (3.4, 1.16)], 1.2, 1.80, 'paint', bevel=.035)
        running(k, 1.5, .62, [-2.5, -1.68, -.86, -.04, .78, 1.6, 2.42], .34, .42, (-3.28, .80, .32), (3.22, .78, .30), rollers=((-1.6, 1.08), (.6, 1.08)))
        # skirts: heavy blocks ahead, plain plates behind
        for i in range(8 if k.mid else 0):
            z = 2.98 - i * .86; hv = i < 3; k.box((1.86 + (.035 if hv else 0), .98 + (0 if hv else .02), z), (.13 if hv else .05, .72 if hv else .62, .82), 'paint', bevel=.025)
            if k.fine and hv: k.box((1.965, .98, z), (.03, .5, .6), 'paint', bevel=.012)
            if k.fine: k.cyl((1.86, 1.22, z + .3), (1.96 if hv else 1.90, 1.22, z + .3), .035, mat='gun', seg=6, bevel=0)
        if not k.mid: k.box((1.87, .98, 0), (.1, .66, 6.8), 'paint')
        k.box((1.5, 1.25, 3.62), (.66, .05, .55), 'paint_dark', bevel=.01)
        if k.mid: k.box((1.5, 1.06, 3.92), (.66, .42, .03), 'rubber', bevel=0); k.box((1.5, .98, -3.78), (.62, .5, .04), 'rubber', bevel=0); light(k, (1.0, 1.36, 3.30), .085)
        if k.fine:
            hooks(k, .85, .82, 3.62); hooks(k, .8, .85, -3.95, -1); k.box((1.5, 1.8, -2.6), (.5, .22, 1.3), 'paint_dark', bevel=.03); k.box((1.5, 1.93, -2.6), (.52, .03, 1.32), 'paint', bevel=.01)
            k.tube([(1.72, 1.72, -3.4), (1.76, 1.75, -1.2), (1.74, 1.68, .8), (1.6, 1.60, 1.5), (1.4, 1.56, 1.65)], .022, 'steel', seg=5)
            k.cyl((.92, 1.36, -3.9), (.92, 1.36, -3.96), .055, mat='lamp_red', seg=8, bevel=0)
    # engine deck
    if k.mid:
        for x in (-.62, .62): k.box((x, 1.70, -3.0), (1.0, .06, 1.1), 'paint_dark', bevel=.015); k.box((x, 1.725, -3.0), (.86, .03, .95), 'grille', bevel=0)
        k.box((0, 1.35, -3.93), (1.7, .42, .06), 'grille', bevel=0)
    if k.fine:
        for x in (-.55, .55): k.box((x, 1.705, -1.95), (.9, .05, .7), 'paint_dark', bevel=.012)
        k.hatch((0, 1.555, 1.62), .30, .05, 'paint')
        for x in (-.26, 0, .26): k.box((x, 1.60, 1.98), (.2, .09, .07), 'lens', bevel=0)
        for i in range(4): k.box((-.9 + i * .22, 1.40, 2.55), (.19, .06, .30), 'track', bevel=.015)
        k.strip((-1.2, 1.692, -1.42), (1.2, 1.692, -1.42), .03); k.strip((-1.2, 1.678, -.95), (1.2, 1.678, -.95), .02)
    # turret: arrow cheeks either side of the gun, straight sides, bustle with a basket
    with k.part('turret', 'turret', (0, 1.6, -.35)):
        if k.mid: k.cyl((0, 1.52, -.35), (0, 1.76, -.35), 1.16, mat='paint_dark')
        body(k, [(.5, 1.35), (1.42, .75), (1.5, -1.75), (1.3, -2.45)], [1.82, 1.80, 1.84, 1.95], [(.45, 1.1), (1.24, .5), (1.32, -1.75), (1.16, -2.35)], [2.47, 2.5, 2.5, 2.48], bevel=.04)
        with k.mirror():
            k.hull([(.36, 1.78, 2.05), (1.52, 1.76, .62), (1.62, 1.8, -.3), (.36, 1.80, .8), (1.0, 1.80, -.3), (.36, 2.12, 2.12), (1.62, 2.12, .5), (1.68, 2.12, -.35), (.36, 2.5, 1.05), (1.30, 2.5, .3), (1.42, 2.48, -.35)], 'paint', .035)
            # side stowage and grenade launchers
            if k.mid: k.box((1.52, 2.16, -1.25), (.30, .44, 1.25), 'paint', bevel=.03); k.box((1.40, 2.30, -2.05), (.03, .2, .46), 'accent', bevel=0)
            if k.fine:
                for z in (-1.65, -1.25, -.85): k.box((1.68, 2.16, z), (.02, .34, .33), 'paint_dark', bevel=.006)
                for i in range(4):
                    z = -.44 - i * .115 + .12; a = (1.60, 2.20 + (i % 2) * .12, z - .15); k.cyl(a, (a[0] + .22, a[1] + .14, a[2] + .08), .048, mat='paint_dark', seg=8, bevel=0); k.cyl((a[0] + .2, a[1] + .127, a[2] + .073), (a[0] + .225, a[1] + .143, a[2] + .082), .036, mat='black', seg=6, bevel=0)
        # basket behind the bustle
        if k.mid: tarp(k, (-.5, 2.18, -2.66), (.95, .32, .36)); tarp(k, (.55, 2.14, -2.66), (.8, .26, .34), 'canvas')
        if k.fine:
            for y in (1.98, 2.2, 2.42): k.tube([(1.12, y, -2.4), (1.14, y, -2.88), (-1.14, y, -2.88), (-1.12, y, -2.4)], .018, 'paint_dark', seg=4)
            for x in (-1.14, -.57, 0, .57, 1.14): k.cyl((x, 1.98, -2.88), (x, 2.42, -2.88), .016, mat='paint_dark', seg=4, bevel=0)
        # gun
        with k.part('gun', 'barrel', (0, 2.08, .95), (1, 0, 0)):
            if k.mid: k.hull([(-.33, 1.80, 1.0), (.33, 1.80, 1.0), (-.33, 2.42, 1.0), (.33, 2.42, 1.0), (-.26, 1.88, 1.95), (.26, 1.88, 1.95), (-.24, 2.28, 1.95), (.24, 2.28, 1.95)], 'paint', .03)
            g = [(.17, 1.9), (.17, 2.35), (.125, 2.4), (.12, 3.85), (.165, 3.9), (.165, 4.55), (.115, 4.62), (.105, 6.15), (.125, 6.17), (.125, 6.32), (.075, 6.32), (.07, 6.0)]
            k.lathe([(r, z - 1.9) for r, z in (g if k.fine else [g[0], g[1], g[3], g[4], g[5], g[6], g[9]] if k.mid else [(.14, 1.2), (.12, 6.3)])], (0, 2.08, 1.9), (0, 0, 1), 'paint', seg=[14, 8, 4][k.lod], caps=(False, True), mats=(['paint'] * 10 + ['black']) if k.fine else None)
            if k.fine:
                for z in (2.95, 3.4, 5.1, 5.6): k.cyl((0, 2.08, z), (0, 2.08, z + .035), .127, mat='paint_dark', seg=14, bevel=0)
                k.box((0, 2.22, 6.1), (.05, .07, .16), 'gun')
            k.spot('muzzle', (0, 2.08, 6.34))
        # roof: sights, hatches, weapon station, wind mast, the coloured panel aircraft look for
        if k.mid:
            k.box((-.72, 2.56, .35), (.42, .2, .55), 'paint', bevel=.03); k.box((-.72, 2.57, .635), (.3, .12, .02), 'lens', bevel=0)
            k.cyl((.55, 2.48, -.15), (.55, 2.62, -.15), .42, mat='paint'); k.hatch((.55, 2.62, -.15), .30, .05); k.hatch((-.5, 2.49, -.75), .32, .05)
            k.cyl((.78, 2.48, .55), (.78, 2.80, .55), .15, mat='paint_dark'); k.box((.78, 2.90, .55), (.30, .26, .32), 'paint', bevel=.03); k.box((.78, 2.91, .72), (.2, .14, .02), 'lens', bevel=0)
            k.cyl((-.42, 2.5, -.15), (-.42, 2.72, -.15), .09, mat='gun'); mg(k, (-.42, 2.84, -.1), 1.15)
        k.box((0, 2.515, -1.75), (1.1, .012, .42), 'accent', bevel=0)
        if k.fine:
            for a in range(0, 360, 45): t = math.radians(a); k.box((.55 + math.sin(t) * .37, 2.655, -.15 + math.cos(t) * .37), (.13, .07, .07), 'lens', bevel=0)
            for x in (-.62, .62): k.box((x, 2.505, -1.2), (.95, .03, .42), 'paint_dark', bevel=.01)
            k.cyl((0, 2.48, -2.15), (0, 2.95, -2.15), .022, mat='gun', seg=5); k.box((0, 2.98, -2.15), (.07, .09, .07), 'gun')
        k.antenna((1.05, 2.48, -2.2), 1.9, .016, (0, -.25)); k.antenna((-1.05, 2.48, -2.2), 1.9, .016, (0, -.25))
        k.spot('fire', (0, 2.5, -.6))
    k.spot('smoke', (0, 1.8, -3.0)); k.spot('dust', (1.5, 0, -3.6)); k.spot('dust', (-1.5, 0, -3.6))

# ---------------------------------------------------------------- infantry fighting vehicle
def mech(k):
    k.prism([(-3.3, .62), (-3.35, 1.25), (2.75, 1.25), (3.2, 1.02), (2.75, .52), (-3.0, .52)], -1.12, 1.12, 'paint_dark', bevel=.04)
    k.prism([(-3.36, 1.2), (-3.4, 2.12), (.95, 2.12), (2.2, 1.72), (3.35, 1.26), (3.25, 1.06), (2.9, 1.06), (-3.2, 1.06)], -1.16, 1.16, 'paint', bevel=.04)
    with k.mirror():
        k.hull([(1.1, 1.2, -3.35), (1.1, 1.2, 2.9), (1.1, 2.1, -3.38), (1.1, 2.1, .9), (1.1, 1.7, 2.15), (1.66, 1.2, -3.35), (1.66, 1.2, 2.8), (1.66, 1.62, -3.36), (1.66, 1.62, 1.95), (1.42, 2.1, -3.38), (1.42, 2.1, .85)], 'paint', .035)
        running(k, 1.42, .52, [-2.45, -1.55, -.65, .25, 1.15, 2.0], .33, .41, (2.78, .82, .29), (-3.02, .74, .27), rollers=((-1.1, 1.02), (.7, 1.02)))
        for i in range(6 if k.mid else 0):
            z = 2.45 - i * 1.02; k.box((1.74, 1.03, z), (.12, .62, .97), 'paint', bevel=.025)
            if k.fine:
                for dz in (-.24, .24): k.box((1.815, 1.05, z + dz), (.05, .42, .40), 'paint', bevel=.018)
        if not k.mid: k.box((1.74, 1.03, -.1), (.12, .62, 6.1), 'paint')
        if k.fine:
            for i in range(4): k.box((1.60, 1.85, .2 - i * .95), (.16, .34, .8), 'paint_dark', bevel=.025, shift=(-.09, 0))
            hooks(k, .8, .85, 3.05); k.cyl((1.05, 1.82, -3.39), (1.05, 1.82, -3.45), .055, mat='lamp_red', seg=8, bevel=0)
        if k.mid: k.box((1.42, 1.24, 3.0), (.56, .05, .5), 'paint_dark', bevel=.01); light(k, (1.15, 1.45, 2.92), .085)
    # rear ramp with its door, engine grille, driver
    if k.mid: k.box((0, 1.42, -3.42), (1.75, 1.15, .09), 'paint', bevel=.03); k.quad((-.95, 1.98, 1.42), (-.15, 1.98, 1.42), (-.15, 2.13, .97), (-.95, 2.13, .97), 'grille')
    if k.fine:
        k.box((.35, 1.42, -3.475), (.75, .9, .04), 'paint_dark', bevel=.012); k.box((.35, 1.66, -3.50), (.22, .1, .02), 'lens', bevel=0); k.hatch((.72, 2.1, .72), .28, .06)
        for x in (.5, .72, .94): k.box((x, 2.07, 1.10), (.18, .10, .07), 'lens', bevel=0)
        for x in (-.5, .5): k.box((x, 2.135, -2.35), (.85, .05, 1.2), 'paint_dark', bevel=.015)
        tarp(k, (0, 2.27, -3.05), (2.1, .28, .38), 'canvas'); k.cyl((-1.1, 2.18, -2.5), (-1.1, 2.18, -.9), .035, mat='wood', seg=6)
    with k.part('turret', 'turret', (0, 2.1, -.55)):
        if k.mid: k.cyl((0, 2.05, -.55), (0, 2.2, -.55), .98, mat='paint_dark')
        body(k, [(.42, .95), (1.02, .45), (1.12, -1.2), (.9, -1.75)], 2.18, [(.36, .65), (.80, .25), (.88, -1.15), (.72, -1.62)], [2.70, 2.76, 2.78, 2.76], bevel=.04)
        with k.part('gun', 'barrel', (0, 2.45, .55), (1, 0, 0)):
            if k.mid: k.box((0, 2.45, .78), (.46, .38, .62), 'paint', bevel=.035); k.cyl((0, 2.45, 1.0), (0, 2.45, 1.75), .085, mat='gun')
            k.lathe([(.055, 0), (.05, 1.75), (.075, 1.78), (.075, 2.1), (.04, 2.1)] if k.fine else [(.06, -.6), (.055, 2.1)], (0, 2.45, 1.7), (0, 0, 1), 'gun', seg=[10, 7, 4][k.lod]); k.spot('muzzle', (0, 2.45, 3.85))
            if k.fine: k.cyl((-.17, 2.4, 1.05), (-.17, 2.4, 1.5), .03, mat='gun', seg=6)
        # two missiles in their box on the left, sights, smoke tubes
        with k.part('box', 'barrel', (1.2, 2.55, -.35), (1, 0, 0)):
            k.box((1.22, 2.62, -.35), (.34, .46, 1.35), 'paint', bevel=.03)
            if k.fine:
                for y in (2.51, 2.73): k.cyl((1.22, y, .32), (1.22, y, .335), .088, mat='black', seg=10, bevel=0); k.ring((1.22, y, .33), (0, 0, 1), .1, .02, 'paint_dark')
        if k.mid:
            k.box((-.55, 2.86, .1), (.34, .24, .42), 'paint', bevel=.03); k.box((-.55, 2.87, .32), (.24, .14, .02), 'lens', bevel=0); k.cyl((.32, 2.76, -.35), (.32, 2.96, -.35), .13, mat='paint_dark'); k.box((.32, 3.04, -.35), (.26, .22, .26), 'paint', bevel=.03); k.box((.32, 3.05, -.21), (.16, .12, .02), 'lens', bevel=0)
            k.hatch((.36, 2.77, -.95), .28, .05); k.hatch((-.38, 2.77, -.95), .28, .05)
        k.box((0, 2.785, -1.42), (.9, .012, .34), 'accent', bevel=0)
        with k.mirror():
            if k.mid: k.box((1.0, 2.5, -1.52), (.03, .2, .34), 'accent', bevel=0)
            if k.fine:
                for i in range(3): k.cyl((.98, 2.42, .05 + i * .13), (1.2, 2.56, .13 + i * .13), .045, mat='paint_dark', seg=8, bevel=0)
        if k.mid: k.box((0, 2.45, -1.86), (1.3, .4, .28), 'paint_dark', bevel=.03)
        k.antenna((.72, 2.76, -1.5), 1.7, .015, (0, -.2)); k.antenna((-.72, 2.76, -1.5), 1.7, .015, (0, -.2)); k.spot('fire', (0, 2.6, -.6))
    k.spot('smoke', (-.55, 2.1, 1.2)); k.spot('door', (0, 0, -3.9)); k.spot('dust', (1.42, 0, -3.2)); k.spot('dust', (-1.42, 0, -3.2))

# ---------------------------------------------------------------- self-propelled howitzer
def artillery(k):
    k.prism([(-3.6, .62), (-3.65, 1.25), (3.2, 1.25), (3.62, 1.02), (3.1, .5), (-3.2, .5)], -1.18, 1.18, 'paint_dark', bevel=.04)
    k.prism([(-3.68, 1.2), (-3.7, 1.72), (1.1, 1.74), (2.2, 1.70), (3.72, 1.28), (3.62, 1.06), (3.2, 1.05), (-3.5, 1.05)], -1.74, 1.74, 'paint', bevel=.04)
    with k.mirror():
        running(k, 1.46, .55, [-2.75, -1.85, -.95, -.05, .85, 1.75, 2.6], .33, .41, (3.2, .82, .29), (-3.3, .74, .27), rollers=((-1.4, 1.02), (.4, 1.02), (2.0, 1.02)))
        for i in range(5 if k.mid else 1): k.box((1.78, 1.10, 2.2 - i * 1.25) if k.mid else (1.78, 1.1, -.3), (.05, .5, 1.2 if k.mid else 6.2), 'paint', bevel=.015)
        if k.mid: k.box((1.46, 1.24, 3.45), (.6, .05, .5), 'paint_dark', bevel=.01); light(k, (1.2, 1.52, 3.18), .09)
        if k.fine: hooks(k, .85, .82, 3.5); k.cyl((1.4, 1.5, -3.7), (1.4, 1.5, -3.76), .055, mat='lamp_red', seg=8, bevel=0); k.box((1.35, 1.78, 2.05), (.55, .16, .7), 'paint_dark', bevel=.03)
    if k.mid:
        k.box((-.65, 1.76, 1.65), (.95, .05, 1.05), 'grille', bevel=0); k.hatch((.85, 1.73, 1.75), .28, .06)
        k.tube([(-.42, 1.55, 2.75), (-.13, 2.28, 3.02), (.13, 2.28, 3.02), (.42, 1.55, 2.75)], .045, 'paint_dark', seg=5)      # travel lock for the long gun
    if k.fine:
        for x in (.66, .86, 1.06): k.box((x, 1.79, 2.12), (.18, .1, .07), 'lens', bevel=0)
        k.box((0, 1.28, -3.74), (1.1, .8, .06), 'paint_dark', bevel=.02); k.box((-1.2, 1.35, -3.78), (.7, .5, .14), 'paint_dark', bevel=.03)
        with k.mirror(): k.box((.62, .78, -3.85), (.22, .55, .35), 'paint_dark', bevel=.03)
    with k.part('turret', 'turret', (0, 1.7, -1.1)):
        if k.mid: k.cyl((0, 1.66, -1.1), (0, 1.82, -1.1), 1.35, mat='paint_dark')
        body(k, [(.55, 1.25), (1.52, .7), (1.66, -2.2), (1.55, -3.35)], 1.80, [(.5, .72), (1.22, .35), (1.36, -2.2), (1.28, -3.2)], [3.0, 3.06, 3.1, 3.04], bevel=.05)
        with k.mirror():
            if k.mid: k.box((1.60, 2.42, -1.7), (.16, .62, 1.1), 'paint', bevel=.03, shift=(-.05, 0)); k.box((1.46, 2.68, -2.75), (.04, .22, .5), 'accent', bevel=0, shift=(-.02, 0))
            if k.fine:
                k.box((1.58, 2.35, -.35), (.05, .85, .72), 'paint_dark', bevel=.02, shift=(-.1, 0)); k.tube([(1.66, 2.25, -.12), (1.68, 2.4, -.12)], .02, 'gun', seg=4)
                for i in range(4): k.cyl((1.28, 2.62 + (i % 2) * .13, .42 - (i // 2) * .15), (1.46, 2.74 + (i % 2) * .13, .56 - (i // 2) * .15), .046, mat='paint_dark', seg=8, bevel=0)
        with k.part('gun', 'barrel', (0, 2.42, .55), (1, 0, 0)):
            if k.mid: k.hull([(-.42, 1.95, .5), (.42, 1.95, .5), (-.42, 2.88, .45), (.42, 2.88, .45), (-.25, 2.15, 1.55), (.25, 2.15, 1.55), (-.25, 2.72, 1.55), (.25, 2.72, 1.55)], 'paint', .04)
            g = [(.235, 0), (.235, .75), (.17, .8), (.155, 2.6), (.21, 2.65), (.21, 3.4), (.15, 3.46), (.13, 5.75), (.17, 5.8), (.20, 5.95), (.20, 6.12), (.13, 6.16), (.13, 6.28), (.20, 6.32), (.20, 6.5), (.10, 6.5)]
            k.lathe(g if k.fine else [g[0], g[1], g[3], g[4], g[5], g[6], g[7], g[9], g[14]] if k.mid else [(.2, -1), (.15, 6.5)], (0, 2.42, 1.5), (0, 0, 1), 'paint', seg=[14, 8, 5][k.lod], caps=(False, True)); k.spot('muzzle', (0, 2.42, 8.05))
            if k.mid: k.cyl((0, 2.70, 1.3), (0, 2.70, 2.9), .07, mat='steel', seg=8); k.cyl((0, 2.14, 1.3), (0, 2.14, 2.6), .07, mat='paint_dark', seg=8)
        k.box((0, 3.10, -2.1), (1.2, .012, .55), 'accent', bevel=0)
        if k.mid:
            k.hatch((.7, 3.08, -.35), .33, .07); k.hatch((-.7, 3.08, -.55), .33, .05); k.box((-.62, 3.18, .15), (.3, .22, .36), 'paint', bevel=.03); k.box((-.62, 3.19, .34), (.2, .12, .02), 'lens', bevel=0)
            mg(k, (.7, 3.38, .0), 1.3); k.box((0, 2.5, -3.5), (2.3, .75, .3), 'paint_dark', bevel=.04)
        if k.fine: tarp(k, (0, 3.02, -3.5), (2.0, .28, .32), 'canvas'); k.strip((-1.25, 3.085, -1.35), (1.25, 3.085, -1.35), .025); k.box((0, 2.52, -3.67), (.8, .55, .03), 'paint', bevel=.01)
        k.antenna((1.1, 3.05, -2.9), 2.0, .017, (0, -.25)); k.antenna((-1.1, 3.05, -2.9), 2.0, .017, (0, -.25)); k.spot('fire', (0, 3, -1.2))
    k.spot('smoke', (-.65, 1.8, 1.6)); k.spot('dust', (1.46, 0, -3.5)); k.spot('dust', (-1.46, 0, -3.5))

# ---------------------------------------------------------------- lorries
def chassis(k, axles, z0, z1, w=2.45, r=.62, tyre=.42, y=1.15):
    """Frame, axles and wheels. axles: z of each."""
    with k.mirror():
        k.box((.42, y, (z0 + z1) / 2), (.14, .28, z1 - z0), 'paint_dark', bevel=.02)
        for z in axles:
            k.wheel((w / 2 - tyre / 2, r, z), r, tyre, 'truck', part='wheel')
            if k.fine: k.box((.62, .92, z), (.10, .10, 1.0), 'gun', bevel=.02); k.cyl((.62, .7, z + .25), (.55, 1.25, z + .3), .05, mat='gun', seg=6); k.box((w / 2 - tyre / 2, r * 2 - .1, z - r * .98), (tyre, .42, .03), 'rubber', bevel=0)
            if k.mid: k.box((w / 2 - tyre / 2, r * 2 + .10, z), (tyre + .06, .05, r * 1.9), 'paint_dark', bevel=.01)
    if k.mid:
        for z in axles: k.cyl((-w / 2 + tyre, r, z), (w / 2 - tyre, r, z), .11, mat='gun', seg=8); k.ball((0, r, z), .24, 'gun')
        k.cyl((0, .8, z0 + .5), (0, .85, z1 - 1.5), .06, mat='gun', seg=6)

def cab(k, z, L=1.95, w=2.45, y=1.12, h=1.75):
    """Cab-over army cab with its front at z."""
    b = z - L; body(k, [(w / 2 - .05, z), (w / 2, b)], y, [(w / 2 - .06, z + .02), (w / 2, b)], y + h * .48, bevel=.05)
    body(k, [(w / 2 - .06, z + .02), (w / 2, b)], y + h * .48, [(w / 2 - .22, z - .32), (w / 2 - .16, b + .04)], y + h, bevel=.05)
    wy0, wy1 = y + h * .54, y + h * .90; sl = lambda yy: z + .02 - (yy - y - h * .48) / (h * .52) * .34
    with k.mirror():
        q = lambda x, yy: (x, yy, sl(yy) + .012); k.quad(q(.06, wy0), q(w / 2 - .24, wy0), q(w / 2 - .32, wy1), q(.06, wy1), 'glass')
        sx = lambda yy: w / 2 - .005 - (yy - y - h * .48) / (h * .52) * .165 + .012; k.quad((sx(wy0), wy0, z - .28), (sx(wy0), wy0, z - 1.15), (sx(wy1), wy1, z - 1.15), (sx(wy1), wy1, z - .5), 'glass')
        if k.mid: light(k, (w / 2 - .32, y + .12, z + .05), .10)
        if k.fine:
            k.box((w / 2 + .012, y + .42, z - .72), (.02, 1.02, .92), 'paint', bevel=.01); k.strip((w / 2 + .02, y - .05, z - .25), (w / 2 + .02, y + h * .5, z - .25), .025, n=(1, 0, 0)); k.strip((w / 2 + .02, y - .05, z - 1.2), (w / 2 + .02, y + h * .5, z - 1.2), .025, n=(1, 0, 0))
            k.box((w / 2 + .03, y + .62, z - 1.05), (.03, .05, .16), 'black'); k.box((w / 2 - .02, y - .28, z - .72), (.3, .05, .5), 'gun', bevel=.01)
            k.tube([(w / 2 - .05, y + 1.05, z + .02), (w / 2 + .28, y + 1.15, z + .12), (w / 2 + .28, y + 1.4, z + .12)], .02, 'gun', seg=4); k.box((w / 2 + .28, y + 1.25, z + .12), (.18, .42, .05), 'black', bevel=.015)
    if k.mid: k.box((0, y - .12, z + .06), (w - .1, .34, .22), 'paint_dark', bevel=.04)
    if k.fine:
        k.box((0, y + .40, z + .03), (1.1, .42, .05), 'grille', bevel=0); k.hatch((.35, y + h, z - 1.1), .33, .06); k.box((0, y + h + .03, b + .3), (1.5, .06, .3), 'paint_dark', bevel=.02)
        with k.mirror(): hooks(k, .62, y - .15, z + .15); k.cyl((.5, y + h, z - .42), (.5, y + h + .09, z - .42), .045, mat='yellow', seg=8)

def fuel(k, z, w=2.45):
    if not k.mid: return
    with k.mirror():
        k.cyl((w / 2 - .32, .98, z - .5), (w / 2 - .32, .98, z + .5), .29, mat='paint_dark')
        if k.fine:
            for d in (-.3, .3): k.cyl((w / 2 - .32, .98, z + d - .02), (w / 2 - .32, .98, z + d + .02), .30, mat='steel', bevel=0)

def truck(k):
    chassis(k, [2.35, -1.55, -2.85], -3.75, 3.2); cab(k, 3.45); fuel(k, .25)
    if k.mid: k.cyl((-1.0, 1.3, 1.25), (-1.0, 3.05, 1.25), .08, mat='burnt', seg=8)
    k.box((0, 1.52, -1.35), (2.45, .16, 4.75), 'paint_dark', bevel=.03)
    with k.mirror():                                 # drop sides
        k.box((1.20, 1.85, -1.35), (.06, .52, 4.7), 'paint', bevel=.015)
        if k.fine:
            for i in range(6): k.box((1.24, 1.83, .95 - i * .92), (.05, .56, .07), 'paint_dark', bevel=.01)
    if k.mid: k.box((0, 1.85, -3.72), (2.42, .52, .06), 'paint', bevel=.015); k.box((0, 1.95, 1.0), (2.42, .75, .06), 'paint', bevel=.015)
    # the cover sags between its bows
    n = 5 if k.fine else 2 if k.mid else 1; rings = []
    arch = [(1.18, 2.05), (1.17, 2.75), (1.05, 3.08), (.75, 3.26), (0, 3.33), (-.75, 3.26), (-1.05, 3.08), (-1.17, 2.75), (-1.18, 2.05)] if k.mid else [(1.18, 2.05), (1.1, 3.0), (.7, 3.28), (-.7, 3.28), (-1.1, 3.0), (-1.18, 2.05)]
    for i in range(n * 2 + 1):
        z = 1.0 - i / (n * 2) * 4.7; q = .965 if i % 2 and k.mid else 1; rings.append([(x * (q if y > 2.1 else 1), 2.05 + (y - 2.05) * q, z) for x, y in arch[::-1]])
    k.loft(rings, 'canvas', smooth=60)
    if k.fine:
        for i in range(1, 10):
            with k.mirror(): k.tube([(1.185, 2.3, 1.0 - i * .47), (1.215, 1.95, 1.0 - i * .47)], .012, 'black', seg=4)
    if k.mid: k.quad((.7, 2.1, -3.715), (-.7, 2.1, -3.715), (-.62, 3.0, -3.715), (.62, 3.0, -3.715), 'black')
    k.box((0, 3.34, -.9), (1.1, .02, .7), 'accent', bevel=0)
    with k.mirror():
        if k.mid: k.box((1.238, 1.45, 2.7), (.012, .2, .5), 'accent', bevel=0)
        if k.fine: k.cyl((.95, 1.35, -3.76), (.95, 1.35, -3.80), .06, mat='lamp_red', seg=8, bevel=0)
    k.spot('smoke', (0, 2.2, 2.4)); k.spot('dust', (1, 0, -3.4)); k.spot('dust', (-1, 0, -3.4))

def rockets(k):
    chassis(k, [2.45, -1.75, -3.05], -3.95, 3.3); cab(k, 3.55, L=2.1); fuel(k, .2); k.box((0, 1.52, -.1), (2.3, .14, 1.9), 'paint_dark', bevel=.03)
    if k.mid: k.box((-.85, 1.95, .85), (.62, .75, .55), 'paint', bevel=.04); k.box((.55, 1.95, .85), (1.1, .75, .55), 'paint_dark', bevel=.04); k.box((.55, 1.98, 1.14), (.9, .5, .02), 'grille', bevel=0)
    k.box((0, 1.45, -2.4), (2.35, .2, 2.9), 'paint_dark', bevel=.03)
    with k.mirror():
        if k.mid: k.box((1.0, 1.05, -.75), (.42, .6, .75), 'paint_dark', bevel=.03); k.box((.95, .95, -3.95), (.24, .9, .2), 'paint_dark', bevel=.03); k.box((1.238, 1.45, 2.8), (.012, .2, .5), 'accent', bevel=0)
    with k.part('turret', 'turret', (0, 1.55, -2.5)):
        if k.mid: k.cyl((0, 1.5, -2.5), (0, 1.75, -2.5), .95, mat='paint_dark')
        with k.mirror(): k.hull([(.86, 1.7, -3.4), (.86, 1.7, -2.2), (.86, 2.35, -3.55), (.86, 2.35, -3.2), (1.02, 1.7, -3.4), (1.02, 1.7, -2.2), (1.02, 2.35, -3.55), (1.02, 2.35, -3.2)], 'paint', .03)
        with k.part('pod', 'barrel', (0, 2.2, -3.35), (1, 0, 0)), k.at((0, 2.2, -3.35), ((1, 0, 0), -24)):
            k.box((0, .42, 1.55), (1.72, .92, 4.05), 'paint', bevel=.03)                # a pod of six in its cage
            for z in ([-.35, .55, 1.5, 2.5, 3.45] if k.fine else [-.35, 3.45] if k.mid else []): k.box((0, .42, z), (1.84, 1.04, .12), 'paint_dark', bevel=.02)
            with k.mirror():
                if k.mid: k.box((.93, .0, 1.5), (.10, .16, 4.2), 'paint_dark', bevel=.02); k.box((.93, .84, 1.5), (.10, .14, 4.2), 'paint_dark', bevel=.02); k.box((.87, .42, 1.95), (.012, .3, .6), 'accent', bevel=0)
            k.box((0, .89, 1.02), (1.15, .012, .75), 'accent', bevel=0)
            for i in range(6):
                x, y = (i % 3 - 1) * .54, .22 + (i // 3) * .42; k.spot('muzzle', (x, y, 3.65))
                if k.mid: k.cyl((x, y, 3.53), (x, y, 3.60), .185, mat='round', seg=[14, 8, 6][k.lod], bevel=0)
                if k.fine: k.ring((x, y, 3.60), (0, 0, 1), .155, .02, 'black'); k.cyl((x, y, -.44), (x, y, -.49), .17, mat='black', seg=12, bevel=0)
        if k.fine:
            with k.mirror(): k.cyl((.6, 1.75, -2.2), (.6, 2.55, -1.6), .07, mat='steel', seg=8)
    k.spot('smoke', (0, 2.2, 2.4)); k.spot('fire', (0, 2.6, -2.4)); k.spot('dust', (1, 0, -3.6)); k.spot('dust', (-1, 0, -3.6))

def eight(k):
    chassis(k, [3.9, 2.35, -1.75, -3.25], -4.6, 4.7, w=2.7, r=.66, tyre=.46); cab(k, 5.0, L=1.95, w=2.65, h=1.7); k.box((0, 1.5, -.9), (2.6, .2, 7.0), 'paint_dark', bevel=.03)
    if k.mid:
        with k.mirror(): k.box((1.338, 1.45, 4.25), (.012, .2, .5), 'accent', bevel=0)
    k.spot('dust', (1, 0, -4)); k.spot('dust', (-1, 0, -4)); k.spot('smoke', (0, 2.2, 3))
def jacks(k, zs):
    with k.mirror():
        for z in zs:
            k.box((1.15, 1.25, z), (.35, .3, .3), 'paint_dark', bevel=.03)
            if k.mid: k.cyl((1.42, .12, z), (1.42, 1.35, z), .09, mat='steel', seg=8); k.cyl((1.42, .0, z), (1.42, .1, z), .3, mat='paint_dark', seg=10); k.box((1.3, 1.3, z), (.3, .22, .22), 'paint_dark', bevel=.02)

def sam(k):
    eight(k); k.box((0, 2.05, 2.15), (2.45, .95, 1.15), 'paint', bevel=.05); jacks(k, (-4.35, .15))
    if k.mid: k.box((0, 2.08, 2.745), (1.7, .6, .02), 'grille', bevel=0); k.cyl((-1.0, 2.4, 1.35), (-1.0, 3.0, 1.35), .08, mat='burnt', seg=8)
    if k.fine: fuel(k, .9, 2.7); tarp(k, (0, 2.66, 2.15), (1.8, .24, .6), 'canvas')
    with k.part('turret', 'turret', (0, 1.6, -2.6)):
        if k.mid: k.cyl((0, 1.55, -2.6), (0, 1.85, -2.6), 1.02, mat='paint_dark')
        with k.mirror(): k.hull([(.62, 1.8, -3.7), (.62, 1.8, -2.0), (.62, 2.45, -3.85), (.62, 2.45, -3.45), (.80, 1.8, -3.7), (.80, 1.8, -2.0), (.80, 2.45, -3.85), (.80, 2.45, -3.45)], 'paint', .03)
        with k.part('tubes', 'barrel', (0, 2.3, -3.6), (1, 0, 0)), k.at((0, 2.3, -3.6), ((1, 0, 0), -52)):         # four launch canisters, raised
            for i in range(4):
                x, y = (i % 2 - .5) * 1.16, .18 + (i // 2) * 1.06; k.box((x, y, 2.35), (1.02, .92, 5.6), 'paint', bevel=.05)
                if k.mid: k.box((x, y, 5.17), (.88, .78, .05), 'round', bevel=.03 if k.fine else 0); k.box((x, y, -.47), (.8, .7, .04), 'black', bevel=0)
                if k.fine:
                    for z in (.1, 1.5, 2.9, 4.3, 4.95): k.box((x, y, z), (1.08, .98, .10), 'paint_dark', bevel=.02)
                    k.strip((x - .38, y, 5.197), (x + .38, y, 5.197), .02, 'paint_dark', n=(0, 0, 1)); k.strip((x, y - .33, 5.197), (x, y + .33, 5.197), .02, 'paint_dark', n=(0, 0, 1))
                k.spot('muzzle', (x, y, 5.3))
            with k.mirror(): k.box((1.105, .72, 3.6), (.012, .5, .9), 'accent', bevel=0)
            if k.mid: k.box((0, -.36, 1.6), (.9, .2, 4.2), 'paint_dark', bevel=.03)
        if k.mid: k.cyl((0, 1.8, -2.1), (0, 3.7, -2.7), .1, mat='steel', seg=8)
    k.spot('fire', (0, 2.4, -2.6))

def radarcar(k):
    eight(k); k.box((0, 2.35, 1.55), (2.55, 1.55, 2.3), 'paint', bevel=.05); jacks(k, (-4.35, .1))
    if k.fine:
        with k.mirror(): k.box((1.285, 2.3, 1.7), (.03, 1.2, .72), 'paint_dark', bevel=.012); k.box((1.29, 2.75, .8), (.02, .45, .6), 'grille', bevel=0)
    if k.mid: k.box((0, 1.95, -.75), (2.2, .75, 1.3), 'paint_dark', bevel=.05); k.box((0, 2.0, -1.41), (1.8, .5, .02), 'grille', bevel=0)
    k.box((0, 3.135, 1.4), (1.2, .012, .7), 'accent', bevel=0); k.cyl((0, 1.6, -3.0), (0, 2.1, -3.0), .85, mat='paint_dark')
    with k.part('dish', 'dish', (0, 2.1, -3.0), (0, 1, 0), rate=.16):
        k.box((0, 2.4, -3.0), (1.2, .6, 1.2), 'paint', bevel=.05)
        if k.mid: k.truss((0, 2.6, -3.1), (0, 4.0, -3.1), .7, .05, 'paint_dark')
        else: k.box((0, 3.3, -3.1), (.5, 1.4, .5), 'paint_dark')
        with k.at((0, 4.9, -2.75), ((1, 0, 0), -12)):
            k.box((0, .35, 0), (3.1, 2.9, .32), 'paint', bevel=.05); k.box((0, .35, .17), (2.9, 2.7, .02), 'radome', bevel=0)
            if k.fine:
                for i in range(1, 6): k.strip((-1.45 + i * 2.9 / 6, -.98, .182), (-1.45 + i * 2.9 / 6, 1.68, .182), .025, 'paint_dark', n=(0, 0, 1)); k.strip((-1.43, -1.0 + i * 2.7 / 6, .182), (1.43, -1.0 + i * 2.7 / 6, .182), .025, 'paint_dark', n=(0, 0, 1))
                for i in range(-2, 3): k.box((i * .62, .35, -.2), (.08, 2.7, .12), 'paint_dark', bevel=.015)
                k.box((0, .35, -.24), (2.6, .5, .3), 'paint_dark', bevel=.03)
            if k.mid: k.box((0, 1.98, 0), (2.4, .3, .22), 'paint', bevel=.03); k.box((0, 1.98, .115), (2.2, .2, .01), 'accent', bevel=0)
    k.antenna((1.0, 3.1, .7), 2.4, .018); k.spot('fire', (0, 2.8, -2))

ALL = dict(tank=tank, mech=mech, artillery=artillery, truck=truck, rockets=rockets, sam=sam, radarcar=radarcar)
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: build(n, ALL[n], factor=M, limits=(9000, 1700, 360))

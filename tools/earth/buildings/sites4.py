# Missiles, defence, research, and the two that are no building: works going on, and what is left.
from sites3 import *
from sites import site, ALL, circle, rect, hall, ring, oval

@site('silo', 200, .7, seed=71)
def silo(s):
    s.ground(141, 'grass', 22, seed=181, square=.4, rough=.1, lod=2); s.blob(100, 80, 'soil', at=(0, 0, -10), seed=2, power=.62); s.blob(40, 30, 'gravel', at=(70, 0, 74), seed=5, power=.9)
    road(s, [(0, 142), (0, 100), (0, 40), (0, -40), (0, -74)], 9, k=2, shoulder=None, marks=False); [road(s, [(-88, z), (-30, z), (0, z), (30, z), (88, z)], 7, k=2, y=.52, shoulder=None, marks=False) for z in (-54, -4)]
    # Six silos: collar, blast door on rails, exhaust grilles, vents
    for i in range(6):
        x, z = (i % 3 - 1) * 62, (-76, 18)[i // 3]; near = 1 if i < 3 else -1
        if i % 3 == 1: x += 24
        s.pad(34, 30, 'slab', .55, 3, 3, soft=4, at=(x, 0, z), lod=1); s.lathe([(10.4, .3), (9.8, 1.5), (6.4, 1.5), (6.2, .5)], 'concrete', 20, at=(x, 0, z), lod=1); s.lathe([(6.3, .55), (0, .5)], 'black', 16, at=(x, 0, z), lod=1); s.put(ring, 9.9, 10.9, 'hazard', at=(x, .72, z), lod=0)
        with s.moving(f'door{i + 1}', (x, 0, z), (0, 1, 0), 'still'):
            s.lathe([(7.2, 1.55), (7.2, 2.6), (6.4, 3.3), (0, 3.5)], 'unit', 8, at=(x, 0, z), a0=.39, sharp=True, lod=1); s.box(5, .5, 1.1, 'yellow', at=(x, 3.3, z), lod=0); [s.box(1.2, .8, 13, 'galv', at=(x + e * 4, 3.1, z), ch=.15, lod=0) for e in (-1, 1)]
            s.spot('launch', x, 2, z)
        for e in (-1, 1): s.box(.7, .5, 26, 'bare', at=(x + e * 7.6, .5, z - near * 4), lod=0); s.box(5, 1.2, 4, 'concrete', at=(x + e * 12.6, .4, z + 7), lod=0); s.box(4.4, .3, 3.4, 'grille', at=(x + e * 12.6, 1.5, z + 7), lod=0)
        s.box(4.6, 3, 5.6, 'concrete', at=(x + 12.6, .4, z - 8), top='bitumen', ch=.2, lod=0); s.box(.16, 5, .16, 'white', at=(x - 13, .4, z - 11), lod=0); s.lathe([(.7, .4), (.7, 1.9), (1.1, 2), (0, 2.5)], 'galv', 7, at=(x - 13, 0, z - 4), lod=0)
    # A launcher lorry with its missile half raised, and one on the road
    s.pad(40, 34, 'slab', .55, 3, 3, soft=3, at=(-74, 0, 76), lod=1); erector(s, -76, 78, .5, .95); erector(s, 0, 62, pi, 0); s.put(ring, 12, 12.8, 'yellow', at=(-76, .75, 78), lod=0)
    # Launch pad with gantry and flame trench for the big ones
    with s.at(78, 0, 66):
        s.prism([(-17, 0), (-13, 4.5), (13, 4.5), (17, 0)], 26, 'concrete', 'concrete', lod=1); s.box(8, .3, 27, 'concrete_dark', at=(0, 4.4, 0), lod=0); s.lathe([(4.4, 4.5), (4, 6)], 'unit', 12, lod=0)
        s.lathe([(1.7, 6), (1.7, 25), (1.5, 25.4), (1.3, 28.5), (0, 33)], ['white', 'dark', 'white', 'white'], 12, lod=1); s.lattice((-6.5, 4.5, 0), (-6.5, 38, 0), 4, 4, 9, 'red', .4, .22, lod=1); [s.box(5, .4, 2.4, 'grille', at=(-3.6, 11 + k * 7, 0), bottom=True, lod=0) for k in range(3)]; s.spot('lamps', -6.5, 39, 0)
        for a, b in ((-14, 11), (13, -11)): mast(s, a, b, 26)
    # Command bunker under earth, stores, radar, power
    igloo(s, -40, -112, 0, 26, 20, 7); igloo(s, 0, -112, 0, 26, 20, 7); igloo(s, 40, -112, 0, 26, 20, 7); s.box(18, 5, 12, 'concrete', at=(-104, 0, -36), top='bitumen', ch=.3); s.box(8, 3, 7, 'concrete', at=(-104, 5, -36), top='bitumen', ch=.2, lod=0)
    dish(s, -104, 8, -36, 3.4, .5, .8); dish(s, -110, 0, -12, 5.4, .3, .7); s.lathe([(3, 0), (3, 4)] + dome(4.2, 4.2, 6, 5), ['concrete'] + ['radome'] * 6, 14, at=(-108, 0, 12), lod=1); house(s, 104, -30, 14, 24, 7, 0, 'flats', units=2); yard(s, 106, 12, 28, 26, 0, 1); [bullet(s, 104, -62 + i * 5, 1.5, 9, pi / 2, 'white') for i in range(2)]
    # Two fences, gate, towers
    F = rect(238, 246, 0, -4); G = rect(226, 234, 0, -4); fence(s, F, 3, 15); fence(s, G, 3, 15); [tower(s, x, z, 9, 0, 1.2) for x, z in ((-108, 108), (108, 108), (-108, -118), (108, -118))]
    s.box(7, 3.4, 9, 'concrete', at=(10, 0, 104), top='white', ch=.2, lod=1); s.bar((-6, 1.2, 108), (6, 1.2, 108), .3, 'hazard', lod=0); s.spot('door', 0, 0, 122); lorry(s, 16, 90, .1, 1.2); lorry(s, 24, 90, -.1, 1.2, 'camo', 'box'); pole(s, -10, 100)
    trees(s, [(-120 + (i * 31) % 240, 126 + (i * 7) % 9) for i in range(8) if abs(-120 + (i * 31) % 240) > 14], 3.4)
    for x, z in ((-36, 50), (36, 50), (-94, -58), (94, -86)): mast(s, x, z, 18)
def missile(g, r, l, q=0, m='green', nose='white'): geo.lathe(g, [(r * .7, 0), (r, l * .03), (r, l * .72), (r * .96, l * .74), (r * .6, l * .9), (0, l)], [m, m, 'dark', nose, nose], 10, q=q)
def erector(s, x, z, ry, up, k=1.25):     # an eight-axle carrier; the missile stands `up` radians from lying
    with s.at(x, .3, z, ry, k):
        s.box(3.2, 1, 17, 'camo2', at=(0, 1.3, 0), ch=.15, lod=1); [s.box(1.3, 2, 3, 'camo', at=(e * .98, 2.2, 7.6), ch=.25, lod=0) for e in (-1, 1)]; [s.box(1.1, .8, .1, 'glass', at=(e * .98, 3.1, 9.12), lod=0) for e in (-1, 1)]; wheels(s, (-1.4, 1.4), [6.6, 4.4, 2.2, .2, -2, -4.2, -6.2], .8, .7)
        with s.at(0, 3.1, -7.4, 0, 1, pi / 2 - up): s.put(missile, .95, 16, lod=1); s.box(1.1, 13, .5, 'camo', at=(0, 1, -1.05 if up else -1.05), lod=0); [s.box(2.3, .4, 1.9, 'camo2', at=(0, 3 + i * 4.4, -.2), lod=0) for i in range(3)]
        if up: s.bar((0, 2, -1), (0, 3.1 + sin(up) * 6, -7.4 + cos(up) * 6), .5, 'bare', lod=0)
        for e in (-1, 1):
            for b in (-7.8, 4): s.box(.9, .3, .9, 'dark', at=(e * 2.2, 0, b), lod=0) if up else None

@site('battery', 62, .5, seed=73)
def battery(s):
    s.ground(31.5, 'soil', 20, seed=191, square=.15, rough=.16, lod=2, fade=.4); s.blob(13, 9, 'grass', at=(-14, 0, 15), seed=2, power=.8); s.blob(9, 13, 'grass', at=(20, 0, -8), seed=3, power=.7); s.blob(14, 12, 'gravel', at=(0, 0, 0), seed=4, power=.9)
    road(s, [(3, 32), (4, 22), (2, 13), (0, 6)], 4, 'gravel', 3, marks=False, shoulder=None); L = [(-18, -9), (0, -20), (18, -8), (15, 13), (-17, 11)]
    for i, (x, z) in enumerate(L):
        a = math.atan2(x, z); road(s, [(x * .25, z * .25), (x * .6, z * .6 + 1), (x, z)], 3.6, 'gravel', 3, marks=False, shoulder=None, y=.42); s.pad(8.6, 8.6, 'gravel', .5, 2, 2, soft=1.4, at=(x, 0, z), ry=a, lod=1)
        berm(s, arcpts(x, z, 6.3, pi / 2 - a - 2.1, pi / 2 - a + 2.1, 11), 3.4, 1.9, 'soil', lod=1) if False else s.put(berm, arcpts(x, z, 6.3, pi / 2 - a - 2.1, pi / 2 - a + 2.1, 11), 3.4, 1.9, lod=1); s.put(sandbags, arcpts(x, z, 4.75, pi / 2 - a - 1.7, pi / 2 - a + 1.7, 7), .8, .55, 2, 1.15, lod=0)
        launcher(s, i, x, z)
    # The big radar in the middle, command cabin, generator, aerials
    s.box(3, .9, 8.4, 'camo2', at=(0, .8, 0), ch=.12, lod=1); wheels(s, (-1.15, 1.15), (3, 1.8, -2, -3.2), .55, .5); s.box(2.7, 1.5, 2.4, 'camo', at=(0, 1.7, 2.6), ch=.15, lod=1); s.lathe([(.9, 1.7), (.7, 3)], 'unit', 10, at=(0, 0, -1.4), lod=1); [s.bar((e * 1.4, 1.1, b), (e * 2.9, .25, b * 1.1), .25, 'camo2', lod=0) for e in (-1, 1) for b in (-3.6, 3.4)]
    with s.moving('dish', (0, 3, -1.4), (0, 1, 0), 'dish', rate=.18):
        with s.at(0, 3, -1.4): s.box(1.8, .7, 1.6, 'camo', ch=.12, lod=1); s.box(4.4, 3.6, .5, 'camo', at=(0, .7, .3), rx=-.22, ch=.12, lod=1); s.box(4.0, 3.2, .1, 'cells_dark' if False else 'grille', at=(0, .92, .58), rx=-.22, bottom=True, lod=1); s.box(3, .5, .4, 'white', at=(0, 4.3, -.55), lod=0); s.box(1.4, 1.6, .9, 'camo2', at=(0, .8, -.6), lod=0)
    lorry(s, 7.5, 1.5, .5, .95, 'camo', 'box'); lorry(s, 8.8, 23, .15, .95); lorry(s, -6.6, 5, 2.4, .95, 'camo', 'box'); s.box(2.2, 1.8, 3.6, 'camo', at=(-6, .2, -4), ry=.4, ch=.15, lod=0); s.box(1.4, .5, 1.6, 'grille', at=(-6, 2, -4), ry=.4, lod=0)
    s.lattice((-7.6, 0, .2), (-7.6, 10, .2), .7, .35, 7, 'galv', .09, .05, 3, lod=0); s.lathe([(.05, 10), (.03, 13)], 'dark', 4, at=(-7.6, 0, .2), lod=0); s.spot('lamps', -7.6, 10.5, .2); s.spot('smoke', -6, 2.6, -4)
    s.put(net, 9.5, 8, 3.2, at=(8, .1, -13 + 13.5 - 2), ry=.5, lod=0) if False else None; s.put(net, 9, 7.4, 3, at=(-7.4, .1, 21), ry=.2, lod=0)
    for i in range(9): s.box(.8, .5, 1.6, 'wood', at=(-8.6 + (i % 3) * 1.1, .1 + (i // 6) * .5, 20 + (i // 3 % 2) * 2), lod=0)
    for x, z in ((-23, 3), (9, -14)): tent(s, x, z, 3.6, 5, 2.4, .4)
    s.tube([(-5.6, .3, -2.4), (-3, .25, -1.2), (-.8, .4, -2.6)], .08, 'rubber', 4, lod=0); s.tube([(7, .25, 0), (4, .2, -1), (1.2, .3, -2)], .08, 'rubber', 4, lod=0); s.put(wire, circle(29, 22, .3, 6.0), lod=0); trees(s, [(-26, 14), (-27, -6), (26, 6), (24, 17), (-10, -27), (13, -27)], 2.2)
def launcher(s, i, x, z):     # a lorry with four canisters; turret and barrel follow the target
    ry = math.atan2(x, z)
    with s.at(x, .25, z, ry):
        s.box(2.5, .7, 8, 'camo2', at=(0, .75, 0), ch=.1, lod=1); s.box(2.6, 1.8, 2, 'camo', at=(0, 1.2, 3.2), ch=.22, lod=1); s.box(2.3, .7, .1, 'glass', at=(0, 2.1, 4.22), lod=0); wheels(s, (-1.05, 1.05), (3, 1, -1.8, -3), .55, .5); [s.bar((e * 1.2, .9, b), (e * 2.4, .15, b), .22, 'camo2', lod=0) for e in (-1, 1) for b in (-3.4, 1.8)]; [s.box(.7, .12, .7, 'dark', at=(e * 2.4, 0, b), lod=0) for e in (-1, 1) for b in (-3.4, 1.8)]
    with s.at(x, .25, z):
        c, d = cos(ry), sin(ry); px, pz = -1.8 * d, -1.8 * c
        with s.moving(f'turret{i + 1}', (px, 1.5, pz), (0, 1, 0), 'turret'):
            s.lathe([(1.15, 1.45), (1.1, 1.8), (0, 1.8)], 'camo2', 12, at=(px, 0, pz), lod=1); [s.prism([(-.9, 0), (.5, 0), (-.3, 1.5), (-.9, 1.5)], .2, 'camo', at=(px + e * .8, 1.7, pz - .6), ry=-pi / 2, lod=0) for e in (-1, 1)]
            with s.moving(f'barrel{i + 1}', (px, 2.9, pz - 1.1), (1, 0, 0), 'barrel'):
                with s.at(px, 2.9, pz - 1.1, 0, 1, -.62):      # the canisters stand up at rest, looking over the bank
                    for a in (-.62, .62):
                        for b in (0, 1.2): s.box(1.12, 1.08, 5.6, 'camo', at=(a, b - .1, 2.2), ch=.1, lod=1); s.box(.94, .9, .06, 'unit', at=(a, b, 5.03), bottom=True, lod=0); [s.box(1.18, 1.14, .16, 'camo2', at=(a, b - .13, zz), lod=0) for zz in (.4, 2.6, 4.4)]
                    s.spot('muzzle', 0, 1, 5.4)
def net(g, w, d, h, q=0):      # a camouflage net held up by poles
    n = 5 if q == 0 else 2; Y = lambda i, j: h * (.12 if i in (0, n) or j in (0, n) else .82 + .3 * noise(i * 1.7, j * 1.3, 7)); id = [[g.v((-w / 2 + w * i / n * (1 + .02 * j), Y(i, j), -d / 2 + d * j / n), unit(((i - n / 2) * .4, 1.4, (j - n / 2) * .4)), 'net') for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n): g.q(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1])
def wire(g, pts, q=0, r=.45):      # coils of barbed wire on pickets
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = unit((b[0] - a[0], 0, b[1] - a[1])); o = V(-d[2], 0, d[0]) * r
        for e in (-1, 1): g.face([(a[0] - o[0] * e, .1, a[1] - o[2] * e), (b[0] - o[0] * e, .1, b[1] - o[2] * e), (b[0], .1 + r * 2, b[1]), (a[0], .1 + r * 2, a[1])], 'fence', unit((-o[0] * e, .4, -o[2] * e)))
        if q == 0: geo.box(g, .07, r * 3, .07, 'rust', x=a[0], z=a[1])

@site('bunker', 70, .5, seed=79)
def bunker(s):
    s.ground(35.5, 'soil', 20, seed=201, square=.1, rough=.18, lod=2, fade=.42); s.blob(18, 10, 'grass', at=(-12, 0, -20), seed=2, power=.9); s.blob(12, 11, 'grass', at=(20, 0, -10), seed=3, power=.8); s.blob(20, 5, 'mud', at=(2, 0, 25), seed=4, power=.7)
    # The big casemate: sloped concrete under earth, a gun turret on top
    with s.at(0, 0, -4):
        s.lathe([(12.4, 0), (10.2, 1.6), (8.2, 2.9), (7.4, 3.2)], 'grass', 18, squash=1, lod=1); s.lathe([(7.6, 0), (7.6, 3.6), (6.7, 4.5), (0, 4.9)], ['concrete_dark', 'concrete', 'concrete_dark'], 10, sharp=True, lod=2); s.box(9, 1.0, 1, 'black', at=(0, 2.4, 6.6), bottom=True, lod=0); s.box(10.4, .7, 2.6, 'concrete', at=(0, 3.4, 6.4), ch=.2, bottom=True, lod=1); [s.box(1.2, 3, 3, 'concrete', at=(e * 5, 0, 7), ch=.2, lod=1) for e in (-1, 1)]
        with s.moving('turret', (0, 4.7, 0), (0, 1, 0), 'turret'):
            s.lathe([(3.5, 4.6), (3.5, 5.5), (3.1, 6.7), (2.2, 7.3), (0, 7.5)], 'camo', 14, lod=1); s.box(1.1, .5, 1.2, 'camo2', at=(-1.2, 7.1, -.7), ch=.1, lod=0); s.lathe([(.6, 7.2), (.6, 7.7), (0, 7.8)], 'camo2', 9, at=(1.1, 0, -.6), lod=0); s.box(3.2, 1.3, 1.1, 'camo2', at=(0, 5.2, 2.7), ch=.15, lod=0)
            with s.moving('barrel', (0, 5.9, 2.4), (1, 0, 0), 'barrel'): [s.lathe([(.32, 2.6), (.3, 5.2), (.22, 5.4), (.19, 10.6), (.3, 10.7), (.3, 11.4), (.16, 11.5)], 'gun', 8, at=(e * .75, 5.9, 0), rx=pi / 2, lod=1) for e in (-1, 1)]; s.spot('muzzle', 0, 5.9, 11.8)
    # Three pillboxes with their slits to the front
    for x, z, a in ((-21, 11, -.45), (21, 11, .45), (0, 21, 0)): pill(s, x, z, a)
    # Zigzag trench joining them, dugouts behind
    T = [(-30, 1), (-26, 6), (-21, 5), (-17, 10), (-12, 8.5), (-8, 13.4), (-3, 12), (2, 14.6), (7, 12.2), (11, 14), (15, 9), (20, 5.4), (25, 6.6), (30, 1)]; s.put(trench, T, lod=1); s.put(trench, [(-3, 12), (-5, 8), (-10, 4), (-13, -3), (-11, -10)], lod=1); s.put(trench, [(12, 13), (12, 7), (14, 1), (12.4, -7)], lod=1)
    for x, z in ((-14, -13), (12.6, -11)): s.gable(4.6, 1.2, 6, 1.0, 'wood', 'soil', over=.3, at=(x, 0, z), lod=0); s.box(1.6, 1.6, .1, 'black', at=(x, 0, z + 3.1), lod=0)
    # Sandbag gun pits, wire, teeth against tanks
    for x, z, a in ((-27, -6, -.7), (27, -6, .7), (-10, 22, -.2), (11, 22.5, .2)): s.put(sandbags, arcpts(x, z, 2.5, pi / 2 - a - 2.2, pi / 2 - a + 2.2, 7), 1.05, .7, 3, 1.1, lod=0); fieldgun(s, x, z, a)
    s.put(wire, arcpts(0, -2, 32.5, .35, pi - .35, 16), .7 if False else 0, lod=1) if False else s.put(wire, arcpts(0, -2, 32.5, .3, pi - .3, 16), r=.7, lod=0); s.put(wire, arcpts(0, -2, 30.4, .35, pi - .35, 16), r=.7, lod=0)
    for r, n, o in ((28.0, 20, 0), (26.4, 19, .5)):
        for i in range(n): a = .5 + (pi - 1) * (i + o) / n; s.lathe([(.85, 0), (.3, 1.35), (0, 1.4)], 'concrete', 4, at=(cos(a) * r, .05, -2 + sin(a) * r), ry=a, a0=pi / 4, sharp=True, lod=0) if abs(cos(a) * r) > 4 else None
    for i in range(6): a = .55 + i * .4; hedgehog(s, cos(a) * 34.6, -2 + sin(a) * 34.4, i)
    # Behind: track, lorry, command net, crates, aerial, shell holes
    road(s, [(4, -36), (5, -26), (-2, -19), (-12, -18), (-24, -17)], 3.6, 'mud', 3, marks=False, shoulder=None); lorry(s, -20, -18, pi / 2, .95); lorry(s, 5, -27, .1, .95); s.put(net, 9, 7, 3.2, at=(18, .1, -19), ry=.3, lod=0); tent(s, -4, -26, 3.6, 5.4, 2.4, .3); tent(s, -9, -27.4, 3.6, 5.4, 2.4, .3)
    for i in range(10): s.box(.7, .5, 1.5, 'wood', at=(15.4 + (i % 4) * 1.2, .1 + (i // 8) * .5, -20 + (i // 4 % 2) * 2.1), ry=.3, lod=0)
    s.lathe([(.09, 0), (.04, 9)], 'dark', 4, at=(-7, 3, -8), lod=0); s.spot('lamps', 0, 3.2, -11); pole(s, 5.4, -14)
    for x, z, r in ((-13, 28, 1.9), (14, 28.5, 1.6), (4, 27.5, 1.2), (-31, 14, 1.8), (31, 13, 1.5)): crater(s, x, z, r)
    trees(s, [(-24, -26), (-30, -13), (28, -18), (22, -27), (31, -8)], 2.4)
def pill(s, x, z, a):
    with s.at(x, 0, z, a):
        s.put(berm, [(-5.2, 2), (-5.4, -2.6), (-2, -4.6), (2.4, -4.6), (5.4, -2.4), (5.2, 2)], 3.4, 1.8, 'soil', lod=0); s.slab([(-3.6, -3), (3.6, -3), (3.9, 1.6), (2.2, 3.6), (-2.2, 3.6), (-3.9, 1.6)], 0, 2.0, 'concrete', lod=1); s.box(5.6, .55, .5, 'black', at=(0, 1.3, 3.25), bottom=True, lod=0); s.slab([(-4.3, -3.5), (4.3, -3.5), (4.6, 1.9), (2.7, 4.4), (-2.7, 4.4), (-4.6, 1.9)], 2.0, 2.75, 'concrete_dark', lod=1); s.heap(3.3, .7, 'soil', at=(0, 2.7, -.6), seed=int(x + 50), n=11, long=1.6, skirt='', lod=1); s.put(net, 5.6, 4, .75, at=(.5, 2.8, -1.2), lod=0); s.lathe([(.6, 2.7), (.6, 3.1), (.3, 3.4), (0, 3.45)], 'camo2', 8, at=(-1.4, 0, -.6), lod=0); s.bar((0, 1.6, 3), (0, 1.65, 6), .16, 'gun', sides=5, lod=0)
def fieldgun(s, x, z, a):
    with s.at(x, .1, z, a): s.box(1.9, 1.2, .12, 'camo', at=(0, .5, .5), rx=-.2, lod=0); s.bar((0, 1.0, -.6), (0, 1.35, 4), .18, 'gun', sides=6, lod=0); [s.bar((e * .2, .6, 0), (e * 1.1, .15, -2.8), .16, 'camo2', lod=0) for e in (-1, 1)]; wheels(s, (-.95, .95), (.1,), .55, .25)
def hedgehog(s, x, z, i): [s.bar((x - a, .05, z - b), (x + a, 1.6, z + b), .2, 'rust', lod=0) for a, b in ((.8, .1 + i * .05), (-.5, .7), (-.3, -.8))]
def crater(s, x, z, r): s.lathe([(r * 1.7, .08), (r * 1.05, .42), (r * .7, .2), (r * .3, .06), (0, .05)], ['soil', 'mud', 'mud', 'mud'], 11, at=(x, 0, z), lod=0)
def trench(g, pts, q=0):      # dug earth on both sides, dark floor with boards; drawn above the plate, since plates have no holes
    P = [V(*p) for p in pts]; prof = [(-2.4, .12, 'soil', 0), (-1.5, .55, 'soil', 1), (-.75, .7, 'sandbag', 1), (-.6, .2, 'gap', 1), (.6, .2, 'gap', 1), (.75, .7, 'sandbag', 1), (1.5, .55, 'soil', 1), (2.4, .12, 'soil', 0)] if q == 0 else [(-1.6, .4, 'soil', 1), (-.7, .55, 'soil', 1), (.7, .55, 'soil', 1), (1.6, .4, 'soil', 1)]
    ms = ['soil', 'soil', 'gap', 'gap', 'gap', 'soil', 'soil'] if q == 0 else ['soil', 'black', 'soil']; ns = [(-.3, 1), (-.5, 1), (1, .2), (0, 1), (-1, .2), (.5, 1), (.3, 1)] if q == 0 else [(-.3, 1), (0, 1), (.3, 1)]
    if q == 0:       # duckboards on the bottom
        for a, b in zip(P, P[1:]):
            L = np_len(b - a); k = max(1, int(L / 1.1)); ry = math.atan2(*(b - a))
            for i in range(k): c = a + (b - a) * (i + .5) / k; M = geo.Mesh(); geo.box(M, .9, .06, .7, 'wood'); add_mesh(g, M, c[0], .24, c[1], ry)
    O = []
    for i in range(len(P)): d = unit(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); O.append(V(-d[1], d[0]))
    for j, (A, B) in enumerate(zip(prof, prof[1:])):
        soil = ms[j] == 'soil'; row = [[g.v((p[0] + o[0] * a[0], a[1], p[1] + o[1] * a[0]), unit((o[0] * ns[j][0], ns[j][1], o[1] * ns[j][0])), ms[j], a[3] if soil or ms[j] == 'mud' else None) for a in (A, B)] for p, o in zip(P, O)]
        for a, b in zip(row, row[1:]): g.q(a[0], a[1], b[1], b[0])

@site('radar', 110, .45, seed=83)
def radar(s):
    s.ground(50, 'grass', 20, seed=211, square=.25, rough=.12, lod=2, fade=.4); s.blob(34, 26, 'gravel', at=(-2, 0, -4), seed=2, power=.9); s.blob(15, 12, 'soil', at=(24, 0, 20), seed=4, power=.6)
    road(s, [(4, 51), (3, 34), (1, 20), (0, 8)], 5, k=3, shoulder=None, marks=False); s.pad(26, 18, 'slab', .5, 3, 2, soft=2, at=(2, 0, 9), lod=1)
    # Radome on its tower
    with s.at(-19, 0, -13):
        s.box(13, 5, 13, 'concrete', top='bitumen', ch=.25, lod=1); s.lathe([(4, 5), (3.7, 13), (6, 14.6), (6, 15.6), (5.2, 15.6)], ['concrete', 'concrete', 'white', 'white'], 16, lod=1); s.lathe([(4.8, 15.6)] + dome(8.6, 8.6, 21.4, 7)[0:] if False else [(5.6, 15.6), (7.6, 17.4), (8.6, 21), (8.3, 24), (6.9, 27), (4.2, 29.3), (0, 30.2)], 'radome', 22, lod=2); s.put(deck, 6, 8, 15.2, 0, 2 * pi, lod=0, n=16); s.box(.9, 2, .9, 'unit', at=(3, 5, 4), lod=0); s.box(1.6, 2.4, .15, 'dark', at=(0, 0, 6.6), lod=0); s.lathe([(.05, 30), (.03, 33)], 'dark', 4, lod=0); s.box(.4, .5, .4, 'redlamp', at=(0, 30, 0), lod=0); s.spot('lamps', 0, 31, 0)
    # The big turning aerial on a steel tower
    with s.at(14, 0, -15):
        [s.box(1.4, .8, 1.4, 'concrete', at=(a * 3.6, 0, b * 3.6), lod=0) for a in (-1, 1) for b in (-1, 1)]; s.lattice((0, .4, 0), (0, 13, 0), 7.6, 4.6, 4, 'galv', .42, .24, lod=1); s.box(7.4, .5, 7.4, 'grille', at=(0, 13, 0), bottom=True, lod=1); s.put(fence, rect(7.2, 7.2), 1.2, 3) if False else [s.box(7.4 if a else .12, .12, .12 if a else 7.4, 'yellow', at=(0 if a else e * 3.7, 14.6, e * 3.7 if a else 0), lod=0) for a in (0, 1) for e in (-1, 1)]; s.bar((5, 0, -3), (3.4, 13, -3), .6, 'galv', .15, lod=0)
        with s.moving('dish', (0, 14.6, 0), (0, 1, 0), 'dish', rate=.14): s.lathe([(1.4, 13.5), (1.2, 15.4)], 'unit', 10, lod=1); s.put(screen, 21, 8, at=(0, 15.4, 0), lod=2)
        s.spot('lamps', 0, 25, 0)
    # A flat-faced array to the front, small dishes, operations building, generator, tanks
    with s.at(-22, 0, 14, -.3): s.prism([(-5, 0), (5, 0), (2.2, 10), (-3.6, 10)], 13, 'concrete', ry=-pi / 2, lod=1); s.lathe([(4.2, 0), (4.2, .3), (0, .35)], 'radome', 16, at=(0, 5.2, 3.7), rx=pi / 2 - .27, lod=1); [s.box(.1, .06, 8 - abs(k) * 1.1, 'gap', at=(0, 5.2, 3.7), rx=pi / 2 - .27, lod=0) if False else None for k in range(1)]; s.lathe([(4.7, -.1), (4.7, .25), (4.2, .3)], 'white', 16, at=(0, 5.2, 3.7), rx=pi / 2 - .27, lod=0); acs(s, 6, 4, 10, 2)
    house(s, 6, 0, 18, 9, 5.4, 0, 'office', units=3); dish(s, 20, 0, 1, 2.6, .5, .8); dish(s, 26.5, 0, 6, 3.4, -.3, .7); s.box(5, 3, 3, 'green', at=(28, .2, -8), ch=.15, lod=0); s.lathe([(.25, 3), (.22, 4.6)], 'dark', 6, at=(29.6, 0, -8), lod=0); s.spot('smoke', 29.6, 5, -8); [bullet(s, 30, -14 - i * 3, 1, 5, pi / 2, 'white') for i in range(2)]; transformer(s, 22, -5, 0, .8)
    s.lattice((-2, 0, -30), (-2, 34, -30), 2.6, .8, 11, 'red', .16, .09, 3, lod=1); s.box(.5, .6, .5, 'redlamp', at=(-2, 34, -30), lod=0); s.spot('lamps', -2, 35, -30); [s.bar((-2, 30, -30), (-2 + cos(a) * 11, .2, -30 + sin(a) * 11), .07, 'dark', sides=3, lod=0) for a in (.4, 2.5, 4.6)]
    car(s, -4, 12, 0); car(s, -.6, 12, 0); car(s, 5.4, 12, pi); lorry(s, 11, 11, 0, 1); fence(s, rect(80, 78, 0, -2), 2.4, 8); s.box(3, 2.7, 4, 'concrete', at=(8, 0, 34), top='white', ch=.12, lod=0); s.bar((0, 1, 36), (6, 1, 36), .2, 'hazard', lod=0); pole(s, -4, 28); s.spot('door', 3, 0, 42)
    trees(s, [(-34, 30), (-29, 33), (-20, 31), (31, 30), (24, 32), (-36, -20), (34, -30), (30, 24)], 2.8); mast(s, -10, 20, 10); mast(s, 18, -28, 10)

@site('depot', 140, .5, seed=89)
def depot(s):
    s.ground(71, 'soil', 22, seed=221, square=.35, rough=.12, lod=2); s.blob(30, 18, 'grass', at=(-34, 0, -48), seed=2, power=.8); s.blob(16, 26, 'grass', at=(56, 0, 22), seed=3, power=.8); s.blob(46, 40, 'gravel', at=(-4, 0, 0), seed=4, power=.9)
    road(s, [(2, 72), (2, 40), (2, 4), (2, -44)], 6.5, 'gravel', 3, marks=False, shoulder=None); road(s, [(-62, 6), (-30, 5), (2, 4), (34, 5), (62, 8)], 6.5, 'gravel', 3, marks=False, shoulder=None, y=.5)
    # Containers, stores under nets, two sheds
    s.pad(46, 34, 'slab', .4, 4, 3, soft=3, at=(-28, 0, -18), lod=1); stackc(s, -36, -20, 6, 3, 3, 0, .5, 0, .5); stackc(s, -13, -20, 3, 3, 2, 0, .5, 0, .5); stackc(s, 13, -40, 5, 1, 2, .1, .4, 0, .2)
    with s.at(-26, 0, 1.6): [s.box(1, 5, 1, 'yellow', at=(a, .4, b), lod=0) for a in (-1.6, 1.6) for b in (-2.4, 2)] ; s.box(5, 1.2, 1.4, 'yellow', at=(0, 5.2, 0), bottom=True, lod=0); [s.box(1, .8, 7, 'yellow', at=(a, 4.8, -.2), bottom=True, lod=0) for a in (-1.6, 1.6)]; s.box(1.6, 1.5, 1.6, 'glass', at=(-1.6, 5.6, 2.6), top='yellow', bottom=True, lod=0); s.box(2.5, 2.6, 6.1, 'container', at=(0, 1.6, 0), bottom=True, lod=0)
    shed(s, 24, -22, 22, 30, 7, 2.6, 0, 'sheetgreen', 'sroof', 2, 1.0, 2); shed(s, 50, -26, 18, 26, 6, 2.2, 0, 'sheet', 'sroof', 2, 0, 2)
    # Fuel: two tanks and soft bladders inside banks
    for i in range(2): tank(s, -48, 22 + i * 15, 5.4, 6.4, 'cone', 'white', False)
    s.put(berm, [(-57, 13), (-39, 13), (-39, 46), (-57, 46)], 3.4, 1.7, 'soil', closed=True, lod=1)
    for i in range(3):
        z = 18 + i * 12; s.put(berm, rect(17, 9.6, -24, z), 2.2, 1.1, 'soil', closed=True, lod=0); s.lathe([(1.0, .2), (1.12, .9), (.9, 1.45), (.5, 1.65), (0, 1.7)], 'rubber' if i != 1 else 'net', 14, at=(-24, 0, z), k=3.6) if False else s.slab([(-31 + .0, z - 3.6), (-17, z - 3.6), (-16.4, z), (-17, z + 3.6), (-31, z + 3.6), (-31.6, z)], .3, 1.3, 'sheetgreen' if i == 1 else 'canvas', lod=1); s.box(12, .5, 5.4, 'sheetgreen' if i == 1 else 'canvas', at=(-24, 1.3, z), ch=.4, lod=0)
        s.tube([(-16.6, .5, z), (-12.6, .5, z), (-12.6, .5, 14)], .22, 'rubber', 5, lod=0)
    [lorry(s, -7.4, 17 + i * 11, 0, 1.1, 'camo', 'tank') for i in range(3)]
    # Tents of the field workshop, ammunition in earth bays, crates and drums
    for i in range(8): tent(s, 16 + (i % 4) * 8.4, 20 + (i // 4) * 13, 6, 9.6, 3.4)
    s.box(.1, 5, 5, 'white', at=(16, 0, 0), lod=0) if False else None; s.put(net, 15, 12, 4.4, at=(18, .1, 48), ry=.1, lod=1); panzer(s, 18, 48, .2, 1.1); s.put(net, 13, 11, 4, at=(-24, .1, -46), ry=-.2, lod=1)
    for i in range(3): x = 40 + i * 8.6; s.put(berm, [(x - 4.4, 50), (x - 4.4, 41), (x + 4.2, 41)] + ([(x + 4.2, 50)] if i == 2 else []), 2.8, 1.9, 'soil', lod=0); [s.box(1.5, .9, 1.1, 'wood', at=(x - 1.6 + (k % 3) * 1.7, .1 + (k // 6) * .9, 44 + (k // 3 % 2) * 1.6), lod=0) for k in range(8)]
    for i in range(16): s.lathe([(.32, .1), (.32, 1.05), (0, 1.05)], s.pick('blue', 'red', 'green'), 7, at=(-4 + (i % 4) * .8 - 5, 0, -40 + (i // 4) * .8), lod=0)
    for i in range(12): s.box(2, s.pick(1, 1.6, 2.2), 1.6, s.pick('wood', 'canvas', 'wood'), at=(7 + (i % 3) * 3.0, .1, -8 + (i // 3) * -3.6), lod=0)
    [lorry(s, 38 + i * 5, 0, .15, 1.1, 'camo', ('canvas', 'canvas', 'box', 'canvas')[i]) for i in range(4)]; truck(s, 5.6, -28, pi, 'container'); digger(s, -8, -36, 1, .6) if False else None; lorry(s, 3.4, 52, pi, 1.1); car(s, 8, 40, 0, )
    fence(s, rect(122, 116, 0, 0), 2.4, 10); [tower(s, x, z, 7, 0, 1) for x, z in ((-59, -56), (59, 56))]; s.box(3.4, 2.8, 4, 'wood', at=(8, 0, 58), top='roofdark', lod=0); s.bar((-1, 1.1, 60), (6, 1.1, 60), .2, 'hazard', lod=0); pole(s, -4, 56); s.spot('door', 2, 0, 63)
    trees(s, [(-60 + i * 8, -60) for i in range(5)] + [(62, -10 + i * 9) for i in range(5)], 3)
    for x, z in ((-10, -2), (8, 12), (38, -8), (-36, 8)): mast(s, x, z, 12)

@site('lab', 230, .6, seed=97)
def lab(s):
    s.ground(138, 'grass', 22, seed=231, square=.3, rough=.1, lod=2)
    road(s, [(-138, 74), (-70, 72), (0, 70), (70, 72), (138, 78)], 7, k=3, shoulder=None); road(s, [(0, 138), (0, 104), (0, 72)], 7, k=2, y=.52, shoulder=None)
    s.pad(150, 74, 'slab', .32, 6, 4, soft=3, at=(-6, 0, 16)); [s.put(ring, 13, 17, 'slab', at=(0, .5, 40), lod=0)]
    # Glazed hall in the middle, three wings behind joined by bridges
    with s.at(0, 0, 8): s.lathe([(22, 0), (22, 15), (22.8, 15.4), (22.8, 16.6), (21, 16.6)], ['office', 'white', 'white', 'white'], 30, lod=2, floor=3.6); s.lathe([(21, 16.4), (16, 19.6), (9, 21.6), (0, 22.4)], 'glass', 26, lod=1); [s.bar((cos(a) * 21, 16.7, sin(a) * 21), (0, 22.7, 0), .5, 'white', lod=0) for a in [i * pi / 7 for i in range(14)]]; s.box(12, .7, 9, 'white', at=(0, 5, 24), bottom=True, lod=1); [s.box(.5, 5, .5, 'white', at=(e * 5.2, 0, 27.6), lod=0) for e in (-1, 1)]
    for i, (x, a) in enumerate(((-64, .28), (0, 0), (64, -.28))):
        with s.at(x, 0, -46 + abs(x) * .22, a):
            s.flat(30, 15 + (i == 1) * 7, 62, 'office', 'bitumen', 1.1, .8, ch=0) if False else s.box(30, 15 + (i == 1) * 7, 62, 'office', top='bitumen', ch=0, lod=2); H = 15 + (i == 1) * 7; s.box(31, 1.4, 63, 'white', at=(0, H, 0), topm=False, lod=1); s.box(29, .1, 61, 'bitumen', at=(0, H + .2, 0), lod=1)
            s.box(10, 4, 30, 'sheet', at=(0, H, -6), top='sroof', ch=.2, lod=1); [s.lathe([(.7, H), (.7, H + 7), (1, H + 7.2), (0, H + 8)], 'steel', 8, at=(-9 + k * 3, 0, 22), lod=0) for k in range(6)]; acs(s, 26, 24, H, 7) if False else [s.box(3.6, 2.2, 3, 'unit', at=(e * 10, H, -22 + k * 9), lod=0) for e in (-1, 1) for k in range(4)]; s.box(30.6, 1, 62.6, 'accent', at=(0, 5, 0), topm=False, lod=0) if i == 1 else None
    for e in (-1, 1): s.bar((e * 20, 8, 0), (e * 50, 8, -14), 5, 'glass', 5, lod=1); s.box(1, 6, 1, 'white', at=(e * 35, 0, -7), lod=0)
    # Observatory, dishes, greenhouse, ring building of the accelerator
    with s.at(-104, 0, -18): s.lathe([(9, 0), (9, 9), (9.6, 9.2), (9.6, 10)], 'concrete', 20, lod=1); s.lathe([(9.2, 10)] + dome(9.2, 9.2, 10.4, 6), 'white', 22, lod=1); s.box(2.6, .3, 9, 'black', at=(0, 17.4, 4.4), rx=.62, lod=0)
    dish(s, 108, 0, -28, 11, .3, .75); dish(s, 98, 0, 4, 6.5, -.2, .8); dish(s, 118, 0, 6, 5, .5, .9)
    s.lathe([(33, 0), (33, 7), (31, 8.4), (25, 8.4), (23, 7), (23, 0)], ['sheet', 'white', 'sroof', 'white', 'sheet'], 40, at=(72, 0, -106 + 14), lod=1) if False else None
    with s.at(-88, 0, 34, 0): s.gable(16, 5, 36, 4, 'glass', 'glass', over=0, thick=.1); [s.box(16.3, .3, .3, 'white', at=(0, 5, -17 + k * 5.7), lod=0) for k in range(7)]; [s.box(14, 1, 1.6, 'leaf2', at=(0, .1, -15 + k * 4), lod=0) for k in range(8)]
    s.blob(20, 11, 'water', at=(62, .5, 38), seed=6, power=1, lod=1); s.blob(23, 14, 'sand', at=(62, .2, 38), seed=6, power=.8)
    # Solar roof over parking, paths, gardens
    carpark(s, -56, 98, 76, 30, 0, .75, 4); carpark(s, 54, 96, 60, 15, 0, .75); [s.put(table, 22, at=(-82 + i * 26, 3.2, 126), lod=1) for i in range(3)]
    for i in range(3): s.put(strokes, [((-46 + i * 46, 32), (-46 + i * 46, 60))], 3, 'slab', .62, lod=0)
    s.lathe([(5, .3), (5, 1), (4.2, 1), (4.2, .7), (0, .7)], ['concrete', 'concrete', 'concrete', 'water'], 18, at=(0, 0, 46), lod=1); s.lathe([(1.2, .7), (.5, 4), (1.6, 7.4), (0, 9)], 'steel', 8, at=(0, 0, 46), lod=0); [pole(s, e, 60) for e in (-14,)]
    T = [(-40 + i * 13.4, 62) for i in range(3)] + [(20 + i * 13, 62) for i in range(5)] + [(-34, 24 + i * 10) for i in range(3)] + [(34, 20 + i * 10) for i in range(3)] + [(-32, -70), (-32, -56), (-32, -40), (32, -70), (32, -54), (32, -40)] + [(-110 + (i * 37) % 60, -60 - (i * 23) % 50) for i in range(8)] + [(80 + (i * 19) % 40, -60 - (i * 29) % 44) for i in range(7)] + [(112, 30 + i * 11) for i in range(3)] + [(-116, 10 + i * 12) for i in range(4)] + [(80 + i * 7, 48 - i * 5) for i in range(3)]
    trees(s, T, 4); s.spot('door', 0, 0, 38); s.spot('lamps', 0, 24, 8); [mast(s, x, 78, 9) for x in (-90, -30, 30, 90)]

@site('scaffold', 260, .65, seed=101)
def scaffold(s):      # works in progress, of no particular kind
    s.ground(169, 'soil', 22, seed=241, square=.25, rough=.16, lod=2); s.blob(80, 50, 'mud', at=(20, 0, 40), seed=2, power=.7); s.blob(60, 70, 'gravel', at=(-60, 0, -40), seed=3, power=.7)
    road(s, [(30, 168), (28, 100), (10, 56), (-40, 40), (-110, 46), (-150, 30)], 9, 'gravel', 4, marks=False, shoulder=None); road(s, [(28, 100), (70, 60), (118, 20), (130, -60)], 8, 'mud', 4, marks=False, shoulder=None, y=.5)
    # A concrete frame rising inside its scaffolding, with a lift core
    core(s, -44, -38, 64, 46, 5, 9, 7, 5); s.box(12, 62, 12, 'concrete', at=(-44, 0, -38), top='black', ch=0, lod=1); s.box(13, 5, 13, 'yellow', at=(-44, 56, -38), topm=False, lod=0)
    core(s, 62, -52, 46, 40, 3, 9, 5, 4); scaff(s, 62, -52, 50, 44, 26)
    # Steel hall: bare frames, half roofed
    with s.at(72, 0, 36, .0):
        for i in range(8): z = -30 + i * 8.6; [s.box(1, 16, 1.2, 'rust', at=(e * 20, 0, z), lod=1) for e in (-1, 1)]; [s.bar((e * 20, 16, z), (0, 22, z), 1, 'rust', 1.4, lod=1) for e in (-1, 1)]
        for e in (-1, 1): [s.bar((e * 20, y, -30), (e * 20, y, 30), .5, 'rust', lod=0) for y in (6, 12, 16)]; s.put(facet, [(e * 21, 16.8, -31), (e * 21, 16.8, -4), (0, 23.6, -4), (0, 23.6, -31)], 'sroof', (e * .3, 1, 0), lod=1); s.box(.4, 15, 26, 'sheetblue', at=(e * 20.8, 0, -17), lod=1)
    # Foundations with starter bars; formwork
    s.pad(52, 34, 'slab', .5, 4, 3, at=(-70, 0, 84), lod=1); [s.box(3, 3.4, 3, 'concrete', at=(-90 + i * 13, .4, 72 + j * 12), lod=0) for i in range(4) for j in range(3)]; [s.box(1.4, 2, 1.4, 'rust', at=(-90 + i * 13, 3.8, 72 + j * 12), topm=False, lod=0) for i in range(4) for j in range(3)]; s.box(16, 4, .6, 'wood', at=(-72, .4, 92), lod=0); s.box(.6, 4, 12, 'wood', at=(-64, .4, 86), lod=0)
    # Tower cranes, a crawler crane, machines, materials, huts
    crane_tower(s, -6, -40, 98, 62, .6, 'crane1', .1); crane_tower(s, -92, -28, 84, 54, -1.1, 'crane2', .55); crane_tower(s, 100, -14, 70, 50, 2.4, 'crane3', .8, 1, 'red'); digger(s, 'digger', 20, 96, 1.2, 1.2) if False else None
    s.heap(14, 8, 'soil', at=(-116, .2, 76), seed=3, long=20); s.heap(9, 6, 'pale', at=(6, .2, 118), seed=4); s.heap(8, 5, 'rock', at=(-16, .2, 124), seed=5)
    for i in range(5): truck(s, *((34, 128, pi), (12, 62, -1.1), (-70, 46, pi / 2), (120, 0, 0), (52, 78, 2.4))[i], load=('tank', 'box', 'container', 'tank', 'box')[i])
    [hauler(s, x, z, a, .8) for x, z, a in ((-104, 44, 1.5), (122, -54, .2))]
    for i in range(6): s.box(6.1, 2.7, 2.5, 'white' if i % 2 else 'container', at=(-14 + (i % 3) * 7, .2 + (i // 3) * 2.7, 92), lod=0)
    for i in range(16): s.box(s.r(8, 13), s.pick(.8, 1.4), 2, s.pick('rust', 'wood', 'concrete', 'bare'), at=(56 + (i % 3) * 14, .2, 100 + (i // 3) * 5), ry=s.r(-.1, .1), lod=0)
    for i in range(7): s.tube([(118 + i * 1.9, 1.0, 66), (118 + i * 1.9, 1.0, 84)], .9, 'concrete', 8, lod=0)
    fence(s, oval(156, 152, 22) if False else circle(158, 22), 2.6, 22); [mast(s, x, z, 20) for x, z in ((0, 20), (-110, -80), (110, -90), (-20, 74))]; s.spot('smoke', 20, 6, 60)
def core(s, x, z, w, d, n, h, nx, nz):       # floors on columns, the top one unfinished
    with s.at(x, 0, z):
        for k in range(1, n + 1):
            f = 1 if k < n else .62; s.box(w * f, 1, d, 'concrete', at=(-w * (1 - f) / 2, k * h - 1, 0), bottom=True, lod=1 if k in (n, n - 1, 1) else 0)
            for i in range(nx):
                for j in range(nz):
                    if i in (0, nx - 1) or j in (0, nz - 1): s.box(1.4, h - 1, 1.4, 'concrete', at=(-w / 2 + 1.4 + (w - 2.8) * i / (nx - 1), (k - 1) * h, -d / 2 + 1.4 + (d - 2.8) * j / (nz - 1)), lod=0)
        for i in range(nx): s.box(.9, 3, .9, 'rust', at=(-w / 2 + 1.4 + (w - 2.8) * i / (nx - 1), (n if i < nx * .62 else n - 1) * h, d / 2 - 1.4), topm=False, lod=0); s.box(.9, 3, .9, 'rust', at=(-w / 2 + 1.4 + (w - 2.8) * i / (nx - 1), (n if i < nx * .62 else n - 1) * h, -d / 2 + 1.4), topm=False, lod=0)
        scaff(s, 0, 0, w + 4, d + 4, (n - 1) * h + 4); [s.box(s.r(4, 7), 1.6, 2.4, 'wood', at=(s.r(-w * .4, w * .1), n * h, s.r(-d * .3, d * .3)), lod=0) for _ in range(5)]
def scaff(s, x, z, w, d, h):       # poles and planks round a building, sheeted here and there
    with s.at(x, 0, z):
        for a, b, L, ry in ((0, d / 2, w, 0), (0, -d / 2, w, 0), (w / 2, 0, d, pi / 2), (-w / 2, 0, d, pi / 2)):
            with s.at(a, 0, b, ry):
                n = max(3, round(L / 7)); m = max(2, round(h / 5.5))
                for i in range(n + 1): s.box(.35, h + 1.4, .35, 'galv', at=(-L / 2 + L * i / n, 0, .9), lod=0)
                for j in range(1, m + 1): s.box(L, .3, 1.8, 'wood', at=(0, h * j / m - .5, 0), bottom=True, lod=0 if j % 2 else 1); s.box(L, .16, .16, 'yellow', at=(0, h * j / m + .7, .9), lod=0)
                c = s.r(-.2, .2) * L; s.box(L * .4, h * .55, .1, s.pick('net', 'canvas', 'sheetblue'), at=(c, h * .3, 1.15), lod=1)

@site('rubble', 260, .65, seed=103)
def rubble(s):       # what is left: broken shells, slabs, bent steel, scorched ground
    R = s.rnd; s.ground(169, 'gravel', 22, seed=251, square=.2, rough=.24, lod=2, fade=.6, power=.6); s.blob(110, 84, 'coal', at=(-20, 0, -14), seed=2, power=.85); s.blob(60, 66, 'mud', at=(80, 0, 44), seed=3, power=.9); s.blob(60, 46, 'coal', at=(76, 0, -66), seed=4, power=.9); s.blob(56, 40, 'mud', at=(-70, 0, 74), seed=7, power=.8)
    B = ((-70, -50, 60, 44, 32, .1), (30, -62, 44, 54, 26, -.2), (-34, 44, 66, 36, 20, .05), (84, 30, 40, 50, 28, .3), (-118, 8, 26, 34, 16, -.3))
    for b in B: shell(s, *b)
    for i in range(34):      # rubble lies thickest against the walls
        b = B[i % 5]; a = R.uniform(0, 6.28); u, v = cos(a) * (b[2] / 2 + R.uniform(-4, 9)), sin(a) * (b[3] / 2 + R.uniform(-4, 9)); c, d = cos(b[5]), sin(b[5]); s.heap(R.uniform(4, 11), R.uniform(2, 6), R.choice(('rock', 'rock', 'rock', 'brick', 'coal')), long=R.uniform(4, 16), at=(b[0] + u * c + v * d, 0, b[1] - u * d + v * c), ry=R.uniform(0, 3), seed=i + 5, n=9, lod=1 if i < 10 else 0, skirt='gravel' if i % 3 else 'mud')
    for i in range(130): a = R.uniform(0, 6.28); r = 150 * R.random() ** .55; big = i < 26; s.box(R.uniform(5, 14) if big else R.uniform(1.5, 5), R.uniform(.7, 1.8), R.uniform(3, 9) if big else R.uniform(1.2, 4), R.choice(('concrete', 'concrete_dark', 'concrete_dark', 'brick', 'rust')), at=(cos(a) * r, R.uniform(-.2, 2) if big else 0, sin(a) * r), ry=R.uniform(0, 6), rx=R.uniform(-.5, .5) * big, rz=R.uniform(-.4, .4) * big, bottom=big, lod=1 if i < 14 else 0)
    for i in range(50): b = B[i % 5]; x, z = b[0] + R.uniform(-.7, .7) * b[2], b[1] + R.uniform(-.7, .7) * b[3]; a = R.uniform(0, 6.28); L = R.uniform(7, 20); s.bar((x, R.uniform(0, 3), z), (x + cos(a) * L, R.uniform(1, 9), z + sin(a) * L), .7, R.choice(('rust', 'rust', 'dark')), lod=0)
    for x, z, k in ((-4, -10, 1), (112, -50, .8), (-100, 60, .9), (30, 70, .6)): (s.blob(24 * k, 21 * k, 'mud', at=(x, .1, z), seed=int(z + 99)), s.blob(33 * k, 29 * k, 'soil', at=(x, 0, z), seed=int(z + 90), power=.8), s.put(hole, 13 * k, 2.6, int(z + 99), at=(x, .2, z), lod=1))
    # A fallen mast, a tank torn open, burnt lorries
    s.lattice((-140, 1, 92), (-72, 5, 120), 6, 3, 8, 'rust', .8, .4, lod=0); s.lathe([(15, 0), (15.4, 6), (14, 9)], 'rust', 18, at=(24, 0, 108), rz=.08, lod=1); s.lathe([(13.6, 7), (13.6, .4), (0, .4)], 'dark', 16, at=(24, 0, 108), rz=.08, lod=0); s.box(20, .4, 18, 'rust', at=(44, 2, 122), rx=.3, rz=-.4, bottom=True, lod=0)
    for x, z, a in ((66, 92, .4), (-20, 82, 2), (126, 4, 1.1), (-6, -112, 2.6)): s.box(3, 1.4, 9, 'dark', at=(x, .8, z), ry=a, lod=0); s.box(3, 2.4, 2.6, 'rust', at=(x + sin(a) * 3, 1.6, z + cos(a) * 3), ry=a, topm=False, lod=0)
    for x, z in ((-64, -46), (36, -56), (74, 30)): s.spot('smoke', x, 10, z)
    s.spot('fire', -64, 4, -46); s.spot('fire', 74, 4, 30)
def hole(g, r, h, seed, q=0):      # a bomb hole: a ragged lip round a dark hollow
    n = (18, 9, 5)[q]; R = [(1.5, .02, 'mud', 0), (1.0, 1, 'mud', 1), (.7, .45, 'mud', 1), (.35, .05, 'asphalt', 1), (0, 0, 'asphalt', 1)]; rows = []
    for k, y, m, sp in R:
        row = []
        for i in range(n): a = 2 * pi * i / n; w = 1 + .5 * (fbm(cos(a) * 1.6 + 3, sin(a) * 1.6, seed, 2) - .5) * 2 * min(1, k * 1.4); row.append(g.v((cos(a) * r * k * w, .1 + y * h * (.7 + .6 * noise(cos(a) * 3, sin(a) * 3, seed)), sin(a) * r * k * w), unit((cos(a) * (.5 if k >= 1 else -.7), 1, sin(a) * (.5 if k >= 1 else -.7))), m, sp))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(n): g.q(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])
def shell(s, x, z, w, d, h, a):      # what stands of a building: broken walls, floors hanging down
    R = s.rnd; m = R.choice(('concrete', 'concrete_dark', 'brick', 'concrete'))
    with s.at(x, 0, z, a):
        for k, (u, v, L, ry) in enumerate(((0, d / 2, w, 0), (0, -d / 2, w, pi), (w / 2, 0, d, pi / 2), (-w / 2, 0, d, -pi / 2))): s.put(jag, L, h * R.choice((.45, .8, 1, 1)), R.randint(1, 999), m, at=(u, 0, v), ry=ry, lod=1)
        s.put(jag, w * .9, h * .6, R.randint(1, 999), m, at=(R.uniform(-3, 3), 0, R.uniform(-.2, .2) * d), lod=0)
        for i in range(4): e = R.choice((-1, 1)); s.box(w * R.uniform(.25, .45), 1, d * R.uniform(.3, .6), 'concrete_dark', at=(e * w * .24, h * R.uniform(.15, .5), R.uniform(-.15, .15) * d), rz=e * R.uniform(.1, .6), rx=R.uniform(-.2, .2), bottom=True, lod=1 if i < 2 else 0)
        for i in range(8): s.box(1.3, h * R.uniform(.25, .8), 1.3, 'concrete_dark', at=(R.uniform(-w * .4, w * .4), 0, R.uniform(-d * .4, d * .4)), rz=R.uniform(-.2, .2), rx=R.uniform(-.2, .2), lod=0)
        for i in range(3): s.heap(min(w, d) * R.uniform(.22, .34), h * R.uniform(.15, .3), 'rock', long=w * R.uniform(.1, .3), at=(R.uniform(-.25, .25) * w, 0, R.uniform(-.25, .25) * d), ry=R.uniform(0, 3), seed=R.randint(1, 99), n=10, skirt='', lod=1 if i == 0 else 0)
def jag(g, L, h, seed, m, q=0, t=1.4):        # a wall broken off in steps and slants, with holes where windows were
    n = (max(6, round(L / 3.6)), 5, 2)[q]; r = __import__('random').Random(seed); X = [-L / 2 + L * i / n for i in range(n + 1)]; H = []; y = h * r.uniform(.4, 1)
    for i in range(n): H.append((y, y * r.uniform(.86, 1))); y = max(h * .1, min(h, y + h * r.choice((0, 0, .06, -.06, .3, -.3, .5, -.5)) * r.uniform(.5, 1)))
    for i in range(n):
        a, b = X[i], X[i + 1]; y0, y1 = H[i]
        for zz, N in ((t / 2, 1), (-t / 2, -1)):
            g.face([(a, 0, zz), (b, 0, zz), (b, y1, zz), (a, y0, zz)], m, (0, 0, N))
            if q == 0 and i % 2:
                k = 0
                while 2.4 + k * 6 + 3 < min(y0, y1): c = (b - a) * .16; g.face([(a + c, 2.4 + k * 6, zz + N * .06), (b - c, 2.4 + k * 6, zz + N * .06), (b - c, 5.4 + k * 6, zz + N * .06), (a + c, 5.4 + k * 6, zz + N * .06)], 'black', (0, 0, N)); k += 1
        g.face([(a, y0, -t / 2), (a, y0, t / 2), (b, y1, t / 2), (b, y1, -t / 2)], 'concrete', unit((-(y1 - y0), b - a, 0)))
        o = H[i - 1][1] if i else 0
        if abs(y0 - o) > .1: g.face([(a, min(o, y0), -t / 2), (a, min(o, y0), t / 2), (a, max(o, y0), t / 2), (a, max(o, y0), -t / 2)], 'concrete_dark', (-1 if y0 > o else 1, 0, 0))
    g.face([(L / 2, 0, -t / 2), (L / 2, 0, t / 2), (L / 2, H[-1][1], t / 2), (L / 2, H[-1][1], -t / 2)], 'concrete_dark', (1, 0, 0))

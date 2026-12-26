# Forces, defence, research, and the two that are no building: the works going on, and what is left.
from sites2 import *
from sites import site, ALL, circle, rect, hall, ring, oval
DIGITS = {'0': '1110111', '1': '0010010', '2': '1011101', '7': '1010010', '8': '1111111', '9': '1111011', '3': '1011011', '6': '1101111'}
def digit(c, x, z, h, w, turn=1):       # seven-stroke figures, painted on the ground
    a, b = w / 2, h / 2; S = [((-a, b), (a, b)), ((-a, b), (-a, 0)), ((a, b), (a, 0)), ((-a, 0), (a, 0)), ((-a, 0), (-a, -b)), ((a, 0), (a, -b)), ((-a, -b), (a, -b))]
    return [((x - p[0] * turn, z + p[1] * turn), (x - r[0] * turn, z + r[1] * turn)) for k, (p, r) in zip(DIGITS[c], S) if k == '1']

@site('base', 200, .7, seed=53)
def base(s):
    s.ground(140, 'soil', 22, seed=141, square=.5, rough=.08, lod=2); s.blob(70, 40, 'grass', at=(-50, 0, 78), seed=2, power=.8); s.blob(50, 60, 'grass', at=(-86, 0, -40), seed=3, power=.7); s.blob(44, 30, 'grass', at=(84, 0, 88), seed=6, power=.8)
    W = [(-112, -100), (112, -100), (112, 100), (-112, 100)]; H = 4
    for a, b in ((W[0], W[1]), (W[1], W[2]), (W[3], W[0]), (W[3], (-9, 100)), ((9, 100), W[2])): s.bar((a[0], H / 2, a[1]), (b[0], H / 2, b[1]), .7, 'concrete', H, lod=2, caps=True); s.bar((a[0], H + .5, a[1]), (b[0], H + .5, b[1]), .5, 'fence', .9, lod=0)
    for x, z in W: tower(s, x * .97, z * .965, 9.5, 0, 1.5)
    tower(s, 0, -96, 9.5, 0, 1.4)
    road(s, [(0, 142), (0, 108), (0, 60)], 9, k=2, shoulder=None); road(s, [(-98, 54), (-40, 52), (0, 52), (50, 52), (98, 54)], 8, k=2, y=.52, shoulder=None); road(s, [(-98, 54), (-100, 0), (-98, -84), (0, -86), (98, -84), (100, 0), (98, 54)], 6.5, k=2, y=.5, shoulder=None, marks=False)
    # Gate
    for e in (-1, 1): s.box(4, 7, 5, 'concrete', at=(e * 9.5, 0, 100), top='bitumen', ch=.25)
    s.box(24, 1.2, 4, 'accent', at=(0, 7, 100), bottom=True, ch=.15, lod=1); s.box(5, 3, 5, 'concrete', at=(9, 0, 88), top='bitumen'); s.bar((-6, 1.2, 92), (6, 1.2, 92), .3, 'hazard', lod=0); s.spot('door', 0, 0, 122); [s.box(3, 1.1, 1, 'hazard', at=(e * 3.6, .4, 112 + e * 5), lod=0) for e in (-1, 1)]
    # Parade ground with flags, headquarters
    s.pad(66, 44, 'slab', .55, 5, 3, soft=3, at=(-6, 0, 14)); s.put(strokes, [((-36 + i * 12, -4), (-36 + i * 12, 32)) for i in range(6)] + [((-36, 14), (24, 14))], .4, 'line', .75, lod=0); pole(s, -6, 38, 18); [s.lathe([(.12, 0), (.07, 13)], 'white', 5, at=(-6 + e * 5, 0, 38), lod=0) for e in (-1, 1)]; s.box(16, 1.2, 4, 'concrete', at=(-6, 0, 39), ch=.2, lod=0)
    for i in range(3):
        for j in range(12): s.box(8, 1.7, .5, 'cloth', at=(-26 + i * 14, .5, 2 + j * 1.5), lod=0) if j < 9 else None
    house(s, 58, 22, 24, 34, 13, 0, 'flats', 'bitumen', units=4); s.box(8, 4.4, 14, 'concrete', at=(43, 0, 22), top='white', ch=.2, lod=1); s.lattice((62, 12, 14), (62, 34, 14), 1.8, .8, 7, 'red', .2, .12, 3, lod=1); dish(s, 54, 12, 30, 3, 1); s.spot('lamps', 62, 34, 14)
    # Barracks
    for i in range(4):
        with s.at(-68, 0, -70 + i * 26): s.gable(44, 10, 12, 0, 'flats', 'tiles', over=0) if False else s.gable(12, 10, 44, 4, 'flats', 'tiles', over=.8, ry=pi / 2); s.box(4, 3.2, 2.4, 'concrete', at=(0, 0, 7), top='white', lod=0); [s.box(.9, 2, .9, 'brick', at=(k, 12.4, -1.4), lod=0) for k in (-13, 13)]
    # Motor pool: open sheds with vehicles, workshop, fuel
    s.pad(92, 62, 'slab', .3, 6, 4, soft=6, at=(46, 0, -48))
    for j, z in enumerate((-76, -22)):
        a = 1 if j == 0 else -1; s.box(78, .6, 13, 'sroof', at=(48, 6.6, z), bottom=True, rx=.06 * a); s.box(78, 6.4, .5, 'sheetgreen', at=(48, 0, z - a * 6.4), lod=1)
        for i in range(9): s.box(.5, 6.4, .5, 'galv', at=(9 + i * 9.7, 0, z + a * 5.8), lod=0)
        for i in range(8): (panzer if j == 0 else lorry)(s, 14 + i * 9.7, z + a * 1.6, 0 if a > 0 else pi, 1.15)
    for i in range(6): lorry(s, 24 + i * 7, -48, .0, 1.1, 'camo', ('canvas', 'box', 'tank')[i % 3])
    for i in range(4): panzer(s, 74 + i * 7, -50, .0, 1.1)
    shed(s, -16, -52, 24, 34, 9, 3, 0, 'sheetgreen', 'sroof', 3, 1.2, 3); [bullet(s, -34, -30 + i * 6, 1.8, 11, pi / 2, 'white') for i in range(2)]; s.lattice((-32, 0, -66), (-32, 20, -66), 5, 3.4, 4, 'galv', .4, .2); s.lathe([(1, 19), (4.6, 21.4), (4.8, 27), (0, 30)], 'white', 14, at=(-32, 0, -66))
    # Helicopter pad, tents, obstacle course
    s.lathe([(13, .4), (13, .6), (0, .6)], 'slab', 20, at=(-66, 0, 80), lod=1); s.put(ring, 10.5, 11.3, 'white', at=(-66, .75, 80), lod=0); s.put(strokes, [((-69, 76), (-69, 84), 1), ((-63, 76), (-63, 84), 1), ((-69, 80), (-63, 80), 1)], 1, 'line', .8, lod=0)
    for i in range(6): tent(s, 60 + (i % 3) * 13, 72 + (i // 3) * 12, 7, 9, 4)
    for i in range(7): s.box(5, 1 + i % 3, .4, 'wood', at=(-92, .1, -8 + i * 6), lod=0)
    trees(s, [(-102 + i * 10, 92) for i in range(3)] + [(-40 + i * 9, 92) for i in range(3)] + [(20 + i * 9, 92) for i in range(4)] + [(-40, -80 + i * 13) for i in range(9)] + [(90, -4 + i * 11) for i in range(5)], 3.4)
    for x, z in ((-44, 50), (30, 50), (4, -20), (94, -70), (-94, -80)): mast(s, x, z, 15)

@site('works', 260, .7, seed=59)
def works(s):
    s.ground(182, 'gravel', 22, seed=151, square=.45, rough=.1, lod=2); s.blob(80, 34, 'grass', at=(-90, 0, 130), seed=2, power=.9); s.blob(50, 60, 'grass', at=(136, 0, 30), seed=3, power=.9)
    s.pad(210, 150, 'slab', .3, 8, 6, soft=10, at=(-34, 0, -46)); road(s, [(20, 184), (20, 110), (20, 46)], 9, k=2, shoulder=None); road(s, [(-178, 50), (-90, 46), (20, 46), (110, 48), (178, 54)], 8, k=3, y=.52, shoulder=None)
    # Saw-tooth halls, the tall assembly hall, foundry
    with s.at(-94, 0, -26): s.saw(96, 13, 84, 8, 6, 'sheetbeige', 'sroof', 'glass'); s.box(96.4, 1.6, 84.4, 'concrete', topm=False, lod=0); [door(s, -36 + i * 24, 42, 0, 7, 7) for i in range(4)]; [s.lathe([(.8, 13), (.8, 21), (1.2, 21.4), (1.2, 22), (0, 22.6)], 'galv', 7, at=(-44 + i * 16, 0, -34), lod=0) for i in range(6)]
    with s.at(-94, 0, -112): s.saw(96, 11, 56, 6, 5, 'brick', 'roofdark', 'glass')
    hall(s, 8, -64, 58, 130, 26, 'sheetgreen', 6); s.box(58.6, 2, 130.6, 'accent', at=(8, 21, -64), topm=False, lod=1)
    s.box(24, 14, 34, 'brick', at=(58, 0, -100), top='bitumen', ch=.2); s.box(18, 9, 16, 'brick', at=(58, 0, -72), top='bitumen', ch=.2); [stack(s, 74, -112 + i * 16, 1.9, 52 - i * 6, 'brick', 0) for i in range(2)]; acs(s, 1, 1, 0, 0)
    # Test track: an oval with mounds, and a tank running on it
    T = [(96, -140), (150, -130), (164, -80), (160, -10), (128, 14), (96, -10), (88, -80)]; road(s, T, 9, 'soil', 4, marks=False, shoulder=None, closed=True); s.blob(24, 50, 'grass', at=(126, .1, -66), seed=6)
    for i in range(3): s.heap(6, 3 + i, 'soil', long=8, at=(118 + i * 8, .2, -96 + i * 26), seed=i, n=12)
    panzer(s, 160, -40, pi, 1.7); panzer(s, 92, -90, .1, 1.7); s.pad(16, 9, 'water', .5, at=(126, 0, -40), ry=.3, lod=1)
    # Finished hulls in rows, gun barrels, steel plate, gantry crane
    for i in range(9):
        for j in range(3): panzer(s, -128 + i * 12, 74 + j * 15, pi, 1.55, gun=(i + j) % 7 != 3)
    s.pad(112, 52, 'slab', .32, 5, 3, soft=6, at=(-80, 0, 88)); s.spot('door', 20, 0, 60)
    for a in (44, 78): s.box(1.2, 13, 1.6, 'yellow', at=(a, 0, 16), lod=1); s.box(1.2, 13, 1.6, 'yellow', at=(a, 0, 26), lod=1); s.box(1.4, 1.2, 14, 'dark', at=(a, .3, 21), lod=0)
    s.box(38, 2.4, 2.2, 'yellow', at=(61, 13, 21), bottom=True, ch=.15, lod=1); s.box(3, 2, 3.4, 'dark', at=(56, 11.4, 21), bottom=True, lod=0)
    for i in range(12): s.box(s.r(7, 10), s.pick(.8, 1.4, 2), 2.6, s.pick('rust', 'rust', 'bare'), at=(50 + (i % 3) * 11, .4, -8 + (i // 3) * 5.4), lod=0)
    for i in range(10): s.bar((46 + i * .9, .9, 32), (46 + i * .9, .9, 41), .5, 'gun', sides=4, lod=0)
    # Railway with hulls on flat wagons, offices, parking
    rail(s, [(178, 86), (110, 78), (60, 74), (30, 74), (-10, 70)], 5) if False else rail(s, [(180, 96), (120, 90), (60, 88), (30, 88)], 5)
    for i in range(5): x = 44 + i * 14; z = 88.2 + max(0, x - 70) * .035; wagon(s, x, z, pi / 2, 'flat'); panzer(s, x, z, pi / 2, 1.2)
    for i in range(5): s.box(.1, 1, 1, 'dark', at=(0, -3, 0), lod=0) if False else None
    loco(s, 118, 90, pi / 2 - .1, 'green'); house(s, 62, 128, 50, 14, 14, 0, 'office', units=6); house(s, 104, 126, 18, 14, 8, 0, 'flats'); carpark(s, 78, 154, 74, 28, 0, .8, 4); pole(s, 30, 124)
    for i in range(3): lorry(s, -10 + i * 9, 62, pi / 2, 1.5)
    truck(s, 24, 100, 0, 'box'); fence(s, [(-166, 60), (-160, -146), (84, -146)], 2.6, 14, False); trees(s, [(-150 + i * 13, 128 + (i % 3) * 5) for i in range(11)] + [(136, 40 + i * 10) for i in range(4)], 4.2)
    for x, z in ((-40, 50), (-140, 60), (40, -20), (86, 10), (30, 110)): mast(s, x, z, 20)

@site('airbase', 180, .9, seed=61)
def airbase(s):
    s.ground(160, 'grass', 22, seed=161, square=.45, rough=.08, lod=2)
    RX = 82; s.pad(34, 316, 'runway', .4, 1, 12, at=(RX, 0, 0), lod=2); s.pad(42, 322, 'gravel', .24, 1, 6, soft=3, at=(RX, 0, 0), lod=1)
    L = [((RX - 11.6 + i * 3.3 + (3 if i > 3 else 0), e * 138), (RX - 11.6 + i * 3.3 + (3 if i > 3 else 0), e * 150), 1.7) for i in range(8) for e in (-1, 1)] + [((RX, -112 + i * 16), (RX, -103 + i * 16), .8) for i in range(15)] + [((RX + e * 15.6, -152), (RX + e * 15.6, 152), .6) for e in (-1, 1)]
    L += [((RX + e * k, f * 104), (RX + e * k, f * 92), 2.2) for e in (-1, 1) for f in (-1, 1) for k in (5.5,)] + [((RX + e * k, f * 80), (RX + e * k, f * 72), 1.2) for e in (-1, 1) for f in (-1, 1) for k in (4, 7)]
    L += [(a, b, 1) for a, b in digit('0', RX + 4, -124, 10, 4.6) + digit('9', RX - 4, -124, 10, 4.6) + digit('2', RX - 4, 124, 10, 4.6, -1) + digit('7', RX + 4, 124, 10, 4.6, -1)] ; s.put(strokes, L, 1, 'line', .7, lod=1)
    for i in range(20): [s.box(.7, .5, .7, 'lamp', at=(RX + e * 17.6, .4, -152 + i * 16), lod=0) for e in (-1, 1)]
    s.spot('runway', RX, .5, -150); s.spot('runway', RX, .5, 150)
    # Taxiways and apron
    P = lambda p, w, y=.46: (s.band(spline(p, 4), w, 'runway', y, lod=1), s.put(strokes, [(a, b) for a, b in zip(spline(p, 4), spline(p, 4)[1:])], .5, 'yellow', .74, lod=0))
    P([(40, -146), (38, -100), (38, 0), (38, 100), (40, 146)], 13); [P([(38, z), (RX - 10, z + d)], 13, .43) for z, d in ((-146, 0), (-56, 14), (56, -14), (146, 0))]
    s.pad(86, 116, 'runway', .4, 5, 6, soft=2, at=(-8, 0, 2)); s.put(strokes, [((-44 + i * 17, -46), (-44 + i * 17, 52)) for i in range(5)], .5, 'yellow', .72, lod=0)
    for i in range(6): s.put(strokes, [((-40 + i * 16, -14), (-40 + i * 16, 10)), ((-43 + i * 16, -14), (-37 + i * 16, -14))], .4, 'line', .74, lod=0)
    # Three hangars, tower, terminal, fire station
    for i, z in enumerate((-40, -2, 36)):
        with s.at(-78, 0, z, pi / 2): s.arch(34, 16, 40, 'sroof', 14, 'sheet', ribs=5); s.box(27, 11, .5, 'sheetblue' if i != 1 else 'dark', at=(0, 0, 20.1), lod=1); [s.box(.3, 11, .3, 'galv', at=(-13 + k * 6.6, 0, 20.5), lod=0) for k in range(5)]; s.box(8, 5, 12, 'concrete', at=(20.4, 0, -4), top='bitumen', lod=0)
    with s.at(-30, 0, 78): s.box(24, 7, 14, 'office', top='bitumen', ch=0); s.lathe([(3.4, 7), (3, 27), (5.6, 30), (5.6, 31)], ['concrete', 'concrete', 'white'], 8, lod=1); s.lathe([(5.4, 31), (6.2, 35)], 'glass', 8, a0=.39, lod=1); s.lathe([(6.8, 35), (6.6, 36), (0, 36.6)], 'white', 8, a0=.39, lod=1); s.lathe([(.3, 36), (.1, 47)], 'red', 5, lod=0); acs(s, 18, 10, 7, 3); s.spot('lamps', 0, 47, 0)
    house(s, 2, 82, 26, 12, 7, 0, 'flats'); s.box(18, 6, 10, 'red', at=(14, 0, 68 + 32), top='bitumen', ch=.2); [door(s, 8 + i * 6, 105, 0, 4.4, 4.4, 'white') for i in range(3)]
    # Eight hardened shelters on two loops
    S = [(-118, -96, .5), (-84, -112, .2), (-48, -118, 0), (-12, -116, -.15), (-118, 92, pi - .5), (-92, 116, pi - .3), (-58, 128, pi - .1), (-22, 128, pi)]
    P([(38, -90), (0, -84), (-50, -80), (-92, -72), (-104, -50), (-60, -48)], 10, .43); P([(38, 104), (0, 104), (-50, 100), (-86, 86), (-100, 66), (-60, 48)], 10, .43)
    for i, (x, z, a) in enumerate(S):
        with s.at(x, 0, z, a): s.arch(22, 9.5, 28, 'concrete', 12, 'concrete_dark'); s.box(16, 6.8, .6, 'black', at=(0, 0, 14), lod=1); s.box(25, 2.4, 29, 'grass', at=(0, 0, -1), ch=1.0, lod=0); [s.box(1.4, 7.4, 5, 'concrete', at=(e * 9.4, 0, 16), lod=0) for e in (-1, 1)]; s.pad(16, 18, 'slab', .5, 1, 1, at=(0, 0, 23), lod=1); s.spot('stand', 0, .5, 23); [s.bar((e * 4, 0, 14.4), (e * 4, 6.6, 14.4), .3, 'unit', lod=0) for e in (-1, 1)]
    for i in range(3): jet(s, -40 + i * 16 * 2, -26, pi / 2 * 0, 1.15, .4)
    # Fuel, radar, ammunition, fence
    [tank(s, -132 + i * 14, -20, 5.6, 7, 'cone', 'white', False) for i in range(1)]; [tank(s, -132, -36 + i * 14, 5.6, 7, 'cone', 'white', False) for i in range(3)]; bund(s, -132, -22, 16, 46, 'soil', 1.4, 1.6)
    s.lattice((-128, 0, 40), (-128, 14, 40), 5, 4, 3, 'galv', .3, .18); s.box(5.6, .5, 5.6, 'grille', at=(-128, 14, 40), bottom=True)
    with s.moving('dish', (-128, 15, 40), (0, 1, 0), 'dish', rate=.16): s.lathe([(1, 14.5), (.8, 16)], 'unit', 7, at=(-128, 0, 40), lod=1); s.put(screen, 13, 5, at=(-128, 16, 40), lod=1)
    igloo(s, 122, -90, -pi / 2, 14, 18, 5); igloo(s, 122, -66, -pi / 2, 14, 18, 5); igloo(s, 122, 70, -pi / 2, 14, 18, 5); [lorry(s, 14 + i * 5, 62, 0, 1.2, 'camo', 'tank') for i in range(3)]; truck(s, 26, 40, pi, 'tank')
    fence(s, [(-148, -128), (-148, 130)], 2.6, 14, False); road(s, [(-150, 70 - 6), (-120, 64), (-100, 62)], 5, k=2) if False else None; trees(s, [(-142, -80 + i * 9) for i in range(5)] + [(-138, 60 + i * 9) for i in range(4)] + [(126, -20 + i * 10) for i in range(5)], 3.2)
    for x, z in ((-52, -58), (-52, 60), (30, -58), (30, 58)): mast(s, x, z, 18)
def screen(g, w, h, q=0):      # a curved radar aerial: mesh on ribs, looking to +z
    n = 8 if q == 0 else 3; X = [-w / 2 + w * i / n for i in range(n + 1)]; P = [(x, (x / w * 2) ** 2 * w * .16) for x in X]; m = 4 if q == 0 else 1; bow = lambda k: (k * 2 - 1) ** 2 * h * .14
    for a, b in zip(P, P[1:]):
        N = unit((-(b[1] - a[1]), 0, b[0] - a[0]))
        for j in range(m):
            k0, k1 = j / m, (j + 1) / m
            for e in (-1, 1): g.face([(a[0], h * k0, a[1] + bow(k0) - e * .05), (b[0], h * k0, b[1] + bow(k0) - e * .05), (b[0], h * k1, b[1] + bow(k1) - e * .05), (a[0], h * k1, a[1] + bow(k1) - e * .05)], 'fence' if q == 0 else 'galv', N * -e)
    if q == 0:
        for i, (x, z) in enumerate(P):
            for j in range(m): geo.bar(g, (x, h * j / m, z + bow(j / m) - .15), (x, h * (j + 1) / m, z + bow((j + 1) / m) - .15), .22, 'unit', caps=False)
        for a, b in zip(P, P[1:]):
            for k, c in ((0, 'red'), (.5, 'unit'), (1, 'red')): geo.bar(g, (a[0], h * k, a[1] + bow(k)), (b[0], h * k, b[1] + bow(k)), .34, c, caps=False)
        geo.bar(g, (0, .2, -.6), (0, h * .5, h * 1.15), .3, 'unit'); geo.box(g, 1.6, .7, .7, 'white', y=h * .5, z=h * 1.15, bottom=True); geo.box(g, 2.6, h * .62, 1.6, 'unit', y=0, z=-1.2); [geo.bar(g, (e * 1, h * .3, -1.4), (e * w * .4, h * .5, w * .1), .25, 'unit') for e in (-1, 1)]

@site('port', 180, .9, seed=67)
def port(s):
    # The sea is at y = 0 and lies towards +z. The quay stands Q above it.
    Q, Z = 7, 34; s.ground(156, 'gravel', 22, seed=171, square=.5, rough=.06, shape=lambda a: min(1, .5 / max(.01, sin(a))), at=(0, .1, -50), lod=2); s.blob(60, 30, 'grass', at=(-60, .3, -160), seed=3); s.blob(50, 26, 'grass', at=(80, .3, -166), seed=4)
    s.put(slope, -164, 164, -118, Z, Q, lod=2)
    for x0, x1, z0, z1 in ((-150, -92, -108, Z), (-34, 150, -108, Z), (-92, -34, -108, -74)): s.put(deckslab, x0, x1, z0, z1, Q, lod=2)
    # Dry dock between them: a floor, stepped walls, a gate, a ship being built, a gantry crane over it
    s.box(58, 1, 110, 'concrete_dark', at=(-63, 0, -20), lod=1)
    for e in (-1, 1): s.box(3, Q * .55, 106, 'concrete', at=(-63 + e * 27.4, .5, -20), lod=1); s.box(1.2, .5, 108, 'hazard', at=(-63 + e * 29.6, Q, -20), lod=0)
    s.box(58, Q + 1.5, 5, 'rust', at=(-63, -1, Z - 1), ch=.3, lod=1); warship(s, -63, 1.6, -18, 0, 86, 11, part=True); [s.box(12, 1, 2, 'wood', at=(-63, 1, -54 + i * 9), lod=0) for i in range(9)]
    with s.at(-63, Q, -34):
        for e in (-1, 1): s.bar((e * 36, 0, -9), (e * 33, 44, -2.6), 2, 'blue', 2.4); s.bar((e * 36, 0, 9), (e * 33, 44, 2.6), 2, 'blue', 2.4); s.box(3, 1.8, 24, 'dark', at=(e * 36, 0, 0), lod=0); s.bar((e * 35, 14, -7), (e * 35, 14, 7), 1.4, 'blue', lod=0)
        s.box(78, 6, 3.4, 'blue', at=(0, 44, -2.6), bottom=True, ch=.3); s.box(78, 6, 3.4, 'blue', at=(0, 44, 2.6), bottom=True, ch=.3); s.box(6, 3, 9, 'yellow', at=(-9, 50, 0), lod=1, ch=.2); s.box(5, 3, 5, 'glass', at=(33, 40, 0), top='white', bottom=True, lod=0); s.box(26, 3, 2, 'white', at=(12, 45.6, 4.5), bottom=True, lod=0)
        for a in (-12, -6): s.bar((a, 44, 0), (a, 20, 0), .3, 'dark', sides=3, lod=0)
        s.box(9, 1, 1.4, 'yellow', at=(-9, 19, 0), bottom=True, lod=0); s.spot('lamps', 0, 52, 0)
    # Building hall and warehouses
    with s.at(0, Q, 0):
        hall(s, -63, -96 - 0, 62, 34, 34, 'sheetblue', 2); [shed(s, 2 + i * 40, -88, 34, 36, 12, 4, 0, ('sheet', 'sheetbeige', 'sheetgreen')[i], 'sroof', 3, 1.4, 3, base=1.5) for i in range(3)]; hall(s, -122, -72, 44, 60, 20, 'sheet', 3)
        house(s, 132, -86, 26, 16, 16, 0, 'office', units=5); s.lathe([(3, 0), (2.6, 24), (5, 27), (5, 28)], 'concrete', 8, at=(136, 0, -52), lod=1); s.lathe([(4.8, 28), (5.6, 32), (6, 32.4), (0, 33.4)], ['glass', 'white', 'white'], 8, at=(136, 0, -52), lod=1); s.spot('lamps', 136, 36, -52)
        # Quay cranes and rails, containers, stores
        s.put(strokes, [((-30, 26), (148, 26)), ((-30, 14), (148, 14)), ((-148, 26), (-96, 26))], .8, 'bare', .15, lod=1)
        portal(s, -14, 0, 20, -.4, 44, 44, 'crane1', .1, 'yellow'); portal(s, 62, 0, 20, .5, 44, 44, 'crane2', .5, 'yellow'); portal(s, -120, 0, 20, .2, 38, 40, 'crane3', .8, 'red'); sts(s, 124, 0, 12)
        stackc(s, 112, -22, 9, 3, 4, 0, .4, 0, .15); stackc(s, 56, -28, 7, 2, 3, pi / 2, .4, 0, .15); [lorry(s, 6 + i * 6, -38, 0, 1.4, 'camo', ('canvas', 'box')[i % 2]) for i in range(4)]; [s.box(3, 2, 5, 'wood', at=(18 + i * 5, .1, -16 + (i % 2) * 7), lod=0) for i in range(5)]; truck(s, 88, 2, pi / 2, 'container'); truck(s, 30, 4, -pi / 2, 'container'); [tank(s, -140 + i * 16, -24, 6.4, 9, 'cone', 'white', i == 0) for i in range(3)]
        for i in range(24): x = -146 + i * 12.8; s.lathe([(.8, 0), (.5, .5), (.9, 1.2), (0, 1.4)], 'yellow', 6, at=(x, 0, Z - 2), lod=0) if not -92 < x < -34 else None
        for i in range(20): x = -146 + i * 15.4; s.lathe([(1.1, -5), (1.1, 0)], 'rubber', 6, at=(x, -.5, Z + .9), lod=0) if not -92 < x < -34 else None
        for x, z in ((-20, -60), (40, -58), (92, -58), (-100, -34), (148, 4)): mast(s, x, z, 26)
        pole(s, 118, -70)
    # Two piers with warships alongside
    for x in (12, 86):
        s.box(15, 2.6, 116, 'concrete', at=(x, Q - 2.6, Z + 58), top='slab', bottom=True, ch=.3, lod=2)
        for i in range(8): [s.lathe([(1, -8), (1, Q - 2.4)], 'concrete_dark', 6, at=(x + e * 5.6, 0, Z + 8 + i * 14.4), lod=0) for e in (-1, 1)]
        for i in range(6): [s.lathe([(.7, 0), (.45, .4), (.8, 1.1), (0, 1.2)], 'yellow', 6, at=(x + e * 6.4, Q, Z + 14 + i * 18), lod=0) for e in (-1, 1)]
        for e in (-1, 1): s.tube([(x + e * 4.6, Q + .5, Z), (x + e * 4.6, Q + .5, Z + 112)], .35, 'red' if e > 0 else 'galv', 5, lod=0); s.box(2.6, 2.4, 6, 'white', at=(x + e * 2, Q, Z + 40 + e * 24), ch=.1, lod=0)
        s.box(1.4, 9, 1.4, 'white', at=(x, Q, Z + 114), lod=0); s.box(1.5, 1.4, 1.5, 'redlamp' if x < 50 else 'lamp_green', at=(x, Q + 9, Z + 114), lod=0); s.spot('lamps', x, Q + 10, Z + 114)
    warship(s, 27, 0, Z + 56, 0, 92, 12); warship(s, 100, 0, Z + 48, pi, 70, 9.5); submarine(s, -2.5, 0, Z + 50)
    for x, z, a in ((-112, 66, 1.3), (54, 60, .2)): tug(s, x, z, a)
    s.spot('berth', 49, 0, Z + 70); s.spot('berth', -40, 0, Z + 70); s.spot('berth', 130, 0, Z + 70); s.spot('smoke', -63, Q + 42, -98)
def deckslab(g, x0, x1, z0, z1, y, q=0):       # quay surface in fields, with a wall to the water and a painted edge
    n, k = (max(2, round((x1 - x0) / 26)), max(2, round((z1 - z0) / 26))) if q == 0 else (1, 1); id = [[g.v((lerp(x0, x1, i / n), y, lerp(z0, z1, j / k)), (0, 1, 0), 'slab', 1) for j in range(k + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(k): g.q(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1])
    for a, b, N in (((x0, z1), (x1, z1), (0, 0, 1)), ((x0, z0), (x0, z1), (-1, 0, 0)), ((x1, z0), (x1, z1), (1, 0, 0)), ((x0, z0), (x1, z0), (0, 0, -1))):
        g.face([(a[0], y, a[1]), (b[0], y, b[1]), (b[0], y * .3, b[1]), (a[0], y * .3, a[1])], 'concrete', N); g.face([(a[0], y * .3, a[1]), (b[0], y * .3, b[1]), (b[0], -9, b[1]), (a[0], -9, a[1])], 'concrete_dark', N)
def slope(g, x0, x1, z0, z1, y, q=0):      # the bank that leads from the land up to the quay
    k = 26; O = [(x0 - k * .3, z1), (x0 - k * .5, z0 - k * .4), (x0 + 20, z0 - k), (x1 - 20, z0 - k), (x1 + k * .5, z0 - k * .4), (x1 + k * .3, z1)]; I = [(x0 + 13, z1), (x0 + 13, z0 + 10), (x0 + 22, z0 + 9.8), (x1 - 22, z0 + 9.8), (x1 - 13, z0 + 10), (x1 - 13, z1)]
    a = [g.v((p[0], .2, p[1]), (0, 1, 0), 'gravel', 0) for p in O]; m = [g.v((lerp(p[0], r[0], .3), y * .22, lerp(p[1], r[1], .3)), unit((p[0] - r[0], k * 1.6, p[1] - r[1])), 'gravel', 1) for p, r in zip(O, I)]; b = [g.v((p[0], y - .05, p[1]), (0, 1, 0), 'gravel', 1) for p in I]
    for i in range(5): g.q(a[i], a[i + 1], m[i + 1], m[i]); g.q(m[i], m[i + 1], b[i + 1], b[i])
def sts(s, x, y, z):       # container crane with its boom over the water
    m = 'red'
    with s.at(x, y, z):
        for e in (-1, 1): s.box(1.8, 44, 1.8, m, at=(e * 9, 0, 14)); s.box(1.8, 44, 1.8, m, at=(e * 9, 0, -9)); s.box(1.4, 1.6, 24, m, at=(e * 9, 12, 2.5), bottom=True, lod=0); s.bar((e * 9, 13, -9), (e * 9, 43, 14), 1, m, lod=0); s.box(1.6, 2.6, 88, m, at=(e * 3.4, 42, 22), bottom=True); s.bar((e * 7, 44, 14), (0, 64, 10), 1.2, m, lod=1); s.bar((e * 1, 64, 10), (e * 3.4, 44, 58), .5, m, sides=3, lod=0); s.bar((e * 1, 64, 10), (e * 3.4, 44, -16), .5, m, sides=3, lod=0)
        for zz in (14, -9): s.box(20, 1.8, 1.6, m, at=(0, 42.4, zz), bottom=True); s.box(20, 1.6, 1.4, m, at=(0, 12, zz), bottom=True, lod=0)
        s.box(10, 5, 9, 'white', at=(0, 44.6, -14), ch=.2, bottom=True); s.box(4, 2.6, 4, 'glass', at=(4, 38.8, 30), bottom=True, top='white', lod=0); s.box(6.2, .6, 2.6, 'yellow', at=(0, 24, 36), bottom=True, lod=0); s.box(6.1, 2.6, 2.5, 'container', at=(0, 21.3, 36), bottom=True, lod=0); [s.bar((e * 2, 42, 36), (e * 2, 24.6, 36), .18, 'dark', sides=3, lod=0) for e in (-1, 1)]; s.spot('lamps', 0, 65, 10)
def warship(s, x, y, z, ry, l, w, part=False):       # a grey ship seen from a distance; `part`: still being built
    with s.at(x, y, z, ry):
        H = l * .085; pts = [(-w * .42, -l / 2), (w * .42, -l / 2), (w * .5, -l * .2), (w * .5, l * .12), (w * .3, l * .36), (0, l / 2), (-w * .3, l * .36), (-w * .5, l * .12), (-w * .5, -l * .2)]; b = -H * .6 if not part else 0
        s.slab(pts, b, H if part else H * .9, 'hull_red' if part else 'navy', 'deck', lod=2) if not part else (s.slab(pts, 0, H * .5, 'hull_red', 'deck', lod=1), s.slab(pts, H * .5, H * 1.3, 'navy', 'deck', lod=2)); h = H * 1.3 if part else H * .9
        s.slab([(p[0] * .8, p[1] * .34 + l * .1) for p in pts], h, h + l * .055, 'navy', 'deck', lod=1); s.box(w * .62, l * .05, l * .13, 'navy', at=(0, h + l * .055, l * .15), ch=.4, lod=1); s.box(w * .63, l * .014, l * .1, 'glass', at=(0, h + l * .088, l * .172), lod=0)
        if part:
            for i in range(5): s.box(w * 1.3, .4, 1.2, 'wood', at=(0, h * (.3 + .14 * i), -l * .4 + i * l * .2), lod=0); [s.box(.3, h + 3, .3, 'yellow', at=(e * w * .62, 0, -l * .42 + i * l * .2), lod=0) for e in (-1, 1)]
            return
        s.box(w * .5, l * .05, l * .16, 'navy', at=(0, h, -l * .22), ch=.3, lod=1); s.lattice((0, h + l * .1, l * .1), (0, h + l * .26, l * .09), w * .2, w * .06, 5, 'navy', .3, .18, lod=1) ; s.box(w * .24, l * .05, l * .06, 'navy', at=(0, h + l * .05, -l * .06), ch=.3, lod=1); s.box(w * .2, .8, l * .04, 'dark', at=(0, h + l * .1, -l * .06), lod=0); s.lathe([(w * .12, 0), (w * .12, w * .1), (0, w * .2)], 'radome', 9, at=(0, h + l * .1, l * .16), lod=0)
        s.box(w * .24, w * .2, w * .34, 'navy', at=(0, h, l * .32), ch=.2, lod=0); s.bar((0, h + w * .14, l * .33), (0, h + w * .2, l * .41), .35, 'gun', lod=0); s.pad(w * .72, l * .16, 'deck', 0, at=(0, h + .1, -l * .4), lod=0); s.put(ring, w * .22, w * .27, 'white', at=(0, h + .2, -l * .4), lod=0)
def submarine(s, x, y, z):
    with s.at(x, y - 1.2, z): s.lathe([(0, -30), (1.6, -26), (3.3, -14), (3.6, 0), (3.5, 16), (2.6, 24), (1.2, 27.6), (0, 28.4)], 'black', 12, squash=.8, rx=pi / 2, lod=1); s.prism([(-4, 0), (4.4, 0), (3.4, 4.6), (-3.4, 4.6)], 1.9, 'black', at=(0, 2.4, 7), ry=-pi / 2, lod=1); s.box(7, .4, 2.4, 'black', at=(0, 4.8, 7.6), lod=0); s.bar((0, 6, 7), (0, 10.6, 7), .25, 'unit', lod=0); s.prism([(-2.6, 0), (2, 0), (-1, 4), (-2.6, 4)], .5, 'black', at=(0, 1.4, -25), ry=-pi / 2, lod=0)
def tug(s, x, z, ry):
    with s.at(x, 0, z, ry): s.slab([(-3.4, -9), (3.4, -9), (3.8, 3), (2.2, 8), (0, 10), (-2.2, 8), (-3.8, 3)], -1, 2.6, 'hull_red', 'deck', lod=1); s.box(4.8, 2.8, 7, 'white', at=(0, 2.6, 1.4), ch=.2, lod=1); s.box(3.4, 1.9, 3, 'glass', at=(0, 5.4, 2.6), top='white', lod=0); s.lathe([(.8, 5.4), (.7, 8)], 'dark', 7, at=(0, 0, -.8), lod=0)

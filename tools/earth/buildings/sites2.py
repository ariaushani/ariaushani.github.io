# Power.
from sites import *
from sites import site, ALL, circle, rect, hall, ring, oval

@site('coalplant', 260, .6, seed=31)
def coalplant(s):
    s.ground(155, 'gravel', 22, seed=91, square=.35, rough=.12, lod=2); s.blob(44, 36, 'grass', at=(112, 0, -104), seed=2); s.blob(60, 24, 'grass', at=(-60, 0, 130), seed=3); s.blob(30, 40, 'grass', at=(-132, 0, -20), seed=4); s.blob(80, 44, 'coal', at=(-76, .05, 82), seed=9, power=.6)
    road(s, [(18, 156), (18, 80), (18, 8), (18, -60), (20, -150)], 7, k=2); road(s, [(-154, 84), (-60, 82), (18, 82), (90, 84), (156, 88)], 7, k=3, y=.52)
    cooling(s, 76, -78, 33, 98); cooling(s, 118, -14, 33, 98)
    # Boiler houses with filters behind and coal bunkers before them
    for x in (-74, -30):
        s.box(34, 58, 32, 'sheetbeige', at=(x, 0, -48), top='sroof', ch=.4); s.box(34.4, 5, 32.4, 'plant', at=(x, 40, -48), topm=False, floor=5, lod=1); s.box(30, 6, 14, 'sheetbeige', at=(x, 58, -46), top='sroof', ch=.3); s.box(34.4, 1, 32.4, 'sheetblue', at=(x, 53, -48), topm=False, lod=1)
        for y in (14, 26, 38, 50): s.box(3.4, .4, 32, 'grille', at=(x + 18.6, y, -48), bottom=True, lod=0); s.box(.16, .16, 32, 'yellow', at=(x + 20.2, y + 1.4, -48), lod=0)
        for i in range(4): s.box(.7, 52, .7, 'galv', at=(x + 20, 0, -62 + i * 9.3), lod=0)
        s.box(30, 26, 24, 'galv', at=(x, 8, -88), ch=.5, bottom=True)
        for i in range(5): s.box(28.6, .6, 1, 'unit', at=(x, 34, -98 + i * 5), lod=0)
        for i in range(3):
            for j in range(2): s.prism([(-4.4, 8), (4.4, 8), (1.2, 1), (-1.2, 1)], 9, 'galv', at=(x - 9.6 + i * 9.6, 0, -94 + j * 11), lod=0)
        for a in (-14, 14):
            for b in (-99, -88, -77): s.box(.8, 9, .8, 'unit', at=(x + a, 0, b), lod=0)
        s.bar((x, 17, -100), (x, 17, -114), 9, 'galv', 8, lod=1); s.box(5, 5, 6, 'unit', at=(x + 4, 0, -108), lod=0)
    s.box(80, 44, 9, 'sheetblue', at=(-52, 0, -27), top='sroof', ch=.3); hall(s, -54, 0, 32, 106, 27, 'sheet', 4, pi / 2)
    stack(s, -52, -126, 5.4, 150, 'concrete', 3, n=20); s.bar((-74, 17, -114), (-56, 17, -124), 7, 'galv', 7, lod=1); s.bar((-30, 17, -114), (-48, 17, -124), 7, 'galv', 7, lod=1)
    # Coal yard with stacker, belts to the bunkers
    s.heap(14, 10, 'coal', long=60, at=(-88, .3, 58), seed=3, n=22, soft=False); s.heap(12, 8, 'coal', long=44, at=(-92, .3, 106), seed=4, n=20, soft=False); s.heap(11, 7, 'coal', long=18, at=(-30, .3, 106), seed=5, soft=False)
    stacker(s, -52, .4, 74, -pi / 2 + .1, 32, 1); belt(s, (-104, 5, 78), (-10, 8, 78), 2.6, 2.2); s.box(10, 14, 9, 'sheetblue', at=(-4, 0, 74), top='sroof', ch=.3); belt(s, (-4, 11, 70), (-4, 45, -24))
    rail(s, [(-150, 132), (-80, 128), (0, 128), (80, 126), (150, 120)], 4); loco(s, 18, 127.8, pi / 2, 'red')
    for i in range(6): wagon(s, -70 + i * 13.3, 128, pi / 2, 'coal')
    # Ash silos, water, switchyard, offices
    for i in range(3): s.lathe([(4.4, 6), (4.4, 22), (2, 25), (0, 25.4)], ['concrete', 'unit', 'unit'], 12, at=(-114, 0, -86 + i * 12)); s.box(6.4, 6, 6.4, 'lattice', at=(-114, 0, -86 + i * 12), topm=False, lod=1); tank(s, 38 + i * 17, 20, 6.6, 10, 'cone', 'tank', i == 0)
    yard(s, 60, 54, 56, 34, 0, 3); yard(s, 112, 54, 38, 34, 0, 2); pylon(s, 92, 112, .2, 40); pylon(s, 40, 118, .2, 40); wires(s, [(84, 10, 64), (92, 25, 112)], 3, 4); wires(s, [(40, 10, 64), (40, 25, 118)], 3, 4)
    house(s, 128, 118, 30, 12, 10, .1, 'office'); carpark(s, 104, 142, 40, 13, .1); shed(s, 44, -14, 18, 30, 8, 2.6, 0, 'sheetgreen', 'sroof', 2)
    s.tube([(20, 3, -20), (40, 3, -36), (70, 3, -48)], 1.6, 'steel', 8, lod=1); s.tube([(20, 3, -12), (60, 3, -14), (86, 3, -14)], 1.6, 'steel', 8, lod=1)
    truck(s, 21, 60, 0, 'tank'); truck(s, -40, 80, pi / 2, 'box'); trees(s, [(-104 + i * 9, 140 - i * .3) for i in range(9)], 3.8)
    for x, z in ((-110, 30), (10, 100), (30, -30), (8, 24)): mast(s, x, z, 22)

@site('gasplant', 260, .55, seed=37)
def gasplant(s):
    s.ground(142, 'gravel', 22, seed=101, square=.4, rough=.1, lod=2); s.blob(60, 26, 'grass', at=(-40, 0, 116), seed=2); s.blob(36, 60, 'grass', at=(118, 0, 20), seed=3); s.blob(50, 22, 'grass', at=(10, 0, -126), seed=5)
    road(s, [(-142, 58), (-60, 56), (30, 56), (142, 60)], 7, k=3); road(s, [(-112, 140), (-112, 56), (-112, -20), (-110, -100), (-40, -112), (60, -112), (86, -60), (88, 56), (92, 140)], 6.5, k=4, y=.52)
    s.pad(180, 126, 'slab', .3, 8, 6, soft=8, at=(-10, 0, -32))
    # Three blocks: gas turbine hall with its air intake, boiler, stack
    for i in range(3):
        with s.at(-74 + i * 50, 0, -26):
            hall(s, 0, 16, 34, 44, 20, ('sheetblue', 'sheet', 'sheetblue')[i], 2); s.box(20, 15, 11, 'sheet', at=(-2, 19, 10), top='sroof', ch=.3); s.box(20.4, 12, 1, 'grille', at=(-2, 20, 15.8), bottom=True, lod=1); s.box(24, 3, 3.4, 'unit', at=(-2, 31, 16.6), bottom=True, lod=0)
            s.bar((0, 9, -4), (0, 14, -14), 11, 'galv', 13); s.box(16, 29, 30, 'sheetbeige', at=(0, 3, -30), ch=.4, bottom=True)
            for k in range(5): s.box(16.6, .5, .7, 'galv', at=(0, 6 + k * 5, -14.8), lod=0); [s.box(.6, 30, .6, 'galv', at=(e * 8.3, 1, -44 + k * 7), lod=0) for e in (-1, 1)]
            for y in (12, 22, 32): s.box(2.6, .35, 30, 'grille', at=(9.7, y, -30), bottom=True, lod=0); s.box(.16, .16, 30, 'yellow', at=(10.9, y + 1.3, -30), lod=0)
            for k in range(3): s.lathe([(1.4, -7), (1.4, 7)], 'steel', 9, at=(0, 34, -22 - k * 8), rz=pi / 2, lod=0); s.tube([(6, 34, -22 - k * 8), (10.6, 34, -22 - k * 8), (10.6, 10, -22 - k * 8)], .45, 'steel', 5, lod=0, bend=0)
            stack(s, 0, -51, 3.3, 62, 'steel', 1, n=16, top=.95); s.box(8, 6, 5, 'unit', at=(12, 0, 0), ch=.2, lod=0); transformer(s, -8, 46, 0, 1.3); transformer(s, 6, 46, 0, 1.3)
    acc(s, 24, 96, 66, 34, 24, 5, 3); s.tube([(24, 20, 78), (24, 20, 60), (24, 9, 40), (26, 9, 14)], 2.2, 'steel', 10, lod=1)
    hall(s, 68, -14, 26, 60, 18, 'sheetbeige', 3); tank(s, 70, -74, 11, 14); tank(s, 96, -84, 9, 12, 'cone', 'steel'); [bullet(s, 100, -20 + i * 7, 2, 14, pi / 2, 'white') for i in range(3)]
    yard(s, -64, 94, 54, 40, 0, 3); pylon(s, -100, 122, .3, 38); pylon(s, -40, 128, .3, 38); wires(s, [(-76, 10, 106), (-100, 24, 122)], 2, 4); wires(s, [(-50, 10, 106), (-40, 24, 128)], 2, 4)
    # Gas comes in at the side
    for i in range(4): s.tube([(-134, 1.2, -60 + i * 4), (-104, 1.2, -60 + i * 4), (-104, 1.2, -44 + i * 3)], .6, 'pipe_yellow', 6, lod=0); s.lathe([(1.4, 0), (1.4, 5), (0, 6)], 'yellow', 9, at=(-122, 0, -60 + i * 4), lod=0)
    fence(s, rect(38, 34, -122, -52), 2.6, 9); house(s, 118, 92, 26, 12, 8, 0, 'office'); carpark(s, 116, 112, 36, 13); rack(s, -98, -84, 44, -84, 8, 6, 6, 1); rack(s, -96, 42, 46, 42, 7, 5, 5, 1)
    truck(s, -30, 58, pi / 2, 'box'); car(s, 60, 55, -pi / 2); trees(s, [(108 + (i % 2) * 8, -40 + i * 11) for i in range(8)], 3.8)
    for x, z in ((-100, 30), (48, 46), (84, 40), (-20, 66), (40, -100)): mast(s, x, z, 20)
def acc(s, x, z, w, d, h, nx, nz):     # condenser: fans under rows of tent-shaped coolers
    with s.at(x, 0, z):
        s.box(w, 1.2, d, 'galv', at=(0, h - 8, 0), bottom=True, lod=1); b = w / nx
        for i in range(nx):
            X = -w / 2 + b * (i + .5); s.prism([(-b * .46, h - 6.8), (0, h + 1.4), (b * .46, h - 6.8)], d, 'grille', 'unit', at=(X, 0, 0)); s.lathe([(1.1, -d / 2), (1.1, d / 2)], 'steel', 8, at=(X, h + 1.6, 0), rx=pi / 2, lod=1)
            for j in range(nz): s.lathe([(b * .4, h - 9.4), (b * .44, h - 8)], 'unit', 12, at=(X, 0, -d / 2 + d / nz * (j + .5)), lod=0)
        for e in (-1, 1): s.box(w, 9.4, .5, 'sheet', at=(0, h - 7, e * d / 2), bottom=True); s.box(.5, 9.4, d, 'sheet', at=(e * w / 2, h - 7, 0), bottom=True)
        for i in range(nx + 1):
            for j in range(nz + 1): s.lathe([(.8, 0), (.8, h - 8)], 'concrete', 7, at=(-w / 2 + 1 + (w - 2) * i / nx, 0, -d / 2 + 1 + (d - 2) * j / nz), lod=0)
        s.spot('smoke', 0, h + 3, 0)

@site('nuclear', 260, .7, seed=41)
def nuclear(s):
    s.ground(182, 'grass', 22, seed=111, square=.35, rough=.1, lod=2)
    s.pad(196, 150, 'slab', .3, 8, 6, soft=8, at=(-34, 0, -8)); s.pad(120, 76, 'gravel', .32, 5, 3, soft=12, at=(94, 0, -104))
    road(s, [(-34, 184), (-34, 120), (-34, 74)], 8, k=2, shoulder=None); road(s, [(-180, 96), (-100, 92), (-34, 92), (40, 92), (180, 96)], 7, k=3, y=.52, shoulder=None); road(s, [(70, 90), (74, 20), (74, -60), (40, -96), (-60, -98), (-140, -90)], 6.5, k=3, y=.5, shoulder=None, marks=False)
    cooling(s, 118, -112, 42, 122); cooling(s, 118, -14, 42, 122)
    for i, x in enumerate((-88, -14)):
        with s.at(x, 0, -30):
            s.lathe([(20.5, 0), (20.5, 40), (20.9, 40.2), (20.9, 41.6)] + dome(20.2, 17.5, 41.6, 6), 'dome', 32, lod=2); s.lathe([(21.6, 0), (21.6, 9), (20.5, 9)], 'concrete', 30, lod=1)
            for a in range(6): t = a * pi / 3 + .5; s.box(1.6, 40, 1.2, 'concrete', at=(cos(t) * 20.7, 0, sin(t) * 20.7), ry=pi / 2 - t, lod=0)
            s.put(deck, 20.4, 22, 34, 0, 2 * pi, lod=0, n=20); s.lathe([(2, 58.6), (2, 60), (0, 60.4)], 'unit', 9, lod=0)
            s.flat(34, 24, 20, 'concrete', 'bitumen', 1, .8, at=(-2, 0, -28)); s.flat(18, 32, 16, 'concrete', 'bitumen', 1, .8, at=(20, 0, -26)); s.flat(24, 18, 17, 'sheet', 'bitumen', 1, .7, at=(-28 if i == 0 else 28, 0, 6))
            with s.at(-2, 0, -28): acs(s, 30, 16, 23, 5)
            for a in (-1, 1): s.tube([(a * 6, 14, 19), (a * 6, 14, 33)], 1.3, 'steel', 8, lod=0); s.box(5, 9, 5, 'concrete', at=(a * 14, 0, 20), lod=0)
        hall(s, x, 26, 34, 62, 30, 'sheetblue', 3, pi / 2); s.box(66, 8, 9, 'concrete', at=(x, 0, 48), top='bitumen', ch=.2); [transformer(s, x - 20 + k * 20, 60, 0, 1.6) for k in range(3)]; [s.box(.8, 10, 9, 'concrete', at=(x - 30 + k * 20, 0, 60), lod=0) for k in range(4)]
    s.lathe([(2.6, 0), (2.35, 40), (2.24, 50), (2.12, 60), (2, 70), (1.6, 70)], ['white', 'red', 'white', 'red', 'dark'], 14, at=(-50, 0, -56)); s.spot('smoke', -50, 70, -56); s.spot('lamps', -50, 70, -54)
    # Cooling water pipes, tanks, diesel houses, switchyard
    s.tube([(22, 3, 26), (52, 3, 20), (76, 3, -10)], 2.4, 'concrete', 9, lod=1); s.tube([(22, 3, 34), (56, 3, 26), (84, 3, 14)], 2.4, 'concrete', 9, lod=1); [tank(s, 40, -30 - i * 18, 7, 11, 'dome', 'white', False) for i in range(3)]
    for i in range(4): s.box(16, 7, 9, 'concrete', at=(-124, 0, -60 + i * 13), top='bitumen', ch=.2); s.lathe([(.8, 7), (.8, 11)], 'dark', 7, at=(-128, 0, -60 + i * 13), lod=0)
    s.flat(46, 12, 18, 'concrete', 'bitumen', 1, .8, at=(-88, 0, -84)); s.flat(30, 9, 16, 'flats', 'bitumen', 1, .7, at=(-34, 0, -84))
    yard(s, 104, 60, 60, 38, 0, 4); pylon(s, 150, 66, pi / 2, 42); pylon(s, 156, 112, pi / 2 + .3, 42); wires(s, [(134, 11, 60), (150, 27, 66), (156, 27, 112)], 2, 4)
    # Gate, offices, two fences
    house(s, -88, 114, 46, 14, 14, 0, 'office', units=5); house(s, -124, 120, 18, 12, 8, .1, 'flats'); s.box(12, 4, 7, 'concrete', at=(-20, 0, 82), top='bitumen', ch=.2); s.box(9, .7, 13, 'white', at=(-34, 5.4, 82), bottom=True, lod=0); carpark(s, 14, 116, 60, 16, 0, .8, 2)
    F = [(-142, -104), (78, -104), (78, 84), (-142, 84)]; fence(s, F, 3, 16); fence(s, [(x * 1.05 + 1.6, z * 1.06) for x, z in F], 3, 16); [tower(s, x, z, 8) for x, z in ((-140, -102), (-140, 82), (76, 80))]
    truck(s, -60, 90, pi / 2, 'box'); car(s, 20, 94, -pi / 2); trees(s, [(-156 + i * 11, 146 - abs(i - 4) * 2) for i in range(10)] + [(56 + i * 10, 134 - i * 1.5) for i in range(9)], 4.4); pole(s, -52, 104)
    for x, z in ((-134, 0), (-50, 70), (60, 60), (-110, -96), (44, -96)): mast(s, x, z, 24)

@site('solar', 260, .7, seed=43)
def solar(s):
    s.ground(182, 'soil', 22, seed=121, square=.45, rough=.1, lod=2); s.blob(150, 60, 'grass', at=(20, 0, 80), seed=2, power=.62); s.blob(110, 80, 'grass', at=(-60, 0, -80), seed=3, power=.55); s.blob(60, 60, 'grass', at=(110, 0, -40), seed=4, power=.6)
    road(s, [(0, 184), (0, 110), (0, 0), (0, -170)], 5, 'gravel', 2, marks=False, shoulder=None); road(s, [(-176, 4), (0, 4), (176, 4)], 5, 'gravel', 2, marks=False, shoulder=None, y=.52)
    for r in range(24):
        z = -150 + r * 12.6
        if abs(z - 4) < 8: continue
        for e in (-1, 1):
            a, b = 66 if z > 90 and e < 0 else 6, (182 ** 2 - (abs(z) * .86) ** 2) ** .5 * .92 - s.r(0, 14)
            if b - a < 24: continue
            n = max(1, round((b - a) / 42)); w = (b - a) / n
            for i in range(n): s.put(table, w - 2.2, at=(e * (a + w * (i + .5)), 0, z), lod=2 if r % 2 == 0 else 1)
    # Inverter stations, substation, visitors
    for x, z in ((-90, 11), (90, 11), (-12, -84), (12, 76)): s.box(3.4, 3, 9, 'white', at=(x, .4, z), ry=0 if abs(x) < 50 else pi / 2, ch=.12, lod=1); s.box(3, 2.2, 3, 'unit', at=(x + 7, .4, z), lod=0)
    yard(s, -36, 132, 44, 34, 0, 2); house(s, -14, 104, 12, 7, 3.6, 0, 'flats', units=1); pylon(s, -58, 158, .2, 34); wires(s, [(-46, 10, 146), (-58, 21, 158)], 1, 4); car(s, -8, 116); truck(s, 1, 60, 0, 'tank'); mast(s, -8, 96, 10); mast(s, -60, 118, 10); fence(s, circle(178, 20), 2.4, 14)
def table(g, w, q=0):       # one long row of panels on posts, tilted to +z
    a, d, y = .5, 7.6, .9; y1 = y + sin(a) * d; z0, z1 = cos(a) * d / 2, -cos(a) * d / 2; n = V(0, cos(a), sin(a)); k = max(1, round(w / 14)) if q == 0 else 1
    for i in range(k):
        x0, x1 = -w / 2 + w * i / k + .15, -w / 2 + w * (i + 1) / k - .15; g.face([(x0, y, z0), (x1, y, z0), (x1, y1, z1), (x0, y1, z1)], 'solar', n)
        if q < 2: g.face([(x0, y - .12, z0), (x1, y - .12, z0), (x1, y1 - .12, z1), (x0, y1 - .12, z1)], 'unit', -n)
        if q == 0: geo.box(g, .3, (y + y1) / 2 - .2, .3, 'galv', x=(x0 + x1) / 2, topm=False)

@site('wind', 260, .7, seed=47)
def wind(s):
    s.ground(178, 'grass', 18, seed=131, square=.1, rough=.16, lod=2, fade=.6); s.blob(60, 40, 'soil', at=(-20, 0, 20), seed=2, power=.5); s.blob(50, 50, 'soil', at=(70, 0, -70), seed=3, power=.5)
    T = [(-104, -66), (-6, -104), (98, -52), (-62, 58), (72, 72)]; way = lambda p, y=.45: road(s, p, 5, 'gravel', 4, marks=False, shoulder=None, y=y)
    way([(6, 182), (4, 110), (8, 40), (-10, -30), (-8, -92)]); way([(-4, -14), (-50, -40), (-96, -60)], .5); way([(4, 60), (-30, 66), (-54, 62)], .5); way([(6, 30), (40, 60), (64, 68)], .5); way([(2, 0), (50, -20), (90, -46)], .5)
    for i, (x, z) in enumerate(T):
        s.pad(26, 18, 'gravel', .55, 2, 1, soft=5, at=(x + 9, 0, z + 9), ry=.4 * i, lod=1); s.lathe([(6.4, 0), (6, .8), (3, 1.4)], 'concrete', 14, at=(x, 0, z), lod=1); s.box(2.6, 2.6, 4.4, 'green', at=(x + 6, .4, z + 3), ch=.12, lod=0); turbine(s, x, z, 104, 50, .28, i)
        if i % 2: car(s, x + 12, z + 12, i)
    yard(s, 30, 128, 36, 30, 0, 2); house(s, 62, 134, 10, 7, 3.6, 0, 'flats', units=1); pylon(s, 54, 154, .4, 32); shed(s, -40, 122, 12, 20, 5, 2, .2, 'sheetgreen', 'sroof', 1, 0)
    trees(s, [(x, z) for x, z in ((-130 + (i * 53) % 260, -140 + (i * 97) % 280) for i in range(26)) if min(hypot(x - a, z - b) for a, b in T) > 24], 4.2)
def turbine(s, x, z, h, r, ry, i):
    with s.at(x, 0, z, ry):
        s.lathe([(2.7, .8), (2.1, h * .5), (1.5, h)], 'white', 12, lod=2, tint=.6); s.box(1.2, 2.4, .3, 'dark', at=(0, 1.2, 2.6), lod=0)
        s.prism([(-1.9, 0), (1.9, 0), (2.0, 1.6), (1.6, 3.8), (-1.6, 3.8), (-2.0, 1.6)], 12, 'white', at=(0, h - .3, -2.6), lod=1, tint=.6); s.box(1.6, .6, 2.6, 'unit', at=(0, h + 3.5, -5.6), lod=0); s.box(.5, .7, .5, 'redlamp', at=(0, h + 4.1, -7.4), lod=0); s.spot('lamps', 0, h + 4.5, -7.4)
        with s.moving(f'rotor{i + 1}', (0, h + 1.8, 5), (0, 0, 1), 'rotor', rate=.16 + i * .008, phase=i * .137):
            s.lathe([(2.0, 3.6), (1.95, 5.4), (1.3, 6.8), (0, 7.4)], 'white', 12, at=(0, h + 1.8, 0), rx=pi / 2, lod=1, tint=.6)
            for k in range(3): s.put(blade, r, at=(0, h + 1.8, 5), rz=k * 2 * pi / 3 + i * .5, lod=2, tint=.62)
def blade(g, r, q=0):       # root, twist and thin tip; a red band near the end
    S = [(1.2, 1.5, 1.4, .35), (4, 2.4, 1.0, .5), (9, 4.0, .75, .42), (18, 3.3, .5, .25), (30, 2.4, .34, .12), (42, 1.6, .2, .04), (r, .5, .08, .0)] if q == 0 else [(1.2, 2.2, 1, .4), (10, 3.8, .7, .4), (r, .6, .1, 0)] if q == 1 else [(1, 3, .4, .3), (r, .8, .1, 0)]
    rows = []
    for y, c, t, tw in S: ca, sa = cos(tw), sin(tw); rows.append([V(ca * u * c - sa * v * t, y, sa * u * c + ca * v * t) for u, v in ((-.3, 0), (.05, .5), (.7, 0), (.05, -.5))])
    for j, (A, B) in enumerate(zip(rows, rows[1:])):
        for k in range(4): a, b, c, d = A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]; n = unit(np_cross(b - a, d - a)); out = (a + b) / 2 - (A[0] + A[2]) / 2; n = n if np_dot((n[0], n[2]), (out[0], out[2])) > 0 else -n; g.face([a, b, c, d], 'red' if q == 0 and j == 4 else 'white', n)

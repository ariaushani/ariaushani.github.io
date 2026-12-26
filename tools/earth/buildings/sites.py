import math
from math import sin, cos, pi, hypot, atan2
from site_ import Site
from props import *
import geo
from geo import noise, fbm, lerp, spline
ALL = {}
def site(name, metre, size, **kw):
    def wrap(fn):
        def make(): s = Site('b_' + name if name not in ('scaffold', 'rubble') else name, 1 / metre, size, **kw); fn(s); return s
        ALL[name] = make; return fn
    return wrap
def circle(r, n, x=0, z=0, a0=0): return [(x + cos(a0 + 2 * pi * i / n) * r, z + sin(a0 + 2 * pi * i / n) * r) for i in range(n)]
def rect(w, d, x=0, z=0): return [(x - w / 2, z - d / 2), (x + w / 2, z - d / 2), (x + w / 2, z + d / 2), (x - w / 2, z + d / 2)]

@site('refinery', 260, .65, seed=3)
def refinery(s):
    s.ground(168, 'gravel', 23, seed=4, square=.25, lod=2); 
    for x, z, a, b, m in ((-60, 100, 50, 30, 'dirt'), (100, -95, 45, 35, 'dirt'), (90, 95, 40, 30, 'grass'), (-110, 40, 30, 45, 'grass'), (0, -120, 60, 25, 'grass')): s.blob(a, b, m, at=(x, 0, z), seed=int(x + 300))
    s.pad(112, 104, 'slab', .3, 6, 6, at=(-52, 0, -30))
    road(s, [(-160, 36), (-100, 36), (0, 36), (80, 36), (168, 40)], 8, k=3); road(s, [(12, 160), (12, 90), (12, 36), (12, -40), (12, -100), (0, -160)], 8, k=3, y=.5); road(s, [(12, -92), (-60, -92), (-120, -90), (-124, -40), (-120, 36)], 6, k=3, marks=False, y=.4)
    # The process units
    column(s, -70, -52, 3.6, 58, 'steel', 6, .62); column(s, -57, -52, 2.6, 46, 'tank', 5); column(s, -47, -52, 2.1, 52, 'steel', 5, .5); column(s, -38, -50, 1.8, 37, 'tank', 4); column(s, -84, -50, 2.2, 41, 'steel', 4); column(s, -30, -52, 1.5, 44, 'steel', 4)
    column(s, -92, -12, 3.0, 34, 'tank', 3); column(s, -82, -12, 1.7, 48, 'steel', 5)
    frame(s, -56, -70, 44, 11, 21, 3, 6, 2); frame(s, -94, -70, 18, 14, 27, 4, 3, 2); frame(s, -64, -8, 22, 13, 18, 3, 3, 2); frame(s, -20, -72, 14, 14, 30, 4, 3, 3)
    rack(s, -104, -34, 2, -34, 7, 8, 8, 2); rack(s, -44, -30, -44, 26, 7, 6, 6, 2); rack(s, 2, -34, 2, -86, 6, 5, 5, 1); rack(s, 20, 18, 150, 18, 4, 5, 5, 1); rack(s, -44, 24, 20, 24, 6, 5, 5, 1)
    aircooler(s, -76, -34, 24, 7, 13, 5); aircooler(s, -24, -34, 24, 7, 13, 5); furnace(s, -18, -4, 0, 1, 52); furnace(s, -2, -6, 0, .85, 58)
    for i in range(5): bullet(s, -100 + i * 6, 14, 1.8, 15, 0, 'tank')
    s.box(24, 14, 13, 'sheet', at=(-66, 0, 16), top='sroof', ch=.2); s.box(10, 8, 9, 'concrete', at=(-26, 0, 17), top='bitumen', ch=.15); s.box(7, 9, 7, 'brick', at=(-100, 0, -6), ch=.1)
    for i in range(16): s.lathe([(.7, 0), (.7, 2.4), (.5, 2.8), (0, 2.9)], s.pick('steel', 'unit', 'green', 'blue'), 7, at=(-100 + s.r(0, 100), 0, s.pick(-40, -27, -60) + s.r(-1, 1)), lod=0)
    # The tank farm
    for x, z, r, h, k in ((48, -18, 18, 15, 'float'), (92, -18, 18, 15, 'float'), (134, -20, 15, 14, 'cone'), (48, -64, 17, 15, 'cone'), (90, -64, 17, 16, 'float'), (128, -60, 12, 13, 'cone'), (60, -108, 14, 14, 'cone'), (96, -106, 13, 14, 'dome')): tank(s, x, z, r, h, k); s.tube([(x, 1, z + r), (x, 1, z + r + 4), (x + 8, 1, z + r + 4)], .35, 'galv', lod=0)
    for x, z, w, d in ((48, -18, 43, 43), (92, -18, 43, 43), (133, -20, 37, 43), (48, -64, 43, 44), (90, -64, 40, 44), (128, -62, 34, 40)): bund(s, x, z, w, d, 'soil', 1.4, 1.6)
    ball(s, 44, 66, 9); ball(s, 68, 66, 9); ball(s, 92, 66, 9); bund(s, 68, 66, 78, 30, 'concrete', 1.2, .5)
    for i in range(3): tank(s, 118 + i * 15, 62, 5.5, 12, 'dome', 'steel')
    # Loading, offices, flare
    s.pad(62, 26, 'asphalt', .4, 3, 2, at=(-68, 0, 60)); s.box(44, .7, 13, 'sroof', at=(-66, 7, 60), bottom=True, ch=.2)
    for i in range(5): s.box(.6, 7, .6, 'white', at=(-86 + i * 10, 0, 60), lod=0); s.box(1.2, 2.2, 5, 'unit', at=(-86 + i * 10, 0, 60), lod=0)
    for i in range(4): truck(s, -81 + i * 10, 60, s.pick(0, pi), 'tank')
    house(s, -72, 100, 40, 13, 12, .1, 'flats'); house(s, -36, 104, 16, 16, 8, 0, 'office', units=4); carpark(s, -60, 82, 46, 13, .05, .7)
    truck(s, 50, 38, pi / 2, 'tank'); truck(s, -14, 34, -pi / 2, 'box'); car(s, 100, 39, pi / 2); car(s, 14, 70, 0); car(s, 10, -60, pi)
    flare(s, 122, 112, 92); rack(s, 20, 40, 122, 106, 2.4, 3, 2.4, 1, .28, 12)
    for x, z in ((-108, -96), (12, 20), (-110, 30), (28, -90), (150, 34), (26, 50)): mast(s, x + 3, z)
    trees(s, [(-100 + i * 7, 126 - i * .6) for i in range(11)], 3.6)

@site('farm', 260, .7, seed=5)
def farm(s):
    s.ground(182, 'grass', 20, seed=9, square=.35, rough=.12, lod=2)
    Q = [([(-160, -128), (-70, -150), (-62, -62), (-172, -58)], 'wheat', 1.1), ([(-58, -152), (44, -160), (46, -66), (-52, -62)], 'crop', .8), ([(54, -160), (140, -120), (150, -50), (54, -64)], 'plough', 0), ([(-176, -46), (-60, -50), (-56, 30), (-178, 34)], 'crop', .5),
         ([(-172, 46), (-56, 42), (-52, 140), (-128, 140)], 'plough', 0), ([(-42, 88), (40, 90), (44, 166), (-44, 164)], 'wheat', 1.1), ([(54, 92), (140, 84), (120, 140), (56, 164)], 'crop', 1.4), ([(92, -40), (166, -42), (172, 60), (96, 72)], 'wheat', .15)]
    for q, m, h in Q: s.put(field, inset(q, 2.5), m, h, .3, 5, 5, lod=2)
    road(s, [(4, 182), (2, 86), (-2, 40), (0, -54), (4, -100)], 5, 'soil', 3, marks=False, shoulder=None); road(s, [(-180, 38), (-90, 36), (0, 36), (80, 80), (170, 72)], 4.4, 'soil', 3, marks=False, shoulder=None, y=.55); road(s, [(-178, -53), (-54, -56), (50, -62), (160, -44)], 4, 'soil', 3, marks=False, shoulder=None, y=.5)
    s.pad(92, 74, 'gravel', .35, 5, 4, soft=6, at=(24, 0, -6))
    # The yard: barn, open sheds, house, silos
    with s.at(2, 0, -22):
        s.gable(20, 8.5, 38, 7.5, 'red', 'sroof', over=1.2, vent=1.4); door(s, 0, 19, 0, 6.5, 7, 'white'); door(s, 10, 0, pi / 2, 5, 5, 'white')
        for i in (0, 1, 3, 4): s.box(.1, 1.4, 1.8, 'glass', at=(10.05, 4.6, -14 + i * 7), lod=0)
    shed(s, 34, -30, 22, 40, 7, 3.4, 0, 'sheetgreen', 'sroof', 2, 0, 3); shed(s, 60, -14, 18, 46, 6, 2.6, 0, 'sheetbeige', 'roofdark', 2, 0, 0)
    for i in range(4): bin_(s, 14 + i * 11.5, 9, 4.9, 13)
    s.bar((9, 16.5, 9), (56, 16.5, 9), .7, 'galv', lod=0); s.lattice((8, 0, 9), (8, 22, 9), 2, 1.6, 6, 'galv', .22, .12); s.tube([(8, 21.5, 9), (14, 16, 9)], .3, 'galv', lod=0)
    tank(s, 66, 32, 9, 4.5, 'float', 'concrete', False); tank(s, 48, 30, 5, 8, 'dome', 'green', False)
    with s.at(-24, 0, 10, .15):
        s.gable(11, 6, 16, 4.4, 'cream', 'tiles', over=.8); s.gable(8, 3.4, 8, 3, 'cream', 'tiles', over=.6, at=(-8.5, 0, -2), ry=pi / 2); s.box(1.2, 3.2, 1.2, 'brick', at=(2.4, 8.4, -4), lod=0)
        for y in (1.2, 4): [s.box(.1, 1.5, 1.2, 'glass', at=(5.53, y, z), lod=0) for z in (-5, 0, 5)]; [s.box(1.2, 1.5, .1, 'glass', at=(x, y, 8.03), lod=0) for x in (-3, 3)]
    s.blob(24, 20, 'grass', at=(-28, .3, 14), seed=3); trees(s, [(-40, 0), (-42, 12), (-38, 24), (-30, 28), (-16, 26), (-40, -10), (-14, -4)], 4.4)
    for i in range(9): s.lathe([(1.5, -1.3), (1.5, 1.3), (0, 1.3)], 'wheat', 9, at=(104 + (i * 37) % 58, 1.7, -30 + (i * 53) % 84), rz=pi / 2, ry=s.r(0, 3), lod=0)
    for i in range(12): s.lathe([(0, -1.3), (1.4, -1.3), (1.4, 1.3), (0, 1.3)], 'wheat', 8, at=(40 + (i % 6) * 2.9, 1.7 + (i // 6) * 2.5, 52), rz=pi / 2, ry=pi / 2, lod=0)
    tractor(s, -104, 92, 1.45); tractor(s, 14, -6, .4, 'green', None); tractor(s, -2, 112, 0, 'red', 'trailer', .7); combine(s, -110, -98, 1.7); car(s, -8, 20, .3); truck(s, 20, 24, pi / 2, 'box')
    hedge = [(-56, -148), (-55, -118), (-56, -88)] + [(-60 + i * 1.2, -40 + i * 16) for i in range(5)] + [(48, -150 + i * 15) for i in range(6)] + [(50, 100 + i * 14) for i in range(5)] + [(-48, 60 + i * 15) for i in range(6)]
    trees(s, hedge, 3.8); trees(s, [(166, -46), (150, 78), (-178, 40), (-172, -52), (-150, 40), (92, 80), (80, 84)], 5)

@site('well', 260, .6, seed=8)
def well(s):
    s.ground(152, 'soil', 22, seed=21, square=.2, rough=.2, lod=2); s.blob(60, 40, 'gravel', at=(70, 0, 40), seed=4); s.blob(45, 40, 'sand', at=(-90, 0, 80), seed=6); s.blob(50, 30, 'grass', at=(100, 0, -90), seed=7)
    J = [(-78, -62, .3), (-6, -92, -.25), (76, -48, .5), (-92, 34, -.4), (-14, 86, .15)]; way = lambda p, w=5, y=.42: road(s, p, w, 'gravel', 4, marks=False, shoulder=None, y=y)
    way([(150, 4), (60, 0), (0, -10), (-60, -20), (-104, -56), (-130, -70)], 5.5, .45); way([(0, -10), (-6, 40), (-14, 82), (-20, 140)]); way([(20, -4), (10, -50), (-4, -86)]); way([(-60, -20), (-84, 6), (-92, 30)]); way([(80, 0), (84, -20), (78, -40)])
    for i, (x, z, a) in enumerate(J):
        s.pad(34, 40, 'gravel', .5, 2, 2, soft=4, at=(x, 0, z), ry=a, lod=1); pumpjack(s, x, z, a, 2.2, i * .21, i + 1, ('yellow', 'red', 'yellow', 'blue', 'yellow')[i]); s.box(3, 2.4, 2.4, 'unit', at=(x + 11, .3, z - 12), ch=.1, lod=0)
        s.tube([(x, 1, z + 9), (x * .6 + 24, 1, z * .6 + 18), (52, 1, 34)], .35, 'pipe', 4, lod=0, bend=0)
    # Where the oil is gathered
    s.pad(84, 62, 'gravel', .5, 5, 4, soft=5, at=(76, 0, 42))
    for i in range(6): tank(s, 56 + (i % 3) * 19, 28 + (i // 3) * 19, 7.4, 12, 'cone', 'tank' if i < 4 else 'steel', i % 2 == 0)
    bund(s, 75, 37.5, 60, 42, 'soil', 1.6, 1.8)
    for i in range(3): bullet(s, 108, 22 + i * 7, 2, 13, pi / 2, 'white')
    for i in range(2): column(s, 106 + i * 6, 54, 1.3, 17, 'tank', 2)
    frame(s, 104, 66, 12, 7, 8, 1, 3, 2); shed(s, 44, 66, 12, 18, 5.5, 1.6, pi / 2, 'sheetblue', 'sroof', 2, 0); house(s, 22, 62, 9, 5, 3.4, .1, 'flats', 'bitumen', units=1)
    truck(s, 74, 5, -pi / 2, 'tank'); truck(s, 40, 48, .1, 'tank'); car(s, 24, 54, 1.2); car(s, 28, 55, 1.3); rack(s, 96, 34, 96, 66, 2.4, 4, 3, 1, .3, 8); flare(s, 130, 84, 34); rack(s, 112, 58, 129, 82, 1.6, 2, 1.4, 1, .25, 10)
    # A drilling rig at work on the next well
    with s.at(34, 0, -98, -.3):
        s.pad(40, 34, 'gravel', .5, 2, 2, soft=4, lod=1); s.box(12, 5, 12, 'lattice', topm=False, lod=1); s.box(13, .6, 13, 'grille', at=(0, 5, 0), bottom=True); s.lattice((0, 5.6, 0), (0, 44, 0), 8, 2, 8, 'white', .34, .18); s.box(2.6, 1.6, 2.6, 'red', at=(0, 44, 0), bottom=True, lod=1); s.tube([(0, 6, 0), (0, 40, 0)], .2, 'gun', 4, lod=0); s.box(5, 2.8, 5, 'sheetblue', at=(-4, 5.6, 0), lod=0)
        for i in range(3): bullet(s, -14 + i * 3.4, 13, 1.3, 9, 0, 'blue')
        for i in range(2): s.box(3, 2.8, 8, 'white', at=(-16, 0, -10 + i * 9.5), ch=.1, lod=0)
        for i in range(8): s.bar((9 + i * .5, .7, -9), (9 + i * .5, .7, 5), .35, 'gun', sides=3, lod=0)
        s.spot('lamps', 0, 45, 0)
    for x, z in ((44, 14), (114, 70), (-70, -44)): mast(s, x, z)
    for i in range(10): s.leafy(s.r(1.4, 2.6), s.r(1.6, 2.6), 'leaf2', 'trunk', seed=i, at=(s.r(-130, 130), 0, s.pick(-120, 118) + s.r(-9, 9)), lod=0)
    s.spot('smoke', 110, 18, 54)

@site('rig', 150, .6, seed=2)
def rig(s):
    # Sea level is y = 0. Two steel jackets, joined by a bridge.
    def jacket(x, z, w, d, top):
        f = lambda y: 1.16 - .2 * (y + 14) / (top + 14)
        with s.at(x, 0, z):
            for a in (-1, 0, 1):
                for b in (-1, 1): s.bar((a * w / 2 * 1.16, -14, b * d / 2 * 1.16), (a * w / 2 * .96, top, b * d / 2 * .96), 2.2, 'yellow'); s.bar((a * w / 2 * f(-2), -2, b * d / 2 * f(-2)), (a * w / 2 * f(1.5), 1.5, b * d / 2 * f(1.5)), 2.5, 'dark', lod=0)
            for y0, y1 in ((-2, 8), (8, top)):
                for e in (-1, 1):
                    B = lambda u, y, v, Y: s.bar((u * w / 2 * f(y), y, e * d / 2 * f(y)), (v * w / 2 * f(Y), Y, e * d / 2 * f(Y)), .9, 'yellow', sides=3, lod=0)
                    for p, r in ((-1, 0), (0, 1)): B(p, y0, r, y1); B(r, y0, p, y1); B(p, y0 + 1, r, y0 + 1)
                    for k in (-1, 1): s.bar((e * w / 2 * f(y0), y0, k * d / 2 * f(y0)), (e * w / 2 * f(y1), y1, -k * d / 2 * f(y1)), .9, 'yellow', sides=3, lod=0)
    def rails(w, d, y):
        for e in (-1, 1):
            for h in (.6, 1.2): s.bar((-w / 2, y + h, e * d / 2), (w / 2, y + h, e * d / 2), .16, 'yellow', sides=3, lod=0); s.bar((e * w / 2, y + h, -d / 2), (e * w / 2, y + h, d / 2), .16, 'yellow', sides=3, lod=0)
    def boat(x, y, z, ry): s.lathe([(0, -3.6), (1.3, -2.9), (1.6, 0), (1.3, 2.9), (0, 3.6)], 'red', 8, at=(x, y, z), rx=pi / 2, ry=ry, lod=0, tint=.9)
    jacket(-14, -6, 50, 40, 18)
    with s.at(-14, 0, -6):
        for y, w, d, h in ((18, 62, 50, 1.6), (26, 60, 48, 1.2), (34, 62, 52, 1.6)): s.box(w, h, d, 'unit' if y > 18 else 'yellow', top='deck', at=(0, y, 0), bottom=True, ch=.25, lod=2); rails(w, d, y + h)
        for i in range(7):
            for e in (-1, 1): s.box(.9, 16, .9, 'yellow', at=(-27 + i * 9, 18, e * 21), topm=False, lod=0)
        s.box(44, 6.2, 30, 'sheetbeige', at=(-4, 19.6, -2)); s.box(38, 6.6, 34, 'unit', at=(-6, 27.2, -2))
        for i in range(9): bullet(s, -24 + i * 6, s.pick(16, 18), 1.5, 7, s.pick(0, pi / 2), s.pick('tank', 'steel', 'green'), s.pick(19.6, 27.2), True); bullet(s, -24 + i * 6, -19, 1.4, 6, pi / 2, s.pick('tank', 'steel'), s.pick(19.6, 27.2), True)
        for i in range(6): s.tube([(27, 20 + i * 1.1, -20), (27, 20 + i * 1.1, 20)], .35, s.pick('pipe', 'pipe_yellow', 'red'), 5, lod=0)
        # Top deck: derrick, pipes, modules, cranes
        s.box(17, 7, 17, 'sheet', at=(-8, 35.6, -6), top='deck', ch=.3); s.lattice((-8, 42.6, -6), (-8, 90, -6), 13, 3.4, 9, 'white', .62, .36); s.box(5, 3, 5, 'red', at=(-8, 90, -6), bottom=True); s.box(1.6, 5, 1.6, 'yellow', at=(-8, 66, -6), bottom=True, lod=0); s.tube([(-8, 42, -6), (-8, 86, -6)], .3, 'gun', 4, lod=0); s.box(8, 6, 6, 'sheetblue', at=(-8, 42.6, 3), ch=.2, lod=0)
        for i in range(11): s.bar((8 + i * .9, 36.4, -21), (8 + i * .9, 36.4, 3), .55, 'rust', sides=3, lod=0)
        s.box(12, 5, 10, 'unit', at=(-23, 35.6, -18), ch=.3); s.box(9, 7, 7, 'sheetbeige', at=(-24, 35.6, 14), ch=.3); s.box(7, 4, 9, 'red', at=(22, 35.6, -18), ch=.2)
        for i in range(3): s.lathe([(1.3, 35.6), (1.1, 47), (.9, 47)], ['steel', 'dark'], 9, at=(-28 + i * 3.4, 0, -4), lod=1)
        for i in range(4): s.lathe([(1.6, 35.6), (1.6, 41), (0, 42)], s.pick('tank', 'steel'), 9, at=(-12 + i * 4.4, 0, 17), lod=0)
        for i in range(5): s.box(6, 2.6, 2.5, 'container', at=(9 + (i % 2) * 6.6, 35.6 + (i // 4) * 2.6, 13 + (i // 2 % 2) * 3.2), ch=.1, lod=0)
        s.spot('smoke', -28, 47, -4); crane_ped(s, 27, 35.6, 18, 30, 'crane1', .1, .5); crane_ped(s, -28, 35.6, 22, 26, 'crane2', .6, -2.4)
        for e in (-1, 1): boat(e * 32.6, 24, 8, 0); s.bar((e * 31, 28.5, 8), (e * 33.4, 28.5, 8), .4, 'white', lod=0)
    s.lattice((-45, 35, -26), (-78, 66, -46), 4.4, 1.8, 8, 'white', .42, .24, 3); s.tube([(-45, 35, -26), (-78, 66, -46), (-79, 69, -46.6)], .4, 'steel', 5, lod=0); s.spot('flare', -79, 70, -46.6)
    # Living quarters and helicopter deck on their own jacket
    jacket(56, 4, 26, 26, 20)
    with s.at(56, 0, 4):
        s.box(36, 1.6, 36, 'yellow', top='deck', at=(0, 20, 0), bottom=True, ch=.25, lod=2); rails(36, 36, 21.6); s.box(28, 15, 24, 'flats', at=(0, 21.6, 0), top='deck', floor=3)
        for y in (26.6, 31.6): s.box(28.4, .5, 24.4, 'white', at=(0, y, 0), topm=False, lod=0)
        s.box(12, 3.4, 8, 'glass', at=(-6, 36.6, -6), top='white', ch=.2); s.lattice((-10, 40, -8), (-10, 58, -8), 1.6, .7, 6, 'red', .16, .1, 3, lod=1); s.spot('lamps', -10, 58, -8)
        s.lathe([(8, -1.2), (12.5, .2), (12.5, 1.2), (0, 1.2)], ['unit', 'white', 'deck'], 8, at=(8, 38.6, 8), a0=pi / 8, lod=2); s.put(ring, 7.6, 8.3, 'yellow', at=(8, 39.95, 8), lod=1)
        for x, w, d in ((-1.9, .8, 5.6), (1.9, .8, 5.6), (0, 3.2, .8)): s.box(w, .08, d, 'white', at=(8 + x, 39.86, 8), lod=0)
        for a in (0, .8, 1.6, 2.4, -.8): s.bar((8 + cos(a) * 9, 38, 8 + sin(a) * 9), (6 + cos(a) * 4, 33, 6 + sin(a) * 4), .5, 'white', sides=3, lod=0)
        for i in range(8): s.box(.3, .3, .3, 'lamp_green', at=(8 + cos(i * pi / 4) * 12, 39.8, 8 + sin(i * pi / 4) * 12), lod=0)
        for e in (-8, 0, 8): boat(e, 23.4, -19.2, pi / 2)
    s.lattice((17, 33, 0), (39, 25, 2), 3, 3, 6, 'yellow', .34, .2); s.bar((17, 27.6, 14), (39, 23, 10), 2.6, 'grille', .4, lod=1)
    for i in range(3): s.tube([(17, 25 - i * .9, 16), (39, 21.6 - i * .5, 12)], .4, 'pipe', 5, lod=0)
    for p in ((-22, 94, -12), (17, 40, 20), (-44, 40, -30)): s.spot('lamps', *p)
    # A supply boat alongside
    with s.at(-12, 0, 48, pi / 2 + .1):
        s.slab([(-5, -17), (5, -17), (5.4, 8), (3.4, 15), (0, 19), (-3.4, 15), (-5.4, 8)], -2, 3.2, 'red', 'deck'); s.slab([(-5, 5), (5, 5), (4.2, 13), (0, 17.5), (-4.2, 13)], 3.2, 6.4, 'white', 'white'); s.box(7, 3, 5.6, 'white', at=(0, 6.4, 8.5), ch=.2, lod=0); s.box(7.1, 1.3, 5.7, 'glass', at=(0, 8.6, 8.5), top='white', lod=0); s.lathe([(.2, 9), (.1, 14)], 'white', 4, at=(0, 0, 8), lod=0)
        for i in range(4): s.box(2.4, 2.4, 5.8, 'container', at=(-2.4 + (i % 2) * 4.6, 3.2, -13 + (i // 2) * 6.6), lod=0)
def ring(g, r0, r1, m, n=20, q=0):      # a flat painted ring
    for i in range(n): a, b = 2 * pi * i / n, 2 * pi * (i + 1) / n; g.face([(cos(a) * r0, 0, sin(a) * r0), (cos(a) * r1, 0, sin(a) * r1), (cos(b) * r1, 0, sin(b) * r1), (cos(b) * r0, 0, sin(b) * r0)], m, (0, 1, 0))

@site('gasfield', 260, .6, seed=11)
def gasfield(s):
    s.ground(152, 'gravel', 22, seed=31, square=.3, rough=.12, lod=2); s.blob(46, 40, 'grass', at=(-100, 0, 92), seed=3); s.blob(60, 24, 'grass', at=(10, 0, 128), seed=4); s.blob(40, 50, 'soil', at=(-108, 0, -60), seed=5); s.blob(40, 30, 'grass', at=(110, 0, -98), seed=8)
    road(s, [(10, 156), (10, 60), (10, 0), (10, -60), (10, -140)], 7, k=2); road(s, [(-150, 14), (-60, 14), (10, 14), (80, 14), (150, 18)], 7, k=2, y=.5)
    # Wellheads, each in its fence
    for x, z in ((-118, -96), (-82, -104), (-46, -110), (-122, -58), (-84, -64), (-46, -68)):
        with s.at(x, 0, z): s.pad(22, 22, 'slab', .4, 1, 1, lod=1); xmas(s, 0, 0, 1.7); s.box(3, 2.2, 2, 'unit', at=(7, 0, -6), lod=0); fence(s, rect(22, 22), 2.4, 11); s.tube([(0, 2.6, 0), (6, 2.6, 0), (6, .8, 0), (6, .8, 16)], .4, 'pipe_yellow', 5, lod=0, bend=0)
    for z in (-86, -46): s.tube([(-122, .8, z), (-20, .8, z)], .6, 'pipe_yellow', 6, lod=1); s.tube([(-20, .8, z), (-20, .8, -30), (34, .8, -30)], .6, 'pipe_yellow', 6, lod=0, bend=0)
    # Slug catcher: long pipes side by side
    for i in range(9): s.tube([(34 + i * 3.2, 2.2, -112), (34 + i * 3.2, 1.8, -44)], 1.15, 'tank', 8, caps=True, lod=1 if i % 2 == 0 else 0)
    for z in (-112, -78, -46): s.box(30, 1, 1, 'concrete', at=(47, 0, z), lod=0)
    for z, y in ((-112, 3.6), (-42, 2)): s.tube([(32, y, z), (62, y, z)], 1.0, 'tank', 8, caps=True, lod=1)
    # Treating: columns, heaters, coolers
    for i, (x, h, r) in enumerate(((78, 30, 2.4), (87, 34, 2.4), (96, 24, 1.8), (104, 28, 1.6))): column(s, x, -84, r, h, ('steel', 'tank', 'steel', 'tank')[i], 3)
    frame(s, 92, -64, 30, 11, 12, 2, 4, 2); furnace(s, 122, -56, 0, .62, 34); aircooler(s, 88, -46, 36, 9, 6, 5); rack(s, 28, -30, 130, -30, 5, 6, 6, 1); rack(s, 72, -30, 72, 40, 5, 5, 5, 1)
    # Compressor halls
    for i in range(3):
        shed(s, 40, 34 + i * 24, 18, 36, 9, 3, pi / 2, ('sheetblue', 'sheet', 'sheetblue')[i], 'sroof', 2, 1.4, 3, base=1.2); s.box(8, 5, 6, 'unit', at=(64, 0, 34 + i * 24), ch=.2, lod=0)
        for j in range(3): s.lathe([(.9, 0), (.8, 15), (.6, 15)], ['steel', 'dark'], 8, at=(27 + j * 12, 0, 45.4 + i * 24), lod=1 if j == 0 else 0)
    s.spot('smoke', 40, 16, 58); ball(s, 104, 46, 9); ball(s, 104, 74, 9)
    for i in range(5): bullet(s, 122, 34 + i * 7, 2, 18, pi / 2, 'white')
    house(s, -24, 44, 30, 13, 7, 0, 'office', units=5); house(s, -52, 40, 16, 12, 4.5, 0, 'flats', units=2); carpark(s, -38, 66, 44, 14); yard(s, -92, 46, 44, 34, 0, 3); shed(s, -58, 96, 16, 26, 6, 2, .1, 'sheetbeige', 'sroof', 1)
    truck(s, 13, 90, 0, 'tank'); truck(s, -30, 12, -pi / 2, 'box'); car(s, 8, -30, pi); flare(s, -14, -126, 58); flare(s, -4, -122, 44)
    for x, z in ((20, -36), (22, 24), (-10, 32), (72, 92), (124, -40)): mast(s, x, z)
    trees(s, [(-120 + i * 8, 122 - i * 1.0) for i in range(9)], 3.4)

# ---- Mines
def mine(s, faces, floor, outer, load, seed, cut, R=118, at=(-30, 0, -34), rim=24):
    s.ground(182, outer, 22, seed=seed, square=.15, rough=.2, lod=2); s.blob(70, 40, 'gravel', at=(96, 0, 40), seed=seed); s.blob(60, 60, floor if floor in ('soil', 'mud') else 'gravel', at=(50, 0, 80), seed=seed + 1)
    s.put(pit, R, rim, 5, faces, outer, floor, cut=cut, seed=seed, at=at, lod=2)
@site('mine_coal', 260, .7, seed=13)
def mine_coal(s):
    c = .62; mine(s, ['rock', 'coal', 'soil', 'coal', 'rock'], 'soil', 'soil', 'coal', 41, c)
    P = V(-30, 0, -34); d = lambda a, r: (P[0] + cos(a) * r * 1.15, P[2] + sin(a) * r)
    road(s, [d(c, 6), d(c, 40), d(c, 80), d(c - .05, 125), (120, 60), (178, 62)], 13, 'soil', 4, marks=False, shoulder=None, y=1.2); road(s, [(100, 52), (60, 96), (20, 130), (10, 178)], 8, 'gravel', 4, marks=False, shoulder=None, y=.7)
    s.heap(13, 6, 'coal', seed=3, long=16, at=(d(2.9, 20)[0], .5, d(2.9, 20)[1]), soft=False); digger(s, d(3.4, 26)[0], .6, d(3.4, 26)[1], 2.2, 2.0, -.6, 'crane1', 'yellow'); digger(s, d(-.7, 22)[0], .6, d(-.7, 22)[1], -.4, 1.6, .5, 'crane2', 'red')
    x, z = d(.2, 12); hauler(s, x, .6, z, 1.2, 'coal', 1.25); x, z = d(c, 58); hauler(s, x, 1.3, z, pi / 2 - c, 'coal', 1.25); x, z = d(c + .06, 112); hauler(s, x, 1.3, z, -pi / 2 - c, 'dark', 1.25); hauler(s, 112, 1.3, 62, pi / 2, 'coal', 1.25)
    # Coal handling: crusher, belts, stock, loading silos over the railway
    s.pad(116, 60, 'gravel', .5, 5, 4, soft=8, at=(96, 0, -34)); s.blob(56, 34, 'coal', at=(102, .5, -38), seed=8, power=.8)
    for x, z, r, h, l in ((74, -44, 15, 10, 22), (118, -46, 15, 11, 20), (96, -14, 11, 7, 24)): s.heap(r, h, 'coal', long=l, at=(x, .3, z), seed=int(x), soft=False)
    stacker(s, 96, .4, -48, -pi / 2, 30, 1); belt(s, (60, 5, 26), (60, 18, -18)); s.box(12, 21, 10, 'sheetblue', at=(60, 0, -24), top='sroof', ch=.3); s.box(16, 9, 13, 'sheet', at=(60, 0, 32), top='sroof', ch=.3); belt(s, (66, 18, -24), (128, 34, -78)); belt(s, (62, 14, -30), (94, 9, -46), 2.6, 2.2)
    for x, z in ((134, -84), (150, -84)): s.lathe([(7.2, 8), (7.2, 34), (0, 38)], ['concrete', 'sroof'], 18, at=(x, 0, z)); [s.box(1.4, 8, 1.4, 'concrete', at=(x + a * 5, 0, z + b * 5), topm=False, lod=0) for a in (-1, 1) for b in (-1, 1)]
    s.box(26, 6, 7, 'sheetblue', at=(142, 37, -84), top='sroof', ch=.2, bottom=True); rail(s, [(60, -110), (110, -94), (142, -84), (178, -72)], 5)
    for i in range(5): x, z = 70 + i * 13.4, -107 + i * 4.0; wagon(s, x, z, pi / 2 - .30, 'coal')
    loco(s, 158, -78.6, pi / 2 - .3, 'red')
    # Offices, workshop, dumps
    shed(s, 126, 20, 34, 22, 10, 3, 0, 'sheetgreen', 'sroof', 3, 1.2, 2); house(s, 96, 14, 20, 10, 7, 0, 'flats'); carpark(s, 70, 66, 34, 13, -.5); tank(s, 152, 34, 6, 8); hauler(s, 146, .5, 14, 0, 'dark', 1.2); hauler(s, 158, .5, 14, 0, 'dark', 1.2)
    for x, z, r, h, l, m in ((-96, 96, 40, 17, 46, 'rock'), (-28, 128, 26, 11, 40, 'soil'), (-150, 40, 24, 13, 10, 'rock')): s.heap(r, h, m, long=l, at=(x, 0, z), seed=int(r), n=22, flat_top=1, soft=False, lod=1)
    basin(s, 30, 100, 46, 26, 'water'); mast(s, 84, 30); mast(s, 110, -62); mast(s, *d(c, 40)); s.spot('smoke', 60, 22, -24); s.spot('lamps', 142, 44, -84)

@site('mine_iron', 260, .7, seed=17)
def mine_iron(s):
    c = 2.3; mine(s, ['ore', 'ore', 'soil', 'ore', 'ore'], 'soil', 'soil', 'ore', 53, c, 122, (34, 0, -30), 26)
    P = V(34, 0, -30); d = lambda a, r: (P[0] + cos(a) * r * 1.15, P[2] + sin(a) * r)
    road(s, [d(c, 4), d(c, 40), d(c, 84), d(c, 128), (-120, 96), (-178, 92)], 13, 'soil', 4, marks=False, shoulder=None, y=1.2); road(s, [(-100, 88), (-60, 118), (0, 126), (60, 130), (100, 176)], 8, 'gravel', 4, marks=False, shoulder=None, y=.7)
    digger(s, d(-.9, 24)[0], .6, d(-.9, 24)[1], 2.0, 2.2, .3, 'crane1', 'yellow'); digger(s, d(.8, 26)[0], .6, d(.8, 26)[1], .3, 1.8, -.5, 'crane2', 'yellow'); s.heap(12, 6, 'ore', long=12, seed=5, at=(d(-1.2, 32)[0], .4, d(-1.2, 32)[1]), soft=False)
    for a, r, h, l in ((-.4, 6, .3, 'ore'), (c, 50, -pi / 2 + 3.9, 'ore'), (c + .05, 92, pi / 2 - c + pi, 'dark'), (c - .03, 128, pi / 2 - c, 'ore')): x, z = d(a, r); hauler(s, x, 1.3, z, h if r < 10 else (pi / 2 - c if l == 'ore' else -pi / 2 - c), l, 1.3)
    # Crushers, screens, pellet plant, ore yard
    s.pad(150, 56, 'gravel', .5, 6, 3, soft=8, at=(6, 0, 118)); s.box(18, 13, 16, 'concrete', at=(-84, 0, 60), top='bitumen', ch=.3); s.box(14, 6, 12, 'sheet', at=(-84, 13, 60), top='sroof', ch=.2); belt(s, (-76, 10, 66), (-40, 24, 92)); s.box(20, 28, 16, 'sheetbeige', at=(-34, 0, 98), top='sroof', ch=.3); belt(s, (-24, 22, 100), (18, 13, 108)); s.box(12, 16, 11, 'sheet', at=(22, 0, 108), top='sroof', ch=.3); belt(s, (-34, 20, 108), (-20, 12, 138))
    for x, z, r, h, l in ((52, 112, 15, 10, 40), (52, 140, 14, 9, 36), (-8, 142, 13, 8, 18)): s.heap(r, h, 'ore', long=l, at=(x, .3, z), seed=int(x + z), soft=False)
    stacker(s, 88, .4, 126, -pi / 2 - .35, 36, 1.05); belt(s, (28, 12, 110), (84, 5, 126), 2.6, 2.2)
    shed(s, -56, 128, 24, 40, 14, 4, .1, 'sheetgreen', 'sroof', 2, 1.6, 2); stack(s, -76, 122, 2, 48, 'concrete', 2); [tank(s, -96 - i * 17, 122, 7.4, 6, 'float', 'concrete', False) for i in range(2)]
    rail(s, [(178, 118), (120, 152), (60, 160), (-20, 160), (-70, 158)], 5)
    for i in range(6): wagon(s, -10 + i * 13.2, 160, pi / 2, 'ore')
    loco(s, 72, 159.6, pi / 2, 'green')
    house(s, -128, 62, 26, 11, 7, .1, 'flats'); shed(s, -134, 28, 24, 34, 11, 3, pi / 2, 'sheetbeige', 'sroof', 2, 1.2, 2); carpark(s, -116, 80, 34, 12, .05); tank(s, -108, 36, 6, 8); hauler(s, -112, .5, 14, .4, 'dark', 1.25); hauler(s, -126, .5, 8, .4, 'dark', 1.25)
    for x, z, r, h, l, m in ((-96, -78, 42, 18, 44, 'rock'), (-134, -28, 26, 12, 20, 'ore')): s.heap(r, h, m, long=l, at=(x, 0, z), seed=int(r), n=22, flat_top=1, soft=False, lod=1)
    mast(s, -60, 84); mast(s, 30, 130); mast(s, *d(c, 40)); s.spot('lamps', -34, 30, 98)

@site('mine_deep', 260, .7, seed=19)
def mine_deep(s):
    s.ground(182, 'gravel', 22, seed=61, square=.2, rough=.16, lod=2); s.blob(60, 50, 'soil', at=(-110, 0, -90), seed=2); s.blob(60, 40, 'sand', at=(90, 0, -110), seed=3); s.blob(40, 30, 'grass', at=(-120, 0, 90), seed=4)
    road(s, [(0, 182), (0, 90), (0, 20), (-20, -40), (-90, -70), (-176, -76)], 7.5, k=3); road(s, [(-176, 30), (-80, 28), (0, 28), (90, 30), (176, 40)], 7, k=3, y=.52)
    # Head frame over the shaft, with its winding house
    with s.at(-62, 0, -24):
        s.box(26, 12, 20, 'sheet', at=(0, 0, 0), top='sroof', ch=.3); s.lattice((0, 10, 0), (0, 62, 0), 13, 7, 7, 'red', .8, .42)
        for a in (-1, 1): s.bar((a * 5, 1, 44), (a * 3.2, 56, 2), 1.3, 'red'); s.bar((a * 5, 1, 44), (a * -3.2, 30, 20), .5, 'red', lod=0)
        s.bar((-5, 30, 21), (5, 30, 21), .7, 'red', lod=0); s.box(11, 1, 11, 'grille', at=(0, 60, 0), bottom=True, lod=1); s.box(12, 7, 6, 'sheetblue', at=(0, 65, 0), top='sroof', bottom=True, ch=.2)
        for a in (-1, 1): s.lathe([(4.6, -.35), (5, 0), (4.6, .35), (4.2, 0)], 'dark', 20, at=(a * 1.7, 60, 0), rz=pi / 2, lod=1); [s.bar((a * 1.7, 60, 0), (a * 1.7, 60 + cos(k * pi / 3) * 4.6, sin(k * pi / 3) * 4.6), .22, 'dark', sides=3, lod=0) for k in range(6)]; s.bar((a * 1.7, 64.5, 1.5), (a * 1.7, 8, 58), .16, 'dark', sides=3, lod=0); s.bar((a * 1.7, 56, 3.5), (a * 1.7, 6, 57), .16, 'dark', sides=3, lod=0)
        s.gable(18, 9, 16, 3, 'brick', 'sroof', at=(0, 0, 64), lod=1); belt(s, (13, 9, 0), (48, 26, -20)); s.spot('lamps', 0, 74, 0); s.spot('smoke', -12, 14, 60)
    # Ore bin, mill, leaching, thickeners, drying
    s.box(16, 30, 14, 'sheetbeige', at=(-10, 0, -48), top='sroof', ch=.3); belt(s, (-2, 22, -52), (30, 17, -62)); shed(s, 54, -60, 36, 56, 16, 5, pi / 2, 'sheetblue', 'sroof', 3, 1.8, 4); shed(s, 46, -26, 22, 46, 11, 3.4, pi / 2, 'sheet', 'sroof', 2, 1.4, 3); stack(s, 88, -44, 1.6, 44, 'steel')
    for i in range(6): tank(s, 24 + (i % 6) * 12.4, 8, 5, 10, 'cone', 'steel' if i % 2 else 'tank', i % 3 == 0)
    for x, z, r in ((112, -66, 17), (150, -58, 14), (112, -26, 14)): s.lathe([(r, 0), (r, 4), (r * .96, 4), (r * .96, 3)], 'concrete', 26, at=(x, 0, z)); s.lathe([(r * .96, 3), (0, 3)], 'leach' if r == 17 else 'water', 24, at=(x, 0, z)); s.bar((x - r, 4.8, z), (x + r, 4.8, z), 1.4, 'galv', .5, lod=1); s.box(2.4, 2.4, 2.4, 'blue', at=(x, 5, z), lod=0); s.bar((x - r, 5.9, z + .8), (x + r, 5.9, z + .8), .12, 'yellow', sides=3, lod=0)
    # Leaching ponds with banks
    for i, (x, z, w, d_, m) in enumerate(((58, 78, 46, 52, 'leach'), (110, 80, 46, 50, 'water'), (60, 134, 48, 42, 'water'), (112, 132, 44, 40, 'leach'))): basin(s, x, z, w, d_, m)
    for x, z, r, h, l in ((-114, -104, 28, 16, 34), (-56, -118, 18, 9, 26)): s.heap(r, h, 'pale', long=l, at=(x, 0, z), seed=int(r), n=22, flat_top=r > 20, soft=False)
    digger(s, -82, .4, -102, 1.2, 1.7, .4, 'crane1'); hauler(s, -60, .6, -62, 2.5, 'pale', 1.0); hauler(s, -110, .6, -72, 1.6, 'pale', 1.0)
    # Offices, yard with drums, fence
    house(s, -76, 78, 34, 12, 10, 0, 'office'); house(s, -110, 72, 22, 11, 7, 0, 'flats'); carpark(s, -84, 100, 50, 13); shed(s, -40, 82, 18, 26, 7, 2.4, 0, 'sheetgreen', 'sroof', 2)
    for i in range(24): s.lathe([(.9, 0), (.9, 2), (0, 2)], s.pick('yellow', 'yellow', 'blue'), 7, at=(-26 + (i % 6) * 2.2, .3, 62 + (i // 6) * 2.3), lod=0)
    rack(s, 20, -8, 96, -8, 5, 5, 5, 1); rack(s, 88, -8, 88, 46, 4, 4, 4, 1); truck(s, 3, 60, pi, 'box'); truck(s, 40, 26, pi / 2, 'tank'); car(s, -40, 30, -pi / 2); [mast(s, x, z) for x, z in ((-30, 10), (30, 44), (86, 104), (-96, -30), (12, -70))]
    trees(s, [(-140 + i * 8, 112 + i * 1.4) for i in range(10)], 3.6)
def basin(s, x, z, w, d, m, h=2.6):      # a pond inside earth banks
    with s.at(x, 0, z): s.put(banks, w, d, h, lod=1); s.put(field, rect(w - 8, d - 8), m, 0, 1.6, 1, 1, lod=2, tint=.05)
def banks(g, w, d, h, m='soil', q=0):
    def loop(k, r, y, n=3): return [(cx * (w / 2 + k - r) + cos((a + i / n) * pi / 2) * r, y, cz * (d / 2 + k - r) + sin((a + i / n) * pi / 2) * r) for cx, cz, a in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for i in range(n + 1)]
    R = [(loop(5, 9, 0), m, 0), (loop(4, 8, .3), m, 1), (loop(-1.5, 5, h), m, 1), (loop(-3.5, 4, h), 'gravel', 1), (loop(-5.5, 3, 1.5), 'rubber', 1)]
    for (A, _, sa), (B, mm, sb) in zip(R, R[1:]):
        n = len(A); ia, ib = [], []
        for i in range(n): N = np_cross(V(*A[(i + 1) % n]) - V(*A[i - 1]), V(*B[i]) - V(*A[i])); N = unit(N) if np_len3(N) > 1e-6 else V(0, 1, 0); N = N if N[1] > 0 else -N; ia.append(g.v(A[i], N, mm, sa)); ib.append(g.v(B[i], N, mm, sb))
        for i in range(n): j = (i + 1) % n; g.q(ia[i], ia[j], ib[j], ib[i])
@site('steelworks', 260, .7, seed=23)
def steelworks(s):
    s.ground(182, 'gravel', 23, seed=71, square=.35, rough=.12, lod=2); stains(s, [(-120, -90), (-60, -130), (20, -120), (-140, 0), (90, 40), (-20, 20), (60, -30)], 'mud', 26, .6); s.blob(40, 30, 'grass', at=(140, 0, 120), seed=3)
    road(s, [(176, 86), (90, 84), (0, 84), (-90, 84), (-178, 80)], 7.5, k=3); road(s, [(36, 178), (36, 84), (36, 0), (36, -70), (40, -176)], 7, k=3, y=.52)
    # Two blast furnaces with their stoves, dust catchers and skip hoists
    for i, x in enumerate((-66, -14)):
        with s.at(x, 0, -34, 0, 1.12):
            s.box(26, 9, 26, 'concrete', top='grille', ch=.3); s.box(34, 13, 17, 'sheetblue', at=(0, 0, 20), top='sroof', ch=.3); s.box(1.2, 5, 9, 'hot', at=(17.1, .5, 20), lod=0); s.box(4.6, .5, 16, 'fire', at=(17.6, .15, 21), lod=0)
            s.lathe([(6.6, 9), (7.6, 14), (7.4, 20), (5.2, 36), (5.4, 39), (3, 43), (2.2, 50)], ['hot', 'hot', 'rust', 'rust', 'hot', 'rust'], 20); s.lathe([(8.4, 16), (8.6, 17), (8.4, 18)], 'hot', 20, lod=0)
            for a in range(4): s.box(1.2, 48, 1.2, 'rust', at=(cos(a * pi / 2 + .78) * 10.4, 5, sin(a * pi / 2 + .78) * 10.4), lod=1)
            for y in (24, 33, 43, 52): s.box(17, .5, 17, 'grille', at=(0, y, 0), bottom=True, lod=1); [s.box(17.4, .14, .14, 'yellow', at=(0, y + 1.5, e * 8.6), lod=0) for e in (-1, 1)]
            for a in (-1, 1): s.tube([(a * 1.6, 47, 0), (a * 5, 56, -2), (0, 66, -4)], 1.0, 'rust', 8, lod=1)
            s.tube([(0, 65, -4), (0, 66, -10), (0, 26, -30)], 1.7, 'rust', 9); s.lathe([(1.2, 3), (5.2, 9), (5.2, 24), (2, 29), (1.7, 32)], 'rust', 14, at=(0, 0, -30)); [s.box(.8, 9, .8, 'rust', at=(a * 4, 0, -30 + b * 4), lod=0) for a in (-1, 1) for b in (-1, 1)]
            s.bar((16, 1, -30), (3, 53, -4), 3.4, 'rust', 2.2); s.bar((16.5, 2.4, -30), (3.5, 54.4, -4), 1.6, 'galv', .3, lod=0)
            for j in range(3): s.lathe([(4, 0), (4, 33), (4.2, 34), (3.2, 38.4), (1.2, 40), (0, 40.2)], ['rust', 'rust', 'hot', 'hot', 'hot'], 14, at=(-23, 0, -14 + j * 10.5)); s.tube([(-19, 6, -14 + j * 10.5), (-12, 14, -10 + j * 8), (-8, 16, 0)], .8, 'rust', 6, lod=0)
            s.spot('smoke', 0, 66, 0); s.spot('lamps', 8, 54, 8)
        stack(s, x - 42 if i == 0 else x + 24, -62, 2.4, 78, 'concrete', 3)
    # Coke ovens: a long dark battery with chimneys, quench tower, coal bunker
    with s.at(-122, 0, -88, .12):
        s.box(15, 13, 84, 'iron_dark', ch=.3); [s.box(.5, 11, 1.2, 'rust', at=(e * 7.7, .8, -40 + i * 5), lod=0) for i in range(17) for e in (-1, 1)]; [s.lathe([(.7, 13), (.6, 17)], 'dark', 6, at=(e * 5, 0, -38 + i * 8.4), lod=0) for i in range(10) for e in (-1, 1)]; s.tube([(-6.4, 17, -42), (-6.4, 17, 42)], 1.1, 'rust', 7, lod=1); s.box(5, 6, 8, 'rust', at=(12, 0, 14), lod=0); s.box(7, 5, 9, 'yellow', at=(0, 13, -12), lod=0); s.box(13, 30, 13, 'concrete', at=(20, 0, 34), top='dark', ch=.4); s.box(14, 34, 14, 'concrete', at=(0, 0, -50), top='sroof', ch=.3); s.spot('smoke', 20, 32, 34); s.box(1.2, 6, 5, 'fire', at=(7.9, 2, 4), lod=0)
    stack(s, -152, -78, 3, 92, 'brick', 0); stack(s, -148, -52, 2.6, 80, 'concrete', 3)
    # Steel shop and rolling mills
    hall(s, 86, -92, 62, 74, 40, 'sheetblue', 5); hall(s, 86, -40, 44, 118, 21, 'sheet', 4, pi / 2); hall(s, 88, 14, 40, 122, 18, 'sheetbeige', 4, pi / 2); hall(s, 96, 54, 30, 100, 14, 'sheet', 3, pi / 2)
    for i in range(3): s.lathe([(2.6, 38), (2.2, 62), (1.8, 62)], ['steel', 'dark'], 12, at=(66 + i * 16, 0, -112)); s.spot('smoke', 66 + i * 16, 62, -112)
    s.tube([(66, 48, -112), (52, 48, -112), (44, 20, -100), (44, 8, -90)], 2, 'rust', 8, lod=1)
    s.lathe([(17, 0), (17, 30), (12, 34), (0, 36)], ['sheetblue', 'unit', 'unit'], 26, at=(-134, 0, 50)); [s.box(.8, 32, .8, 'galv', at=(-134 + cos(a * pi / 6) * 17.4, 0, 50 + sin(a * pi / 6) * 17.4), lod=0) for a in range(12)]
    # Ore and coal yard with stackers
    for i, (z, m) in enumerate(((112, 'ore'), (136, 'coal'), (158, 'ore'))): s.heap(11.5, 8.5, m, long=74 - i * 14, at=(-62 + i * 4, .3, z), seed=i + 2, n=20, soft=False); s.heap(10, 7, 'coal' if m == 'ore' else 'rock', long=22, at=(8, .3, z), seed=i + 9, soft=False)
    stacker(s, -74, .4, 124, pi / 2 - .5, 34, 1); stacker(s, -30, .4, 148, -pi / 2 + .3, 30, 1); belt(s, (-104, 4, 124), (-104, 24, 40)); belt(s, (-104, 24, 40), (-78, 40, -6)); s.box(12, 27, 10, 'sheetblue', at=(-104, 0, 38), top='sroof', ch=.3); belt(s, (-98, 18, 34), (-34, 32, -4), 3, 2.6)
    # Rails, ladle wagons, slabs
    rail(s, [(-178, 14), (-90, 12), (0, 8), (24, -10), (30, -60), (40, -150)], 5); rail(s, [(-170, 24), (-60, 22), (20, 22), (120, -8), (178, -14)], 4)
    for i in range(4): x = -76 + i * 17; s.lathe([(.6, -6), (2.2, -3), (2.2, 3), (.6, 6)], 'hot', 9, at=(x, 3.6, 12.2 - i * .8), rx=pi / 2, ry=pi / 2, lod=0); s.box(3, 1, 12, 'dark', at=(x, 1, 12.2 - i * .8), ry=pi / 2, lod=0)
    loco(s, -2, 8, pi / 2, 'yellow'); [wagon(s, 60 + i * 13, 13 - i * 3.3, pi / 2 + .26, 'flat') for i in range(0)]
    s.pad(90, 26, 'slab', .5, 4, 2, at=(98, 0, 108)); [s.box(s.r(8, 11), .9 * s.pick(1, 2, 3), 2.2, 'rust', at=(60 + (i % 7) * 12.4, .5, 100 + (i // 7) * 7), lod=0) for i in range(21)]; [s.lattice((56 + e * 0, 0, 96 + e * 12 + 12), (56, 13, 96 + e * 12 + 12), 2, 2, 3, 'yellow', .3, .2, lod=0) for e in (-1, 1)]; s.box(2.6, 2.4, 27, 'yellow', at=(56, 13, 108), bottom=True, lod=1)
    house(s, 132, 146, 40, 13, 14, -.1, 'office'); carpark(s, 88, 146, 38, 14, 0, .8); truck(s, 60, 86, -pi / 2, 'flat'); truck(s, -30, 82, pi / 2, 'box'); [mast(s, x, z, 24) for x, z in ((28, 30), (-40, 90), (30, -110), (150, 90), (-100, 0))]
    rack(s, -88, -66, 26, -66, 12, 4, 6, 1, .7, 14); trees(s, [(112 + i * 7, 166 - i * 3) for i in range(7)], 4)
# A big industrial hall with raised roof lights and wall bands.
def hall(s, x, z, w, d, h, wall='sheet', vents=4, ry=0, roof='sroof'):
    with s.at(x, 0, z, ry):
        n = max(1, round(w / 24)); b = w / n
        for i in range(n):
            X = -w / 2 + b * (i + .5); s.gable(b, h, d, b * .09, wall, roof, over=.1, thick=.2, at=(X, 0, 0)); s.box(4.4, 2.2, d * .86, 'plant', at=(X, h + b * .09 - .3, 0), top=roof, floor=2.8, lod=1); door(s, X, d / 2, 0, 8, min(9, h * .6)); door(s, X, -d / 2, pi, 8, min(9, h * .6))
        s.box(w + .4, 1.6, d + .4, 'concrete', topm=False, lod=0); s.box(w + .3, 2.6, d + .3, 'glass', at=(0, h * .55, 0), topm=False, lod=0)
        for i in range(vents):
            for e in (-1, 1): s.box(3, 2.6, 4, 'unit', at=(e * w * .42, h, -d / 2 + d * (i + .5) / vents), ch=.15, lod=0)

@site('fab', 260, .65, seed=29)
def fab(s):
    s.ground(168, 'grass', 22, seed=81, square=.4, rough=.1, lod=2)
    s.pad(236, 158, 'asphalt', .3, 7, 5, at=(2, 0, -22)); road(s, [(-22, 170), (-22, 110), (-22, 62)], 9, k=2, shoulder=None); road(s, [(-164, 82), (-90, 78), (0, 78), (90, 78), (166, 86)], 8, k=3, y=.52, shoulder=None)
    # The clean hall: long white block, slanted trusses on the roof, dense plant
    with s.at(-38, 0, -44):
        s.flat(128, 25, 82, 'white', 'bitumen', 1.4, 1.2); s.box(128.4, 3.2, 82.4, 'office', at=(0, 13, 0), topm=False, lod=1); s.box(128.4, 1.4, 82.4, 'accent', at=(0, 21.6, 0), topm=False, lod=1); s.box(128.5, 2, 82.5, 'unit', topm=False, lod=0)
        for i in range(6):
            for j in range(3): x, z = -52 + i * 20.8, -28 + j * 20; s.box(13, 4.2, 7, 'unit', at=(x, 23.6, z), ch=.25, lod=1 if j == 1 else 0); [s.lathe([(1.5, 27.8), (1.5, 28.5), (1.2, 28.5), (1.2, 28), (0, 28)], ['unit', 'unit', 'dark', 'dark'], 9, at=(x + k, 0, z), lod=0) for k in (-4, 0, 4)]
        for j in (-18, 2, 22): s.box(120, 1.6, 2.4, 'galv', at=(0, 24.4, j), lod=0)
        for i in range(9): s.lathe([(1.0, 23.6), (1.0, 34), (.8, 34)], ['steel', 'dark'], 8, at=(-60 + i * 4.4, 0, -36), lod=0)
        s.spot('smoke', -42, 34, -36)
    with s.at(70, 0, -56): s.flat(64, 21, 58, 'white', 'bitumen', 1.4, 1); s.box(64.4, 3, 58.4, 'office', at=(0, 11, 0), topm=False, lod=1); acs(s, 60, 50, 19.6, 12); s.box(64.5, 2, 58.5, 'unit', topm=False, lod=0); s.box(12, 4.5, 6, 'glass', at=(-38 + .4, 9, 6), top='white', bottom=True, lod=1)
    # Offices with a glass front
    s.flat(72, 17, 17, 'office', 'bitumen', 1.2, .8, trim='white', at=(-60, 0, 26)); acs(s, 20, 10, 15.8, 4); s.slab([(-14, 16), (14, 16), (20, 26), (14, 37), (-14, 37), (-20, 26)], 0, 13, 'office', 'white'); s.box(20, .6, 9, 'white', at=(0, 5, 41), bottom=True, ch=.1, lod=1); [s.box(.4, 5, .4, 'white', at=(a, 0, 44), lod=0) for a in (-9, 9)]
    # Gases, water, power
    for i in range(4): s.lathe([(2.6, 0), (2.6, 17), (2, 18.6), (0, 19.2)], 'tank', 12, at=(76 + i * 8, 0, 2), lod=1 if i % 2 == 0 else 0)
    column(s, 112, 2, 2, 34, 'white', 3); s.box(9, 40, 7, 'white', at=(118, 0, -10), ch=.3); [bullet(s, 78 + i * 6, 18, 2, 14, 0, 'white') for i in range(4)]
    cells(s, 82, -98, 6, 11, 12, 8, 0, 2); s.flat(40, 14, 24, 'sheet', 'bitumen', at=(28, 0, 26)); acs(s, 1, 1, 14, 0); [s.box(4, 3, 7, 'unit', at=(14 + i * 7, 13.1, 26), ch=.2, lod=0) for i in range(5)]
    for i in range(6): s.box(3.4, 3.4, 8.6, 'white', at=(12 + i * 6, 0, 46), ch=.15, lod=0); s.lathe([(.5, 3.4), (.5, 7)], 'steel', 6, at=(12 + i * 6, 0, 44), lod=0)
    rack(s, 26, -14, 26, 10, 10, 6, 6, 1); rack(s, 30, -20, 74, -4, 9, 5, 5, 1); yard(s, -132, -84, 34, 32, 0, 2)
    # Car parks, trees, pond
    carpark(s, -72, 112, 74, 32, 0, .85, 4); carpark(s, 34, 112, 74, 32, 0, .75, 4); s.put(oval, 26, 12, 'pond', at=(112, .35, 112), ry=.4)
    trees(s, [(-116 + i * 12, 92) for i in range(8)] + [(0 + i * 12, 92) for i in range(7)] + [(-116 + i * 12, 133) for i in range(8)] + [(-4 + i * 12, 134) for i in range(8)] + [(92 + i * 9, 130 - i * 3) for i in range(5)] + [(-140, -40 + i * 14) for i in range(7)], 3.6)
    for i in range(3): truck(s, 40 + i * 16, 60, pi / 2 if i else -pi / 2, 'box')
    pole(s, 6, 56); [mast(s, x, z, 14) for x, z in ((-40, 76), (60, 76), (-72, 112), (34, 112), (116, 30))]; fence(s, [(-154, -116), (128, -116), (134, 66)], 2.6, 14, False)
def oval(g, a, b, m, q=0):
    n = 20 if q == 0 else 10; g.face([(cos(2 * pi * i / n) * a * (1 + .1 * cos(6 * pi * i / n)), 0, sin(2 * pi * i / n) * b) for i in range(n)], m, (0, 1, 0))

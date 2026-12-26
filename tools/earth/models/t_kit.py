import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def thing(k):
    k.box((0, 1, 0), (3, .8, 6), top=(.9, .85))
    k.hull([(-1, 1.4, -1), (1, 1.4, -1), (1, 1.4, 1.5), (-1, 1.4, 1.5), (-.7, 2.1, -1), (.7, 2.1, -1), (.7, 2.1, .8), (-.7, 2.1, .8)], 'accent')
    with k.part('turret', 'turret', (0, 1.4, 0)):
        with k.part('barrel', 'barrel', (0, 1.8, 1), (1, 0, 0)): k.cyl((0, 1.8, 1), (0, 1.8, 5), .1, mat='gun'); k.spot('muzzle', (0, 1.8, 5))
    with k.mirror():
        cs = [(-2.4, .5, .4), (2.4, .6, .4)] + [(z, .4, .4) for z in (-1.5, -.5, .5, 1.5)]
        for i, (z, y, r) in enumerate(cs): k.wheel((1.4, y, z), r, .4, 'sprocket' if i == 0 else 'road')
        k.track(1.4, .5, cs, .1, .18)
    if k.fine: k.rail([(-1, 1.4, -2.8), (1, 1.4, -2.8)], .5, .03)
    k.truss((0, 1.4, -2), (0, 5, -2), .4, .03); k.ball((0, 2.3, 0), .4, 'radome', half=True); k.tube([(1.2, 1.4, 2), (1.2, 2, 2), (1.2, 2, 0)], .08, 'pipe')
build('t_kit', thing, length=.34, out=HERE + '/out')

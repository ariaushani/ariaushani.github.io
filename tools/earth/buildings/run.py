# python run.py name[,name…] [shot] : build the sites named, print their size, take pictures with my own quick look.
import sys, time, os, importlib, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import look, mats
from site_ import occlusion
import sites4 as sites
names = sys.argv[1].split(','); views = sys.argv[2] if len(sys.argv) > 2 else 'a'
if names == ['all']: names = list(sites.ALL)
for name in names:
    t = time.time(); s = sites.ALL[name](); L = s.level(0); print(name, 'tris', len(L['T']), 'verts', len(L['P']), 'extent', np.abs(L['P']).max(0).round(3), 'parts', len(s.parts), 'spots', {k: len(v) for k, v in s.spots.items()}, round(time.time() - t, 1), 's')
    for q in (1, 2): Q = s.level(q); print('   level', q, len(Q['T']))
    t = time.time(); ao = occlusion(L); print('   light', round(time.time() - t, 1), 's')
    R = s.size
    for v in views:
        if v == '-': continue
        look.scene(); look.floor((.36, .40, .24) if name not in ('rig',) else (.08, .2, .28), -.002, kind='sea' if name == 'rig' else 'ground')
        if v in '12': Q = s.level(int(v)); look.add(Q, occlusion(Q))
        else: look.add(L, ao)
        p = dict(a=dict(dist=R * 4.6, pitch=42, heading=25), b=dict(dist=R * 3.1, pitch=36, heading=-35, target=(0, .05, 0)), c=dict(dist=R * 5, pitch=80, heading=0), d=dict(dist=R * 4.6, pitch=40, heading=205), e=dict(dist=R * 1.6, pitch=24, heading=60, target=(R * .2, .05, 0)))
        p['1'] = p['2'] = p['a']; look.shoot(f'{os.path.dirname(os.path.abspath(__file__))}/pic/{name}_{v}.jpg', **p[v])

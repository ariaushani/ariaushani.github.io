# python export.py name[,name…] | all : build, light and write the model files.
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np, mats, sites4 as sites
from site_ import occlusion
def make(name):
    s = sites.ALL[name](); levels = []
    for q in range(3):
        L = s.level(q); L['O'] = occlusion(L, rays=(40, 28, 20)[q]); 
        wild = L['A'].max(initial=-1); assert wild < len(s.parts); levels.append(L)
    spots = {k: v for k, v in s.spots.items()}
    return mats.kit.write(s.name, levels, [dict(p, kind=p['kind']) for p in s.parts], spots, extra=dict(radius=s.size))
if __name__ == '__main__':
    for n in (list(sites.ALL) if sys.argv[1] == 'all' else sys.argv[1].split(',')): make(n)

"""Which models use a look: who.py rows"""
import sys, os, glob, kit, numpy as np
ids = [i for i, r in enumerate(kit.TABLE) if r[4] == sys.argv[1]]
for f in sorted(glob.glob(kit.OUT + '/*.bin')):
    h, L = kit.read(f); u = [kit.TABLE[i][0] for i in ids if (L[0]['M'] == i).any()]
    if u: print(os.path.basename(f), u)

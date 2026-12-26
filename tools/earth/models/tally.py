"""Where the triangles of a model go: tally.py name [level]"""
import sys, kit, numpy as np, collections
h, L = kit.read(f'{kit.OUT}/{sys.argv[1]}.bin'); l = L[int(sys.argv[2]) if len(sys.argv) > 2 else 0]; t = l['T'][:, 0]
print(collections.Counter(kit.TABLE[m][0] for m in l['M'][t]).most_common(14)); print(collections.Counter(h['parts'][a]['name'] if a >= 0 else 'body' for a in l['A'][t]).most_common(14))

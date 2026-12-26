import sys, traceback, collections; sys.dont_write_bytecode = True
import site_, inspect
orig = site_.Site.put; who = {}
def put(s, fn, *a, **kw):
    p = orig(s, fn, *a, **kw); f = sys._getframe(1); names = []
    while f and len(names) < 4:
        if f.f_code.co_filename.endswith(('props.py', 'sites.py', 'sites2.py', 'sites3.py', 'sites4.py')): names.append(f.f_code.co_name)
        f = f.f_back
    who[id(p)] = (names[0] if names else '?') + ':' + fn.__name__; return p
site_.Site.put = put
import sites4 as sites
for n in sys.argv[1].split(','):
    who.clear(); s = sites.ALL[n](); c = collections.Counter(); k = collections.Counter(); tot = 0
    for p in s.pieces: t = len(s.build(p, 0)[4]); c[who[id(p)]] += t; k[who[id(p)]] += 1; tot += t
    print(n, tot, '|', ', '.join(f'{a} {b} ({k[a]})' for a, b in c.most_common(26)))

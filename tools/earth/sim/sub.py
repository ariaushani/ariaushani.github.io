# sub.py: reads pairs from stdin as python literal: [(file, [(old, new), ...]), ...]
import sys, ast
for p, pairs in ast.literal_eval(sys.stdin.read()):
    p='/home/user/ariaushani.github.io/play/earth/'+p; s=open(p).read()
    for a,b in pairs:
        if a not in s: print('MISSING in',p.split('/')[-1],':',a[:100]); continue
        s=s.replace(a,b)
    open(p,'w').write(s)

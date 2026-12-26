# Look at a piece of the world: python3 see.py out.png lat0 lon0 lat1 lon1 [scale] (north west, south east corner), from the coast raster with cities
import sys, json, numpy as np
from PIL import Image, ImageDraw
O='/tmp/claude-0/s/666865733579/scratchpad/earth/world/out/'
f,a,b,c,d=sys.argv[1],*map(float,sys.argv[2:6]); k=int(sys.argv[6]) if len(sys.argv)>6 else 6
co=np.load(O+'coast.npy',mmap_mode='r'); br=np.load(O+'bridge.npy',mmap_mode='r'); h=np.load(O+'height.npy',mmap_mode='r'); own=np.load(O+'own.npy',mmap_mode='r')
y0,y1=int((90-a)/180*4096),int((90-c)/180*4096); x0,x1=int((b+180)/360*8192),int((d+180)/360*8192)
def up(z): return np.asarray(Image.fromarray(np.asarray(z,dtype=np.float32)).resize(((x1-x0)*k,(y1-y0)*k),Image.BICUBIC))
C=up(co[y0:y1,x0:x1]); B=up(br[y0:y1,x0:x1]); Hh=up(np.asarray(h[y0//2:y1//2+1,x0//2:x1//2+1]).repeat(2,0).repeat(2,1)[y0%2:y0%2+y1-y0,x0%2:x0%2+x1-x0])
o=np.asarray(own[y0//2:y1//2+1,x0//2:x1//2+1]).repeat(2,0).repeat(2,1)[y0%2:y0%2+y1-y0,x0%2:x0%2+x1-x0].repeat(k,0).repeat(k,1)
im=np.zeros(C.shape+(3,)); L=C>=127.5; gy,gx=np.gradient(Hh); s=np.clip(.85-(gx+gy)/(120/k*6),.35,1.4)
cs=json.load(open('/home/user/ariaushani.github.io/play/earth/data/world.json'))['nations']; col=np.array([[90,90,90]]+[[int(n['color'][i:i+2],16) for i in (1,3,5)] for n in cs],float)
im[...]=np.where(L[...,None],col[o]*s[...,None],np.stack([20+0*C,60+0.4*C,120+.6*C],-1)); im[(~L)&(B>=127.5)]=[255,255,255]
im=Image.fromarray(im.clip(0,255).astype(np.uint8)); D=ImageDraw.Draw(im); w=json.load(open('/home/user/ariaushani.github.io/play/earth/data/world.json'))
def xy(p):
    la=np.degrees(np.arcsin(p[1])); lo=np.degrees(np.arctan2(-p[2],p[0])); return ((lo+180)/360*8192-x0)*k,((90-la)/180*4096-y0)*k
for q in w['cities']:
    x,y=xy((q['x'],q['y'],q['z'])); D.ellipse([x-3,y-3,x+3,y+3],fill='white',outline='black'); D.text((x+5,y-5),q['name'],fill='white',stroke_width=1,stroke_fill='black') if 0<x<im.width and 0<y<im.height else None
    if q['port']: x,y=xy(q['port']); D.rectangle([x-2,y-2,x+2,y+2],fill='red')
for q in w['sites']:
    x,y=xy((q['x'],q['y'],q['z'])); D.rectangle([x-3,y-3,x+3,y+3],fill={'oil':'black','gas':'orange','coal':'#444','iron':'brown','uranium':'lime','rare':'magenta'}[q['res']],outline='white')
im.save(f)

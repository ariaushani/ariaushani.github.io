import numpy as np
from PIL import Image
D='/home/user/ariaushani.github.io/play/earth/data/'
W,H=2048,1024
day=np.asarray(Image.open(D+'day.webp').convert('RGB').resize((W,H),Image.BOX)).astype(float); win=np.asarray(Image.open(D+'winter.webp').convert('RGB').resize((W,H),Image.BOX)).astype(float)
c=np.asarray(Image.open(D+'cover.webp').convert('RGBA').resize((W,H))); coast=np.load('coast.npy').reshape(H,4,W,4).mean((1,3)); lc=np.asarray(Image.fromarray(np.load('lc.npy')).resize((W,H),Image.NEAREST)); hh=np.load('height.npy').reshape(H,2,W,2).mean((1,3))
lat=(90-(np.arange(H)+.5)/H*180)[:,None]*np.ones(W); land=coast>240
names={1:'needle ever',2:'broad ever',3:'needle dec',4:'broad dec',5:'mixed',6:'closed shrub',7:'open shrub',8:'woody sav',9:'savanna',10:'grass',11:'wetland',12:'crop',13:'urban',14:'crop mosaic',15:'ice',16:'bare'}
for k,n in names.items():
    for a,b in ((-60,-35),(-35,-15),(-15,15),(15,35),(35,50),(50,60),(60,72),(72,85)):
        m=land&(lc==k)&(lat>=a)&(lat<b)&(hh<2500)
        if m.sum()<250: continue
        d=day[m];w=win[m]; print(f'{n:13s}{a:4d}..{b:3d} n{m.sum():6d} day',d.mean(0).round().astype(int),'sd',d.std(0).round().astype(int),'win',w.mean(0).round().astype(int),'sd',w.std(0).round().astype(int),'relief',int(c[...,3][m].mean()*4))
m=land&(hh>3500)&(lc!=15); print('high',m.sum(),day[m].mean(0),win[m].mean(0)); print('height quantiles land',np.percentile(hh[land&(lat>-60)],[1,5,10,25,50,75,90,95,99,99.9]),'relief q',np.percentile(c[...,3][land&(lat>-60)]*4.,[5,25,50,75,90,95,99])); print('sea depth',np.percentile(hh[coast<10],[1,10,25,50,75,90,95]))
for r in range(4): print('cover',r,np.percentile(c[...,r][land],[5,25,50,75,95]))
print('land share by area', (np.cos(np.radians(lat))*land).sum()/np.cos(np.radians(lat)).sum())
n=np.asarray(Image.open(D+'night.webp').convert('L')); print('night',n.shape,np.percentile(n[n>0],[10,50,90,99]),(n>10).mean())

import json, math; from PIL import Image, ImageDraw
C={'core':(150,150,155),'mid':(170,165,155),'rows':(150,160,130),'packed':(165,155,140),'homes':(130,155,110),'loose':(150,150,110),'slabs':(135,160,120),'works':(170,170,175),'park':(80,130,60),'stadium':(120,140,100),'square':(190,185,170),'sand':(210,190,150),'landmark':(255,0,255)}
P=json.load(open('out/plans.json')); S=620; W=Image.new('RGB',(S*3,S*3),(70,90,50)); 
for n,p in enumerate(P):
    im=Image.new('RGB',(S*2,S*2),(70,90,50)); d=ImageDraw.Draw(im); k=S*2/(2*p['R']+.6); q=lambda x,y:(S+x*k,S-y*k)
    for b in p['blocks']: d.polygon([q(*c) for c in b['p']],fill=(90,90,92))
    for b in p['blocks']: d.polygon([q(*c) for c in b['inner']],fill=C.get(b['use'],(255,0,0)))
    for r in p['roads']: d.line([q(*c) for c in r['line']],fill=(60,60,64) if not r['main'] else (40,40,44),width=max(1,int(r['half']*2*k)))
    for t in p['trees']: x,y=q(t['x'],t['y']); s=.03*t['s']*k; d.ellipse([x-s,y-s,x+s,y+s],fill=(50,100,40))
    for t in p['things']:
        a=t['a']; f=(math.sin(a),math.cos(a)); r=(-f[1],f[0]); c=[q(t['x']+r[0]*i*t['w']/2+f[0]*j*t['d']/2,t['y']+r[1]*i*t['w']/2+f[1]*j*t['d']/2) for i,j in((1,1),(1,-1),(-1,-1),(-1,1))]; w=t['roof']; h=min(t['h'],1); d.polygon(c,fill=(w>>16,w>>8&255,w&255) if h<.2 else (int(120+135*h),int(120-60*h),40))
    d.text((10,10),p['name'],fill='white'); W.paste(im.resize((S,S),Image.LANCZOS),((n%3)*S,(n//3)*S))
W.save('out/plans.png')

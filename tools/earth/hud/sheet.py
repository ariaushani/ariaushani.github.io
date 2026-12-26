import sys
from PIL import Image
out,cols,*names=sys.argv[1:]; ims=[Image.open(f'shots/{n}.png').convert('RGB') for n in names]; w,h=ims[0].size; c=int(cols); r=-(-len(ims)//c)
S=Image.new('RGB',(c*(w+8),r*(h+8)),(120,120,120))
for i,m in enumerate(ims): S.paste(m,((i%c)*(w+8),(i//c)*(h+8)))
S.save(f'shots/{out}.png')

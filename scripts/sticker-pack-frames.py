# 两帧用同一个裁剪框，缩到最长边 512，存 webp
import sys
from PIL import Image
a,b=[Image.open(p) for p in sys.argv[1:3]]
ba,bb=a.getbbox(),b.getbbox()
box=(min(ba[0],bb[0]),min(ba[1],bb[1]),max(ba[2],bb[2]),max(ba[3],bb[3]))
prev=[]
for im,out in zip((a,b),sys.argv[3:5]):
    o=im.crop(box); o.thumbnail((512,512),Image.LANCZOS); o.save(out,'WEBP',quality=88); prev.append(o)
w,h=prev[0].size
p=Image.new('RGBA',(w*2,h),(255,253,246,255))
for i,o in enumerate(prev):
    bg=Image.new('RGBA',(w,h),(255,253,246,255)); bg.alpha_composite(o); p.paste(bg,(w*i,0))
p.save(sys.argv[5]); print(box,(w,h))

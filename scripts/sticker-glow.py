# 绿幕抠图 + 给亮着的彩灯加发光。用法：glow.py in.webp out.webp [preview.png]
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_opening
im=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)/255
r,g,b=im[...,0],im[...,1],im[...,2]
# --- 绿幕：绿色比红蓝都高出越多越透明
spill=g-np.maximum(r,b)
alpha=np.clip(1-(spill-0.15)/0.35,0,1)
# 去掉边缘的绿色溢色
g2=np.minimum(g,np.maximum(r,b)+0.02)
rgb=np.stack([r,g2,b],-1)
# --- 亮灯的颜色：高饱和的黄/青/粉/紫（排除帽子的红、背景的绿、灰的灯）
mx=im.max(2); mn=im.min(2); sat=(mx-mn)/(mx+1e-6)
h=np.zeros_like(mx); d=mx-mn+1e-6
h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
lit=(sat>0.35)&(mx>0.55)&(alpha>0.5)&(
    ((h>35)&(h<75)) | ((h>165)&(h<215)) | ((h>250)&(h<345)))
lit=binary_opening(lit,iterations=2)
m=lit.astype(np.float32)
col=rgb*m[...,None]
out_rgb=rgb.copy(); out_a=alpha.copy()
for sigma,k in [(14,1.6),(40,1.1)]:          # 内侧亮的光 + 外侧大的光晕
    w=gaussian_filter(m,sigma)
    c=np.stack([gaussian_filter(col[...,i],sigma) for i in range(3)],-1)/(w[...,None]+1e-6)
    c=np.clip(c*1.15+0.12,0,1)                  # 光的颜色稍微提亮
    s=np.clip(w*k*2.2,0,0.85)[...,None]
    # 在贴纸上：screen 混合；在透明处：光晕自己成为半透明像素
    lum=(out_rgb.mean(2,keepdims=True))
    scr=1-(1-out_rgb)*(1-c*s)                 # 暗处：screen 发光
    tint=out_rgb*(1-s*0.8)+np.clip(c*0.85,0,1)*s*0.8   # 白处：淡淡的彩色
    wl=np.clip((lum-0.7)/0.2,0,1)
    out_rgb=scr*(1-wl)+tint*wl
    a_glow=np.clip(w*k*2.2,0,0.85)
    new_a=out_a+a_glow*(1-out_a)
    out_rgb=np.where((out_a<0.99)[...,None], (out_rgb*out_a[...,None]+c*a_glow[...,None]*(1-out_a[...,None]))/(new_a[...,None]+1e-6), out_rgb)
    out_a=new_a
# 灯泡本身的笔触放回原来的颜色（稍微提亮），不要被光盖白
from scipy.ndimage import binary_dilation
core=gaussian_filter(binary_dilation(lit,iterations=2).astype(np.float32),1.5)[...,None]*0.8
out_rgb=out_rgb*(1-core)+np.clip(rgb*1.1+0.05,0,1)*core
o=np.dstack([out_rgb,out_a])
o=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8))
o.save(sys.argv[2])
if False:
    bg=Image.new('RGBA',o.size,(255,253,246,255)); bg.alpha_composite(o)
    dk=Image.new('RGBA',o.size,(40,40,40,255)); dk.alpha_composite(o)
    p=Image.new('RGBA',(o.width*2,o.height)); p.paste(bg,(0,0)); p.paste(dk,(o.width,0)); p.save(sys.argv[3])
print(o.size, 'lit px', int(m.sum()))

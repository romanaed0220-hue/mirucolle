# 两帧的外轮廓（白边＋蓝影）对齐：一帧有、另一帧没有的白边部分，补到另一帧（只补白边和蓝影，不补灯）
# 用法：match.py a.webp b.webp outA.png outB.png（输出仍是绿底原图，之后交给 sticker-glow.py）
import sys, numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation
A=np.asarray(Image.open(sys.argv[1]).convert('RGB')).copy()
B=np.asarray(Image.open(sys.argv[2]).convert('RGB')).copy()
def fg(x):
    x=x.astype(int); return (x[...,1]-np.maximum(x[...,0],x[...,2]))<60
fa,fb=fg(A),fg(B)
def fill(dst,src,need):
    need=binary_dilation(need,iterations=3)
    s=src.astype(int)
    blue=(s[...,2]>s[...,0]+60)&(s[...,2]>s[...,1]+20)
    green=~fg(src)
    out=dst.copy()
    m=need&blue; out[m]=src[m]                 # 蓝影照搬
    m=need&~blue&~green; out[m]=(255,255,255)  # 其他（白边、灯、光线）都变成白边
    return out
A2=fill(A,B,fb&~fa); B2=fill(B,A,fa&~fb)
Image.fromarray(A2).save(sys.argv[3]); Image.fromarray(B2).save(sys.argv[4])
print('filled A',int((fb&~fa).sum()),'B',int((fa&~fb).sum()))

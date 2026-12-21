import numpy as np
from PIL import Image,ImageFilter,ImageDraw
ref=Image.open('ref.png').convert('RGB')
x0,y0,sz=487,118,84
cr=ref.crop((x0,y0,x0+sz,y0+sz)).resize((256,256),Image.LANCZOS)
a=np.asarray(cr).astype(np.float32)/255
L=a@np.array([.299,.587,.114])
bl=np.asarray(Image.fromarray((L*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)/255
dark=np.clip((bl-L-0.03)/0.18,0,1)
# 目・眉・鼻・口のところだけ（ref の座標）
m=Image.new('L',(256,256),0);d=ImageDraw.Draw(m)
s=256/sz
def ell(cx,cy,rx,ry):d.ellipse([(cx-x0-rx)*s,(cy-y0-ry)*s,(cx-x0+rx)*s,(cy-y0+ry)*s],fill=255)
ell(512,141,11,7);ell(547,145,10,7)     # 目
ell(532,160,4,5)                          # 鼻
ell(527,175,7,3)                          # 口
m=np.asarray(m.filter(ImageFilter.GaussianBlur(3))).astype(np.float32)/255
al=np.clip(dark*m*1.6,0,1)
# 目は中身（瞳の茶・白目）ごと
e=Image.new('L',(256,256),0);d=ImageDraw.Draw(e)
for cx,cy,rx,ry in((512,142,8.5,5.5),(547.5,146,8,5.5)):d.ellipse([(cx-x0-rx)*s,(cy-y0-ry)*s,(cx-x0+rx)*s,(cy-y0+ry)*s],fill=255)
e=np.asarray(e.filter(ImageFilter.GaussianBlur(2))).astype(np.float32)/255
al=np.maximum(al,e)
rgb=np.clip((a-0.08)*0.8,0,1)**1.15
# 眉は前髪が掛かるので描き直す（絵の形のまま、きりっと）
br=Image.new('L',(256,256),0);d=ImageDraw.Draw(br)
k=256/512
d.polygon([(p[0]*k,p[1]*k) for p in [(92,52),(120,44),(170,58),(232,86),(226,94),(165,72),(118,62),(96,62)]],fill=255)
d.polygon([(p[0]*k,p[1]*k) for p in [(326,100),(360,82),(410,70),(436,74),(432,82),(405,80),(362,92),(330,108)]],fill=255)
br=np.asarray(br.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)/255
rgb=rgb*(1-br[...,None])+np.array([.16,.09,.08])*br[...,None]
al=np.maximum(al,br)
out=np.dstack([rgb,al]);Image.fromarray((out*255).astype(np.uint8),'RGBA').save('facetex.png')
bg=np.ones_like(rgb)*np.array([246,216,198])/255;prev=bg*(1-al[...,None])+rgb*al[...,None]
Image.fromarray((prev*255).astype(np.uint8)).resize((512,512)).save('facetex_prev.png')

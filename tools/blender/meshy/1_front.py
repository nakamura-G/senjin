import numpy as np,sys;sys.path.insert(0,sys.argv[-1])
from rast import raster
from PIL import Image,ImageDraw
d=np.load(sys.argv[1]);v=d['v'];f=d['f']
sc,cx,top=552,515,1003
P=np.stack([cx+v[:,0]*sc,top-v[:,1]*sc],1)
zb,tid=raster(P,v[:,2],f,1024,1024)
# 面の向きで明るさ
fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
l=np.clip(np.abs(fn@np.array([-.3,.4,.85])),0,1)
img=np.full((1024,1024,3),235,np.uint8);m=tid>=0;c=(60+180*l[tid[m]]).astype(np.uint8);img[m]=np.stack([c,c,c],1)
im=Image.fromarray(img);dr=ImageDraw.Draw(im)
for k in range(0,1024,50):dr.line([(k,0),(k,1023)],fill=(0,0,255) if k%100==0 else (150,150,255));dr.line([(0,k),(1023,k)],fill=(255,0,0) if k%100==0 else (255,160,160))
im.save(sys.argv[2])
r=Image.open(sys.argv[3]).convert('RGB');dr=ImageDraw.Draw(r)
for k in range(0,1024,50):dr.line([(k,0),(k,1023)],fill=(0,0,255) if k%100==0 else (150,150,255));dr.line([(0,k),(1023,k)],fill=(255,0,0) if k%100==0 else (255,160,160))
r.save(sys.argv[4])
np.savez(sys.argv[5],zb=zb,tid=tid)

import numpy as np,sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rast import raster
from PIL import Image
d=np.load(sys.argv[1]);v=d['v'];f=d['f'];fuv=d['fuv']
tex=np.asarray(Image.open('tex_Image_0.png').convert('RGB'))
uv=fuv.mean(1);H,W=tex.shape[:2]
fc=tex[np.clip(((1-uv[:,1])*H).astype(int),0,H-1),np.clip((uv[:,0]*W).astype(int),0,W-1)]
ims=[]
for ang in map(float,sys.argv[3].split(',')):
    a=np.radians(ang);x=v[:,0]*np.cos(a)+v[:,2]*np.sin(a);z=-v[:,0]*np.sin(a)+v[:,2]*np.cos(a)
    sc=552;P=np.stack([512+x*sc,1003-v[:,1]*sc],1)
    zb,tid=raster(P,z,f,1024,1024)
    img=np.full((1024,1024,3),230,np.uint8);m=tid>=0;img[m]=fc[tid[m]];ims.append(Image.fromarray(img).resize((512,512)))
o=Image.new('RGB',(512*len(ims),512))
for i,im in enumerate(ims):o.paste(im,(512*i,0))
o.save(sys.argv[2])

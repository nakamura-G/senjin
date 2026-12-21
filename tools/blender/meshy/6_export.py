import numpy as np,base64,json,sys
from PIL import Image
import io
yaw=float(sys.argv[1]) if len(sys.argv)>1 else 32; u0=float(sys.argv[2]) if len(sys.argv)>2 else 0; w0=float(sys.argv[3]) if len(sys.argv)>3 else 1.477; span=float(sys.argv[4]) if len(sys.argv)>4 else 0.142
SC=0.97
d=np.load('k50c.npz');v=d['v'].astype(np.float64);f=d['f'];lab=d['lab'].astype(np.uint8)
sk=np.load('skin.npz');o=sk['o'].astype(np.uint8);w=sk['w'];P=sk['P']*SC
wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);wq=wq.astype(np.uint8)
vn=np.zeros_like(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
for k in range(3):np.add.at(vn,f[:,k],fn)
vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
c=np.array([0.006,1.56,-0.031]);a=np.radians(yaw);dr=np.array([np.sin(a),0,np.cos(a)]);ua=np.array([np.cos(a),0,-np.sin(a)])
p=v-c;fw=p@dr;u=p@ua;ww=v[:,1]
sel=(lab==1)&(fw>0.02)&(np.abs(u-u0)<0.075)&(np.abs(ww-w0)<0.075)&(vn@dr>0.1)
ft=f[sel[f].all(1)];ids=np.unique(ft);rm=-np.ones(len(v),int);rm[ids]=np.arange(len(ids))
dp=(v[ids]+vn[ids]*0.0012)*SC;duv=np.stack([(u[ids]-u0)/span+0.5,(ww[ids]-w0)/span+0.5],1)
b=lambda arr:base64.b64encode(np.ascontiguousarray(arr).tobytes()).decode()
buf=io.BytesIO();Image.open('facetex.png').save(buf,'PNG',optimize=True)
ps=1/16000
D={'ps':ps,'pos':b(np.round(v*SC/ps).astype(np.int16)),'idx':b(f.astype(np.uint16)),'lab':b(lab),'bi':b(o),'bw':b(wq),
 'P':np.round(P,4).tolist(),'yaw':0.85,'pit':0.4,
 'face':{'pos':b(dp.astype(np.float32)),'uv':b(duv.astype(np.float32)),'idx':b(rm[ft].astype(np.uint16))},
 'tex':'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()}
js='// くノ一の3Dモデル（Meshy の原型に作者のイラストから色を塗り、骨を付けた物）。tools/blender/meshy/ の 0〜6 で作る。中身は数字の列（base64）\nwindow.KunoMesh='+json.dumps(D,separators=(',',':'))+';\n'
open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../../art/kuno-mesh.js'),'w').write(js)
print('decal tris',len(ft),'size',len(js))

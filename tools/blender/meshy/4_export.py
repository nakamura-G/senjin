import numpy as np,base64,json,sys,io,os
from PIL import Image
# 入力：prep の npz（v,f,fuv）、4_skin の npz、元の色の絵（Image_0）。出力：art/kuno-mesh.js
src,skn,tex=sys.argv[1],sys.argv[2],sys.argv[3]
yaw=float(sys.argv[4]) if len(sys.argv)>4 else 0; pit=float(sys.argv[5]) if len(sys.argv)>5 else 0
SC=0.97
d=np.load(src);v=d['v'].astype(np.float64);f=d['f'];fuv=d['fuv']
sk=np.load(skn);o=sk['o'].astype(np.uint8);w=sk['w'];P=sk['P']*SC
wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1);wq=wq.astype(np.uint8)
# 絵の継ぎ目で点を分ける（点ごとに1つの貼り位置）
uq=np.round(fuv*4096).astype(np.int64)
key=f.reshape(-1).astype(np.int64)*(1<<26)+uq.reshape(-1,2)[:,0]*8192+uq.reshape(-1,2)[:,1]
ukey,first,inv=np.unique(key,return_index=True,return_inverse=True)
vid=f.reshape(-1)[first];uv=fuv.reshape(-1,2)[first];nf=inv.reshape(-1,3)
# 頭（頭の骨だけで動く所）の三角形を後ろへまとめる：ゲームでは影を弱くする材質にする
hv=(o[:,0]==4)&(w[:,0]>0.999)
hd=hv[f].all(1);order=np.argsort(hd,kind='stable');nf=nf[order];hs=int((~hd).sum())*3
print('verts',len(v),'->',len(vid),'faces',len(nf))
b=lambda arr:base64.b64encode(np.ascontiguousarray(arr).tobytes()).decode()
im=Image.open(tex).convert('RGB');buf=io.BytesIO();im.save(buf,'JPEG',quality=88)
# 凹凸の絵（ノーマルマップ）：色の絵の隣の Image_2
nb=io.BytesIO();Image.open(tex.replace('Image_0','Image_2')).convert('RGB').resize((1024,1024),Image.LANCZOS).save(nb,'JPEG',quality=90)
ps=1/16000
D={'ps':ps,'pos':b(np.round(v[vid]*SC/ps).astype(np.int16)),'uv':b(np.round(np.clip(uv,0,1)*65535).astype(np.uint16)),'idx':b(nf.astype(np.uint16 if len(vid)<65536 else np.uint32)),'i32':int(len(vid)>=65536),
 'bi':b(o[vid]),'bw':b(wq[vid]),'P':np.round(P,4).tolist(),'yaw':yaw,'pit':pit,'hs':hs,
 'tex':'data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode(),'nrm':'data:image/jpeg;base64,'+base64.b64encode(nb.getvalue()).decode()}
js='// くノ一の3Dモデル（作者が Meshy AI で作った色つきの原型を減らし、骨の重みを付けた物）。tools/blender/meshy/ で作る。中身は数字の列（base64）\nwindow.KunoMesh='+json.dumps(D,separators=(',',':'))+';\n'
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../art/kuno-mesh.js'),'w').write(js)
print('size',len(js),'tex',len(buf.getvalue()))

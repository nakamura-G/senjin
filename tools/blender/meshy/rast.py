import numpy as np
def raster(P,Z,f,W,H,shade=None):
    """P: 画素座標(n,2), Z: 手前ほど大きい深さ。各画素の最前面の三角形番号と深さを返す"""
    zb=np.full((H,W),-1e9,np.float32);tid=np.full((H,W),-1,np.int32)
    for i,t in enumerate(f):
        p=P[t];z=Z[t]
        x0=max(int(np.floor(p[:,0].min())),0);x1=min(int(np.ceil(p[:,0].max())),W-1)
        y0=max(int(np.floor(p[:,1].min())),0);y1=min(int(np.ceil(p[:,1].max())),H-1)
        if x1<x0 or y1<y0: continue
        xs,ys=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a,b,c=p;den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den)<1e-9: continue
        l1=((b[1]-c[1])*(xs-c[0])+(c[0]-b[0])*(ys-c[1]))/den;l2=((c[1]-a[1])*(xs-c[0])+(a[0]-c[0])*(ys-c[1]))/den;l3=1-l1-l2
        m=(l1>=-1e-3)&(l2>=-1e-3)&(l3>=-1e-3)
        if not m.any(): continue
        zz=l1*z[0]+l2*z[1]+l3*z[2]
        sub=zb[y0:y1+1,x0:x1+1];st=tid[y0:y1+1,x0:x1+1]
        u=m&(zz>sub);sub[u]=zz[u];st[u]=i
    return zb,tid

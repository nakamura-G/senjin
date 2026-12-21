import numpy as np,sys,heapq;import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rast import raster
from PIL import Image
d=np.load('k50.npz');v=d['v'].astype(np.float64);f=d['f']
sc,cx,top=552,515,1003
P=np.stack([cx+v[:,0]*sc,top-v[:,1]*sc],1)
# 原型の画素 → 絵の画素（薄板スプライン）
L=np.array([[525,85,510,60],[518,205,510,180],[515,280,505,240],[512,380,495,340],[435,255,442,230],[595,255,560,222],
 [400,410,410,400],[630,400,620,395],[360,500,360,485],[665,505,650,490],[350,545,340,530],[670,545,650,530],
 [455,790,435,745],[645,780,625,745],[435,930,432,935],[700,945,680,940],[435,995,430,965],[720,995,685,1000],
 [270,775,268,725],[515,600,500,560],[500,30,520,35]],float)
A=L[:,:2];B=L[:,2:]
def U(r):
    r2=r*r;return np.where(r2>0,r2*np.log(r2+1e-12),0)
n=len(A);K=U(np.linalg.norm(A[:,None]-A[None],axis=2));Pm=np.hstack([np.ones((n,1)),A])
M=np.zeros((n+3,n+3));M[:n,:n]=K+np.eye(n)*1e-3*0;M[:n,n:]=Pm;M[n:,:n]=Pm.T
W=np.linalg.solve(M,np.vstack([B,np.zeros((3,2))]))
def warp(X):
    k=U(np.linalg.norm(X[:,None]-A[None],axis=2));return k@W[:n]+np.hstack([np.ones((len(X),1)),X])@W[n:]
Q=warp(P)
ref=np.asarray(Image.open('ref.png').convert('RGB')).astype(np.float32)/255
# 正面から見える頂点：その画素の最前面の深さとほぼ同じ
z=np.load('zbuf.npz');zb=z['zb']
ix=np.clip(P[:,0].astype(int),0,1023);iy=np.clip(P[:,1].astype(int),0,1023)
vn=np.zeros_like(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
for k in range(3):np.add.at(vn,f[:,k],fn)
vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
vis=(v[:,2]>=zb[iy,ix]-0.012)&(vn[:,2]>0.15)
def samp(q):
    x=np.clip(q[:,0],0,1023);y=np.clip(q[:,1],0,1023)
    # 3×3 の平均で模様のちらつきを抑える
    acc=0
    for dx in (-1,0,1):
        for dy in (-1,0,1):acc=acc+ref[np.clip((y+dy).astype(int),0,1023),np.clip((x+dx).astype(int),0,1023)]
    return acc/9

# 色 → 区分（0髪 1肌 2赤 3布 4縄 5革 6草鞋）
def cls(q):
    x=np.clip(q[:,0],2,1021).astype(int);y=np.clip(q[:,1],2,1021).astype(int)
    votes=np.zeros((len(q),4))
    for dx in range(-2,3):
        for dy in range(-2,3):
            c=ref[y+dy,x+dx]*255;r,g,b=c[:,0],c[:,1],c[:,2]
            red=((r-g)/(r+1)>0.42)&(r>50)
            tan=(~red)&(r>95)&(b/(g+1)<0.82)&(r-b>40)
            skin=(~red)&(~tan)&(r>120)&((r-g)/(r+1)<0.4)
            k=np.where(red,2,np.where(tan,4,np.where(skin,1,3)))
            votes[np.arange(len(q)),k-np.where(k>=3,1,0)*0 if False else np.select([k==1,k==2,k==4],[1,2,3],0)]+=1
    return np.array([3,1,2,4])[votes.argmax(1)]
lab=np.full(len(v),-1);lab[vis]=cls(Q[vis])
# 隣り合う頂点
E=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);E=np.vstack([E,E[:,::-1]])
def smooth(lab,mask,it):
    for _ in range(it):
        cnt=np.zeros((len(v),7));ok=lab[E[:,1]]>=0
        np.add.at(cnt,(E[ok,0],lab[E[ok,1]]),1)
        cnt[np.arange(len(v)),np.maximum(lab,0)]+=1.5*(lab>=0)
        nl=cnt.argmax(1);lab=np.where(mask&(cnt.sum(1)>0),nl,lab)
    return lab
lab=smooth(lab,vis,3)
w=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1)
order=np.argsort(E[:,0]);E2=E[order];w=w[order];start=np.searchsorted(E2[:,0],np.arange(len(v)+1))
dist=np.full(len(v),np.inf);src=np.full(len(v),-1);h=[]
for i in np.where(vis)[0]:dist[i]=0;src[i]=i;h.append((0.0,i))
heapq.heapify(h)
while h:
    dd,i=heapq.heappop(h)
    if dd>dist[i]:continue
    for e in range(start[i],start[i+1]):
        j=E2[e,1];nd=dd+w[e]
        if nd<dist[j]:dist[j]=nd;src[j]=src[i];heapq.heappush(h,(nd,j))
lab=lab[src]
X,Y,Z=v[:,0],v[:,1],v[:,2]
head=Y>1.47
lab[head&(Y>1.60)&(lab==2)&(np.abs(X)>0.08)]=0
lab[head&(lab==3)]=0
lab[head&(lab==4)]=0
# 頭の後ろ・上は髪（顔は前の下半分だけ）
lab[(Y>1.62)&(lab==1)]=0
nz=vn[:,2]
# 肌になれる所：顔と首・肩から二の腕・手
skinOK=((Y>1.38)&(np.abs(X)<0.13))|((np.abs(X)>0.13)&(Y>1.12)&(Y<1.42))|((np.abs(X)>0.15)&(Y>0.78)&(Y<0.93))
pouch=(X>0.09)&(X<0.26)&(Y>0.93)&(Y<1.13)
lab[pouch&(lab==1)]=4
lab[(~skinOK)&(lab==1)]=3
arm=(np.abs(X)>0.16)&(Y>0.90)&(Y<1.14)
lab[arm&(lab==3)]=5
# 背中側（絵に無い）：赤は帯・襟巻き・脛の紐だけ
back=(~vis)&(nz<0)
redOK=((Y>0.99)&(Y<1.13))|((Y>1.30)&(Y<1.47))|(Y<0.55)
lab[back&(lab==2)&~redOK&(Y>0.55)]=3
lab[back&(Y>0.99)&(Y<1.10)&(lab==3)]=2
lab[back&(lab==4)&~((Y>0.99)&(Y<1.13))&(Y>0.1)]=3

# 前の赤は帯の垂れだけ（ずれて付いた赤を消す）
front=~back
redF=((Y>0.97)&(Y<1.14))|((X>-0.2)&(X<0.0)&(Y>0.90))|(Y>1.28)|((Y>0.40)&(Y<0.54))|((Y>0.06)&(Y<0.22))
lab[(lab==2)&~redF&(Y<1.28)]=3
# 左に流れる赤い布：先端から X<-0.18 の範囲で塗り広げる
from collections import deque
adj=[[] for _ in range(len(v))]
for a_,b_ in E[:len(E)//2]:adj[a_].append(b_);adj[b_].append(a_)
fl=np.zeros(len(v),bool);dq=deque(np.where((X<-0.40)&(Y<0.8))[0]);fl[list(dq)]=True
while dq:
    i=dq.popleft()
    for j in adj[i]:
        if not fl[j] and X[j]<-0.27 and vn[i]@vn[j]>0.6 and Y[j]<0.95 and Y[j]>0.25:fl[j]=True;dq.append(j)
print('flap',fl.sum())
lab[fl]=2
feet=Y<0.07
lab[feet&(lab==3)]=6;lab[feet&(lab==4)]=6

# 顔の前に垂れた前髪：顔の面より外に浮いている肌の頂点は髪
from scipy.spatial import cKDTree
cS=np.array([0.006,1.56,-0.031])
hs=np.where((lab==1)&(Y>1.42))[0]
pp=v[hs]-cS;rr=np.linalg.norm(pp,axis=1);uu=pp/rr[:,None]
tr=cKDTree(uu);nb=tr.query_ball_point(uu,0.14)
fix=[i for k,i in enumerate(hs) if rr[k]>np.percentile(rr[nb[k]],25)+0.007]
lab[fix]=0;print('bangs',len(fix))
lab=smooth(lab,np.ones(len(v),bool),2)
PAL=np.array([[70,44,42],[246,216,198],[150,38,50],[56,46,74],[196,160,110],[96,64,54],[176,146,98]])/255.
col=PAL[lab]
print('labels',np.bincount(lab,minlength=7))
np.savez('k50c.npz',v=d['v'],f=f,c=col.astype(np.float32),vis=vis,Q=Q,lab=lab)

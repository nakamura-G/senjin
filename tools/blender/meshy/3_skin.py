import numpy as np,sys
d=np.load(sys.argv[1]);v=d['v'].astype(np.float64);f=d['f']
L=np.load(sys.argv[2],allow_pickle=True).item()
for k in ('pelvis','spine','chest','neck'):L[k][2]=-0.02
L['head'][2]=0.0
L['knL'][2]=0.06;L['knR'][2]=-0.03
P={k:np.array(p,float) for k,p in L.items()}
JN=['pelvis','spine','chest','neck','head','shL','elL','haL','shR','elR','haR','hipL','knL','anL','hipR','knR','anR']
def tip(a,b,l):dd=P[b]-P[a];return P[b]+dd/np.linalg.norm(dd)*l
SEG={'pelvis':(P['pelvis']-[0,0.05,0],P['spine']),'spine':(P['spine'],P['chest']),'chest':(P['chest'],P['neck']),'neck':(P['neck'],P['head']),'head':(P['head'],P['head']+[0,0.3,0]),
 'shL':(P['shL'],P['elL']),'elL':(P['elL'],P['haL']),'haL':(P['haL'],tip('elL','haL',0.1)),'shR':(P['shR'],P['elR']),'elR':(P['elR'],P['haR']),'haR':(P['haR'],tip('elR','haR',0.1)),
 'hipL':(P['hipL'],P['knL']),'knL':(P['knL'],P['anL']),'anL':(P['anL'],P['anL']+[0,-0.07,0.14]),'hipR':(P['hipR'],P['knR']),'knR':(P['knR'],P['anR']),'anR':(P['anR'],P['anR']+[0,-0.07,0.14])}
X,Y,Z=v.T
def sd(a,b):
    ab=b-a;t=np.clip(((v-a)@ab)/(ab@ab),0,1);return np.linalg.norm(v-(a+t[:,None]*ab),axis=1)
D=np.stack([sd(*SEG[n]) for n in JN],1)
A=np.ones_like(D,bool)
ix={n:i for i,n in enumerate(JN)}
arm=lambda s:[ix[s+'L'] for s in ()]
armL=[ix['shL'],ix['elL'],ix['haL']];armR=[ix['shR'],ix['elR'],ix['haR']]
legL=[ix['hipL'],ix['knL'],ix['anL']];legR=[ix['hipR'],ix['knR'],ix['anR']]
torso=[ix['pelvis'],ix['spine'],ix['chest'],ix['neck']]
okArm=((Y>0.97)|(np.abs(X)>0.235))&(Y>0.77)&(Y<1.45)
A[:,armL]&=(okArm&(X>0.11))[:,None];A[:,armR]&=(okArm&(X<-0.11))[:,None]
A[:,legL+legR]&=(Y<0.93)[:,None]
A[:,legL]&=(X>-0.06)[:,None];A[:,legR]&=(X<0.06)[:,None]
A[:,torso]&=(Y>0.45)[:,None]
A[:,ix['head']]&=(Y>1.40)
# 頭は顎まで頭の骨だけ（顔が首と一緒に曲がって崩れないように）
HT=1.43
A[Y>HT]=False;A[Y>HT,ix['head']]=True
back=(Z<-0.11)&(np.abs(X)<0.22)&(Y>0.8)&(Y<1.25)
pouch=(X>0.07)&(X<0.175)&(Y>0.95)&(Y<1.14)&(Z>0)
for m in (back,pouch):A[m]=False;A[np.ix_(m,[ix['pelvis'],ix['spine']])]=True
W=np.where(A,1/(D+0.015)**4,0)
W/=W.sum(1,keepdims=True)
# なめらかに
E=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);E=np.vstack([E,E[:,::-1]])
deg=np.bincount(E[:,0],minlength=len(v))[:,None]
for _ in range(6):
    S=np.zeros_like(W);np.add.at(S,E[:,0],W[E[:,1]])
    W=0.5*W+0.5*S/np.maximum(deg,1);W*=A;W/=W.sum(1,keepdims=True)
o=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,o,1);w4/=w4.sum(1,keepdims=True)
print('max share',np.bincount(o[:,0],minlength=17))
np.savez(sys.argv[3],o=o,w=w4,P=np.array([P[n] for n in JN]))

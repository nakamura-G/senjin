import numpy as np
d=np.load('k50c.npz');v=d['v'];X,Y,Z=v.T
LM={'pelvis':(0,0.90),'spine':(0,0.97),'chest':(0,1.16),'neck':(0,1.40),'head':(0,1.46),
'shL':(0.145,1.31),'elL':(0.208,1.083),'haL':(0.272,0.884),'shR':(-0.145,1.31),'elR':(-0.199,1.074),'haR':(-0.272,0.893),
'hipL':(0.09,0.86),'knL':(0.20,0.46),'anL':(0.30,0.09),'hipR':(-0.09,0.86),'knR':(-0.125,0.46),'anR':(-0.149,0.085)}
out={}
for k,(x,y) in LM.items():
    r=0.1 if k in('pelvis','spine','chest','neck','head','hipL','hipR') else 0.04
    m=(np.abs(X-x)<r)&(np.abs(Y-y)<0.03)
    out[k]=[x,y,float((Z[m].min()+Z[m].max())/2)]
    print(k,np.round(out[k],3),m.sum())
np.save('lm.npy',out)

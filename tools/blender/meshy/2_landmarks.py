import numpy as np,sys
d=np.load(sys.argv[1]);v=d['v'];X,Y,Z=v.T
LM={'pelvis':(0.005,0.90),'spine':(0.005,0.97),'chest':(0.008,1.16),'neck':(0.015,1.40),'head':(0.018,1.45),
'shL':(0.154,1.29),'elL':(0.217,1.08),'haL':(0.272,0.886),'shR':(-0.145,1.29),'elR':(-0.217,1.074),'haR':(-0.299,0.893),
'hipL':(0.09,0.86),'knL':(0.208,0.458),'anL':(0.308,0.096),'hipR':(-0.08,0.86),'knR':(-0.163,0.458),'anR':(-0.152,0.096)}
out={}
for k,(x,y) in LM.items():
    r=0.1 if k in('pelvis','spine','chest','neck','head','hipL','hipR') else 0.04
    m=(np.abs(X-x)<r)&(np.abs(Y-y)<0.03)
    out[k]=[x,y,float((Z[m].min()+Z[m].max())/2)]
    print(k,np.round(out[k],3),m.sum())
np.save(sys.argv[2],out)

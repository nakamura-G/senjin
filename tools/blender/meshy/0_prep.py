import bpy, sys, math, numpy as np, bmesh
# 顔は元の細かさのまま、髪は少し、体は大きく減らす（Decimate の頂点グループ）
src, out, ratio, rot = sys.argv[-4], sys.argv[-3], float(sys.argv[-2]), float(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath=src)
o = bpy.data.objects['Mesh_0']; bpy.context.view_layer.objects.active = o; o.select_set(True)
me=o.data;mw=np.array(o.matrix_world)
def norm(v):
    a=math.radians(rot);R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]);v=v@R.T
    band=v[(v[:,2]>v[:,2].min()+0.15*np.ptp(v[:,2]))&(v[:,2]<v[:,2].min()+0.45*np.ptp(v[:,2]))]
    v[:,0]-=band[:,0].mean();v[:,1]-=band[:,1].mean();v[:,2]-=v[:,2].min();v*=1.77/v[:,2].max()
    return np.stack([v[:,0],v[:,2],-v[:,1]],1)
v=np.array([x.co[:] for x in me.vertices]);v=v@mw[:3,:3].T+mw[:3,3];t=norm(v.copy())
X,Y,Z=t.T
face=(Y>1.38)&(Y<1.60)&(np.abs(X-0.01)<0.10)&(Z>-0.01)
hair=(Y>1.38)&~face
# 2回に分けて減らす（重みが0の所は減らない）：1回目は体だけ、2回目は髪だけ
body=~face&~hair
def grp(name,mask):
    g=o.vertex_groups.new(name=name);g.add(np.where(mask)[0].tolist(),1.0,'REPLACE')
grp('b',body);grp('h',hair)
print('face verts',face.sum(),'hair',hair.sum(),'body',body.sum())
n0=len(me.polygons);fb=2*body.sum();fh=2*hair.sum();ff=n0-fb-fh
for name,keep,src in (('b',ratio,fb),('h',ratio,fh)):
    cur=len(o.data.polygons);tgt=cur-src*(1-keep)
    m=o.modifiers.new('d','DECIMATE');m.ratio=tgt/cur;m.vertex_group=name;m.vertex_group_factor=1
    bpy.ops.object.modifier_apply(modifier='d');print(name,cur,'->',len(o.data.polygons))
    if name=='b':fh=fh  # 髪の面の数は1回目で変わらない

me=o.data
bm=bmesh.new();bm.from_mesh(me);bmesh.ops.triangulate(bm,faces=bm.faces);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
v=np.array([x.co[:] for x in me.vertices]);v=v@mw[:3,:3].T+mw[:3,3];t=norm(v)
f=np.array([p.vertices[:] for p in me.polygons])
uvl=me.uv_layers[0].data;fuv=np.array([[uvl[li].uv[:] for li in p.loop_indices] for p in me.polygons])
X,Y,Z=t.T;face=(Y>1.38)&(Y<1.60)&(np.abs(X-0.01)<0.10)&(Z>-0.01)
print('after face verts',face.sum(),'V',len(t),'F',len(f))
np.savez(out,v=t.astype(np.float32),f=f.astype(np.int32),fuv=fuv.astype(np.float32))

import bpy, sys, math, numpy as np, bmesh
src, out, ratio, rot = sys.argv[-4], sys.argv[-3], float(sys.argv[-2]), float(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath=src)
for i in bpy.data.images:
    i.filepath_raw=__import__('os').path.abspath(f'tex_{i.name}.png');i.file_format='PNG';i.save()
o = bpy.data.objects['Mesh_0']; bpy.context.view_layer.objects.active = o; o.select_set(True)
m = o.modifiers.new('d','DECIMATE'); m.ratio = ratio
bpy.ops.object.modifier_apply(modifier='d')
me = o.data
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
mw=np.array(o.matrix_world)
v = np.array([x.co[:] for x in me.vertices]); v=v@mw[:3,:3].T+mw[:3,3]
f = np.array([p.vertices[:] for p in me.polygons])
uvl=me.uv_layers[0].data; fuv=np.array([[uvl[li].uv[:] for li in p.loop_indices] for p in me.polygons])
a = math.radians(rot); R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]); v = v @ R.T
band = v[(v[:,2]>v[:,2].min()+0.15*(np.ptp(v[:,2])))&(v[:,2]<v[:,2].min()+0.45*np.ptp(v[:,2]))]
v[:,0]-=band[:,0].mean(); v[:,1]-=band[:,1].mean(); v[:,2]-=v[:,2].min(); v *= 1.77/v[:,2].max()
t = np.stack([v[:,0], v[:,2], -v[:,1]],1)
np.savez(out, v=t.astype(np.float32), f=f.astype(np.int32), fuv=fuv.astype(np.float32))
print('V',len(t),'F',len(f))

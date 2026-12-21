# Meshyの原型（色なし・約112万面）を、ゲームのくノ一の骨組みに合わせて向き・大きさをそろえ、面を減らす
#   bl/bin/python tools/blender/meshy_prep.py <元の.blend> <出力.npz> [面の割合]
# 出力：頂点・面（Y上・正面+Z の three.js の向き、足元 y=0、高さ1.77m）
import bpy, sys, math, numpy as np
src, out = sys.argv[-3], sys.argv[-2]
ratio = float(sys.argv[-1])
bpy.ops.wm.open_mainfile(filepath=src)
o = bpy.data.objects['Mesh_0']
bpy.context.view_layer.objects.active = o; o.select_set(True)
m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
bpy.ops.object.modifier_apply(modifier='d')
import bmesh
me = o.data
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()   # 面の向きを外へ
v = np.array([x.co[:] for x in me.vertices])
f = np.array([p.vertices[:] for p in me.polygons])
# 向き：胴の幅の向きが x 軸に沿うように回す（原型は約30°斜めに立っている）
a = math.radians(30)
R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
v = v @ R.T
band = v[(v[:, 2] > 0.15) & (v[:, 2] < 0.45)]
v[:, 0] -= band[:, 0].mean(); v[:, 1] -= band[:, 1].mean()
v[:, 2] -= v[:, 2].min()
v *= 1.77 / v[:, 2].max()
# Blender（Z上・正面-Y）→ three.js（Y上・正面+Z）
t = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
np.savez(out, v=t.astype(np.float32), f=f.astype(np.int32))
print('V', len(t), 'F', len(f))

# npz（v, f, 任意で c＝頂点色 0〜1）→ .glb（見るページ用）。three.js の向きのまま書き出す
import bpy, sys, numpy as np
src, out = sys.argv[-2], sys.argv[-1]
d = np.load(src); v = d['v']; f = d['f']
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('kuno')
bv = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)   # three → Blender
me.from_pydata(bv.tolist(), [], f.tolist()); me.shade_smooth()
if 'c' in d:
    ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    c = d['c']; ca.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).ravel().tolist())
mat = bpy.data.materials.new('vtx'); me.materials.append(mat)
ob = bpy.data.objects.new('kuno', me); bpy.context.scene.collection.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_vertex_color='ACTIVE' if 'c' in d else 'NONE')

"""作者が作ったゆるキャラのモデル（Senjin_Koga.glb・Senjin_Kunoichi.glb）→ art/yuru-koga.js・art/yuru-kuno.js。形・色・表情はそのまま、骨の名前だけゲームの物に合わせる。
モデルを直したら Blender から glb を書き出して上書きし、python3 tools/blender/yuru/export.py（numpy と pillow。1秒）。新しいキャラは下の LIST に足す。
骨の名前（Hips, Spine, Chest, Neck, Head, UpperArm.L …）と表情の名前（Focus Blink Joy OpenHand.R OpenHand.L）は変えないこと。
頭に付いた揺れる骨（鉢巻の端・髪）は「名前_1, _2, _3」の3つずつ2本。"""
import json, struct, base64, os, io, numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(D, '../../..')
LIST = [('koga', 'Senjin_Koga.glb'), ('kuno', 'Senjin_Kunoichi.glb')]
def conv(key, src):
    b = open(os.path.join(D, src), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    T = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def raw(v, t, k, off=0): v = j['bufferViews'][v]; return np.frombuffer(B, T[t], k, v.get('byteOffset', 0) + off)
    def acc(i):
        a = j['accessors'][i]; c = C[a['type']]; o = np.zeros((a['count'], c), T[a['componentType']])
        if 'bufferView' in a: o = raw(a['bufferView'], a['componentType'], a['count'] * c, a.get('byteOffset', 0)).reshape(-1, c).copy()
        if 'sparse' in a: s = a['sparse']; o[raw(s['indices']['bufferView'], s['indices']['componentType'], s['count'], s['indices'].get('byteOffset', 0))] = raw(s['values']['bufferView'], a['componentType'], s['count'] * c, s['values'].get('byteOffset', 0)).reshape(-1, c)
        if a.get('normalized'): o = o.astype(np.float32) / np.iinfo(T[a['componentType']]).max
        return o
    m = j['meshes'][0]; p = m['primitives'][0]; A = p['attributes']; names = m['extras']['targetNames']
    P = acc(A['POSITION']); N = acc(A['NORMAL']); col = acc(A['COLOR_0'])[:, :3].astype(float); JI = acc(A['JOINTS_0']); W = acc(A['WEIGHTS_0']); F = acc(p['indices']).ravel()
    sk = j['skins'][0]; bn = [j['nodes'][k]['name'] for k in sk['joints']]; BM = np.linalg.inv(acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1))
    MAP = {'Root': 'pelvis', 'Hips': 'pelvis', 'Spine': 'spine', 'Chest': 'chest', 'Neck': 'neck', 'Head': 'head'}
    for s in 'LR': MAP.update({f'Clavicle.{s}': 'chest', f'UpperArm.{s}': 'sh' + s, f'Forearm.{s}': 'el' + s, f'Hand.{s}': 'ha' + s, f'Grip.{s}': 'ha' + s, f'Thigh.{s}': 'hip' + s, f'Shin.{s}': 'kn' + s, f'Foot.{s}': 'an' + s, f'Toe.{s}': 'an' + s})
    JN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'] + [x for x in bn if x not in MAP]
    W2 = np.zeros((len(P), len(JN)))
    for q in range(4): np.add.at(W2, (np.arange(len(P)), [JN.index(MAP.get(bn[k], bn[k])) for k in JI[:, q]]), W[:, q])
    bi = np.argsort(-W2, 1)[:, :4]; bw = np.take_along_axis(W2, bi, 1); bw /= bw.sum(1, keepdims=True); bw = np.round(bw * 255).astype(int); bw[:, 0] += 255 - bw.sum(1)
    own = {'pelvis': 'Hips', **{v: k for k, v in MAP.items() if k.split('.')[0] not in ('Root', 'Hips', 'Clavicle', 'Grip', 'Toe')}}
    JP = [BM[bn.index(own.get(x, x))][:3, 3].round(4).tolist() for x in JN]; GR = {s: BM[bn.index('Grip.' + s)][:3, 3].round(4).tolist() for s in 'LR'}
    tie = [BM[bn.index(x)][:3, :3].round(5).T.ravel().tolist() for x in JN[17:]]
    ps = float(np.abs(P).max() / 32767); e = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    srgb = np.where(col <= .0031308, col * 12.92, 1.055 * np.clip(col, 1e-9, 1) ** (1 / 2.4) - .055)
    mo = {}
    for nm, t in zip(names, p['targets']):
        d = acc(t['POSITION']); k = np.where(np.abs(d).max(1) > 1e-6)[0]; mo[nm] = {'i': e(k.astype(np.uint16)), 'd': e(np.round(d[k] / ps).astype(np.int16))}
    out = dict(n=len(P), ps=ps, pos=e(np.round(P / ps).astype(np.int16)), nor=e(np.round(N * 127).astype(np.int8)), col=e(np.round(srgb * 255).astype(np.uint8)), idx=e(F.astype(np.uint16)), bi=e(bi.astype(np.uint8)), bw=e(bw.astype(np.uint8)), J=JN, P=JP, G=GR, tie=tie, mo=mo)
    if 'baseColorTexture' in j['materials'][p['material']].get('pbrMetallicRoughness', {}):   # 絵を貼ったモデル（塗りと輪郭線が入っている＝陰影を付けずそのまま出す）。使う所だけ切り出す
        v = j['bufferViews'][j['images'][j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; im = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); uv = acc(A['TEXCOORD_0']).astype(float); w, h = im.size
        x0, y0 = [max(0, int(q) - 6) for q in (uv[:, 0].min() * w, uv[:, 1].min() * h)]; x1, y1 = min(w, int(uv[:, 0].max() * w) + 7), min(h, int(uv[:, 1].max() * h) + 7); u2 = np.stack([(uv[:, 0] * w - x0) / (x1 - x0), (uv[:, 1] * h - y0) / (y1 - y0)], 1)
        f = io.BytesIO(); im.crop((x0, y0, x1, y1)).save(f, 'WEBP', lossless=True, quality=100, method=6); out['uv'] = e(np.round(u2 * 65535).astype(np.uint16)); out['tex'] = 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode(); del out['nor']; print('  絵', x1 - x0, y1 - y0, len(f.getvalue()))
    s = f'// 作者が Blender で作ったゆるキャラの体（{src} を tools/blender/yuru/export.py で変換した物。手で直さない）\n(window.Yuru=window.Yuru||{{}}).{key}=' + json.dumps(out, separators=(',', ':')) + ';\n'
    open(os.path.join(R, f'art/yuru-{key}.js'), 'w').write(s); print(f'art/yuru-{key}.js', len(s), '点', len(P), '三角形', len(F) // 3, JN[17:])
for k, s in LIST: conv(k, s)

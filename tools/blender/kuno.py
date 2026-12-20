# くノ一の試作モデル（Blender 5.x の bpy で動かす。画面なしでOK）
#   python -m venv bl && bl/bin/pip install bpy pillow
#   bl/bin/python tools/blender/kuno.py <出力フォルダ>
# 出力：kuno.glb（three.js で読む）と kuno.blend
# 形はすべてスクリプトで作る（Z が上・正面は -Y）。顔と着物の柄は Pillow で描いた絵。
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '/tmp/kuno'
os.makedirs(OUT, exist_ok=True)
random.seed(7)
V = Vector
PI = math.pi

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------------------------------------------------------- 色・材質
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]

MATS = {}
def mat(name, col, img=None, rough=0.8):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    if img:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(img)
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    MATS[name] = m
    return m

# ---------------------------------------------------------------- 絵（テクスチャ）
TEX = os.path.join(OUT, 'tex'); os.makedirs(TEX, exist_ok=True)

HC = V((0, 0.0, 1.47))              # 頭の中心
HA, HB, HCZ = 0.088, 0.097, 0.110   # 頭の半径（横・奥・縦）
FW, FH = 0.20, 0.28                 # 顔の絵が受け持つ幅・高さ（m）

def face_tex():
    S = 2048
    im = Image.new('RGB', (S, S), (246, 220, 203))
    d = ImageDraw.Draw(im)
    def P(x, z):  # 顔の上の位置(m) → 絵の画素
        return ((0.5 + x / FW) * S, (1 - (0.5 + z / FH)) * S)
    def poly(pts, fill, w=None):
        d.polygon([P(*p) for p in pts], fill=fill)
    def line(pts, fill, w):
        d.line([P(*p) for p in pts], fill=fill, width=int(w), joint='curve')
    def bez(p0, p1, p2, n=24):
        return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in [i/n for i in range(n+1)]]
    def ell(cx, cz, rx, rz, fill):
        a = P(cx - rx, cz + rz); b = P(cx + rx, cz - rz)
        d.ellipse([a, b], fill=fill)
    ez = -0.020                      # 目の高さ（頭の中心から）
    for sd in (-1, 1):
        ex = 0.0335 * sd             # 目の中心
        o = sd                        # 外向き
        # 白目（切れ長：外が少し上がる）
        top = bez((ex - 0.016*o, ez + 0.001), (ex + 0.000, ez + 0.013), (ex + 0.019*o, ez + 0.007))
        bot = bez((ex + 0.019*o, ez + 0.007), (ex + 0.004*o, ez - 0.011), (ex - 0.016*o, ez + 0.001))
        poly(top + bot, (250, 246, 242))
        # 瞳（上まぶたに少し隠れる）
        ix = ex + 0.0015 * o
        ell(ix, ez + 0.001, 0.0092, 0.0118, (92, 48, 30))
        ell(ix, ez - 0.002, 0.0070, 0.0080, (150, 82, 44))
        ell(ix, ez + 0.0035, 0.0072, 0.0045, (70, 34, 22))   # 上の影
        ell(ix, ez + 0.0005, 0.0040, 0.0050, (28, 14, 10))   # 瞳孔
        ell(ix - 0.0040, ez + 0.0050, 0.0024, 0.0024, (255, 255, 255))  # 光（両目とも同じ側）
        # 白目の上のまぶたの影で瞳の上を切る
        poly(top + [(ex + 0.019*o, ez + 0.016), (ex - 0.016*o, ez + 0.016)], (246, 220, 203))
        # 上まぶたの太い線（外で尖って跳ねる）
        up = bez((ex - 0.017*o, ez + 0.0005), (ex + 0.000, ez + 0.0145), (ex + 0.020*o, ez + 0.0075))
        thick = []
        for i, (x, z) in enumerate(up):
            t = i / (len(up) - 1)
            w = 0.0007 + 0.0026 * math.sin(PI * min(1, t * 1.15)) + 0.0012 * t
            thick.append((x, z + w))
        flick = [(ex + 0.026*o, ez + 0.0125), (ex + 0.021*o, ez + 0.0085)]
        poly(up + flick + list(reversed(thick)), (40, 22, 20))
        # 二重の線
        line(bez((ex - 0.008*o, ez + 0.0135), (ex + 0.004*o, ez + 0.0205), (ex + 0.016*o, ez + 0.0145)), (176, 120, 104), 5)
        # 下まぶた（外側だけ薄く）
        line(bez((ex + 0.004*o, ez - 0.0105), (ex + 0.014*o, ez - 0.008), (ex + 0.0195*o, ez + 0.004)), (150, 92, 80), 5)
        # 眉：太くまっすぐ、内側へ下がる
        b0 = (ex - 0.015*o, ez + 0.026); b1 = (ex + 0.002*o, ez + 0.0315); b2 = (ex + 0.021*o, ez + 0.0300)
        bt = bez(b0, b1, b2)
        bw = [(x, z - (0.0022 + 0.0020 * (1 - i / 24) if i < 22 else 0.0010)) for i, (x, z) in enumerate(bt)]
        poly(bt + list(reversed(bw)), (64, 36, 28))
    # 鼻：鼻筋の影と小さな鼻先の影
    line(bez((0.004, -0.004), (0.006, -0.028), (0.003, -0.043)), (232, 192, 176), 7)
    poly([(-0.004, -0.047), (0.0, -0.045), (0.005, -0.047), (0.0, -0.049)], (214, 160, 146))
    # 口：小さく結ぶ
    line(bez((-0.0105, -0.0705), (0.0, -0.0690), (0.0105, -0.0705)), (150, 76, 70), 6)
    line(bez((-0.006, -0.0745), (0.0, -0.0758), (0.006, -0.0745)), (236, 190, 176), 5)
    im = im.filter(ImageFilter.GaussianBlur(1.2)).resize((1024, 1024), Image.LANCZOS)
    p = os.path.join(TEX, 'face.png'); im.save(p); return p

def noise_img(S, base, var, seed, blur=2):
    rnd = random.Random(seed)
    im = Image.new('RGB', (S, S), base)
    px = im.load()
    for y in range(S):
        for x in range(S):
            k = rnd.uniform(-var, var)
            px[x, y] = tuple(max(0, min(255, int(c * (1 + k)))) for c in base)
    return im.filter(ImageFilter.GaussianBlur(blur))

def flower(d, cx, cy, r, col, col2):
    # 桔梗：5枚の花びら
    for k in range(5):
        a = -PI / 2 + k * 2 * PI / 5
        pts = []
        for j in range(13):
            t = j / 12
            ang = a + (t - 0.5) * 0.9
            rr = r * (0.25 + 0.75 * math.sin(PI * t) ** 0.6)
            pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
        tip = (cx + math.cos(a) * r * 1.08, cy + math.sin(a) * r * 1.08)
        pts.insert(6, tip)
        d.polygon([(cx, cy)] + pts, fill=col)
        d.line([(cx, cy), (cx + math.cos(a) * r * 0.7, cy + math.sin(a) * r * 0.7)], fill=col2, width=max(1, int(r * 0.07)))
    d.ellipse([cx - r * 0.16, cy - r * 0.16, cx + r * 0.16, cy + r * 0.16], fill=col2)

def cloth_tex(name, base, fl, fl2, gold, seed, dens=1.0, fade=False):
    S = 1024
    im = noise_img(S, base, 0.06, seed)
    d = ImageDraw.Draw(im)
    rnd = random.Random(seed + 1)
    # 擦れ（明るい・暗いの斑）
    for _ in range(160):
        x, y = rnd.uniform(0, S), rnd.uniform(0, S)
        r = rnd.uniform(4, 22)
        c = tuple(int(v * rnd.uniform(0.82, 1.16)) for v in base)
        d.ellipse([x - r, y - r * 0.4, x + r, y + r * 0.4], fill=c)
    im = im.filter(ImageFilter.GaussianBlur(3)); d = ImageDraw.Draw(im)
    # 花（桔梗）と金の線の流水
    n = int(9 * dens)
    for i in range(n):
        x = (i * 397 + 50) % S; y = (i * 613 + 120) % S
        yy = y / S
        if fade and yy < 0.45: continue
        r = rnd.uniform(48, 92)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -120 < x + ox < S + 120 and -120 < y + oy < S + 120:
                    flower(d, x + ox, y + oy, r, fl, fl2)
    for i in range(int(5 * dens)):
        y0 = rnd.uniform(0, S)
        pts = [(x, y0 + 30 * math.sin(x / 90 + i)) for x in range(0, S + 1, 8)]
        d.line(pts, fill=gold, width=3)
    im = im.filter(ImageFilter.GaussianBlur(0.8))
    p = os.path.join(TEX, name + '.png'); im.save(p); return p

def plain_tex(name, base, var=0.05, seed=3, streak=False):
    im = noise_img(256, base, var, seed, 1.5)
    if streak:
        d = ImageDraw.Draw(im); rnd = random.Random(seed)
        for _ in range(40):
            x = rnd.uniform(0, 256); c = tuple(int(v * rnd.uniform(0.8, 1.2)) for v in base)
            d.line([(x, 0), (x + rnd.uniform(-6, 6), 256)], fill=c, width=rnd.randint(1, 4))
        im = im.filter(ImageFilter.GaussianBlur(1))
    p = os.path.join(TEX, name + '.png'); im.save(p); return p

def hair_tex():
    # 縦（髪の根元→先）に暗→明、横に細い筋
    W, H = 64, 256
    im = Image.new('RGB', (W, H)); px = im.load(); rnd = random.Random(5)
    streak = [rnd.uniform(-0.1, 0.1) for _ in range(W)]
    for y in range(H):
        t = y / (H - 1)                      # v=0（下の行）が根元
        t = 1 - t
        for x in range(W):
            k = 0.62 + 0.48 * t + streak[x]
            px[x, y] = (int(74 * k), int(44 * k), int(36 * k))
    im = im.filter(ImageFilter.GaussianBlur(0.8))
    p = os.path.join(TEX, 'hair.png'); im.save(p); return p

# ---------------------------------------------------------------- 形を組む道具
class MB:
    """頂点と面と面ごとのUVを貯めて1つのメッシュにする"""
    def __init__(s): s.v = []; s.f = []; s.uv = []
    def add(s, p): s.v.append(V(p)); return len(s.v) - 1
    def face(s, idx, uvs): s.f.append(idx); s.uv.append(uvs)
    def grid(s, rows, uvrows, closed=False, flip=False):
        """rows[i][j] の点の格子。closed なら j の端をつなぐ"""
        ids = [[s.add(p) for p in r] for r in rows]
        n = len(rows[0])
        for i in range(len(rows) - 1):
            for j in range(n if closed else n - 1):
                j2 = (j + 1) % n
                a, b, c, d = ids[i][j], ids[i][j2], ids[i+1][j2], ids[i+1][j]
                ua = uvrows[i][j]; ub = uvrows[i][j+1] if closed else uvrows[i][j2]
                uc = uvrows[i+1][j+1] if closed else uvrows[i+1][j2]; ud = uvrows[i+1][j]
                if flip: s.face([a, d, c, b], [ua, ud, uc, ub])
                else: s.face([a, b, c, d], [ua, ub, uc, ud])
        return ids
    def fan(s, ring_ids, center, uvc, uvring, flip=False):
        c = s.add(center); n = len(ring_ids)
        for j in range(n):
            a, b = ring_ids[j], ring_ids[(j + 1) % n]
            if flip: s.face([c, b, a], [uvc, uvring[j+1], uvring[j]])
            else: s.face([c, a, b], [uvc, uvring[j], uvring[j+1]])
    def build(s, name, m, smooth=True, normals=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in s.v], [], s.f)
        uvl = me.uv_layers.new(name='UV')
        li = 0
        for poly, uvs in zip(me.polygons, s.uv):
            for k, li in enumerate(poly.loop_indices):
                uvl.data[li].uv = uvs[k]
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)   # 面の向きを外へそろえる（輪郭線のため）
        bm.to_mesh(me); bm.free()
        me.materials.append(m)
        if smooth: me.shade_smooth()
        if normals: me.normals_split_custom_set_from_vertices(normals(s.v))
        me.validate(); me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

def catmull(pts, n):
    """制御点をなめらかにつなぎ、長さで等間隔に n 点にする"""
    P = [V(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    dense = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i-1], P[i], P[i+1], P[i+2]
        for k in range(24):
            t = k / 24
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2*p0 - 5*p1 + 4*p2 - p3) * t*t + (-p0 + 3*p1 - 3*p2 + p3) * t*t*t))
    dense.append(P[-2])
    L = [0]
    for i in range(1, len(dense)): L.append(L[-1] + (dense[i] - dense[i-1]).length)
    out = []; j = 0
    for i in range(n):
        s = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j+1] < s: j += 1
        t = (s - L[j]) / max(1e-9, L[j+1] - L[j])
        out.append(dense[j].lerp(dense[j+1], min(1, t)))
    return out

def frames(pts, up=None):
    """各点の向き（接線 t・横 s・上 n）。up は点→上向きの関数か固定ベクトル"""
    T = []
    for i in range(len(pts)):
        a = pts[max(0, i-1)]; b = pts[min(len(pts)-1, i+1)]
        T.append((b - a).normalized())
    F = []
    if up is not None:
        for p, t in zip(pts, T):
            u = up(p) if callable(up) else V(up)
            n = (u - t * u.dot(t))
            if n.length < 1e-6: n = t.orthogonal()
            n.normalize(); F.append((t, t.cross(n).normalized(), n))
        return F
    n = T[0].orthogonal().normalized()
    for t in T:
        n = (n - t * n.dot(t)).normalized()
        F.append((t, t.cross(n).normalized(), n))
    return F

def tube(mb, pts, rad, seg=10, up=None, cap0=True, cap1=True, urep=1.0, vscale=1.0, prof=None, twist=0.0):
    """道に沿った管。rad(t)→(横の半径, 上の半径)。prof(a,t)→半径の倍率（ひだ）"""
    F = frames(pts, up)
    rows, uvr = [], []
    L = 0
    for i, (p, (t, sv, nv)) in enumerate(zip(pts, F)):
        if i: L += (p - pts[i-1]).length
        tt = i / (len(pts) - 1)
        rw, rh = rad(tt)
        r, u = [], []
        for j in range(seg):
            a = 2 * PI * j / seg + twist * tt
            k = prof(a, tt) if prof else 1
            r.append(p + sv * math.cos(a) * rw * k + nv * math.sin(a) * rh * k)
            u.append((j / seg * urep, L * vscale))
        u.append((urep, L * vscale))
        rows.append(r); uvr.append(u)
    ids = mb.grid(rows, uvr, closed=True)
    if cap0 and rad(0)[0] > 1e-5: mb.fan(ids[0], pts[0] - F[0][0] * rad(0)[0] * 0.3, uvr[0][0], uvr[0], flip=True)
    if cap1 and rad(1)[0] > 1e-5: mb.fan(ids[-1], pts[-1] + F[-1][0] * rad(1)[0] * 0.3, uvr[-1][0], uvr[-1])
    return ids

def ribbon(mb, pts, width, thick, up, urep=1.0):
    """平たい帯（襟巻きの端・帯の垂れ）"""
    tube(mb, pts, lambda t: (width(t) if callable(width) else width, thick), seg=8, up=up, urep=urep, vscale=1.0)

def hp(az, el, k=1.0):
    """頭の楕円体の上の点（az：正面から右回り、el：頭頂0〜真下π）"""
    return HC + V((HA * k * math.sin(el) * math.sin(az), -HB * k * math.sin(el) * math.cos(az), HCZ * k * math.cos(el)))

def out_of_head(p):
    return V(((p.x - HC.x) / HA**2, (p.y - HC.y) / HB**2, (p.z - HC.z) / HCZ**2)).normalized()

# ---------------------------------------------------------------- 材質
M_FACE = mat('face', '#f6dccb', face_tex())
M_SKIN = mat('skin', '#f6dccb')
M_HAIR = mat('hair', '#4a2c24', hair_tex(), 0.5)
M_VEST = mat('vest', '#2d2745', cloth_tex('vest', (46, 40, 74), (92, 104, 150), (196, 170, 110), (170, 140, 80), 11))
M_PANEL = mat('panel', '#2d2745', cloth_tex('panel', (44, 38, 70), (86, 98, 146), (196, 170, 110), (170, 140, 80), 12, 1.4, False))
M_HAKAMA = mat('hakama', '#2a2236', plain_tex('hakama', (44, 34, 58), 0.07, 4, True))
M_RED = mat('red', '#a8283a', plain_tex('red', (172, 40, 56), 0.06, 5))
M_RED2 = mat('red2', '#7e1c2c')
M_COLLAR = mat('collar', '#2a2442')
M_BROWN = mat('brown', '#3b2723', plain_tex('brown', (62, 42, 36), 0.08, 6, True))
M_ROPE = mat('rope', '#c9a066')
M_STRAW = mat('straw', '#c49a62', plain_tex('straw', (200, 160, 104), 0.12, 7, True))
M_TABI = mat('tabi', '#2a2230')
M_POUCH = mat('pouch', '#b99662', plain_tex('pouch', (186, 150, 98), 0.08, 8))
M_LACQ = mat('lacquer', '#17141c', rough=0.3)
M_GOLD = mat('gold', '#c9a24a', rough=0.35)
M_WRAP = mat('wrap', '#2b2430')

# ---------------------------------------------------------------- 頭（顔の絵を正面から貼る）
def build_head():
    mb = MB()
    nu, nv = 48, 40
    rows, uvr = [], []
    for i in range(nv + 1):
        el = PI * i / nv
        r, u = [], []
        for j in range(nu):
            az = 2 * PI * j / nu
            x = math.sin(el) * math.sin(az); y = -math.sin(el) * math.cos(az); z = math.cos(el)
            # 下半分を細く（顎）、前を平たく、顎先を少し前へ
            if z < 0.15:
                s = min(1, (0.15 - z) / 1.15)
                x *= 1 - 0.40 * s ** 1.5
                if y > 0: y *= 1 - 0.38 * s
                else: y *= 1 - 0.22 * s
            if y < 0:
                y *= 0.90 + 0.10 * min(1, abs(x) / 0.7)
            if z < -0.55 and y < 0:
                z -= 0.07 * ((-z - 0.55) / 0.45) * (1 - min(1, abs(x) / 0.4))
            # 鼻のふくらみ
            nx, nz = x / 0.09, (z + 0.18) / 0.22
            if y < 0 and nx * nx + nz * nz < 1:
                y -= 0.045 * (1 - (nx * nx + nz * nz)) ** 1.5
            if z < 0: z *= 0.92
            p = HC + V((x * HA, y * HB, z * HCZ))
            r.append(p)
            lx = p.x - HC.x; lz = p.z - HC.z
            if y <= 0.05: u.append((0.5 + lx / FW, 0.5 + lz / FH))
            else: u.append((0.5 + lx / FW, 0.985))
        u.append(u[0])
        rows.append(r); uvr.append(u)
    # 両極をまとめる
    ids = mb.grid(rows, uvr, closed=True)
    def nrm(vs):  # 顔の陰影をやわらかく：少し大きい楕円の法線を使う
        out = []
        for p in vs:
            q = p - HC
            n = V((q.x / (HA * 1.2) ** 2, q.y / (HB * 1.5) ** 2, q.z / (HCZ * 1.1) ** 2)).normalized()
            out.append(tuple(n))
        return out
    return mb.build('head', M_FACE, normals=nrm)

def build_neck():
    mb = MB()
    pts = catmull([(0, 0.012, 1.27), (0, 0.010, 1.33), (0, 0.016, 1.40)], 8)
    tube(mb, pts, lambda t: (0.034 - 0.004 * t, 0.032 - 0.003 * t), seg=16, up=(0, -1, 0))
    mb.build('neck', M_SKIN)

# ---------------------------------------------------------------- 髪
def strand(mb, pts, w0, th, tip=1.0, n=22, up=None, root=0.85, curl=0.0):
    P = catmull(pts, n)
    def rad(t):
        w = w0 * (root + (1 - root) * min(1, t * 5)) * (1 - t ** 1.6) ** 0.75 * (1 - 0.15 * math.sin(PI * t))
        if t > 0.999: w = 0.0004
        return (max(w, 0.0004), max(th * (1 - t ** 2) ** 0.6, 0.0003))
    # 断面は少し三日月（前側が盛り上がる）
    prof = lambda a, t: 1 + 0.18 * max(0, math.sin(a)) - 0.1 * max(0, -math.sin(a))
    tube(mb, P, rad, seg=8, up=up or out_of_head, cap0=True, cap1=False, prof=prof, vscale=1 / 0.45)

def build_hair():
    mb = MB()
    # 頭を覆う帽子（生え際：前は額、横は耳の後ろ、後ろはうなじ）
    nu, nv = 48, 26
    rows, uvr = [], []
    for i in range(nv + 1):
        r, u = [], []
        for j in range(nu):
            az = 2 * PI * j / nu
            c = math.cos(az)
            elmax = 0.95 + 0.55 * (1 - c) / 2 + 0.55 * max(0, -c) ** 2
            el = elmax * i / nv
            r.append(hp(az, el, 1.06 + 0.02 * math.sin(el)))
            u.append((j / nu, 1 - i / nv))
        u.append((1, 1 - i / nv))
        rows.append(r); uvr.append(u)
    mb.grid(rows, uvr, closed=True, flip=True)
    mb.fan(list(range(0, nu)), hp(0, 0, 1.08), (0.5, 1), uvr[0], flip=False)

    # 前髪：少し横（右）で分けた尖った房。あいだから額が見える
    part = 0.30   # 分け目の位置（az）
    bangs = [
        # (根元のaz, 先のaz, 先の高さ（頭中心から）, 幅, 曲がり)
        (part - 0.05, -0.50, 0.030, 0.034, -0.6),
        (part - 0.14, -0.32, 0.020, 0.032, -0.5),
        (part - 0.24, -0.16, 0.036, 0.030, -0.3),
        (part - 0.30, -0.02, -0.022, 0.026, -0.15),
        (part + 0.00, 0.10, 0.028, 0.030, 0.25),
        (part + 0.10, 0.26, 0.018, 0.032, 0.35),
        (part + 0.22, 0.42, 0.030, 0.034, 0.45),
        (part + 0.36, 0.64, -0.008, 0.034, 0.55),
        (part - 0.55, -0.74, -0.030, 0.036, -0.6),
        (part + 0.55, 0.86, -0.045, 0.038, 0.6),
    ]
    for a0, a1, zt, w, bend in bangs:
        p0 = hp(a0, 0.18, 1.07)
        p1 = hp((a0 * 2 + a1) / 3, 0.55, 1.13)
        p2 = hp((a0 + a1 * 2) / 3, 0.95, 1.13)
        p3 = hp(a1, 1.30, 1.10)
        tipz = HC.z + zt
        p4 = hp(a1 + bend * 0.12, 1.50, 1.08); p4 = V((p4.x, p4.y - 0.004, tipz))
        strand(mb, [p0, p1, p2, p3, p4], w, 0.008)
    # 顔の横の房（顎の下まで）
    for sd in (-1, 1):
        for k, (az, ln, w) in enumerate([(1.05, 0.155, 0.040), (1.25, 0.175, 0.042), (1.45, 0.150, 0.038)]):
            a = az * sd
            p0 = hp(a * 0.6, 0.35, 1.07)
            p1 = hp(a, 0.95, 1.12)
            p2 = hp(a, 1.45, 1.10)
            p3 = p2 + V((0.006 * sd, -0.004, -ln * 0.55))
            p4 = p2 + V((0.012 * sd - 0.004 * k * sd, 0.004, -ln))
            strand(mb, [p0, p1, p2, p3, p4], w, 0.011)
    # 後ろ（ポニーテールへ向かう面の房と、うなじの短い房）
    for k in range(14):
        az = PI * (0.55 + 0.9 * k / 13)
        if abs(math.cos(az)) < 0.0: continue
        p0 = hp(az, 1.75 + 0.15 * math.sin(k * 1.3), 1.08)
        p1 = hp(az, 1.20, 1.11)
        p2 = hp(PI, 0.62, 1.10)
        strand(mb, [p0, p1, p2], 0.05, 0.010, root=1.0)
    for k in range(7):
        az = PI * (0.78 + 0.44 * k / 6)
        p0 = hp(az, 1.55, 1.08); p1 = hp(az, 2.05, 1.08); p2 = p1 + V((0, 0.012, -0.045))
        strand(mb, [p0, p1, p2], 0.032, 0.008)
    # 高いポニーテール：上へ跳ねてから後ろに垂れる
    tie = hp(PI, 0.55, 1.12)
    PT = []
    for k in range(16):
        a = 2 * PI * k / 16
        ox, oz = math.cos(a) * 0.016, math.sin(a) * 0.014
        spread = 1 + 0.5 * random.random()
        sx = (random.random() - 0.5) * 0.10
        pts = [tie + V((ox, 0, oz)),
               tie + V((ox * 1.5, 0.035, 0.050 + oz)),
               tie + V((ox * 2.2 + sx * 0.3, 0.095, 0.040 + oz * 0.5)),
               tie + V((ox * 2.5 + sx * 0.6, 0.140, -0.050)),
               tie + V((ox * 2.2 + sx * spread, 0.150 + 0.02 * random.random(), -0.180 - 0.03 * random.random())),
               tie + V((ox * 1.4 + sx * spread * 1.3, 0.135 + 0.04 * random.random(), -0.300 - 0.07 * random.random()))]
        PT.append(pts)
        axis = lambda p, c=tie: (p - c - V((0, 0.12, 0))).normalized()
        strand(mb, pts, 0.034, 0.012, up=lambda p, o=V((ox, 0, oz)): (o + V((0, 0, 0.001))).normalized(), root=1.0, n=28)
    # 跳ねた房（結び目の上）
    for k in range(3):
        sx = (k - 1) * 0.018
        strand(mb, [tie + V((sx, -0.01, 0.01)), tie + V((sx * 1.5, -0.005, 0.05)), tie + V((sx * 2.4, 0.02, 0.075))], 0.020, 0.007, up=(0, -1, 0.3))
    # 頭頂の跳ね毛
    strand(mb, [hp(0.4, 0.12, 1.06), hp(0.4, 0.05, 1.25), hp(0.8, 0.25, 1.32)], 0.012, 0.004, up=(0, -1, 0))
    mb.build('hair', M_HAIR)
    return tie

def build_tie(tie):
    mb = MB()
    # 紅の紐（結び目に巻いた輪）
    ring = [tie + V((math.cos(a) * 0.024, 0.006 + 0.004 * math.sin(3 * a), math.sin(a) * 0.022)) for a in [2 * PI * i / 24 for i in range(24)]]
    for w in range(3):
        ring2 = [p + V((0, 0.007 * w, 0)) for p in ring]
        rows = []
        for p in ring2:
            rows.append(p)
        pts = rows + [rows[0]]
        tube(mb, pts, lambda t: (0.0045, 0.0045), seg=8, cap0=False, cap1=False)
    # 垂れる紐の端
    for sd in (-1, 1):
        pts = [tie + V((0.018 * sd, 0.01, -0.01)), tie + V((0.035 * sd, 0.03, -0.06)), tie + V((0.045 * sd, 0.05, -0.13))]
        ribbon(mb, catmull(pts, 12), lambda t: 0.007 * (1 - 0.4 * t), 0.002, up=(0, 1, 0))
    mb.build('hairtie', M_RED)

# ---------------------------------------------------------------- 体（腕・手）
SH = 0.150     # 肩の付け根 x
SHZ = 1.282
ARM_A = math.radians(34)   # 腕の開き（真下から）

def arm_points(sd):
    s = V((SH * sd, 0.008, SHZ))
    d1 = V((math.sin(ARM_A) * sd, 0.02, -math.cos(ARM_A))).normalized()
    e = s + d1 * 0.265
    d2 = V((math.sin(ARM_A - 0.10) * sd, -0.10, -math.cos(ARM_A - 0.10))).normalized()
    w = e + d2 * 0.235
    return s, e, w, d1, d2

def build_arms():
    mb = MB()
    for sd in (-1, 1):
        s, e, w, d1, d2 = arm_points(sd)
        pts = catmull([s - d1 * 0.03, s + d1 * 0.05, e, e + d2 * 0.12, w + d2 * 0.01], 30)
        def rad(t):
            # 肩の丸み→二の腕→肘→前腕のふくらみ→手首（女性の細さ）
            prof = [(0, 0.040), (0.08, 0.047), (0.16, 0.045), (0.28, 0.038), (0.45, 0.033), (0.52, 0.030), (0.66, 0.033), (0.85, 0.026), (1, 0.022)]
            for (a, ra), (b, rb) in zip(prof, prof[1:]):
                if a <= t <= b:
                    k = (t - a) / (b - a); k = k * k * (3 - 2 * k)
                    r = ra + (rb - ra) * k; return (r, r * 0.92)
            return (0.022, 0.02)
        tube(mb, pts, rad, seg=16, up=(0, -1, 0))
        build_hand(mb, w, d2, sd)
    mb.build('arms', M_SKIN)

def build_hand(mb, w, d, sd):
    # 手首の座標：d＝指の向き、side＝手の甲の向き（外）
    side = V((sd, 0, 0)); side = (side - d * side.dot(d)).normalized()
    fwd = d.cross(side).normalized() * sd     # 親指の側（前）
    if fwd.y > 0: fwd = -fwd
    palm = w + d * 0.045
    # 手のひら（指の付け根まで）
    pts = [w + d * 0.005, palm, w + d * 0.085]
    tube(mb, catmull(pts, 8), lambda t: (0.030 * (1 + 0.15 * math.sin(PI * t)), 0.013), seg=12, up=lambda p: side)
    # 指：少し曲げて自然に
    for k, (off, ln) in enumerate([(-0.019, 0.060), (-0.006, 0.070), (0.007, 0.066), (0.019, 0.054)]):
        b = w + d * 0.083 + fwd * off * 1.0
        curl = 0.25 + 0.06 * k
        dd = (d * math.cos(curl) - side * math.sin(curl) * 0.4 + fwd * 0.02 * (k - 1.5)).normalized()
        p1 = b + d * ln * 0.45
        p2 = p1 + dd * ln * 0.35
        p3 = p2 + (dd - side * 0.5).normalized() * ln * 0.25
        tube(mb, catmull([b - d * 0.01, p1, p2, p3], 10), lambda t: (0.0072 - 0.0018 * t, 0.0066 - 0.0016 * t), seg=8, up=lambda p: side)
    # 親指
    b = w + d * 0.030 + fwd * 0.020
    p1 = b + (d * 0.6 + fwd * 0.8).normalized() * 0.03
    p2 = p1 + (d * 0.9 + fwd * 0.3 - side * 0.2).normalized() * 0.035
    tube(mb, catmull([b, p1, p2], 8), lambda t: (0.0085 - 0.002 * t, 0.0075 - 0.002 * t), seg=8, up=lambda p: side)

# ---------------------------------------------------------------- 胴（袖なしの上衣）
def torso_shape(z):
    # 高さ → (横の半径, 前の半径, 後ろの半径, 胸のふくらみ)
    tab = [(0.90, 0.150, 0.098, 0.090, 0), (0.97, 0.128, 0.085, 0.082, 0), (1.04, 0.122, 0.080, 0.080, 0),
           (1.11, 0.128, 0.088, 0.084, 0.3), (1.17, 0.138, 0.100, 0.090, 1.0), (1.22, 0.144, 0.094, 0.092, 0.6),
           (1.26, 0.150, 0.082, 0.088, 0), (1.29, 0.150, 0.070, 0.076, 0), (1.315, 0.112, 0.056, 0.060, 0), (1.34, 0.050, 0.042, 0.044, 0)]
    for a, b in zip(tab, tab[1:]):
        if a[0] <= z <= b[0]:
            k = (z - a[0]) / (b[0] - a[0]); k = k * k * (3 - 2 * k)
            return [a[i] + (b[i] - a[i]) * k for i in range(1, 5)]
    return list(tab[-1][1:]) if z > 1 else list(tab[0][1:])

def torso_pt(z, a, grow=0.0):
    w, fr, bk, br = torso_shape(z)
    x = math.sin(a); y = -math.cos(a)
    yy = fr if y < 0 else bk
    p = V((x * (w + grow), y * (yy + grow), z))
    if y < 0 and br > 0:   # 胸のふくらみ（左右2つ）
        for c in (-0.6, 0.6):
            dx = (x - c * 0.85) / 0.55
            if abs(dx) < 1: p.y -= 0.016 * br * (1 - dx * dx) ** 2 * (-y)
    return p

def build_vest():
    mb = MB()
    zs = [0.94 + (1.345 - 0.94) * i / 26 for i in range(27)]
    n = 40
    rows, uvr = [], []
    for z in zs:
        r, u = [], []
        for j in range(n):
            a = 2 * PI * j / n
            r.append(torso_pt(z, a, 0.004))
            u.append((j / n * 2, z * 2.2))
        u.append((2, z * 2.2))
        rows.append(r); uvr.append(u)
    mb.grid(rows, uvr, closed=True, flip=True)
    mb.build('vest', M_VEST)
    # 襟：首の後ろから前で左右が重なり、帯の中へ
    mb = MB(); mb2 = MB()
    for sd, lay in ((1, 0.003), (-1, 0.0)):
        pts = []
        for i in range(14):
            t = i / 13
            if t < 0.35:   # 首の後ろ→肩
                k = t / 0.35
                a = PI - sd * (PI * 0.55) * k
                z = 1.335 - 0.02 * k
                p = torso_pt(z, a, 0.012 + lay)
            else:          # 胸を斜めに下りる
                k = (t - 0.35) / 0.65
                a = -sd * (0.75 * (1 - k) - 0.30 * k)
                z = 1.315 - 0.34 * k
                p = torso_pt(z, a, 0.010 + lay + 0.004 * k)
            pts.append(p)
        P = catmull(pts, 26)
        up = lambda p: V((p.x, p.y, 0)).normalized()
        tube(mb, P, lambda t: (0.030, 0.006), seg=8, up=up)
        # 内の紅の重ね
        P2 = [p + V((0, 0, 0.022)) + V((p.x, p.y, 0)).normalized() * 0.001 for p in P]
        tube(mb2, P2, lambda t: (0.011, 0.005), seg=6, up=up)
    mb.build('collar', M_COLLAR); mb2.build('collar2', M_RED)

def build_obi():
    mb = MB()
    n = 40
    for z0, z1, g, m in ((0.955, 1.055, 0.010, M_RED),):
        rows, uvr = [], []
        for i in range(6):
            z = z0 + (z1 - z0) * i / 5
            bulge = 0.004 * math.sin(PI * i / 5)
            r = [torso_pt(z, 2 * PI * j / n, g + bulge) for j in range(n)]
            rows.append(r); uvr.append([(j / n * 3, z * 3) for j in range(n + 1)])
        mb.grid(rows, uvr, closed=True, flip=True)
    mb.build('obi', M_RED)
    # 縄の帯：二重に巻いて前で結ぶ
    mb = MB()
    for zc, g in ((1.025, 0.020), (0.985, 0.022)):
        ring = [torso_pt(zc + 0.006 * math.sin(3 * a), a, g) for a in [2 * PI * i / 48 for i in range(48)]]
        rope(mb, ring + [ring[0]], 0.0065)
    k = torso_pt(1.0, -0.12, 0.030)
    # 結び目
    tube(mb, catmull([k + V((-0.02, 0, 0.01)), k + V((0, -0.012, 0)), k + V((0.02, 0, -0.01))], 8), lambda t: (0.014, 0.012), seg=10)
    # 垂れる縄の端と房
    for dx, ln in ((-0.012, 0.20), (0.016, 0.16)):
        pts = catmull([k + V((dx, -0.006, -0.005)), k + V((dx * 1.5, -0.022, -0.07)), k + V((dx * 2.2, -0.030, -ln))], 18)
        rope(mb, pts, 0.0055)
        e = pts[-1]
        tube(mb, catmull([e + V((0, 0, 0.005)), e + V((0, 0, -0.03)), e + V((0, 0, -0.05))], 8), lambda t: (0.009 * (0.6 + 0.4 * t), 0.009 * (0.6 + 0.4 * t)), seg=10, prof=lambda a, t: 1 + 0.12 * math.sin(a * 6))
    mb.build('rope', M_ROPE)
    # 帯の垂れ（紅、左前）
    mb = MB()
    k = torso_pt(1.0, 0.35, 0.02)
    for dx, ln, w in ((0.0, 0.42, 0.040), (0.03, 0.36, 0.034)):
        pts = catmull([k + V((dx, -0.005, 0)), k + V((dx + 0.01, -0.03, -0.12)), k + V((dx + 0.02, -0.05, -ln * 0.7)), k + V((dx + 0.03, -0.055, -ln))], 20)
        ribbon(mb, pts, lambda t: w * (1 - 0.15 * t), 0.003, up=(0, -1, 0))
    mb.build('obitail', M_RED)

def rope(mb, pts, r):
    """2本をより合わせた縄"""
    P = catmull(pts, max(12, int(sum((V(b) - V(a)).length for a, b in zip(pts, pts[1:])) / 0.006)))
    F = frames(P)
    L = 0
    for s in (0, PI):
        Q = []
        for i, (p, (t, sv, nv)) in enumerate(zip(P, F)):
            if i: L += (p - P[i-1]).length
            a = s + L / 0.012 * 2 * PI / 3
            Q.append(p + sv * math.cos(a) * r * 0.5 + nv * math.sin(a) * r * 0.5)
        tube(mb, Q, lambda t: (r * 0.62, r * 0.62), seg=6)

# ---------------------------------------------------------------- 腰から下の前垂れ（花柄・裏は紅）
def build_skirt():
    for name, a0, a1, z1, m in (('flapL', -1.05, -0.07, 0.54, M_PANEL), ('flapR', 0.07, 1.05, 0.54, M_PANEL), ('flapB', 2.15, 4.13, 0.52, M_PANEL)):
        for inner, mm in ((0, m), (1, M_RED2)):
            mb = MB()
            nz, na = 18, 18
            rows, uvr = [], []
            for i in range(nz + 1):
                t = i / nz
                z = 0.975 - (0.975 - z1) * t
                r, u = [], []
                for j in range(na + 1):
                    a = a0 + (a1 - a0) * j / na
                    base = torso_pt(0.975, a, 0.012)
                    flare = t ** 1.1 * 0.17 + 0.03 * math.sin(PI * t)
                    wave = 0.010 * t * math.sin(a * 9 + 1.3)
                    d = V((base.x, base.y, 0)).normalized()
                    p = base + d * (0.012 + 0.11 * t ** 1.05 + wave); p.z = z
                    if inner: p -= d * 0.003
                    r.append(p)
                    u.append((j / na * (a1 - a0) / 2.4, z * 1.6))
                rows.append(r); uvr.append(u)
            mb.grid(rows, uvr, closed=False, flip=not inner)
            mb.build(name + ('_in' if inner else ''), mm)
        # 縁取り（紅）
        mb = MB()
        edge = []
        for j in range(25):
            a = a0 + (a1 - a0) * j / 24
            base = torso_pt(0.975, a, 0.012); t = 1.0
            flare = 0.17
            wave = 0.010 * math.sin(a * 9 + 1.3)
            d = V((base.x, base.y, 0)).normalized(); q = base + d * (0.012 + 0.11 + wave); q.z = z1; edge.append(q)
        tube(mb, catmull(edge, 40), lambda t: (0.008, 0.008), seg=6)
        for a in (a0, a1):
            side = []
            for i in range(10):
                t = i / 9; z = 0.975 - (0.975 - z1) * t
                base = torso_pt(0.975, a, 0.012)
                flare = t ** 1.1 * 0.17 + 0.03 * math.sin(PI * t); wave = 0.010 * t * math.sin(a * 9 + 1.3)
                d = V((base.x, base.y, 0)).normalized(); q = base + d * (0.012 + 0.11 * t ** 1.05 + wave); q.z = z; side.append(q)
            tube(mb, catmull(side, 20), lambda t: (0.007, 0.007), seg=6)
        mb.build(name + '_trim', M_RED)

# ---------------------------------------------------------------- 袴（膝下でふくらみ、ふくらはぎで絞る）
def build_hakama():
    mb = MB()
    for sd in (-1, 1):
        hip = V((0.085 * sd, 0.0, 0.92))
        pts = catmull([hip, V((0.095 * sd, -0.005, 0.70)), V((0.10 * sd, -0.01, 0.46)), V((0.095 * sd, 0.0, 0.30)), V((0.090 * sd, 0.005, 0.22))], 34)
        def rad(t):
            prof = [(0, 0.098), (0.25, 0.104), (0.55, 0.118), (0.72, 0.120), (0.86, 0.088), (0.93, 0.058), (1, 0.052)]
            for (a, ra), (b, rb) in zip(prof, prof[1:]):
                if a <= t <= b:
                    k = (t - a) / (b - a); k = k * k * (3 - 2 * k); r = ra + (rb - ra) * k; return (r, r * 0.92)
            return (0.05, 0.05)
        fold = lambda a, t: 1 + (0.06 * math.sin(a * 7 + t * 9) + 0.035 * math.sin(a * 13 - t * 5)) * min(1, t * 3) * (1 if t < 0.85 else 2.2 * (1 - t) / 0.15 + 0.2)
        tube(mb, pts, rad, seg=28, up=(0, -1, 0), prof=fold, urep=2, vscale=2)
    # 股の上（腰）
    rows, uvr = [], []
    for i in range(6):
        z = 0.80 + 0.17 * i / 5
        r = []
        for j in range(32):
            a = 2 * PI * j / 32
            r.append(V((math.sin(a) * 0.165, -math.cos(a) * 0.105, z)))
        rows.append(r); uvr.append([(j / 32 * 2, z * 2) for j in range(33)])
    mb.grid(rows, uvr, closed=True, flip=True)
    mb.build('hakama', M_HAKAMA)

# ---------------------------------------------------------------- 脚絆・足袋・草鞋
def build_legs():
    mb = MB(); mbr = MB(); mbt = MB(); mbs = MB()
    for sd in (-1, 1):
        x = 0.090 * sd
        # 脚絆：巻いた布の段
        pts = catmull([V((x, 0.005, 0.27)), V((x, 0.008, 0.16)), V((x, 0.010, 0.075))], 26)
        tube(mb, pts, lambda t: (0.054 - 0.014 * t, 0.052 - 0.012 * t), seg=20, up=(0, -1, 0),
             prof=lambda a, t: 1 + 0.06 * max(0, math.sin((t * 6 + a / (2 * PI)) * 2 * PI)) ** 3, urep=1, vscale=3)
        # 紅の紐（2か所、前で結ぶ）
        for zc, rr in ((0.235, 0.056), (0.105, 0.046)):
            ring = [V((x + math.cos(a) * rr, 0.008 - math.sin(a) * rr * 0.95, zc + 0.006 * math.sin(a * 2))) for a in [2 * PI * i / 30 for i in range(30)]]
            tube(mbr, ring + [ring[0]], lambda t: (0.0045, 0.0045), seg=6, cap0=False, cap1=False)
            k = V((x, 0.008 - rr - 0.002, zc))
            for dx in (-1, 1):  # 蝶結び
                tube(mbr, catmull([k, k + V((0.012 * dx, -0.008, 0.008)), k + V((0.020 * dx, -0.004, 0.0)), k + V((0.010 * dx, -0.004, -0.004)), k], 12), lambda t: (0.003, 0.003), seg=6)
                ribbon(mbr, catmull([k, k + V((0.006 * dx, -0.006, -0.02)), k + V((0.010 * dx, -0.004, -0.04))], 8), 0.004, 0.0015, up=(0, -1, 0))
        # 足袋
        foot = catmull([V((x, 0.035, 0.075)), V((x * 1.02, 0.0, 0.045)), V((x * 1.05, -0.07, 0.030)), V((x * 1.06, -0.115, 0.026))], 18)
        tube(mbt, foot, lambda t: (0.040 - 0.008 * t, 0.040 * (1 - t) ** 0.5 * 0.9 + 0.012), seg=16, up=(0, 0, 1))
        # 草鞋（藁の底と紅の鼻緒）
        rows, uvr = [], []
        for i in range(12):
            t = i / 11; y = 0.055 - 0.19 * t
            w = 0.040 * (0.85 + 0.25 * math.sin(PI * min(1, t * 1.1)))
            r = []
            for j in range(16):
                a = 2 * PI * j / 16
                r.append(V((x * 1.03 + math.cos(a) * w, y, 0.009 + math.sin(a) * 0.009)))
            rows.append(r); uvr.append([(j / 16, t * 2) for j in range(17)])
        ids = mbs.grid(rows, uvr, closed=True)
        mbs.fan(ids[0], V((x * 1.03, 0.058, 0.009)), (0.5, 0), uvr[0], flip=True)
        mbs.fan(ids[-1], V((x * 1.03, -0.138, 0.009)), (0.5, 2), uvr[-1])
        for pts in ([V((x * 1.03, -0.105, 0.012)), V((x * 1.03 - 0.03, -0.07, 0.04)), V((x * 1.03 - 0.04, -0.01, 0.06)), V((x * 1.03 - 0.02, 0.04, 0.06))],
                    [V((x * 1.03, -0.105, 0.012)), V((x * 1.03 + 0.03, -0.07, 0.04)), V((x * 1.03 + 0.04, -0.01, 0.06)), V((x * 1.03 + 0.02, 0.04, 0.06))],
                    [V((x * 1.03 - 0.038, 0.02, 0.02)), V((x * 1.03, 0.045, 0.085)), V((x * 1.03 + 0.038, 0.02, 0.02))]):
            tube(mbr, catmull(pts, 14), lambda t: (0.0045, 0.0045), seg=6)
    mb.build('kyahan', M_BROWN); mbr.build('cords', M_RED); mbt.build('tabi', M_TABI); mbs.build('waraji', M_STRAW)

# ---------------------------------------------------------------- 腕の装い（離れた袖・手甲）
def build_armwear():
    mbs = MB(); mbr = MB(); mbg = MB()
    for sd in (-1, 1):
        s, e, w, d1, d2 = arm_points(sd)
        # 離れた袖：二の腕の中ほど〜肘の下、少しふくらむ
        a = s + d1 * 0.10; b = e + d2 * 0.035
        pts = catmull([a, a.lerp(b, 0.5) + V((0.004 * sd, 0, 0)), b], 18)
        tube(mbs, pts, lambda t: (0.050 + 0.012 * math.sin(PI * t) + 0.006 * t, 0.048 + 0.010 * math.sin(PI * t)), seg=20, up=(0, -1, 0),
             prof=lambda a, t: 1 + 0.05 * math.sin(a * 5 + t * 4) * math.sin(PI * t), urep=1.5, vscale=2)
        # 上端の紅の紐
        ring = catmull([a + d1 * 0.004], 1) if False else None
        F = frames([a - d1 * 0.01, a + d1 * 0.01])
        t0, sv, nv = F[0]
        rr = [a + d1 * 0.008 + sv * math.cos(q) * 0.052 + nv * math.sin(q) * 0.050 for q in [2 * PI * i / 24 for i in range(24)]]
        tube(mbr, rr + [rr[0]], lambda t: (0.0055, 0.0055), seg=6, cap0=False, cap1=False)
        # 手甲（肘の下〜手の甲。焦げ茶、指は出る）
        g0 = e + d2 * 0.07; g1 = w + d2 * 0.07
        pts = catmull([g0, g0.lerp(g1, 0.5), g1], 18)
        tube(mbg, pts, lambda t: (0.036 - 0.006 * t + 0.004 * (t > 0.8), 0.033 - 0.008 * t), seg=16, up=(0, -1, 0),
             prof=lambda a, t: 1 + 0.03 * math.sin(t * 40) * (t < 0.75), vscale=3)
        # 手首の紅の紐
        F = frames([w - d2 * 0.01, w + d2 * 0.01]); t0, sv, nv = F[0]
        rr = [w - d2 * 0.005 + sv * math.cos(q) * 0.030 + nv * math.sin(q) * 0.027 for q in [2 * PI * i / 20 for i in range(20)]]
        tube(mbr, rr + [rr[0]], lambda t: (0.0045, 0.0045), seg=6, cap0=False, cap1=False)
    mbs.build('sleeves', M_VEST); mbr.build('armcords', M_RED); mbg.build('tekko', M_BROWN)

# ---------------------------------------------------------------- 襟巻き（首に厚く巻き、前と後ろに端）
def build_scarf():
    mb = MB()
    for k, (zc, rr, ph) in enumerate(((1.300, 0.090, 0.0), (1.335, 0.078, 1.2), (1.362, 0.066, 2.0))):
        ring = []
        for i in range(36):
            a = 2 * PI * i / 36
            r = rr * (1 + 0.06 * math.sin(a * 3 + ph))
            ring.append(V((math.sin(a) * r * 1.05, -math.cos(a) * r * 0.95 + 0.012, zc + 0.008 * math.sin(a * 2 + ph) - (0.012 if math.cos(a) > 0.5 else 0) * k)))
        tube(mb, ring + [ring[0]], lambda t: (0.028, 0.022), seg=12, up=(0, 0, 1), cap0=False, cap1=False,
             prof=lambda a, t, ph=ph: 1 + 0.10 * math.sin(t * 2 * PI * 5 + ph))
    # 前に垂れる端（左胸の前を帯の上まで）
    s0 = V((0.05, -0.085, 1.30))
    pts = catmull([s0, s0 + V((0.02, -0.03, -0.05)), s0 + V((0.035, -0.05, -0.13)), s0 + V((0.045, -0.05, -0.21))], 26)
    tube(mb, pts, lambda t: (0.048 + 0.012 * t, 0.007), seg=10, up=(0.2, -1, 0), prof=lambda a, t: 1 + 0.25 * max(0, math.sin(a)) * math.sin(t * 14) ** 2)
    # 後ろへなびく端
    s1 = V((-0.04, 0.075, 1.31))
    pts = catmull([s1, s1 + V((-0.03, 0.05, -0.04)), s1 + V((-0.06, 0.11, -0.12)), s1 + V((-0.08, 0.17, -0.22)), s1 + V((-0.07, 0.21, -0.34))], 30)
    tube(mb, pts, lambda t: (0.050 + 0.012 * math.sin(PI * t), 0.007), seg=10, up=lambda p: V((0, 1, 0.3)).normalized(), prof=lambda a, t: 1 + 0.25 * max(0, math.sin(a)) * math.sin(t * 12) ** 2)
    mb.build('scarf', M_RED)

# ---------------------------------------------------------------- 小物：巾着・小太刀二本
def build_props():
    mb = MB()
    c = torso_pt(0.96, 0.85, 0.06) + V((0, 0, -0.06))
    # 巾着の袋
    pts = catmull([c + V((0, 0, 0.045)), c + V((0, 0, 0.02)), c + V((0, 0, -0.02)), c + V((0, 0, -0.045))], 14)
    tube(mb, pts, lambda t: (0.022 + 0.022 * math.sin(PI * min(1, t * 1.2)) ** 0.7, 0.018 + 0.014 * math.sin(PI * t)), seg=16, up=(0, -1, 0),
         prof=lambda a, t: 1 + 0.08 * math.sin(a * 6) * (t < 0.25))
    mb.build('pouch', M_POUCH)
    mbr = MB()
    rope(mbr, catmull([c + V((-0.02, 0, 0.05)), c + V((0, -0.02, 0.07)), c + V((0.02, 0, 0.05))], 10), 0.004)
    mbr.build('pouchcord', M_ROPE)
    # 小太刀：腰の後ろで交差（横向き）
    mbl = MB(); mbg = MB(); mbw = MB()
    for sd, tilt in ((1, 0.55), (-1, -0.50)):
        mid = V((0, 0.125, 1.02))
        d = V((math.cos(tilt) * sd, 0.0, math.sin(tilt))).normalized()
        a = mid - d * 0.16; b = mid + d * 0.24
        tube(mbl, catmull([a, mid, b], 12), lambda t: (0.017 - 0.004 * t, 0.012), seg=10, up=(0, 1, 0))       # 鞘
        tsuba = a - d * 0.01
        F = frames([tsuba - d * 0.01, tsuba + d * 0.01]); t0, sv, nv = F[0]
        tube(mbg, [tsuba - d * 0.004, tsuba + d * 0.004], lambda t: (0.030, 0.026), seg=16, up=(0, 1, 0))  # 鍔
        tube(mbw, catmull([tsuba - d * 0.005, tsuba - d * 0.07, tsuba - d * 0.13], 10), lambda t: (0.013, 0.011), seg=10, up=(0, 1, 0),
             prof=lambda q, t: 1 + 0.12 * abs(math.sin(t * 22 + q)) ** 4)   # 柄（巻き）
        tube(mbg, [tsuba - d * 0.13, tsuba - d * 0.142], lambda t: (0.014, 0.012), seg=10, up=(0, 1, 0))  # 柄頭
    mbl.build('saya', M_LACQ); mbg.build('tsuba', M_GOLD); mbw.build('tsuka', M_WRAP)

# ---------------------------------------------------------------- 組み立て
build_head()
build_neck()
tie = build_hair()
build_tie(tie)
build_arms()
build_armwear()
build_vest()
build_obi()
build_skirt()
build_hakama()
build_legs()
build_scarf()
build_props()

tris = 0
for ob in bpy.context.scene.objects:
    if ob.type == 'MESH':
        tris += sum(len(p.vertices) - 2 for p in ob.data.polygons)
print('TRIS', tris)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'kuno.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'kuno.glb'), export_format='GLB', export_apply=True)
print('DONE', OUT)

"""「雲城の谷」を組み立てて陰りと日差しを焼き込む。python3 stage.py → art/kumo-stage.bin
x＝右、y＝上、進む向き＝-z。当たりの箱・敵の場所・滝・雲もここで決める。"""
import sys, json, gzip, struct, time, numpy as np
from geo import *
from sdf import smin, smax, ss
from scipy.spatial import Voronoi, Delaunay
from shapely.geometry import Polygon, Point, box as sbox
from shapely.ops import unary_union
T0 = time.time(); R = np.random.default_rng(5); PI = np.pi
def log(*a): print(f'{time.time() - T0:5.1f}s', *a); sys.stdout.flush()
G, LF = Bag(), Bag()          # 固い物・葉
BX = []                       # 当たりの箱 [x0,x1,y0,y1,z0,z1]
PROX = []                     # 葉のかたまり（日陰を落とす球）
def B(x0, x1, y0, y1, z0, z1): BX.append([min(x0, x1), max(x0, x1), y0, y1, min(z0, z1), max(z0, z1)])

# ================= 地形 =================
# 台地：[名前, 上の高さ, 輪郭]。depth がある物は浮島
MESA = [
 ('start', 40, [(-21, 26), (12, 26), (13, 8), (10, -3), (5, -13), (0, -18), (-8, -19.5), (-15, -14), (-19, -4), (-22, 10)]),
 ('wallL', 66, [(-90, 34), (-21, 34), (-20, 12), (-24, 3), (-30, -8), (-44, -14), (-90, -10)]),
 ('wallR', 82, [(60, 20), (90, 10), (90, -90), (58, -86), (50, -66), (46, -50), (43, -34), (45, -20), (52, -4)]),
 ('hillR', 46, [(17, 34), (62, 34), (62, -6), (48, -22), (33, -20), (23, -12), (17.5, -2), (15.5, 10)]),
 ('ledgeR', 38.6, [(24, -24), (50, -24), (52, -56), (30, -54), (25, -46), (22, -36)]),
 ('upR', 48.6, [(22, -58), (62, -55), (66, -86), (40, -86), (28, -80), (21, -70)]),
 ('village', 50, [(-27, -56), (-24, -70), (-25, -88), (-33, -104), (-52, -110), (-70, -92), (-70, -66), (-58, -52), (-40, -48)]),
 ('wallL2', 92, [(-68, -44), (-74, -70), (-72, -100), (-64, -118), (-66, -150), (-130, -160), (-130, -40)]),
 ('up2', 57, [(-34, -103), (-27, -114), (-28, -128), (-40, -138), (-58, -136), (-68, -120), (-56, -104)]),
 ('castle', 74, [(-62, -186), (-34, -178), (-10, -174), (12, -174), (36, -178), (64, -188), (84, -222), (74, -282), (0, -306), (-74, -282), (-84, -222)]),
]
FLOAT = [('i1', 61, (-13, -144), 9.5, 15), ('i2', 67.5, (9, -160), 8.0, 13), ('sky1', 128, (-46, -170), 11, 24), ('sky2', 104, (54, -140), 7, 14), ('sky3', 70, (62, -118), 6, 12), ('sky4', 150, (30, -330), 12, 24)]
def ngon(c, r, s, n=11):
    q = np.random.default_rng(s); return [(c[0] + np.cos(t) * r * k, c[1] + np.sin(t) * r * k) for t, k in zip(np.arange(n) / n * 2 * PI, .82 + .32 * q.random(n))]
FL = {n: (y, ngon(c, r, i + 40), d) for i, (n, y, c, r, d) in enumerate(FLOAT)}
def polyd(x, z, P):   # 多角形までの距離（中は負）
    P = np.array(P, F); d = np.full(x.shape, 1e9, F); s = np.ones(x.shape, bool)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; e = b - a; wx, wz = x - a[0], z - a[1]; t = np.clip((wx * e[0] + wz * e[1]) / (e @ e), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wz - e[1] * t) ** 2)
        c1, c2, c3 = z >= a[1], z < b[1], e[0] * wz > e[1] * wx; s ^= (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
    d = np.sqrt(d); return np.where(s, d, -d)
def hsh(i, j, k, s):
    h = np.sin(i * 127.1 + j * 311.7 + k * 74.7 + s * 53.3) * 43758.5453; return (h - np.floor(h)).astype(F)
def slabs(x, y, z, S, tilt, amp, seed):   # 縦に割れた岩：区画ごとに平らな面が前後する
    px, py, pz = x / S[0], y / S[1], z / S[2]; ix, iy, iz = np.floor(px), np.floor(py), np.floor(pz); best = np.full(x.shape, 1e9, F); out = np.zeros(x.shape, F)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                i, j, k = ix + a, iy + b, iz + c; cx, cy, cz = i + hsh(i, j, k, seed), j + hsh(i, j, k, seed + 1), k + hsh(i, j, k, seed + 2); dx, dy, dz = px - cx, py - cy, pz - cz; d = dx * dx + dy * dy + dz * dz; m = d < best; best = np.where(m, d, best)
                v = (hsh(i, j, k, seed + 3) - .5) * 2 * amp + tilt * ((hsh(i, j, k, seed + 4) - .5) * dx * S[0] + (hsh(i, j, k, seed + 5) - .5) * dz * S[2] + (hsh(i, j, k, seed + 6) - .35) * dy * S[1] * .55); out = np.where(m, v, out)
    return out
TOPS = sorted({m[1] for m in MESA} | {v[0] for v in FL.values()})
def rock(x, y, z, fine=True):
    d = np.full(x.shape, 60., F); near = None
    def side(d2, top, dsp, y):
        k = ss(top - 1.0, top - 4.5, y); disp = np.maximum(dsp, 0) * (1 - k) * .35 + dsp * k; return smax(d2 - disp, y - top, .12)
    dsp = 0.
    parts = []
    for n, top, P in MESA: d2 = polyd(x, z, P) - np.maximum(0, top - y) * .055 - 1.6 * ss(top - 8, top - 22, y); parts.append((d2, top))
    for n, (top, P, dep) in FL.items():
        t = np.clip((top - y) / dep, 0, 1.2); r = np.sqrt(Polygon(P).area / PI); d2 = polyd(x, z, P) + r * (1 - np.clip(1 - t, 0, 1) ** .75) * 1.02 + np.maximum(0, t - .98) * 40; parts.append((d2, top))
    m = np.full(x.shape, 1e9, F)
    for d2, top in parts: m = np.minimum(m, np.maximum(d2, y - top))
    w = np.abs(m) < 6; dsp = np.zeros(x.shape, F)
    if w.any(): a, b, c = x[w], y[w], z[w]; dsp[w] = slabs(a, b, c, (7, 23, 7), .85, 1.5, 1) + (slabs(a, b, c, (2.9, 8.5, 2.9), .6, .34, 9) if fine else 0)
    for d2, top in parts: d = np.minimum(d, side(d2, top, dsp, y))
    return d
def cubes(lo, hi, vox, tris, fine=True):
    from skimage import measure; import fast_simplification as fs
    n = [int(np.ceil((hi[i] - lo[i]) / vox)) + 1 for i in range(3)]; ax = [lo[i] + np.arange(n[i], dtype=F) * vox for i in range(3)]; D = np.empty(n, F)
    for i in range(0, n[0], 12): X, Y, Z = np.meshgrid(ax[0][i:i + 12], ax[1], ax[2], indexing='ij'); D[i:i + 12] = rock(X, Y, Z, fine)
    D[0] = np.maximum(D[0], .1); D[-1] = np.maximum(D[-1], .1); D[:, :, 0] = np.maximum(D[:, :, 0], .1); D[:, :, -1] = np.maximum(D[:, :, -1], .1)
    v, t, _, _ = measure.marching_cubes(D, 0., spacing=(vox,) * 3); v = v.astype(F) + np.array(lo, F); t = t[:, ::-1].astype(np.int32); log('cubes', n, len(t)); return v, t, D, ax
def topc(p):   # いちばん近い台地の上か
    return np.min([np.abs(p[:, 1] - t) for t in TOPS], 0)

def rocks():
    import fast_simplification as fs, hashlib, os, inspect; key = hashlib.md5((repr(MESA) + repr(FLOAT) + inspect.getsource(rock) + inspect.getsource(slabs)).encode()).hexdigest()[:10]; fn_ = f'out/rock-{key}.npz'
    if os.path.exists(fn_): z = np.load(fn_); v, t, D = z['v'], z['t'], z['D']; ax = [z['a0'], z['a1'], z['a2']]
    else: v, t, D, ax = cubes((-100, -8, -312), (96, 156, 40), 1.0, 0); np.savez(fn_, v=v, t=t, D=D, a0=ax[0], a1=ax[1], a2=ax[2])
    c = v[t].mean(1); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9)
    if (fn[(topc(c) < .3) & (np.abs(fn[:, 1]) > .9), 1] < 0).mean() > .5: t = t[:, ::-1]; fn = -fn
    # 外へ向いた遠い壁の裏・雲の下は捨てる
    keep = (c[:, 1] > -3) & ~((c[:, 0] < -88) | (c[:, 0] > 88) | (c[:, 2] > 32) | (c[:, 2] < -306)) & ~((c[:, 1] < 60) & (np.abs(c[:, 0]) > 66)) ; t = t[keep]; fn = fn[keep]; c = c[keep]
    # 近い所は細かく、遠い所は粗く
    P, N, T, n = [], [], [], 0
    near = (c[:, 2] > -66) & (c[:, 1] > 4)
    for sel, tg in ((near, 40000), (~near, 28000)):
        q = t[sel]; u = np.unique(q); m = -np.ones(len(v), np.int64); m[u] = np.arange(len(u)); vv, tt = fs.simplify(v[u], np.ascontiguousarray(m[q].astype(np.int32)), target_count=tg, agg=5); P.append(vv); T.append(tt + n); n += len(vv)
    P = np.concatenate(P).astype(F); T = np.concatenate(T)
    # 面の向き：平らな面が立つように、面ごとの向きを角度でまとめる
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(fn, axis=1, keepdims=True); fu = fn / np.maximum(ar, 1e-9); C3 = T.ravel(); acc = np.zeros((len(T) * 3, 3), F); order = np.argsort(C3, kind='stable'); st = np.searchsorted(C3[order], np.arange(len(P) + 1))
    fi = order // 3
    for i in range(len(P)):
        a = fi[st[i]:st[i + 1]]; 
        if len(a): q = fu[a]; w = (q @ q.T > .80) * ar[a].T; acc[order[st[i]:st[i + 1]]] = w @ q
    acc /= np.maximum(np.linalg.norm(acc, axis=1, keepdims=True), 1e-9); key = np.concatenate([C3[:, None], np.round(acc * 24).astype(int)], 1); u, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); Q, Nn, T = P[C3[ix]], acc[ix], inv.reshape(-1, 3)
    # 色：紫がかった灰〜暖かい茶灰。棚には苔、下は青紫へ沈む
    h = hsh(np.floor(Q[:, 0] / 5), np.floor(Q[:, 1] / 9), np.floor(Q[:, 2] / 5), 3)[:, None]; col = hx(0x857a94) * (1 - h) + hx(0x9a8a8e) * h; h2 = hsh(np.floor(Q[:, 0] / 2.2), np.floor(Q[:, 1] / 3), np.floor(Q[:, 2] / 2.2), 4)[:, None]; col = col * (.88 + .24 * h2)
    ms = (ss(.55, .85, Nn[:, 1]) * (.6 + .4 * h2[:, 0]))[:, None]; g = hx(0x7d9a48) * (1 - h) + hx(0x93ab50) * h; col = col * (1 - ms) + g * ms; lo = ss(34, -2, Q[:, 1])[:, None] * .45; col = col * (1 - lo) + hx(0x8f8ec4) * lo
    G.raw(Q, Nn, col, ROCK, T); log('rock tris', len(T), 'verts', len(Q)); collide(D, ax)

def collide(D, ax):
    """岩を箱に分ける：1m四方の柱 → 同じ高さの柱を長方形へ"""
    X, Y, Z = ax; occ = ((D[:-1, :, :-1] + D[1:, :, :-1] + D[:-1, :, 1:] + D[1:, :, 1:]) / 4 < 0); nx, ny, nz = occ.shape; runs = {}
    for i in range(nx):
        for k in range(nz):
            o = occ[i, :, k]
            if not o.any(): continue
            d = np.diff(np.concatenate([[0], o.astype(np.int8), [0]])); s, e = np.where(d == 1)[0], np.where(d == -1)[0]
            for a, b in zip(s, e):
                y0, y1 = Y[a] - .5, Y[b - 1] + .5; top = min(TOPS, key=lambda q: abs(q - y1)); y1 = top if abs(top - y1) < 1.3 else np.floor(y1 / 3) * 3; y0 = -8 if y0 < 8 else np.floor(y0 / 3) * 3
                if y1 - y0 > .5: runs.setdefault((float(y0), float(y1)), set()).add((i, k))
    n0 = len(BX)
    for (y0, y1), S in runs.items():
        while S:
            i, k = min(S); w = 1
            while (i, k + w) in S: w += 1
            h = 1
            while all((i + h, k + q) in S for q in range(w)): h += 1
            for a in range(h):
                for q in range(w): S.discard((i + a, k + q))
            if y1 < 12 or (w * h == 1 and y1 not in TOPS): continue
            B(X[i], X[i] + h, y0, y1, Z[k], Z[k] + w)
    log('rock boxes', len(BX) - n0)

# ---- 台地の上の面（草・土）と石畳
GR = [hx(0x7c9546), hx(0x6a8740), hx(0x95a850), hx(0x5d7a40)]
def noise2(x, z, f, s): x, z = x * f, z * f; i, j = np.floor(x), np.floor(z); u, v = x - i, z - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); h = lambda a, b: hsh(i + a, j + b, 0 * i, s); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v
def cap(P, y, step=1.5, dirt=None, over=.5):
    pg = Polygon(P).buffer(over); x0, z0, x1, z1 = pg.bounds; X, Z = np.meshgrid(np.arange(x0, x1, step), np.arange(z0, z1, step)); q = np.stack([X.ravel(), Z.ravel()], 1) + R.normal(size=(X.size, 2)) * step * .18; import shapely
    q = q[shapely.contains_xy(pg.buffer(-step * .4), q[:, 0], q[:, 1])]; L = pg.exterior.length; e = np.array([pg.exterior.interpolate(t).coords[0] for t in np.arange(0, L, step)]); q = np.concatenate([q, e]); t = Delaunay(q).simplices; c = q[t].mean(1); t = t[shapely.contains_xy(pg, c[:, 0], c[:, 1])]
    a = q[t]; e1, e2 = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; f = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0] > 0; t[f] = t[f][:, ::-1]; x, z = q[:, 0].astype(F), q[:, 1].astype(F); n1, n2 = noise2(x, z, .16, 5)[:, None], noise2(x, z, .55, 6)[:, None]
    col = GR[0] * (1 - n1) + GR[1] * n1; col = col * (1 - n2 * .5) + GR[2] * n2 * .5
    if dirt is not None: dd = dirt(x, z)[:, None]; col = col * (1 - dd) + (hx(0x8f7c6a) * (.9 + .2 * n2) * (1 - .55 * n1) + hx(0x748848) * .55 * n1) * dd
    ed = np.array([pg.exterior.distance(Point(*p)) for p in q]); h = y + .05 + .10 * n1[:, 0] * ss(0, 2, ed) - .03 * ss(.7, 0., ed); G.raw(np.stack([x, h, z], 1), np.tile([0, 1, 0], (len(q), 1)) + np.stack([(n2[:, 0] - .5) * .25, 0 * x, (n1[:, 0] - .5) * .25], 1), col, GRASS, t); return pg
def flags(P, y, size=2.1, seed=1, h=.12, cols=(0x9d8d86, 0x8f8288, 0xa8978a, 0x857a86)):
    """石畳：不揃いの平石（ボロノイを均して角を落とす）"""
    r = np.random.default_rng(seed); pg = Polygon(P); x0, z0, x1, z1 = pg.bounds; n = int(pg.area / size ** 2 * 1.0); q = np.array([(a, b) for a, b in r.uniform((x0, z0), (x1, z1), (n * 6, 2)) if pg.contains(Point(a, b))])[:n]
    def cells(q): m = 40; g = np.array([(x0 - m, z0 - m), (x1 + m, z0 - m), (x0 - m, z1 + m), (x1 + m, z1 + m)]); vo = Voronoi(np.concatenate([q, g])); return [Polygon(vo.vertices[vo.regions[vo.point_region[i]]]).intersection(pg) for i in range(len(q))]
    for _ in range(5): q = np.array([(c.centroid.x, c.centroid.y) if not c.is_empty else tuple(p) for c, p in zip(cells(q), q)])
    for c in cells(q):
        c = c.buffer(-.16, join_style=1, quad_segs=2).buffer(.07, quad_segs=2)
        if c.is_empty or c.geom_type != 'Polygon' or c.area < .3: continue
        c = c.simplify(.05); o = np.array(c.exterior.coords[:-1]); i = np.array(c.buffer(-.075).exterior.coords[:-1]) if c.buffer(-.075).geom_type == 'Polygon' and not c.buffer(-.075).is_empty else None; col = hx(cols[r.integers(len(cols))]) * (.92 + .16 * r.random()); hh = y + h * (.75 + .5 * r.random())
        if i is None: continue
        G.poly(i, hh, col, STONE + 0 if False else PLAIN + 20 if False else ROCK, )
        m = len(o); j = np.array([np.argmin(((i - p) ** 2).sum(1)) for p in o]); ctr = o.mean(0); P3, N3, T3 = [], [], []
        for a in range(m):
            b = (a + 1) % m; ip, iq = i[j[a]], i[j[b]]; nn = np.array([o[a][0] + o[b][0] - 2 * ctr[0], 0, o[a][1] + o[b][1] - 2 * ctr[1]]); nn /= np.linalg.norm(nn) + 1e-9; k = len(P3)
            P3 += [(o[a][0], hh - .07, o[a][1]), (o[b][0], hh - .07, o[b][1]), (ip[0], hh, ip[1]), (iq[0], hh, iq[1]), (o[a][0], y - .05, o[a][1]), (o[b][0], y - .05, o[b][1])]; nu = nn * .7 + np.array([0, .7, 0]); N3 += [nu, nu, nu, nu, nn, nn]; T3 += [(k, k + 1, k + 2), (k + 1, k + 3, k + 2), (k, k + 4, k + 1), (k + 1, k + 4, k + 5)]
        P3, N3, T3 = np.array(P3, F), np.array(N3, F), np.array(T3); f = (np.cross(P3[T3[:, 1]] - P3[T3[:, 0]], P3[T3[:, 2]] - P3[T3[:, 0]]) * N3[T3[:, 0]]).sum(1) < 0; T3[f] = T3[f][:, ::-1]; G.raw(P3, N3, np.where((N3[:, 1:2] > .5), np.clip(col * 1.16, 0, 1), col * .72), ROCK, T3)

# ================= 木の物 =================
WC = [0xa97a5c, 0x9a6c54, 0xb48566, 0x8f644f]; WD, WDD = 0x7d5647, 0x65453f
def wood(i=None): return hx(WC[R.integers(4)]) * (.93 + .14 * R.random())
def deck(x0, x1, z0, z1, y, along='x', w=.62, posts=(), depth=12, rail=(), brace=True, th=.24):
    a0, a1, b0, b1 = (x0, x1, z0, z1) if along == 'x' else (z0, z1, x0, x1); n = max(1, int(round((b1 - b0) / w))); ww = (b1 - b0) / n; L = a1 - a0
    for i in range(n):
        cut = [a0 - R.random() * .14] + ([a0 + L * (.35 + .3 * R.random())] if L > 7 else []) + [a1 + R.random() * .14]
        for p, q in zip(cut[:-1], cut[1:]):
            c = ((p + q) / 2, y - th / 2 + R.normal() * .012, b0 + (i + .5) * ww); s = (q - p - .03, th, ww - .05)
            if along == 'z': c, s = (c[2], c[1], c[0]), (s[2], s[1], s[0])
            G.box(c, s, wood(), WOODX if along == 'x' else WOODZ, ch=.035, seg=2.2)
    for t in np.linspace(.8, (z1 - z0 if along == 'x' else x1 - x0) - .8, max(2, int((z1 - z0 if along == 'x' else x1 - x0) / 4) + 1)):   # 根太の受け
        if along == 'x': G.box(((x0 + x1) / 2, y - th - .28, z0 + t), (x1 - x0 + .7, .5, .42), WD, WOODX, ch=.05, seg=3)
        else: G.box((x0 + t, y - th - .28, (z0 + z1) / 2), (.42, .5, z1 - z0 + .7), WD, WOODZ, ch=.05, seg=3)
    B(x0, x1, y - .8, y, z0, z1)
    for (px, pz, dep) in posts:
        G.box((px, y - th - .5 - dep / 2, pz), (.6, dep, .6), WD, WOODY, ch=.06, seg=3); G.box((px, y - th - .62, pz), (1.0, .34, 1.0), WDD, WOODX, ch=.05); B(px - .3, px + .3, y - dep - .8, y - .8, pz - .3, pz + .3)
    ps = list(posts)
    if brace:
        for i in range(len(ps) - 1):
            (ax_, az, d0), (bx, bz, d1) = ps[i], ps[i + 1]
            if np.hypot(ax_ - bx, az - bz) > 13 or (abs(ax_ - bx) > .1 and abs(az - bz) > .1): continue
            for u in np.arange(1.2, min(d0, d1) - 3, 6.): G.beam((ax_, y - u, az), (bx, y - u - 5.2, bz), .26, .38, WD, ch=.04); G.beam((bx, y - u - .1, bz + .02), (ax_, y - u - 5.3, az + .02), .22, .34, WDD, ch=.04); G.beam((ax_, y - u - 5.4, az), (bx, y - u - 5.4, bz), .3, .42, WD, ch=.04)
    for r in rail: railing(*r)
def railing(a, b, y, h=1.05, gap=3.0, solid=False, y2=None):
    a, b = np.array(a, F), np.array(b, F); L = np.linalg.norm(b - a); n = max(1, int(round(L / gap))); y2 = y if y2 is None else y2; f = lambda t: a + (b - a) * t; hy = lambda t: y + (y2 - y) * t
    for i in range(n + 1): p = f(i / n); q = hy(i / n); G.box((p[0], q + h / 2 - .1, p[1]), (.26, h + .45, .26), wood(), WOODY, ch=.04); G.box((p[0], q + h + .15, p[1]), (.36, .12, .36), wood(), WOODX, ch=.03)
    for hh, w in ((h - .12, .17), (h * .48, .14)):
        for i in range(n): p, q = f(i / n), f((i + 1) / n); G.beam((p[0], hy(i / n) + hh, p[1]), (q[0], hy((i + 1) / n) + hh, q[1]), w, w * 1.25, wood(), ch=.03)
    if solid and abs(y2 - y) < .1: d = np.abs(b - a); B(min(a[0], b[0]) - (.12 if d[0] < .1 else 0), max(a[0], b[0]) + (.12 if d[0] < .1 else 0), y, y + h, min(a[1], b[1]) - (.12 if d[1] < .1 else 0), max(a[1], b[1]) + (.12 if d[1] < .1 else 0))
def steps(x0, x1, z0, z1, y0, y1, kind='wood', ax='z'):   # z0(下)→z1(上) の段
    n = int(np.ceil(abs(y1 - y0) / .5)); 
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n; a, b = (z0 + (z1 - z0) * t0, z0 + (z1 - z0) * t1); yy = y0 + (y1 - y0) * (i + 1) / n
        if ax == 'z': bx = (x0, x1, a, b)
        else: bx = (a, b, x0, x1)
        X0, X1, Z0, Z1 = min(bx[0], bx[1]), max(bx[0], bx[1]), min(bx[2], bx[3]), max(bx[2], bx[3])
        if kind == 'wood': G.box(((X0 + X1) / 2, yy - .1, (Z0 + Z1) / 2), (X1 - X0, .2, Z1 - Z0 + .1), wood(), WOODX if ax == 'z' else WOODZ, ch=.03, seg=2.2); B(X0, X1, yy - .5, yy, Z0, Z1)
        else:
            m = max(1, int(round((X1 - X0 if ax == 'z' else Z1 - Z0) / 1.6))); 
            for k in range(m):
                c = hx([0xb8a8a4, 0xa99aa2, 0xc4b4a8][R.integers(3)]) * (.92 + .16 * R.random())
                if ax == 'z': w = (X1 - X0) / m; G.box((X0 + (k + .5) * w, yy - .5, (Z0 + Z1) / 2), (w - .05, 1.0, Z1 - Z0 + .12), c, ROCK, ch=.07)
                else: w = (Z1 - Z0) / m; G.box(((X0 + X1) / 2, yy - .5, Z0 + (k + .5) * w), (X1 - X0 + .12, 1.0, w - .05), c, ROCK, ch=.07)
            B(X0, X1, y0 - 1, yy, Z0, Z1)
    if kind == 'wood':
        for x in (x0 + .1, x1 - .1): G.beam((x, y0 - .15, z0) if ax == 'z' else (z0, y0 - .15, x), (x, y1 - .35, z1) if ax == 'z' else (z1, y1 - .35, x), .2, .5, WD, ch=.04)
def crate(x, y, z, s=1.5, ry=0.):
    G.push((x, y, z), ry); c = wood(); G.box((0, s / 2, 0), (s * .92, s * .92, s * .92), c * .86, WOODY, ch=.0)
    for sx in (1, -1):
        for sz in (1, -1): G.box((sx * s * .46, s / 2, sz * s * .46), (.16, s, .16), wood(), WOODY, ch=.03)
    for yy in (.08, s - .08):
        for sg in (1, -1): G.box((0, yy, sg * s * .46), (s, .16, .17), wood(), WOODX, ch=.03); G.box((sg * s * .46, yy, 0), (.17, .16, s), wood(), WOODZ, ch=.03)
    for sg in (1, -1): G.beam((-s * .4, .16, sg * s * .475), (s * .4, s - .16, sg * s * .475), .06, .15, wood(), ch=.02); G.beam((sg * s * .475, .16, -s * .4), (sg * s * .475, s - .16, s * .4), .06, .15, wood(), ch=.02)
    G.pop(); e = s * .5 * (1 + .25 * abs(np.sin(2 * ry))); B(x - e, x + e, y, y + s, z - e, z + e)
def barrel(x, y, z, r=.55, h=1.25):
    a = np.linspace(0, 2 * PI, 15); yy = np.array([0, .3, .5, .7, 1.]) * h; rr = np.array([.86, .98, 1., .98, .86]) * r; P = np.stack([np.stack([x + np.cos(a) * q, np.full(15, y + v), z + np.sin(a) * q], 1) for q, v in zip(rr, yy)], 1); C = np.array([hx(WC[i % 4]) for i in range(15)])[:, None]; G.grid(P.astype(F), C, WOODY, flip=True); c = [(x + np.cos(t) * r * .8, z + np.sin(t) * r * .8) for t in a[:-1]]; G.poly(c, y + h - .06, hx(0xa97a5c), WOODX)
    for v in (.18, .78): G.tube([(x + np.cos(t) * r * 1.0, y + v * h, z + np.sin(t) * r * 1.0) for t in np.linspace(0, 2 * PI, 13)], [.045] * 13, 0x5a4a5a, PLAIN, 5, 1)
    B(x - r, x + r, y, y + h, z - r, z + r)
def lantern(x, y, z, s=1., ry=0.):
    """木の辻灯籠：石の足・太い柱・障子の火袋・反った屋根（画像の手前の灯籠）"""
    G.push((x, y, z), ry, s); G.box((0, .16, 0), (1.15, .32, 1.15), 0x9a8e9c, ROCK, ch=.07); G.box((0, 1.0, 0), (.42, 1.5, .42), 0x8a5c48, WOODY, ch=.05); G.box((0, 1.62, 0), (.95, .16, .95), 0x8a5c48, WOODX, ch=.04); G.box((0, 1.78, 0), (1.18, .16, 1.18), 0x744c40, WOODX, ch=.04)
    G.box((0, 2.32, 0), (.80, .92, .80), 0xffc774, GLOW, ch=0)
    for sx in (1, -1):
        for sz in (1, -1): G.box((sx * .43, 2.32, sz * .43), (.13, 1.0, .13), 0x744c40, WOODY, ch=.03)
    for sg in (1, -1): G.box((0, 2.32, sg * .42), (.07, .95, .06), 0x744c40, WOODY, ch=0); G.box((sg * .42, 2.32, 0), (.06, .95, .07), 0x744c40, WOODY, ch=0); G.box((0, 2.12, sg * .42), (.8, .06, .06), 0x744c40, WOODX, ch=0); G.box((sg * .42, 2.12, 0), (.06, .06, .8), 0x744c40, WOODZ, ch=0)
    G.box((0, 2.84, 0), (1.12, .14, 1.12), 0x744c40, WOODX, ch=.03); G.roof((0, 2.93, 0), 2.1, 2.1, .52, (.3, .3), 0x5a4a62, .3, .16, .12, True, rcol=0x4a3c56, eave=0x4a3c50); G.box((0, 3.5, 0), (.3, .24, .3), 0x4a3c56, PLAIN, ch=.07); G.pop()
    B(x - .3 * s, x + .3 * s, y, y + 3.2 * s, z - .3 * s, z + .3 * s); GL.append([x, y + 2.32 * s, z, 3.4 * s])
GL = []
def crest(c, r, sg, ax='z', col=0xe9e2f4):   # 四つ目菱の紋
    for dx, dy in ((r * .52, 0), (-r * .52, 0), (0, r * .52), (0, -r * .52)):
        q = np.array([(dx + a * r * .42, dy + b * r * .42) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))]); h = q * .0; i = np.array([(dx + a * r * .15, dy + b * r * .15) for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))])
        P = np.concatenate([q, i]); P3 = np.stack([P[:, 0] + c[0], P[:, 1] + c[1], np.full(8, c[2])], 1) if ax == 'z' else np.stack([np.full(8, c[0]), P[:, 1] + c[1], P[:, 0] + c[2]], 1); T = []
        for k in range(4): j = (k + 1) % 4; T += [(k, j, k + 4), (j, j + 4, k + 4)]
        n = np.zeros((8, 3)); n[:, 2 if ax == 'z' else 0] = sg; T = np.array(T); f = np.cross(P3[T[:, 1]] - P3[T[:, 0]], P3[T[:, 2]] - P3[T[:, 0]]); m = (f * n[0]).sum(1) < 0; T[m] = T[m][:, ::-1]; G.raw(P3, n, hx(col), CLOTH, T)
def banner(x, y, z, w, h, ry=0., pole=True):
    """紫の幕（上の横木から垂れる）。裾は波打つ"""
    G.push((x, y, z), ry); u = np.linspace(-w / 2, w / 2, 9); v = np.linspace(0, -h, 9); U, W_ = np.meshgrid(u, v, indexing='ij'); Z = .10 * np.sin(U * 2.2 + W_ * .6) * (-W_ / h); C = hx(0x6a44a8) * (1 - (-W_ / h)[..., None] * .35) + hx(0x3c2a78) * (-W_ / h)[..., None] * .35; C = np.where((np.abs(U) > w / 2 - w * .07)[..., None], hx(0x8a66cc), C); G.grid(np.stack([U, W_, Z], -1).astype(F), C, CLOTH, two=True)
    r = w * .30; [crest((0, -h * .46, s * .13), r, s) for s in (1, -1)]
    if pole: G.beam((-w / 2 - .35, .08, 0), (w / 2 + .35, .08, 0), .16, .16, WD, ch=.04); [G.box((s * (w / 2 + .35), .08, 0), (.16, .26, .26), 0xd8a850, PLAIN, ch=.05) for s in (1, -1)]
    G.pop()
def window(x, y, z, w, h, sg, ax='z', lit=True):
    d = .08; gl = 0xffc06a if lit else 0x4a4468
    P = lambda a, b, c: (x + a, y + b, z + c * sg) if ax == 'z' else (x + c * sg, y + b, z + a); S = lambda a, b, c: (a, b, c) if ax == 'z' else (c, b, a)
    G.box(P(0, 0, 0), S(w, h, .08), gl, GLOW if lit else PLAIN, ch=0)
    for b in (-h / 2, h / 2): G.box(P(0, b, .03), S(w + .2, .13, .18), WD, WOODX if ax == 'z' else WOODZ, ch=.02)
    for a in np.linspace(-w / 2, w / 2, max(3, int(w / (.36 if w < 2.6 else .62)) + 1)): G.box(P(a, 0, .04), S(.09, h, .12), WD, WOODY, ch=0)
def house(x, y, z, w, d, h, ry=0, two=False, hip=False, rh=None, lit=True, col=0x43528c):
    """村の家：石の台・腰板・白壁・柱・灯りの格子窓・反った瓦屋根"""
    G.push((x, y, z), ry); rh = rh or d * .42; G.box((0, .3, 0), (w + .9, .6, d + .9), 0x9a8e9c, STONE, ch=.08, seg=2)
    def storey(w, d, y0, h, door):
        G.box((0, y0 + h / 2, 0), (w, h, d), 0xe9dfe6, PLAIN, ch=0, seg=2.2); G.box((0, y0 + .55, 0), (w + .08, 1.1, d + .08), 0x8a604c, WOODY, ch=0, seg=2.2)
        nx, nz = max(2, int(round(w / 2.4))), max(2, int(round(d / 2.4)))
        for i in range(nx + 1):
            for s in (1, -1): G.box((-w / 2 + w * i / nx, y0 + h / 2, s * d / 2), (.24, h, .24), WD, WOODY, ch=.03)
        for i in range(nz + 1):
            for s in (1, -1): G.box((s * w / 2, y0 + h / 2, -d / 2 + d * i / nz), (.24, h, .24), WD, WOODY, ch=.03)
        for yy in (y0 + 1.12, y0 + h - .12):
            for s in (1, -1): G.box((0, yy, s * d / 2), (w + .2, .2, .22), WD, WOODX, ch=.03); G.box((s * w / 2, yy, 0), (.22, .2, d + .2), WD, WOODZ, ch=.03)
        for s in (1, -1):
            for i in range(nx):
                c = -w / 2 + w * (i + .5) / nx
                if door and s == 1 and i == nx // 2: G.box((c, y0 + 1.15, d / 2 + .04), (w / nx - .3, 2.3, .1), 0x6a4640, WOODY, ch=0); continue
                if (i + (s > 0)) % 2 == 0: window(c, y0 + h * .60, s * d / 2 + s * .03, w / nx - .55, h * .34, s, 'z', lit)
            for i in range(nz):
                if i % 2 == 0: window(s * w / 2 + s * .03, y0 + h * .60, -d / 2 + d * (i + .5) / nz, d / nz - .55, h * .34, s, 'x', lit)
    storey(w, d, .6, h, True); top = .6 + h
    if two:
        G.roof((0, top - .1, 0), w + 3, d + 3, 1.3, (w - 1.0, d - 1.0), col, .2, .4, .22); w2, d2 = w * .74, d * .74; storey(w2, d2, top + .7, h * .8, False); top = top + .7 + h * .8; w, d = w2, d2
    (G.roof((0, top - .1, 0), w + 2.6, d + 2.6, rh, (w * .35, .2), col) if hip else G.gable((0, top - .1, 0), w + 2.4, d + 2.8, rh, 'x', col)); G.pop()
    sw = abs(np.sin(ry)) > .7; W0, D0 = (d, w) if sw else (w, d); W1, D1 = W0 * (1.35 if two else 1), D0 * (1.35 if two else 1)
    B(x - W1 / 2 - .4, x + W1 / 2 + .4, y, y + .6 + h, z - D1 / 2 - .4, z + D1 / 2 + .4); B(x - W0 / 2 - 1.2, x + W0 / 2 + 1.2, y + top - .3, y + top + rh * .35, z - D0 / 2 - 1.2, z + D0 / 2 + 1.2)
    if two: B(x - W0 / 2, x + W0 / 2, y + .6 + h, y + top, z - D0 / 2, z + D0 / 2)
    B(x - W0 / 2 * (1 if not sw else .5), x + W0 / 2 * (1 if not sw else .5), y + top + rh * .35, y + top + rh * .8, z - D0 / 2 * (.5 if not sw else 1), z + D0 / 2 * (.5 if not sw else 1))

def batter(x, z, w, d, y0, y1, k=.20, col=0x9a90a6):   # 石垣：下へ反って広がる
    h = y1 - y0; nv = max(4, int(h / 1.6)); v = np.linspace(0, 1, nv + 1); e = k * h * (.35 * v + .65 * v ** 2.2)
    for ax, sg in ((0, 1), (0, -1), (1, 1), (1, -1)):
        L = (w if ax else d) / 2; O = (d if ax else w) / 2; m = max(4, int(L)); u = np.linspace(-1, 1, m + 1)[:, None]; a = u * (L + e[None]); o = np.broadcast_to(sg * (O + e[None]), a.shape); yy = np.broadcast_to(y1 - h * v[None], a.shape); P = np.stack([o, yy, a] if ax == 0 else [a, yy, o], -1).astype(F) + np.array([x, 0, z], F); G.grid(P, hx(col), STONE, flip=(sg < 0) if ax == 0 else (sg > 0))
    for i in range(3): a, b = i / 3, (i + 1) / 3; q = k * h * (.35 * a + .65 * a ** 2.2); B(x - w / 2 - q, x + w / 2 + q, y1 - h * b, y1 - h * a, z - d / 2 - q, z + d / 2 + q)
def keep(x, y, z, S=1.):
    """天守：石垣、五層の屋根、千鳥破風、白壁と格子窓の灯り、金の鯱"""
    bh = 11 * S; batter(x, z, 40 * S, 34 * S, y - .5, y + bh, .22); yy = y + bh; tiers = [(35, 29, 5.6), (28.5, 23, 4.9), (22.5, 17.5, 4.6), (17, 13, 4.3), (12, 9, 4.6)]; RC = 0x4058a6
    for i, (w, d, h) in enumerate(tiers):
        w, d, h = w * S, d * S, h * S; G.box((x, yy + h / 2, z), (w, h, d), 0xf4eefa, PLAIN, ch=0, seg=3); G.box((x, yy + h * .20, z), (w + .16, h * .40, d + .16), 0x5c4a64, WOODY, ch=0, seg=3); G.box((x, yy + h * .42, z), (w + .3, .3, d + .3), 0x4a3a56, WOODX, ch=.04); G.box((x, yy + h - .3, z), (w + .5, .55, d + .5), 0x4a3a56, WOODX, ch=.05)
        nx = max(3, int(w / 4)); nz = max(3, int(d / 4))
        for s in (1, -1):
            for k in range(nx): window(x - w / 2 + w * (k + .5) / nx, yy + h * .64, z + s * d / 2 + s * .05, w / nx * .52, h * .28, s, 'z', (k + i) % 3 != 1)
            for k in range(nz): window(x + s * w / 2 + s * .05, yy + h * .64, z - d / 2 + d * (k + .5) / nz, d / nz * .52, h * .28, s, 'x', (k + i) % 3 != 0)
            for k in range(nx + 1): G.box((x - w / 2 + w * k / nx, yy + h / 2, z + s * d / 2), (.34, h, .3), 0x5c4a64, WOODY, ch=.0)
        B(x - w / 2, x + w / 2, yy, yy + h, z - d / 2, z + d / 2); yt = yy + h; ov = 3.0 * S * (1 - i * .06)
        if i < 4:
            nw, nd, nh = [q * S for q in tiers[i + 1]]; rh = 4.0 * S; G.roof((x, yt - .1, z), w + 2 * ov, d + 2 * ov, rh, (nw - .2, nd - .2), RC, .35, 1.25 * S, .36, eave=0x28336a, rcol=0x2c3870); B(x - w / 2 - ov * .8, x + w / 2 + ov * .8, yt - .2, yt + .7, z - d / 2 - ov * .8, z + d / 2 + ov * .8); B(x - w / 2, x + w / 2, yt + .6, yt + rh * .7, z - d / 2, z + d / 2)
            # 千鳥破風：層ごとに正面・側面を替える
            for s in (1, -1):
                if i % 2 == 0: 
                    for q in ((0,) if i else (-.26, .26)): G.gable((x + q * w, yt + .55 * S, z + s * (d / 2 + ov * .15)), ov * 1.7 + 2.0 * S, (8.5 if i else 7.0) * S, 3.4 * S, 'z', RC, over=.35)
                else: G.gable((x + s * (w / 2 + ov * .15), yt + .55 * S, z), ov * 1.7 + 2.0 * S, 7.5 * S, 3.2 * S, 'x', RC, over=.35)
            yy = yt + rh * .78
        else:
            G.roof((x, yt - .1, z), w + 2 * ov, d + 2 * ov, 2.0 * S, (w * .98, d * .60), RC, .3, 1.2 * S, .36, eave=0x28336a, rcol=0x2c3870); G.gable((x, yt + 1.7 * S, z), w * 1.06, d * .86, 3.6 * S, 'x', RC); B(x - w / 2 - ov * .8, x + w / 2 + ov * .8, yt - .2, yt + 1.2, z - d / 2 - ov * .8, z + d / 2 + ov * .8); B(x - w / 2, x + w / 2, yt + 1, yt + 4.6 * S, z - d / 4, z + d / 4)
            for s in (1, -1):   # 鯱
                q = x + s * w * .50; yr = yt + 5.4 * S; G.tube([(q, yr - .2, z), (q - s * .15, yr + .8 * S, z), (q + s * .35 * S, yr + 1.6 * S, z), (q + s * .1, yr + 2.4 * S, z)], [.42 * S, .46 * S, .28 * S, .05], 0xe8b84a, PLAIN, 7, 3)
            G.box((x, yy + h * .30, z), (w + 2.2, .22, d + 2.2), 0x8a5c48, WOODX, ch=.04); 
            for s in (1, -1): G.box((x, yy + h * .30 + .9, z + s * (d / 2 + 1.0)), (w + 2.2, .14, .14), 0xb04a3c, WOODX, ch=.02); G.box((x + s * (w / 2 + 1.0), yy + h * .30 + .9, z), (.14, .14, d + 2.2), 0xb04a3c, WOODZ, ch=.02)
def yagura(x, y, z, w=9, d=8, h=5, bh=4):   # 隅の櫓
    batter(x, z, w + 1.4, d + 1.4, y - .5, y + bh, .2); G.box((x, y + bh + h / 2, z), (w, h, d), 0xe8e0f0, PLAIN, ch=0, seg=3); G.box((x, y + bh + h * .2, z), (w + .16, h * .4, d + .16), 0x5c4a64, WOODY, ch=0, seg=3)
    for s in (1, -1): window(x - w * .22, y + bh + h * .66, z + s * d / 2, w * .24, h * .26, s, 'z'); window(x + w * .22, y + bh + h * .66, z + s * d / 2, w * .24, h * .26, s, 'z'); window(x + s * w / 2, y + bh + h * .66, z, d * .3, h * .26, s, 'x')
    G.roof((x, y + bh + h - .1, z), w + 4, d + 4, 1.6, (w * .9, d * .62), 0x3a4a8a, .3, .8, .3, rcol=0x2c3870); G.gable((x, y + bh + h + 1.3, z), w * 1.0, d * .9, 2.6, 'x', 0x3a4a8a); B(x - w / 2, x + w / 2, y + bh, y + bh + h, z - d / 2, z + d / 2); B(x - w / 2 - 1.4, x + w / 2 + 1.4, y + bh + h - .2, y + bh + h + 1.4, z - d / 2 - 1.4, z + d / 2 + 1.4)
def dobei(x0, x1, z, y, h=3.0, ax='x'):   # 白壁の塀
    L = abs(x1 - x0); c = (x0 + x1) / 2; P = (lambda a, b, o: (a, b, z + o)) if ax == 'x' else (lambda a, b, o: (z + o, b, a)); S = (lambda a, b, o: (a, b, o)) if ax == 'x' else (lambda a, b, o: (o, b, a)); k = WOODX if ax == 'x' else WOODZ
    G.box(P(c, y + .6, 0), S(L, 1.2, 1.3), 0x9a90a6, STONE, ch=.08, seg=2); G.box(P(c, y + 1.2 + (h - 1.2) / 2, 0), S(L, h - 1.2, .7), 0xe8e0f0, PLAIN, ch=0, seg=3); G.box(P(c, y + 1.35, 0), S(L, .3, .8), 0x5c4a64, k, ch=0, seg=4)
    G.push(P(c, y + h - .1, 0), 0 if ax == 'x' else PI / 2); G.gable((0, 0, 0), L + .3, 2.3, .8, 'x', 0x3a4a8a, sori=.2, lift=.05, th=.16, gold=False, over=.2); G.pop(); a, b = P(min(x0, x1), 0, -.6), P(max(x0, x1), 0, .6); B(a[0], b[0], y, y + h + .4, a[2], b[2])
def gate(x, y, z):
    """城門：太い門柱と二階の櫓"""
    for s in (1, -1): batter(x + s * 10, z, 10, 6.5, y - .4, y + 5.2, .10); G.box((x + s * 4.2, y + 2.6, z), (1.0, 5.2, 1.4), 0x6a4640, WOODY, ch=.08); G.box((x + s * 4.75, y + 2.3, z + 2.3), (.18, 4.4, 3.4), 0x7a5246, WOODY, ch=.03); [G.box((x + s * 4.62, y + q, z + 2.3), (.12, .24, 3.4), 0x4a4258, PLAIN, ch=.03) for q in (.8, 2.3, 3.8)]; B(x + s * 4.2 - .5, x + s * 4.2 + .5, y, y + 5.2, z - .7, z + .7)
    G.box((x, y + 5.5, z), (30, .8, 7.4), 0x6a4640, WOODX, ch=.08, seg=4); w, d, h = 27, 6.2, 4.2; yy = y + 5.9; G.box((x, yy + h / 2, z), (w, h, d), 0xe8e0f0, PLAIN, ch=0, seg=3); G.box((x, yy + h * .2, z), (w + .16, h * .4, d + .16), 0x5c4a64, WOODY, ch=0, seg=3); B(x - 15, x + 15, y + 5.1, y + 5.9 + h, z - 3.6, z + 3.6)
    for k in range(7):
        for s in (1, -1): window(x - w / 2 + w * (k + .5) / 7, yy + h * .66, z + s * d / 2, 1.9, h * .30, s, 'z', k % 2 == 0)
    G.roof((x, yy + h - .1, z), w + 4.4, d + 4.4, 1.7, (w * .96, d * .6), 0x3a4a8a, .3, .9, .32, rcol=0x2c3870); G.gable((x, yy + h + 1.4, z), w * 1.0, d * .95, 2.6, 'x', 0x3a4a8a); B(x - 15.5, x + 15.5, yy + h - .2, yy + h + 1.3, z - 5, z + 5)
    for s in (1, -1): banner(x + s * 9.2, y + 5.0, z + 3.75, 2.6, 4.2)

# ================= 葉 =================
LG = [0x7fa044, 0x93b34c, 0x6c9142]; LB = [0x5f8a58, 0x74a05c, 0x4e7a56]
def cards(c, r, n, size, pal, tile, seed, up=.25, shade=.42, flat=False):
    """葉のかたまり：球の表に札を並べ、向きは中心から外へ（ふんわり塗れる）"""
    q = np.random.default_rng(seed); c = np.array(c, F); r = np.array(r if np.ndim(r) else (r, r, r), F); P, N, C, T, UV = [], [], [], [], []
    for i in range(n):
        t = np.arccos(1 - 2 * (i + .5) / n); f = i * 2.39996 + q.random() * .5; d = np.array([np.sin(t) * np.cos(f), np.cos(t), np.sin(t) * np.sin(f)]); 
        if d[1] < -.62: continue
        p = c + d * r * (.72 + .22 * q.random()); s = size * (.8 + .45 * q.random()); nn = d * .75 + q.normal(size=3) * .42; nn /= np.linalg.norm(nn)
        if flat: nn = np.array([d[0] * .5 + q.normal() * .25, .28, d[2] * .5 + q.normal() * .25]); nn /= np.linalg.norm(nn)
        a = np.cross(nn, [0, 1, 0.01]); a /= np.linalg.norm(a); b = np.cross(a, nn); 
        if b[1] < 0: b = -b
        g = q.normal() * (.25 if flat else 3.1); a, b = a * np.cos(g) + b * np.sin(g), b * np.cos(g) - a * np.sin(g); o = len(P); h = d[1] * .5 + .5; k = pal[q.integers(len(pal))]; col = hx(k) * (1 - shade + shade * 1.45 * h) + np.array([.02, .0, .06]) * (1 - h); lo = np.array([(0, .5), (.5, .5), (0, 0), (.5, 0)][tile]); sh = d + np.array([0, up, 0]); sh /= np.linalg.norm(sh)
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append(p + (a * u + b * v) * s * .5); N.append(sh); C.append(np.clip(col * (1.04 if v > 0 else .92), 0, 1)); UV.append(lo + .006 + np.array([(u + 1) / 2, (v + 1) / 2]) * .488)
        T += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    LF.raw(P, N, C, 0, T, UV)
def grass(x, y, z, h, seed, pal=(0x809c48, 0x6f8c42, 0x98ae56), n=2):
    q = np.random.default_rng(seed); a0 = q.random() * PI; P, N, C, T, UV = [], [], [], [], []
    for i in range(n):
        a = a0 + i * PI / n; w = h * 1.05; dx, dz = np.cos(a) * w / 2, np.sin(a) * w / 2; o = len(P); c = hx(pal[q.integers(len(pal))])
        for u, v in ((-1, 0), (1, 0), (1, 1), (-1, 1)): P.append((x + dx * u, y - .05 + h * v, z + dz * u)); N.append((0, 1, 0)); C.append(np.clip(c * (.62 + .50 * v), 0, 1)); UV.append((.004 + (u + 1) / 2 * .49, .006 + v * .485))
        T += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    LF.raw(P, N, C, 1, T, UV)
def ivy(x, y, z, w, h, nx, nz, seed):
    q = np.random.default_rng(seed); P, N, C, T, UV = [], [], [], [], []; t = np.array([-nz, nx]); c = hx([0x5d7f3c, 0x6b8d42, 0x527440][q.integers(3)])
    for u, v in ((-1, 0), (1, 0), (1, 1), (-1, 1)): P.append((x + t[0] * u * w / 2 + nx * .12 * (1.4 - v), y - h * (1 - v) + .01, z + t[1] * u * w / 2 + nz * .12 * (1.4 - v))); N.append((nx * .6, .7, nz * .6)); C.append(np.clip(c * (.66 + .46 * v), 0, 1)); UV.append((.504 + (u + 1) / 2 * .49, .006 + v * .488))
    LF.raw(P, N, C, 2, [(0, 1, 2), (0, 2, 3)], UV)
def bush(x, y, z, r, seed): cards((x, y + r * .45, z), (r, r * .75, r), int(26 + r * 22), r * .80, LB if seed % 2 else LG, 0, seed); PROX.append((x, y + r * .4, z, r * .75))
def pine(x, y, z, h, seed, lean=(0, 0)):
    """曲がり松：うねる幹と、雲のように重なる葉の段"""
    q = np.random.default_rng(seed); n = 6; t = np.linspace(0, 1, n); w = h * .10; px = x + lean[0] * h * t ** 1.4 + np.sin(t * 5 + q.random() * 6) * w * t; pz = z + lean[1] * h * t ** 1.4 + np.cos(t * 4 + q.random() * 6) * w * t; py = y - .3 + h * .9 * t; tr = np.stack([px, py, pz], 1); G.tube(tr, h * np.array([.055, .044, .036, .029, .020, .010]) + .05, 0x7a5a52, WOODY, 8, 3, .10); B(x - .35, x + .35, y, y + h * .6, z - .35, z + .35)
    for i in range(6):
        k = .42 + .58 * i / 5; f = k * (n - 1); j = min(n - 2, int(f)); p = tr[j] + (tr[j + 1] - tr[j]) * (f - j); a = i * 2.4 + q.random(); L = h * (.42 - .26 * k) * (.8 + .4 * q.random()) if i < 5 else 0; e = p + np.array([np.cos(a) * L, h * .05, np.sin(a) * L]); r = h * (.26 - .11 * k) * (.9 + .25 * q.random())
        if L: G.tube([p, (p + e) / 2 + [0, -.02 * h, 0], e], [h * .020 + .02, h * .015 + .02, h * .008 + .02], 0x7a5a52, WOODY, 6, 2)
        cards(e + [0, r * .12, 0], (r, r * .34, r), 34, r * .92, LB, 1, seed * 7 + i, .5, .5, True); PROX.append((e[0], e[1] + r * .1, e[2], r * .62))
def tree(x, y, z, h, seed, pal=LG, lean=(0, 0), nb=6):
    """広葉の木：枝先ごとに葉のかたまり"""
    q = np.random.default_rng(seed); t = np.linspace(0, 1, 5); tr = np.stack([x + lean[0] * h * t ** 1.3 + np.sin(t * 4 + seed) * h * .04, y - .3 + h * .62 * t, z + lean[1] * h * t ** 1.3 + np.cos(t * 3 + seed) * h * .04], 1); G.tube(tr, h * np.array([.062, .046, .038, .030, .018]) + .04, 0x7a584c, WOODY, 9, 3, .10); B(x - .4, x + .4, y, y + h * .5, z - .4, z + .4); tip = tr[-1]
    for i in range(nb):
        a = i / nb * 2 * PI + q.random(); L = h * (.20 + .14 * q.random()); b = tr[2 + i % 2]; e = tip + np.array([np.cos(a) * L, h * (.04 + .12 * q.random()), np.sin(a) * L]); G.tube([b, (b + e) / 2 + [0, h * .03, 0], e], [h * .024 + .02, h * .016 + .02, .04], 0x7a584c, WOODY, 6, 2); r = h * (.17 + .06 * q.random()); cards(e, (r, r * .78, r), 40, r * .88, pal, 0, seed * 11 + i); PROX.append((*e, r * .75))
    r = h * .24; cards(tip + [0, h * .2, 0], (r, r * .8, r), 54, r * .86, pal, 0, seed * 13); PROX.append((tip[0], tip[1] + h * .2, tip[2], r * .8))

# ================= 並べる =================
M = {m[0]: (m[1], m[2]) for m in MESA}
PATH = [(-6, 24), (5, 24), (6.5, 8), (5.8, -4), (2.4, -13), (-1.5, -17.2), (-8, -18), (-11.5, -11), (-9, -2), (-7, 9)]
CNT = {}
def count(n): CNT[n] = sum(len(t) for t in G.T) - sum(CNT.values())
def scene():
    rocks()
    pd = lambda P, w=1.2: (lambda x, z: ss(w, -w * .3, polyd(x, z, P)))
    count('rock')
    # ---- 始まりの石畳
    cap(M['start'][1], 40, 1.3, pd(PATH)); flags(PATH, 40.05, 2.0, 1)
    lantern(-6.6, 40, -6.0, 1.3, .25); railing((-12.5, 6), (-13.2, -5), 40, 1.3, 3.7); railing((-13.2, -5), (-10.6, -14.5), 40, 1.3, 3.3)
    G.box((-12.4, 44.2, -4.2), (.3, 8.8, .3), WD, WOODY, ch=.05); G.box((-10.9, 48.2, -4.2), (3.6, .24, .24), WD, WOODX, ch=.04); banner(-10.6, 48.0, -4.2, 2.3, 4.8, 0, False)
    tree(-16.2, 40, -3.5, 15, 3, LG, (.30, -.10), 8); tree(-17, 40, 13, 12, 8, LB); bush(9.6, 40, 2.2, 1.5, 2); bush(11, 40, 8, 2.2, 5); bush(8.2, 40, -5.4, .9, 7); bush(10.2, 40, -.8, 1.0, 9); pine(20, 46, 4, 9, 87, (-.35, .1)); tree(27, 46, -8, 11, 88, LG); pine(38, 46, -14, 10, 89, (-.2, .1)); bush(19, 46, -3, 1.6, 90); bush(24, 46, -12, 1.8, 91); bush(-13.5, 40, -8, 1.5, 4); bush(-15.6, 40, 6, 2.2, 11)
    count('start')
    # ---- 右下の張り出し舞台（最初の敵）
    y = 42; deck(15, 40, -46, -30, y, 'x', .8, [(16, -45, 26), (16, -38, 26), (16, -31, 24), (22, -45, 14), (22, -31, 12)], rail=[((15.2, -45.8), (15.2, -36), y), ((15.2, -45.8), (31, -45.8), y)])
    crate(33.6, y, -32.2, 1.9, .12); crate(35.7, y, -32.4, 1.9, -.05); crate(34.8, y + 1.9, -32.3, 1.7, .2); crate(37.4, y, -35.4, 1.6, .4); barrel(31.2, y, -31.4); barrel(38.4, y, -43.8)
    lantern(38, y, -40, 1.0, .1); banner(36.6, 53, -48.6, 3.4, 7.2); G.beam((38.6, 53.1, -48.6), (45, 53.1, -48.6), .3, .3, WD, ch=.04); G.beam((34.4, 53.1, -48.6), (38.6, 53.1, -48.6), .3, .3, WD, ch=.04)
    for x, w, h in ((17, 2.8, 3.2), (20, 2.4, 2.4), (24.5, 3.2, 4.2), (28.5, 2.6, 2.6)): ivy(x, y - .1, -29.9, w, h, 0, 1, int(x * 3))
    count('deck1')
    # ---- 上の舞台への階段・上の舞台
    steps(35.2, 38.6, -45.9, -57.6, 42, 51, 'wood'); y = 51; deck(13, 42, -68, -58, y, 'x', .8, [(14, -67, 40), (14, -59, 40), (21, -59, 22), (21, -67, 16), (28, -59, 10)], rail=[((13.2, -58.2), (34.6, -58.2), y), ((13.2, -58.2), (13.2, -60), y), ((13.2, -66), (13.2, -67.8), y)])
    B(39, 42, 41, 51, -58, -46); cap(M['upR'][1], 48.6, 1.8); cap(M['ledgeR'][1], 38.6, 1.8); house(48, 48.6, -68, 9, 13, 4.6, -PI / 2, False, False, 4.0); lantern(33, y, -66.6, 1.1); G.box((24, 53.2, -68.2), (.3, 6.2, .3), WD, WOODY, ch=.04); banner(22.6, 56.1, -68.2, 2.3, 4.4); crate(29, y, -66.4, 1.5, .3); barrel(26.8, y, -66.8)
    for x, w, h in ((15.5, 2.8, 3.8), (19, 2.6, 2.6), (30.5, 3, 3.4)): ivy(x, y - .1, -57.9, w, h, 0, 1, int(x * 5))
    pine(43.6, 48.6, -58.6, 9, 21, (-.25, .2)); pine(30, 48.6, -75, 10, 22, (-.2, -.1)); tree(38, 48.6, -78, 11, 23)
    count('deck2')
    # ---- 太鼓橋：上の舞台 → 村
    a, b = np.array([13.4, 51, -63.]), np.array([-26.5, 50.2, -66.]); n = 44; prv = None
    for i in range(n):
        t = (i + .5) / n; p = a + (b - a) * t; p[1] += np.sin(PI * t) * 3.0; q = np.array([a[0] + (b[0] - a[0]) * (i / n), a[1] + (b[1] - a[1]) * i / n + np.sin(PI * i / n) * 3, 0]); r = np.array([a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n + np.sin(PI * (i + 1) / n) * 3, 0]); an = np.arctan2(r[1] - q[1], abs(r[0] - q[0]))
        G.box(p - [0, .1, 0], (.86, .2, 3.6), wood(), WOODZ, Rm(0, 0, -an), ch=.03); B(p[0] - .46, p[0] + .46, p[1] - .6, p[1], p[2] - 1.8, p[2] + 1.8)
    f = lambda t: a + (b - a) * t + np.array([0, np.sin(PI * t) * 3, 0])
    for s in (1, -1):
        for i in range(14):
            p, q = f(i / 14), f((i + 1) / 14); o = np.array([0, 0, s * 1.7]); G.box(p + o + [0, .55, 0], (.24, 1.5, .24), wood(), WOODY, ch=.03); G.beam(p + o + [0, 1.12, 0], q + o + [0, 1.12, 0], .18, .2, 0xb0583f, ch=.03); G.beam(p + o + [0, .6, 0], q + o + [0, .6, 0], .12, .14, wood(), ch=.02); G.beam(p + o * .8 - [0, .5, 0], q + o * .8 - [0, .5, 0], .34, .6, WD, ch=.04)
        G.box(f(1) + [0, .55, s * 1.7], (.3, 1.7, .3), wood(), WOODY, ch=.03)
    for t in (.3, .7): p = f(t); [G.beam(p + [0, -.7, s * 1.3], (p[0] + (4 if t < .5 else -4) * 0, p[1] - 9, p[2] + s * 1.3), .4, .4, WD, ch=.04) for s in (1, -1)]; G.beam(p + [0, -5, -1.4], p + [0, -5, 1.4], .3, .4, WD, ch=.04)
    count('bridge')
    # ---- 村
    VP = [(-26, -62), (-26, -70), (-34, -74), (-40, -84), (-40, -95.4), (-48, -95.4), (-48, -84), (-42, -70), (-36, -61)]; cap(M['village'][1], 50, 1.6, pd(VP)); flags(VP, 50.04, 2.0, 4)
    house(-52, 50, -62, 11, 8, 4.6, 0, True); house(-59, 50, -78, 10, 8, 4.4, PI / 2); house(-56, 50, -93, 11, 8.5, 4.6, PI / 2, True); house(-32.6, 50, -89, 8, 7, 4.2, -PI / 2, False, True)
    lantern(-30.5, 50, -58.5, 1.15, .3); lantern(-41.5, 50, -76, 1.1, .2); lantern(-49.6, 50, -94.4, 1.1); railing((-27.6, -57.8), (-38, -50.6), 50, 1.2); railing((-26, -72), (-26.4, -84), 50, 1.2); crate(-45.4, 50, -66.6, 1.5, .3); crate(-46.6, 50, -68.4, 1.3, .1); barrel(-52.6, 50, -71.4); barrel(-51.2, 50, -71.8); banner(-44.8, 55.4, -58.0, 1.9, 3.6)
    pine(-38.6, 50, -54.6, 11, 31, (.25, .22)); pine(-29, 50, -98, 9, 32, (.3, 0)); tree(-64, 50, -69, 11, 33, LG); tree(-49, 50, -107, 9, 34, LB); bush(-41, 50, -58, 1.7, 35); bush(-28.5, 50, -78, 1.4, 36); bush(-46, 50, -88, 1.2, 37)
    count('village')
    # ---- 石段 → 上の段
    steps(-47, -41, -95.4, -102.7, 50, 57, 'stone'); U2 = [(-47, -103), (-41, -103), (-36, -114), (-31, -120), (-33, -128), (-40, -126), (-46, -116)]; cap(M['up2'][1], 57, 1.6, pd(U2)); flags(U2, 57.04, 2.0, 6); lantern(-49, 57, -107.6, 1.15); lantern(-30.5, 57, -116, 1.15)
    pine(-52, 57, -126, 12, 41, (.3, -.1)); pine(-38, 57, -134.5, 9, 42, (.3, -.2)); tree(-60, 57, -118, 11, 43, LB); bush(-45, 57, -131, 1.6, 44); railing((-29.2, -112.4), (-34.4, -104.4), 57, 1.2); crate(-52, 57, -113, 1.6, .2); banner(-55, 63.2, -110.4, 2.2, 4.4); G.box((-56.4, 60, -110.4), (.3, 6.4, .3), WD, WOODY, ch=.04)
    count('up2')
    # ---- 浮島
    for n, (yy, P, d) in FL.items():
        cap(P, yy, 1.5, None, .3); c = np.mean(P, 0); s = int(abs(c[0]) + abs(c[1]))
        pine(c[0] - 2, yy, c[1] - 2.5, 8 if n[0] == 'i' else 9, s, (.1, .1)); bush(c[0] + 3, yy, c[1] - 3, 1.4, s + 1)
        for k in range(7): a = k * .9; e = P[k % len(P)]; ivy(e[0], yy, e[1], 3, 3.4 + k % 3, *(np.array(e) - c) / np.linalg.norm(np.array(e) - c), s + k)
    lantern(-9.5, 61, -147.5, .95); lantern(6, 67.5, -163.5, .95)
    count('isles')
    # ---- 城の台地
    CP = [(-5, -174.5), (6, -174.5), (6, -200), (18, -208), (18, -220), (-18, -220), (-18, -208), (-6, -200)]; cap(M['castle'][1], 74, 2.2, pd(CP)); flags(CP, 74.04, 2.5, 7); gate(0, 74, -190)
    for s in (1, -1):
        dobei(s * 16, s * 44, -190, 74); yagura(s * 50, 74, -193); dobei(-198, -238, s * 54, 74, 3, 'z'); lantern(s * 5.4, 74, -180, 1.2); lantern(s * 9, 74, -205, 1.2);  pine(s * 24, 74, -204, 13, 50 + s, (s * -.12, .1)); pine(s * 38, 74, -200, 10, 53 + s); pine(s * 34, 74, -214, 11, 56 + s, (0, .1)); pine(s * 60, 74, -184 - 6, 9, 59 + s); bush(s * 21, 74, -198, 1.8, 61 + s); bush(s * 14, 74, -199, 1.3, 64 + s); tree(s * 45, 74, -210, 12, 66 + s, LG); crate(s * 13, 74, -195.5, 1.6, .2)
    keep(0, 74, -260, 1.62); steps(-5, 5, -217.4, -223, 74, 78, 'stone')
    # 天守の入口：石垣に開いた大きな扉
    G.box((0, 81.6, -223.6), (9.4, 7.6, 1.6), 0x6a4640, WOODX, ch=.1, seg=2); G.box((0, 81.3, -222.9), (7, 6.4, .5), 0x7a5246, WOODY, ch=.04, seg=2); [G.box((s * 1.75, 81.3, -222.6), (.5, .5, .2), 0xe0b050, PLAIN, ch=.05) for s in (1, -1)]; [G.box((0, 78.9 + q, -222.62), (7, .34, .12), 0x4a4258, PLAIN, ch=.03) for q in (.5, 2.3, 4.1)]; G.roof((0, 85.4, -222.6), 13, 5, 1.6, (9, .6), 0x3a4a8a, .3, .6, .26, rcol=0x2c3870); B(-4.7, 4.7, 74, 85.4, -226, -223.2); B(-5, 5, 74, 78, -226, -223)
    for s in (1, -1): lantern(s * 6.6, 74, -219, 1.2); banner(s * 8.6, 84.2, -221.6, 2.6, 6.0)
    count('castle')
    # ---- 遠くの塔と家
    house(-88, 66, 4, 10, 8, 5); house(-84, 92, -92, 12, 9, 5, PI / 2, True); house(66, 82, -60, 12, 9, 5, 0, True); pine(-76, 92, -70, 12, 71); pine(-74, 92, -112, 11, 72); pine(56, 82, -40, 12, 73, (-.2, 0)); pine(52, 82, -22, 12, 74, (-.3, .1));  tree(52, 82, -72, 12, 76); pine(-30, 66, 4, 11, 77, (.3, 0)); tree(-40, 66, -6, 12, 78); tree(-26, 66, 18, 12, 79)
    # 崖の途中の松と茂み
    for x, yy, z, h, s, l in ((45, 64, -47, 7, 82, (-.6, .2)), (-26, 54, -3, 6, 83, (.6, -.3)), (-68, 72, -58, 8, 84, (.6, .2)), (-71, 74, -96, 8, 85, (.6, 0)), (51, 66, -62, 7, 86, (-.6, 0))): pine(x, yy, z, h, s, l)
    count('far')
    # ---- 草の株と蔦
    k = 0
    for n, (yy, P) in [(m, M[m]) for m in ('start', 'village', 'up2', 'castle', 'upR', 'ledgeR')]:
        pg = Polygon(P); av = {'start': PATH, 'village': VP, 'up2': U2, 'castle': CP}.get(n); av = Polygon(av).buffer(-.5) if av else None; x0, z0, x1, z1 = pg.bounds; cnt = dict(start=260, village=230, up2=110, castle=330, upR=60, ledgeR=40)[n]; i = 0
        while i < cnt:
            x, z = R.uniform(x0, x1), R.uniform(z0, z1); p = Point(x, z)
            if not pg.contains(p) or (av and av.contains(p)) or (n == 'castle' and z < -220) or any(b[0] - .2 < x < b[1] + .2 and b[4] - .2 < z < b[5] + .2 and b[2] < yy + .5 < b[3] for b in BX): 
                i += .15; continue
            if av is not None and R.random() < .45 and av.distance(p) > 3 and n != 'castle': continue
            i += 1; k += 1; grass(x, yy + .08, z, .55 + .55 * R.random(), k)
        L = pg.exterior.length; q = pg.centroid
        for t in np.arange(0, L, 2.6 if n in ('start', 'village', 'up2') else 4.5):
            p = pg.exterior.interpolate(t); e = pg.exterior.interpolate((t + .5) % L); nx, nz = e.y - p.y, -(e.x - p.x); l = np.hypot(nx, nz) + 1e-9; nx, nz = nx / l, nz / l
            if (nx * (p.x - q.x) + nz * (p.y - q.y)) < 0: nx, nz = -nx, -nz
            if any(m2[0] != n and m2[1] > yy + 1 and polyd(np.array([p.x], F), np.array([p.y], F), m2[2])[0] < 1 for m2 in MESA): continue
            k += 1; grass(p.x + nx * .1, yy + .02, p.y + nz * .1, .7 + .5 * R.random(), k)
            if R.random() < .62: ivy(p.x + nx * .7, yy + .05, p.y + nz * .7, 2.6 + R.random(), 2.2 + 2.8 * R.random(), nx, nz, k)
    log(CNT); log('scene done; tris', sum(len(t) for t in G.T), 'leaf', sum(len(t) for t in LF.T), 'boxes', len(BX))

SUN = np.array([.40, .74, .46], F); SUN /= np.linalg.norm(SUN)
def bake(P, N, T, K):
    """陰り（まわりのふさがり具合）と日当たりを点ごとに求める（ray.c を gcc で作って使う）"""
    import ctypes, subprocess, os, tempfile; so = os.path.join(tempfile.gettempdir(), 'kumo-ray.so'); subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', 'ray.c', '-o', so, '-lm', '-lpthread']); lib = ctypes.CDLL(so)
    a = 0.5257; b = .8507; ico = np.array([(-a, b, 0), (a, b, 0), (-a, -b, 0), (a, -b, 0), (0, -a, b), (0, a, b), (0, -a, -b), (0, a, -b), (b, 0, -a), (b, 0, a), (-b, 0, -a), (-b, 0, a)], F); fc = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
    tri = np.ascontiguousarray(np.concatenate([P[T].reshape(-1, 9)] + [(ico[fc] * r + np.array([x, y, z])).reshape(-1, 9) for x, y, z, r in PROX]).astype(F)); p = lambda q: q.ctypes.data_as(ctypes.c_void_p); lib.build(p(tri), len(tri)); P, N = np.ascontiguousarray(P, F), np.ascontiguousarray(N, F); ao, sv = np.zeros(len(P), F), np.zeros(len(P), F); lib.bake(p(P), p(N), len(P), p(np.ascontiguousarray(SUN, F)), 40, p(ao), p(sv)); return ao, sv
def pack(path):
    P, N, C, K, T, _ = G.done(); log('opaque verts', len(P), 'tris', len(T)); ao, sv = bake(P, N, T, K); log('baked')
    LP, LN, LC, LK, LT, LU = LF.done(); blob = bytearray(); H = {}
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
    def chunks(P, T, sz, extra):
        c = P[T].mean(1); key = np.floor(c[:, 0] / sz).astype(int) * 1000 + np.floor(c[:, 2] / sz).astype(int); out = []
        for k in np.unique(key):
            t = T[key == k]; 
            while len(t):
                u = np.unique(t)
                if len(u) > 65000: h = len(t) // 2; q, t = t[:h], t[h:]
                else: q, t = t, t[:0]
                u, inv = np.unique(q, return_inverse=True); o = (P[u].min(0) + P[u].max(0)) / 2; p = np.zeros((len(u), 4), np.int16); p[:, :3] = np.round((P[u] - o) * 200); out.append(dict(o=[round(float(x), 3) for x in o], p=put(p), t=put(inv.reshape(-1).astype(np.uint16)), **{k2: put(f(u)) for k2, f in extra.items()}))
        return out
    n8 = lambda N, w: np.concatenate([np.round(np.clip(N, -1, 1) * 127), w[:, None]], 1).astype(np.int8); c8 = lambda C, a: np.round(np.clip(np.concatenate([C, a[:, None]], 1), 0, 1) * 255).astype(np.uint8)
    H['solid'] = chunks(P, T, 56, dict(n=lambda u: n8(N[u], K[u]), c=lambda u: c8(C[u], ao[u]), s=lambda u: np.round(sv[u] * 255).astype(np.uint8)))
    H['leaf'] = chunks(LP, LT, 80, dict(n=lambda u: n8(LN[u], LK[u]), c=lambda u: c8(LC[u], np.ones(len(u))), u=lambda u: np.round(LU[u] * 65535).astype(np.uint16)))
    b = np.array(BX, F); H['boxes'] = put(np.round(b * 50).astype(np.int16)); H['glow'] = [[round(float(x), 2) for x in g] for g in GL]
    H['falls'] = FALLS; H['foes'] = [[f[0], f[1] + .37, f[2], f[3] + .37, *f[4:]] for f in FOES]; H['spawn'] = [.6, 40.2, .5]; H['goal'] = [0, 78, -221]; H['sun'] = [float(x) for x in SUN]; H['clouds'] = clouds()
    for k, f in (('detail', 'detail'), ('leafT', 'leaf'), ('puff', 'puff'), ('sky', 'sky')): d = np.frombuffer(open(f'out/{f}.webp', 'rb').read(), np.uint8); H[k] = put(d)
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(path, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0)); log(path, len(h) + len(blob), 'chunks', len(H['solid']), len(H['leaf']))
# 滝：[x, 上の y, z, 幅, 下の y, 向き(外向き x,z)]
FALLS = [[-34, 50.2, -49.6, 7.5, 0, .35, .94], [-47, 50.2, -48.6, 4, 0, .1, 1], [-30, 74.2, -175.6, 9, 0, 0, 1], [27, 74.2, -174.6, 7, 0, 0, 1], [-24.6, 57.2, -119, 4.5, 0, 1, .1], [-71, 92, -57, 6, 30, .9, .4], [44, 82, -44, 4, 45, -.9, .3], [-46, 127.6, -157, 3.5, 60, 0, 1]]
# 敵：[種類, x, y, z, 向き, その場に立つか]
FOES = [['kasa', 24, 42, -35, 1.2, 0], ['kasa', 31, 42, -40, 1.0, 1],
        ['kasaY', 17, 51, -62, .5, 1], ['kasa', 30, 51, -62.5, 1.3, 0], ['kasa', 38, 51, -63, 1.5, 1],
        ['kasa', -33, 50, -67, 1.6, 0], ['kasa', -41, 50, -72, 1.4, 1], ['kasaY', -44, 50, -86, .7, 1], ['kasa', -44, 50, -94, .2, 0], ['kasa', -40, 50, -78, .6, 0],
        ['kasa', -40, 57, -112, .3, 0], ['kasaY', -44, 57, -122, .5, 1], ['kasaY', -13, 61, -142, .2, 1], ['kasa', 8, 67.5, -157, .2, 1],
        ['kasa', -5, 74, -179, 0, 1], ['kasa', 5, 74, -179, 0, 1], ['kasa', -9, 74, -200, .2, 0], ['kasa', 9, 74, -201, -.2, 0], ['kasaY', -15, 74, -212, .2, 1], ['kasaY', 15, 74, -212, -.2, 1], ['kasa', -5, 74, -208, 0, 1], ['kasa', 5, 74, -208, 0, 1], ['kasaO', 0, 74, -213, 0, 1]]
def clouds():
    q = np.random.default_rng(9); o = []
    for i in range(30):   # 谷を埋める雲の海
        x, z = q.uniform(-95, 95), q.uniform(-300, 20); o.append([round(x, 1), round(q.uniform(2, 15), 1), round(z, 1), round(q.uniform(46, 84), 1), int(q.integers(3)), .95])
    for x, y, z, s, k in ((-6, 27, -44, 30, 0), (2, 32, -92, 36, 1), (-14, 40, -134, 40, 2), (22, 38, -128, 38, 0), (-34, 58, -168, 40, 1), (38, 56, -166, 44, 2), (-62, 80, -150, 40, 0), (70, 88, -160, 46, 1), (0, 60, -172, 44, 0), (-52, 112, -186, 32, 2), (46, 96, -150, 24, 1), (-20, 20, -28, 30, 1), (9, 17, -26, 26, 2)): o.append([x, y, z, s, k, .85])
    return o
if __name__ == '__main__': scene(); pack('../../art/kumo-stage.bin')

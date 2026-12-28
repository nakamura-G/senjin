"""部品を集める箱（位置・向き・色・種類）と、板・柱・屋根・木などの形。色は画面の色のまま（0〜1）"""
import numpy as np
F = np.float32
ROCK, GRASS, WOODX, TILE, PLAIN, GLOW, STONE, CLOTH, WOODY, WOODZ = range(10)
def hx(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], F) / 255
def Rm(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])).astype(F)
class Bag:
    def __init__(s): s.P, s.N, s.C, s.K, s.T, s.n, s.UV = [], [], [], [], [], 0, []; s.M = [(np.eye(3, dtype=F), np.zeros(3, F))]
    def push(s, o=(0, 0, 0), ry=0, sc=1.):
        A, b = s.M[-1]; s.M.append((A @ (Rm(0, ry, 0) * sc), A @ np.array(o, F) + b))
    def pop(s): s.M.pop()
    def raw(s, P, N, C, k, T, uv=None):
        A, b = s.M[-1]; P = np.asarray(P, F); N = np.asarray(N, F); C = np.broadcast_to(np.asarray(C, F), P.shape); n2 = N @ A.T; n2 = n2 / np.maximum(np.linalg.norm(n2, axis=1, keepdims=True), 1e-9)
        sw = {WOODX: WOODZ, WOODZ: WOODX}; k2 = sw.get(k, k) if abs(A[0, 2]) > abs(A[0, 0]) else k
        s.P.append(P @ A.T + b); s.N.append(n2); s.C.append(C.copy()); s.K.append(np.full(len(P), k2, np.uint8)); s.T.append(np.asarray(T, np.int64) + s.n); s.n += len(P)
        if uv is not None: s.UV.append(np.asarray(uv, F))
    def done(s): return np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.C), np.concatenate(s.K), np.concatenate(s.T), (np.concatenate(s.UV) if s.UV else None)
    # ---- 箱：角を落とし、落とした角を明るくする（絵の「縁の光」）
    def box(s, c, sz, col, k=PLAIN, R=None, ch=.03, edge=1.22, seg=0, top=None, bot=None):
        c, h = np.array(c, F), np.array(sz, F) / 2; R = np.eye(3, dtype=F) if R is None else R; col = hx(col) if isinstance(col, (int, np.integer)) else np.asarray(col, F); ch = min(ch, h.min() * .8); P, N, C, T = [], [], [], []
        def face(ax, sg):
            a, b = (ax + 1) % 3, (ax + 2) % 3; na = max(1, int(np.ceil(2 * h[a] / seg))) if seg else 1; nb = max(1, int(np.ceil(2 * h[b] / seg))) if seg else 1; o = len(P); ha, hb = h[a] - ch, h[b] - ch
            for i in range(na + 1):
                for j in range(nb + 1): q = np.zeros(3); q[ax] = sg * h[ax]; q[a] = -ha + 2 * ha * i / na; q[b] = -hb + 2 * hb * j / nb; n = np.zeros(3); n[ax] = sg; P.append(q); N.append(n); C.append(col if not (ax == 1 and sg > 0 and top is not None) else top)
            for i in range(na):
                for j in range(nb): p = o + i * (nb + 1) + j; q = [p, p + nb + 1, p + nb + 2, p, p + nb + 2, p + 1]; T.extend(q if sg > 0 else q[::-1])
        for ax in range(3):
            for sg in (1, -1): face(ax, sg)
        if ch > 0:
            e = np.clip(col * edge, 0, 1)
            for ax in range(3):   # 12本の辺
                a, b = (ax + 1) % 3, (ax + 2) % 3
                for sa in (1, -1):
                    for sb in (1, -1):
                        o = len(P); n = np.zeros(3); n[a], n[b] = sa * .707, sb * .707
                        for t in (-1, 1):
                            for w in (0, 1): q = np.zeros(3); q[ax] = t * (h[ax] - ch); q[a] = sa * (h[a] - (0 if w == 0 else ch)); q[b] = sb * (h[b] - (ch if w == 0 else 0)); P.append(q); N.append(n); C.append(e)
                        q = [o, o + 1, o + 3, o, o + 3, o + 2]; T.extend(q if sa * sb > 0 else q[::-1])
        P, N, C, T = np.array(P, F), np.array(N, F), np.array(C, F), np.array(T).reshape(-1, 3)
        # 向きをそろえる
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); f = (fn * N[T[:, 0]]).sum(1) < 0; T[f] = T[f][:, ::-1]
        s.raw(P @ R.T + c, N @ R.T, C, k, T)
    def beam(s, a, b, w, h, col, k=WOODX, **o):   # a→b の角材
        a, b = np.array(a, F), np.array(b, F); d = b - a; L = np.linalg.norm(d); x = d / L; up = np.array([0, 1, 0], F) if abs(x[1]) < .95 else np.array([0, 0, 1], F); z = np.cross(x, up); z /= np.linalg.norm(z); y = np.cross(z, x)
        if k == WOODX: k = WOODY if abs(x[1]) > .8 else WOODX if abs(x[0]) >= abs(x[2]) else WOODZ
        s.box((a + b) / 2, (L, h, w), col, k, np.stack([x, y, z], 1), **o)
    def tube(s, pts, rad, col, k=WOODY, rs=8, sub=3, bump=0.):
        pts = np.array(pts, F); n = len(pts); t = np.linspace(0, n - 1, (n - 1) * sub + 1); i = np.clip(t.astype(int), 0, n - 2); f = (t - i)[:, None]; g = lambda j: pts[np.clip(j, 0, n - 1)]
        c = .5 * (2 * g(i) + (g(i + 1) - g(i - 1)) * f + (2 * g(i - 1) - 5 * g(i) + 4 * g(i + 1) - g(i + 2)) * f ** 2 + (3 * g(i) - g(i - 1) - 3 * g(i + 1) + g(i + 2)) * f ** 3); r = np.interp(t, np.arange(n), rad)
        d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); u = np.cross(d, [.13, .2, 1.]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(d, u); a = np.linspace(0, 2 * np.pi, rs, endpoint=False)
        N = (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]); rr = r[:, None] * (1 + bump * np.sin(a * 3 + np.arange(len(c))[:, None] * .7)); P = c[:, None] + N * rr[..., None]; m = len(c); T = []
        for i in range(m - 1):
            for j in range(rs): p, q = i * rs + j, i * rs + (j + 1) % rs; T += [[p, q, p + rs], [q, q + rs, p + rs]]
        T = np.array(T); P, N = P.reshape(-1, 3), N.reshape(-1, 3); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        if ((fn * N[T[:, 0]]).sum(1) < 0).mean() > .5: T = T[:, ::-1]
        s.raw(P, N, hx(col) if isinstance(col, int) else col, k, T)
    def grid(s, P, C, k, flip=False, two=False):   # (nu,nv,3) の面
        nu, nv = P.shape[:2]; du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9); i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); T = np.concatenate([np.stack([a, a + nv, a + 1], 1), np.stack([a + 1, a + nv, a + nv + 1], 1)])
        if flip: N, T = -N, T[:, ::-1]
        C = np.broadcast_to(C, P.shape); s.raw(P.reshape(-1, 3), N.reshape(-1, 3), C.reshape(-1, 3), k, T)
        if two: s.raw(P.reshape(-1, 3) - N.reshape(-1, 3) * .01, -N.reshape(-1, 3), C.reshape(-1, 3), k, T[:, ::-1])
    def poly(s, pts, y, col, k):   # 水平の多角形（上向き）
        import mapbox_earcut as ec
        p = np.array(pts, np.float64); t = ec.triangulate_float64(p, np.array([len(p)], np.uint32)).reshape(-1, 3).astype(np.int64); P = np.stack([p[:, 0], np.full(len(p), y), p[:, 1]], 1); fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); t[fn[:, 1] < 0] = t[fn[:, 1] < 0][:, ::-1]; s.raw(P, np.tile([0, 1, 0], (len(P), 1)), col, k, t)

    # ---- 反った瓦屋根。w×d＝軒の大きさ、h＝高さ、top＝(w,d) 棟側の大きさ（寄棟・層の屋根）
    def roof(s, c, w, d, h, top=(0, 0), col=0x43528c, sori=.35, lift=.6, th=.28, ridge=True, under=0x5a4048, n=10, eave=0x2c3566, rcol=0x2f3b72, tips=0xd8a850):
        x, y, z = c; tw, td = top; nv = 6; lc = hx(col)
        for ax, sg in ((0, 1), (0, -1), (1, 1), (1, -1)):
            L, D, l, dd = (w, d, tw, td) if ax == 1 else (d, w, td, tw); m = max(6, int(L / 1.4)); m = min(m, 22); u = np.linspace(-1, 1, m + 1)[:, None]; v = np.linspace(0, 1, nv + 1)[None]
            along = u * (l / 2 + (L / 2 - l / 2) * v); out = sg * (dd / 2 + (D / 2 - dd / 2) * v); yy = h * (1 - v) - sori * h * np.sin(np.pi * v) * .5 + lift * v ** 2 * np.abs(u) ** 5; along, out, yy = np.broadcast_arrays(along, out, yy)
            P = np.stack([out, yy, along] if ax == 0 else [along, yy, out], -1).astype(F) + np.array([x, y, z], F); g = .86 + .22 * (1 - v) * np.ones_like(u); C = lc * g[..., None]; C[:, -1] = lc * 1.25
            fl = (sg > 0) if ax == 0 else (sg < 0); s.grid(P, C, TILE, flip=not fl); Q = P.copy(); Q[..., 1] -= th; s.grid(Q, hx(under), WOODX if ax else WOODZ, flip=fl)
            e = np.stack([P[:, -1], Q[:, -1]], 1); s.grid(e, hx(eave), PLAIN, flip=not fl); 
            # 軒先の丸瓦の明るい列
        if ridge:
            for sx in (1, -1):
                for sz in (1, -1):   # 隅棟
                    v = np.linspace(0, 1, 6); px = x + sx * (tw / 2 + (w / 2 - tw / 2) * v); pz = z + sz * (td / 2 + (d / 2 - td / 2) * v); py = y + h * (1 - v) - sori * h * np.sin(np.pi * v) * .5 + lift * v ** 2 + .10; s.tube(np.stack([px, py, pz], 1), np.interp(v, [0, 1], [.16, .22]) * min(1.4, .6 + h * .12), rcol, PLAIN, 6, 1); s.box((px[-1], py[-1] + .12, pz[-1]), (.34, .42, .34), rcol, PLAIN, ch=.08)
    def gable(s, c, w, d, h, ax='x', col=0x43528c, wall=0xe6dcec, sori=.3, lift=.5, th=.26, rcol=0x2f3b72, gold=True, over=.6):
        """切妻屋根（ax＝棟の向き）。妻に白壁と破風板"""
        x, y, z = c; m = min(20, max(5, int(w / 1.3))); nv = 6; lc = hx(col)
        def W_(a, yy, o): return np.stack([a, yy, o] if ax == 'x' else [o, yy, a], -1).astype(F) + np.array([x, y, z], F)
        prof = lambda v, u=0: h * (1 - v) - sori * h * np.sin(np.pi * v) * .5 + lift * v ** 2 * np.abs(u) ** 5
        for sg in (1, -1):
            u = np.linspace(-1, 1, m + 1)[:, None]; v = np.linspace(0, 1, nv + 1)[None]; a, yy, o = np.broadcast_arrays(u * w / 2, prof(v, u), sg * v * d / 2); P = W_(a, yy, o); C = lc * (.86 + .22 * (1 - v) * np.ones_like(u))[..., None]; C[:, -1] = lc * 1.25; fl = (sg < 0) if ax == 'x' else (sg > 0); s.grid(P, C, TILE, flip=not fl); Q = P.copy(); Q[..., 1] -= th; s.grid(Q, hx(0x5a4048), WOODX, flip=fl); s.grid(np.stack([P[:, -1], Q[:, -1]], 1), hx(0x2c3566), PLAIN, flip=not fl)
            for e in (1, -1):   # 破風板
                v = np.linspace(0, 1, 7); a = np.full(7, e * w / 2); top = W_(a, prof(v, 1) + .05, sg * v * d / 2); bt = top.copy(); bt[:, 1] -= .42 + .12 * h * .2; s.grid(np.stack([top, bt], 1), hx(0x4a3a56), PLAIN, two=True)
        s.tube([W_(np.array(-w / 2 - .05), np.array(h + .30), np.array(0.)), W_(np.array(0.), np.array(h + .16), np.array(0.)), W_(np.array(w / 2 + .05), np.array(h + .30), np.array(0.))], [.26, .22, .26], rcol, PLAIN, 7, 3)
        for e in (1, -1):
            q = W_(np.array([e * (w / 2 - over), e * (w / 2 - over), e * (w / 2 - over)]), np.array([h - .15, 0, 0]), np.array([0, d / 2 * .80, -d / 2 * .80])); n = np.zeros((3, 3)); n[:, 0 if ax == 'x' else 2] = e; t = np.array([[0, 1, 2]]); fn = np.cross(q[1] - q[0], q[2] - q[0]); t = t if fn @ n[0] > 0 else t[:, ::-1]; s.raw(q, n, hx(wall), PLAIN, t)
            if gold: p = W_(np.array(e * (w / 2 + .04)), np.array(h - .35), np.array(0.)); s.box(p, (.14, .5, .5) if ax == 'x' else (.5, .5, .14), 0xe0b050, PLAIN, ch=.06)

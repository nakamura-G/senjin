"""雲城の城内（3階）。作者の設計図 castle_geometry.json を唯一の寸法の元にして見た目を作り、灯りと陰りを焼き込む。
python3 jonai.py → art/kumo-jonai.bin   当たり・敵の道は ../../jonai.js が同じ数字から作る（json をそのまま中に入れる）。
大きさ：設計図の人の背 1.10m に対し、ゲームの背は 1.70m なので全体を SC=1.55 倍。"""
import json, sys, ctypes, subprocess, tempfile, os, gzip, struct, numpy as np
import stage as S
from geo import *
GEO = json.load(open('castle_geometry.json')); SC, Y0 = 1.55, 40.; FS, SL, WT, PH, OH = GEO['floor_spacing'], GEO['slab_thickness'], GEO['wall_thickness'], GEO['partition_height'], GEO['outer_wall_height']
FP = GEO['footprint']; CX, CZ = (FP['x0'] + FP['x1']) / 2, (FP['z0'] + FP['z1']) / 2; R = np.random.default_rng(3); PI = np.pi
G = S.G = Bag(); PAD = Bag()
W = lambda x, y, z: ((x - CX) * SC, Y0 + y * SC, (z - CZ) * SC)
def bx(x0, x1, y0, y1, z0, z1, col, k=PLAIN, ch=.03, seg=0, **o):   # 設計図の座標で箱
    G.box(W((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) * SC, (y1 - y0) * SC, (z1 - z0) * SC), col, k, ch=ch, seg=seg, **o)
def quad(x0, x1, z0, z1, y, col, k, up=True):
    P = np.array([W(x0, y, z0), W(x0, y, z1), W(x1, y, z1), W(x1, y, z0)], F); T = np.array([(0, 1, 2), (0, 2, 3)]); G.raw(P, np.tile([0, 1. if up else -1., 0], (4, 1)), col if not isinstance(col, int) else hx(col), k, T if up else T[:, ::-1])
WOOD, DARK, PLAS = 0x8d5f49, 0x5b3c3a, 0xe9dfdc
def sub(rs, h):   # 長方形の集まりから穴を引く
    o = []
    for (a, b, c, d) in rs:
        e = (max(a, h[0]), min(b, h[1]), max(c, h[2]), min(d, h[3]))
        if e[0] >= e[1] or e[2] >= e[3]: o.append((a, b, c, d)); continue
        for q in ((a, e[0], c, d), (e[1], b, c, d), (e[0], e[1], c, e[2]), (e[0], e[1], e[3], d)):
            if q[1] - q[0] > 1e-6 and q[3] - q[2] > 1e-6: o.append(q)
    return o
# 畳の部屋（ほかは板の間）
TATAMI = {1: [(8, 22, 6, 18), (20, 30, 0, 6)], 2: [(10, 20, 0, 6), (8, 22, 6, 18), (22, 30, 20, 24)], 3: [(8, 20, 6, 20), (8, 18, 20, 24), (10, 20, 0, 6)]}
def floor(f):
    y = f['y']; H = [(h['x0'], h['x1'], h['z0'], h['z1']) for h in f['holes']]; full = [(FP['x0'], FP['x1'], FP['z0'], FP['z1'])]
    for h in H: full = sub(full, h)
    for (a, b, c, d) in full: quad(a, b, c, d, y - .012, 0x3a2a30, PLAIN)
    inh = lambda x, z: any(h[0] < x < h[1] and h[2] < z < h[3] for h in H); tat = TATAMI[f['floor']]; int_ = lambda x, z: any(t[0] < x < t[1] and t[2] < z < t[3] for t in tat)
    # 畳：1×0.5 を互い違いに。へりは紺紫
    for t in tat:
        for i in range(int(t[1] - t[0])):
            for j in range(int((t[3] - t[2]) * 2)):
                x, z = t[0] + i, t[2] + j * .5
                if inh(x + .5, z + .25): continue
                c = hx([0xb9b56e, 0xb1ad66, 0xc0bb78][R.integers(3)]) * (.95 + .08 * R.random()); quad(x + .006, x + .994, z + .035, z + .465, y, c, CLOTH); [quad(x + .006, x + .994, z + q, z + q + .032, y + .001, 0x40386c, PLAIN) for q in (.003, .465)]
    # 板の間：幅 0.25
    w = .25
    for j in range(int((FP['z1'] - FP['z0']) / w)):
        z = FP['z0'] + j * w; x = FP['x0'] - R.random() * 1.5
        while x < FP['x1']:
            L = 1.2 + R.random() * 1.0; a, b = max(x, FP['x0']), min(x + L, FP['x1']); x += L; seg = [(a, b, z, z + w)]
            for h in H + tat: seg = [q for s in seg for q in sub([s], (h[0], h[1], h[2], h[3]))]
            c = hx([0xa87456, 0x9b694e, 0xb27d5d, 0x91624a][R.integers(4)]) * (.92 + .14 * R.random())
            for (p, q, r, s) in seg: quad(p + .008, q - .008, r + .010, s - .010, y, c, WOODX)
    # 下の階の天井：板と竿縁（床版の厚さの中）
    if y > 0: ceiling(y - SL, full)
    for h in f['holes']: edge(h, y)
def ceiling(yb, full):
    for (a, b, c, d) in full:
        n, m = max(1, int(np.ceil((b - a) / 1.0))), max(1, int(np.ceil((d - c) / 1.0)))
        for i in range(n):
            for j in range(m): quad(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, c + (d - c) * j / m, c + (d - c) * (j + 1) / m, yb, hx(0x7d5a4c) * (.9 + .16 * R.random()), WOODX, False)
        for x in np.arange(np.ceil(a), b + .01, 1.0): bx(max(a, x - .035), min(b, x + .035), yb - .06, yb, c, d, DARK, WOODZ, ch=.0, seg=3) if d - c > .3 else None
        for z in np.arange(np.ceil(c / 2) * 2, d + .01, 2.0): bx(a, b, yb - .12, yb, max(c, z - .07), min(d, z + .07), DARK, WOODX, ch=0, seg=3) if b - a > .3 else None
def edge(h, y):   # 穴の縁の桁と手すり（高さ0.95、向こうが透ける）。階段は着く側（+z）を開ける
    x0, x1, z0, z1 = h['x0'], h['x1'], h['z0'], h['z1']; e = .10
    for q in ((x0 - e, x0 + .0, z0 - e, z1 + e), (x1, x1 + e, z0 - e, z1 + e)): bx(q[0], q[1], y - SL - .10, y + .012, q[2], q[3], DARK, WOODZ, ch=.03, seg=2)
    for q in ((x0, x1, z0 - e, z0), (x0, x1, z1, z1 + e)): bx(q[0], q[1], y - SL - .10, y + .012, q[2], q[3], DARK, WOODX, ch=.03, seg=2)
    S_ = [((x0, z0), (x0, z1)), ((x1, z0), (x1, z1)), ((x0, z0), (x1, z0))] + ([] if h['type'] == 'stair' else [((x0, z1), (x1, z1))]); H = GEO['rules']['local_void_guardrail_height']
    for a, b in S_:
        L = np.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(round(L / 1.0)))
        for i in range(n + 1): p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); m = i % 2 == 0; r = .055 if m else .032; bx(p[0] - r, p[0] + r, y, y + H - (0 if m else .06), p[1] - r, p[1] + r, 0x9c4a3c if m else WOOD, WOODY, ch=.02); (bx(p[0] - .06, p[0] + .06, y + H - .02, y + H + .05, p[1] - .06, p[1] + .06, 0xd8a850, PLAIN, ch=.03) if m else None)
        for yy, t in ((H - .06, .038), (H * .52, .026), (.14, .03)): bx(min(a[0], b[0]) - t, max(a[0], b[0]) + t, y + yy - t, y + yy + t, min(a[1], b[1]) - t, max(a[1], b[1]) + t, 0x9c4a3c, WOODX if a[1] == b[1] else WOODZ, ch=.02, seg=2)
def wallstyle(f, x0, z0, x1, z1):   # 部屋に向く面の仕上げ
    if f == 3 and (z0 == z1 == 20 and x1 <= 18 or x0 == x1 == 18): return 'gold'
    if f == 3 and (8 <= x0 and x1 <= 20 and z0 == z1 == 6 or x0 == x1 == 8 and z0 >= 6): return 'fusuma'
    if f == 1 and (z0 == z1 == 6 and 7 <= x0 and x1 <= 22 or z0 == z1 == 18): return 'fusuma'
    return 'plain'
def wall(f, y, w, h=PH, col=None):
    x0, z0, x1, z1 = min(w[0], w[2]), min(w[1], w[3]), max(w[0], w[2]), max(w[1], w[3]); hz = z0 == z1; L = (x1 - x0) if hz else (z1 - z0); t = WT / 2; st = wallstyle(f, x0, z0, x1, z1)
    def b(u0, u1, v0, v1, r, c, k=PLAIN, **o):   # u=壁に沿って、v=高さ、r=半分の厚さ
        if hz: bx(x0 + u0, x0 + u1, y + v0, y + v1, z0 - r, z0 + r, c, k, **o)
        else: bx(x0 - r, x0 + r, y + v0, y + v1, z0 + u0, z0 + u1, c, {WOODX: WOODZ}.get(k, k), **o)
    n = max(1, int(round(L / 1.0))); p = .05
    if st == 'plain': b(p, L - p, .85, h - .1, t * .72, PLAS, ch=0, seg=.9); b(p, L - p, .0, .85, t * .80, 0x7a5244, WOODY, ch=0, seg=.9); b(0, L, .82, .92, t * .98, DARK, WOODX, ch=.02, seg=2); b(0, L, 2.02, 2.12, t * .98, DARK, WOODX, ch=.02, seg=2)
    else:
        c = 0xe3b75c if st == 'gold' else 0xd9cfe6; b(p, L - p, .06, 2.0, t * .72, c, CLOTH, ch=0, seg=.8); b(p, L - p, 2.1, h - .1, t * .72, PLAS, ch=0, seg=.9); b(0, L, 0, .07, t * .98, DARK, WOODX, ch=.01, seg=2); b(0, L, 1.98, 2.12, t * .98, DARK, WOODX, ch=.02, seg=2)
        for i in range(n):   # 襖絵：遠山と霞の帯、引手
            u = i * L / n; q = L / n
            for s in (1, -1):
                U = np.linspace(u + .05, u + q - .05, 7); hh = .42 + .22 * np.sin(U * 2.1 + 1) + .12 * np.sin(U * 5.3); P = np.concatenate([np.stack([U, np.full(7, .07)], 1), np.stack([U, .07 + hh], 1)]); r = t * .72 + .004; ax = lambda a, v: W(x0 + a, y + v, z0 + s * r) if hz else W(x0 + s * r, y + v, z0 + a); P3 = np.array([ax(*k) for k in P], F); T = []
                for k in range(6): T += [(k, k + 1, k + 7), (k + 1, k + 8, k + 7)]
                T = np.array(T); nn = np.array([0, 0, s] if hz else [s, 0, 0], F); fn = np.cross(P3[T[:, 1]] - P3[T[:, 0]], P3[T[:, 2]] - P3[T[:, 0]]) @ nn; T[fn < 0] = T[fn < 0][:, ::-1]; cc = hx(0x6d5a9c if st == 'fusuma' else 0x4f6a58); C = np.concatenate([np.tile(hx(c), (7, 1)), np.tile(cc, (7, 1))]); G.raw(P3, np.tile(nn, (14, 1)), C, CLOTH, T)
            b(u - .018 if i else 0, u + .018, .06, 2.0, t * .9, DARK, WOODY, ch=.01)
    for u in np.linspace(0, L, max(2, int(round(L / 2)) + 1)): b(max(0, u - .06) if u > 0 else 0, min(L, u + .06) if u < L else L, 0, h, t * 1.06, DARK, WOODY, ch=.025, seg=1.6) if True else None
    for u in (0, L): b(u if u == 0 else L - .11, .11 if u == 0 else L, 0, h, t * 1.08, 0x6a4540, WOODY, ch=.03, seg=1.6)
    b(0, L, h - .12, h, t * 1.08, DARK, WOODX, ch=.03, seg=2)
WIN = []
def outer(f, y):   # 外壁：柱・腰板・白壁・障子の格子窓（外の昼の光がにじむ）
    X0, X1, Z0, Z1 = FP['x0'], FP['x1'], FP['z0'], FP['z1']; t = WT; e = GEO['outer_entry']
    for side in 'nswe':
        hz = side in 'ns'; L = X1 - X0 if hz else Z1 - Z0; sg = {'n': 1, 's': -1, 'w': 1, 'e': -1}[side]; o = {'n': Z0, 's': Z1, 'w': X0, 'e': X1}[side]   # 内側の面が o
        def b(u0, u1, v0, v1, d0, d1, c, k=PLAIN, **q):   # d：内側へ正
            a, z = sorted((o + sg * d0, o + sg * d1)); bx(*((u0, u1, y + v0, y + v1, a, z) if hz else (a, z, y + v0, y + v1, u0, u1)), c, {WOODX: WOODX if hz else WOODZ}.get(k, k), **q)
        b(0, L, 0, .85, -t, -.0, 0x7a5244, WOODY, ch=0, seg=.9); b(0, L, .85, OH, -t, -.02, PLAS, ch=0, seg=.9); b(0, L, .82, .92, -.05, .02, DARK, WOODX, ch=.02, seg=2); b(0, L, OH - .14, OH, -.05, .03, DARK, WOODX, ch=.02, seg=2); b(0, L, 2.62, 2.72, -.05, .02, DARK, WOODX, ch=.02, seg=2)
        for i in range(int(L / 2) + 1): b(max(0, i * 2 - .08), min(L, i * 2 + .08), 0, OH, -.05, .035, DARK, WOODY, ch=.03, seg=1.6)
        for i in range(int(L / 2)):
            u = i * 2 + 1
            if side == 's' and f == 1 and e['x0'] - 1 < u < e['x1'] + 1: continue
            if (i + f) % 2: continue
            b(u - .62, u + .62, 1.42, 2.40, -.04, -.005, 0xdfe9ff, GLOW, ch=0); [b(u - .68, u + .68, v - .04, v + .04, -.04, .025, DARK, WOODX, ch=.01) for v in (1.40, 2.42)]; [b(u + a - .018, u + a + .018, 1.42, 2.40, -.04, .012, DARK, WOODY, ch=0) for a in np.linspace(-.62, .62, 8)]; b(u - .62, u + .62, 1.88, 1.92, -.04, .012, DARK, WOODX, ch=0)
            c = o + sg * .25; WIN.append((*(W(u, y + 1.9, c) if hz else W(c, y + 1.9, u)), 9.5))
    if f == 1:   # 入口：閉じた大戸
        a, b_ = e['x0'], e['x1']; m = (a + b_) / 2
        for s in (0, 1): bx(a + s, a + s + 1, y, y + 2.5, Z1 - .05, Z1 - .005, 0x7a5040, WOODY, ch=.02, seg=1)
        for v in (.3, 1.2, 2.1): bx(a, b_, y + v, y + v + .12, Z1 - .07, Z1 - .02, 0x4a4258, PLAIN, ch=.01)
        for q in (a - .1, b_ - .02): bx(q, q + .12, y, y + 2.7, Z1 - .09, Z1, DARK, WOODY, ch=.03)
        bx(a - .2, b_ + .2, y + 2.5, y + 2.72, Z1 - .09, Z1, DARK, WOODX, ch=.03); [bx(m + s * .12 - .03, m + s * .12 + .03, y + 1.0, y + 1.12, Z1 - .09, Z1 - .04, 0xd8a850, PLAIN, ch=.02) for s in (1, -1)]
def prop(p, y, i):   # 設計図の箱・屏風（占める大きさは同じ）
    x, z, w, d, h = p['x'], p['z'], p['w'], p['d'], p['h']; X0, X1, Z0, Z1 = x - w / 2, x + w / 2, z - d / 2, z + d / 2
    if p['kind'] == 'screen':   # 屏風：薄い幅の中で折れる6枚。金地に紫の山
        al_z = d > w; L = max(w, d); T_ = min(w, d) / 2 - .02; n = 6; c0 = Z0 if al_z else X0
        for k in range(n):
            a, b = c0 + L * k / n, c0 + L * (k + 1) / n; o0, o1 = (T_, -T_) if k % 2 else (-T_, T_); A, B = ((x + o0, a), (x + o1, b)) if al_z else ((a, z + o0), (b, z + o1)); pa, pb = np.array(W(A[0], y, A[1])), np.array(W(B[0], y, B[1])); dv = pb - pa; Lw = np.linalg.norm(dv); ex = dv / Lw; Rr = np.stack([ex, [0, 1, 0], np.cross(ex, [0, 1, 0])], 1).astype(F); cc = (pa + pb) / 2
            G.box(cc + [0, h * SC / 2, 0], (Lw * .99, h * SC - .02, .035), 0xe6bd62, CLOTH, Rr, ch=0, seg=.7); G.box(cc + [0, h * SC * .20, 0], (Lw * .9, h * SC * (.24 + .10 * np.sin(k * 1.7 + 1)), .042), 0x6a5a9c, CLOTH, Rr, ch=0)
            for q in (0, 1): G.box((pa, pb)[q] + [0, h * SC / 2, 0], (.045, h * SC, .05), 0x3a2838, WOODY, Rr, ch=.01)
            for v in (.03, h - .03): G.box(cc + [0, v * SC, 0], (Lw, .06, .05), 0x3a2838, WOODX, Rr, ch=.01)
        return
    kind = 'tansu' if h > 1.5 and w >= 1.4 and i % 3 == 0 else 'naga' if h < 1.3 and i % 2 else 'crate'; wood = lambda: S.wood()
    if kind == 'crate':
        n = 2 if h > 1.45 else 1   # 高い物は2段重ね
        for k in range(n):
            a, b = y + h * k / n, y + h * (k + 1) / n; r = .06; bx(X0 + r * .6, X1 - r * .6, a + .02, b - .02, Z0 + r * .6, Z1 - r * .6, wood() * .82, WOODX, ch=0, seg=.8)
            for sx in (X0, X1 - .11):
                for sz in (Z0, Z1 - .11): bx(sx, sx + .11, a, b, sz, sz + .11, wood(), WOODY, ch=.025)
            for v in (a, b - .11):
                for q in (Z0, Z1 - .11): bx(X0 + .11, X1 - .11, v, v + .11, q, q + .11, wood(), WOODX, ch=.025)
                for q in (X0, X1 - .11): bx(q, q + .11, v, v + .11, Z0 + .11, Z1 - .11, wood(), WOODZ, ch=.025)
            for q in (Z0 + .02, Z1 - .02): G.beam(W(X0 + .1, a + .12, q), W(X1 - .1, b - .12, q), .05, .16, wood(), ch=.02)
    elif kind == 'tansu':   # 箪笥：引き出しと金具
        bx(X0, X1, y, y + h, Z0, Z1, 0x6e3f34, WOODX, ch=.03, seg=.8); m = 4
        for s in (1, -1):
            for k in range(m):
                v = y + .08 + (h - .14) * k / m; q = (Z1 if s > 0 else Z0); o = sorted((q, q - s * .012)); bx(X0 + .06, X1 - .06, v, v + (h - .14) / m - .05, o[0] + (.002 if s > 0 else -.002), o[1] + (.002 if s > 0 else -.002), 0x8f5644, WOODX, ch=.01)
                for u in (.3, .7): bx(X0 + w * u - .07, X0 + w * u + .07, v + .12, v + .17, *sorted((q + s * .001, q - s * .02)), 0xd8a850, PLAIN, ch=.01)
        for sx in (X0, X1 - .05):
            for sz in (Z0, Z1 - .05): bx(sx, sx + .05, y + h - .16, y + h, sz, sz + .05, 0x4a4258, PLAIN, ch=.01)
    else:   # 長持
        bx(X0 + .04, X1 - .04, y + .08, y + h - .16, Z0 + .04, Z1 - .04, 0x59386a, WOODX, ch=.03, seg=.8); bx(X0, X1, y + h - .20, y + h, Z0, Z1, 0x6c4580, WOODX, ch=.05, seg=.8)
        for u in (.22, .78): bx(X0 + w * u - .05, X0 + w * u + .05, y, y + h + .0, Z0 + .01, Z1 - .01, 0xd8a850, PLAIN, ch=.015)
        for sx in (X0 + .04, X1 - .16): bx(sx, sx + .12, y, y + .1, Z0 + .05, Z1 - .05, DARK, WOODZ, ch=.02)
def stair(s):
    y0 = (s['from_floor'] - 1) * FS; n = s['steps']; r = s['rise'] / n; t = (s['z1'] - s['z0']) / n
    for i in range(n):
        a = s['z0'] + t * i; h = y0 + r * (i + 1); m = 3
        for k in range(m): p = s['x0'] + (s['x1'] - s['x0']) * k / m; bx(p + .005, p + (s['x1'] - s['x0']) / m - .005, h - .055, h, a - .02, a + t, S.wood(), WOODX, ch=.02, seg=.8)
        bx(s['x0'] + .03, s['x1'] - .03, y0, h - .055, a, a + t, 0x6b4840, WOODX, ch=0)
        for x, d in ((s['x0'], 0), (s['x1'] - .03, 0)): bx(x, x + .03, y0 + .02, h - .055, a + .01, a + t - .01, S.wood(.95) if 0 else (0xa9785e, 0x9d6d56, 0xb18266)[i % 3], WOODY, ch=0, seg=.8)   # 脇の羽目板
    m = 8
    for k in range(m): p = s['x0'] + (s['x1'] - s['x0']) * k / m; bx(p + .01, p + (s['x1'] - s['x0']) / m - .01, y0 + .02, y0 + s['rise'] - SL - .12, s['z1'] - .02, s['z1'] + .012, (0xa9785e, 0x9d6d56, 0xb18266)[k % 3], WOODY, ch=0, seg=.6)   # 裏の羽目板
    for v in (.9, 2.4): bx(s['x0'], s['x1'], y0 + v, y0 + v + .1, s['z1'] - .02, s['z1'] + .03, DARK, WOODX, ch=.01, seg=1)
    for x in (s['x0'], s['x1'] - .1): G.beam(W(x + .05, y0 + .02, s['z0'] - .05), W(x + .05, y0 + s['rise'] - .1, s['z1'] - .05), .16, .42, DARK, ch=.04)
# 掛け行灯：[階, x, z, 壁から出る向き]。床の広さを取らない
LAMPS = [[1, 11.5, 6, 0, 1], [1, 18.5, 6, 0, 1], [1, 8, 12, 1, 0], [1, 22, 13.4, -1, 0], [1, 10.6, 18, 0, -1], [1, 16.8, 18, 0, -1], [1, 9.2, 18, 0, 1], [1, 21, 18, 0, 1], [1, 3.2, 6, 0, -1], [1, 4, 6, 0, 1], [1, 17.2, 6, 0, -1], [1, 26.6, 6, 0, -1], [1, 23.6, 14, 0, -1], [1, 28.6, 14, 0, 1],
         [2, 11, 6, 0, 1], [2, 19, 6, 0, 1], [2, 8, 12.6, 1, 0], [2, 22, 13, -1, 0], [2, 11, 18, 0, -1], [2, 17, 18, 0, -1], [2, 9.4, 18, 0, 1], [2, 21, 18, 0, 1], [2, 3.4, 6, 0, -1], [2, 4, 6, 0, 1], [2, 16.4, 6, 0, -1], [2, 22, 8, 1, 0], [2, 28.6, 20, 0, -1], [2, 23.4, 20, 0, 1],
         [3, 11, 6, 0, 1], [3, 17.6, 6, 0, 1], [3, 8, 13, 1, 0], [3, 8, 18.6, 1, 0], [3, 10.6, 20, 0, -1], [3, 16.4, 20, 0, -1], [3, 10, 20, 0, 1], [3, 16, 20, 0, 1], [3, 8, 12.4, -1, 0], [3, 3.4, 6, 0, -1], [3, 16.8, 6, 0, -1], [3, 25, 14, 0, -1], [3, 29, 14, 0, 1], [3, 25, 20, 0, 1],
         [1, 5.91, 19.4, 1, 0], [1, 3, 21.95, 0, 1], [2, 26, 9.95, 0, 1], [2, 24.09, 7.4, -1, 0]]
def lamp(i, L):
    f, x, z, nx, nz = L; y = (f - 1) * FS + 1.28; d = WT / 2; c = (x + nx * (d + .11), z + nz * (d + .11)); a = .095
    bx(c[0] - a, c[0] + a, y - .16, y + .16, c[1] - a, c[1] + a, 0xffc878, GLOW, ch=0); LG_.append((i, G.n))
    for v in (-.19, .16): bx(c[0] - a - .02, c[0] + a + .02, y + v, y + v + .035, c[1] - a - .02, c[1] + a + .02, 0x3a2838, PLAIN, ch=.01)
    for sx in (1, -1):
        for sz in (1, -1): bx(c[0] + sx * a - .014, c[0] + sx * a + .014, y - .17, y + .17, c[1] + sz * a - .014, c[1] + sz * a + .014, 0x3a2838, PLAIN, ch=0)
    bx(min(x + nx * d, c[0]) - .02, max(x + nx * d, c[0]) + .02, y + .19, y + .22, min(z + nz * d, c[1]) - .02, max(z + nz * d, c[1]) + .02, 0x3a2838, PLAIN, ch=0); return W(c[0] + nx * .16, y + .02, c[1] + nz * .16)
LG_ = []
def scene():
    parts = {}
    for f in GEO['floors']:
        a = G.n; y = f['y']; floor(f); outer(f['floor'], y); [wall(f['floor'], y, w) for w in f['walls']]; [prop(p, y, i) for i, p in enumerate(f['props'])]; parts[f['floor']] = (a, G.n)
    ceiling(GEO['roof']['y'], [(FP['x0'], FP['x1'], FP['z0'], FP['z1'])]); [stair(s) for s in GEO['stairs']]
    # 奥の間の飾り：壁に掛けた紫の幕（紋入り）と掛け軸。どれも壁に付く薄い物
    for x in (10.5, 15.5): S.banner(*W(x, 8 + 2.95, 23.94), 1.5 * SC, 2.0 * SC, PI, True)
    for x, f in ((13, 1), (17, 1)): S.banner(*W(x, (f - 1) * 4 + 3.1, 6.13), 1.1 * SC, 1.5 * SC, 0, True) if False else None
    S.banner(*W(13.5, 8 + 3.0, .06), 1.2 * SC, 1.5 * SC, 0, True); S.banner(*W(23, 4 + 3.0, .06), 1.2 * SC, 1.5 * SC, 0, True)
    return [lamp(i, L) for i, L in enumerate(LAMPS)]
def hidden():   # 2階の隠し扉：壁と同じ見た目の引き戸を左右2枚
    global G; keep = G; out = []
    for h in GEO['hidden_doors']:
        x0, z0, x1, z1 = h['wall_gap']; m = (x0 + x1) / 2; y = (h['floor'] - 1) * FS
        for a, b in ((x0, m), (m, x1)):
            G = S.G = Bag(); t = WT * .30; bx(a, b, y + .85, y + PH - .1, z0 - t, z0 + t, PLAS, ch=0, seg=.5); bx(a, b, y, y + .85, z0 - t * 1.1, z0 + t * 1.1, 0x7a5244, WOODY, ch=0, seg=.5)
            for v0, v1 in ((.82, .92), (2.02, 2.12), (PH - .12, PH)): bx(a, b, y + v0, y + v1, z0 - t * 1.35, z0 + t * 1.35, DARK, WOODX, ch=.01, seg=1)
            out.append((G, W((a + b) / 2, y, z0)))
    G = S.G = keep; return out
def bake(P, N, T, K, lamps):
    so = os.path.join(tempfile.gettempdir(), 'kumo-ray.so'); subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', 'ray.c', '-o', so, '-lm', '-lpthread']); lib = ctypes.CDLL(so); p = lambda q: q.ctypes.data_as(ctypes.c_void_p); solid = T[K[T[:, 0]] != GLOW]
    tri = np.ascontiguousarray(P[solid].reshape(-1, 9).astype(F)); lib.build(p(tri), len(tri)); L = np.array([(*l, 8.6) for l in lamps] + WIN, F)
    def light(P, N):
        P, N = np.ascontiguousarray(P, F), np.ascontiguousarray(N, F); n = len(P); ao, sv, o = np.zeros(n, F), np.zeros(n, F), np.zeros((n, len(L)), F); lib.bake(p(P), p(N), n, p(np.array([0, 1, 0], F)), 48, p(ao), p(sv)); lib.lamps(p(P), p(N), n, p(L), len(L), p(o))
        l, w = o[:, :len(lamps)], o[:, len(lamps):].sum(1); i = np.argsort(-l, 1)[:, :3]; v = np.take_along_axis(l, i, 1); lm = np.concatenate([np.clip(w * .85, 0, 1)[:, None], np.clip(v * 1.15, 0, 1)], 1); return ao, lm, i
    return light
def pack(path):
    lamps = scene(); P, N, C, K, T, _ = G.done(); S.log('verts', len(P), 'tris', len(T)); light = bake(P, N, T, K, lamps); ao, lm, li = light(P, N); S.log('baked')
    # 自分で光る物：灯り番号を持つ（消えると暗くなる）。窓はいつも明るい
    g = K == GLOW; lm[g] = (1, 0, 0, 0); 
    for i, end in LG_: s = slice(end - 24, end); lm[s] = (0, 1, 0, 0); li[s] = (i, 0, 0)
    blob = bytearray(); H = {}
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
    def one(P, N, C, K, T, ao, lm, li, o):
        p = np.zeros((len(P), 4), np.int16); p[:, :3] = np.round((P - o) * 1000 if np.abs(P - o).max() < 32 else 0); n = np.concatenate([np.round(np.clip(N, -1, 1) * 127), K[:, None]], 1).astype(np.int8); c = np.round(np.clip(np.concatenate([C, ao[:, None]], 1), 0, 1) * 255).astype(np.uint8); l = np.zeros((len(P), 4), np.uint8); l[:, :3] = li
        return dict(o=[round(float(x), 4) for x in o], p=put(p), n=put(n), c=put(c), lm=put(np.round(lm * 255).astype(np.uint8)), li=put(l), t=put(T.reshape(-1).astype(np.uint16)))
    c = P[T].mean(1); key = np.clip(((c[:, 1] - Y0 + .5) // (FS * SC)), 0, 2).astype(int) * 100 + (c[:, 0] > 0) * 10 + (c[:, 2] > 0); H['solid'] = []
    for k in np.unique(key):
        t = T[key == k]
        for part in np.array_split(t, max(1, int(np.ceil(len(np.unique(t)) / 60000)))): u, inv = np.unique(part, return_inverse=True); o = (P[u].min(0) + P[u].max(0)) / 2; H['solid'].append(dict(one(P[u], N[u], C[u], K[u], inv.reshape(-1, 3), ao[u], lm[u], li[u], o), fl=int(k // 100) + 1))
    H['hid'] = []
    for b, o in hidden(): p, n, cc, k, t, _ = b.done(); a, l, i = light(p, n); H['hid'].append(one(p, n, cc, k, t, a, l, i, np.array(o)))
    H['lamps'] = [[round(float(x), 3) for x in l] for l in lamps]; H['lampFl'] = [l[0] for l in LAMPS]; H['geo'] = {k: v for k, v in GEO.items() if k != 'verification'}; H['sc'] = SC; H['y0'] = Y0
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); d = gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9, mtime=0); open(path, 'wb').write(d); S.log(path, len(d), 'chunks', len(H['solid']))
if __name__ == '__main__': pack('../../art/kumo-jonai.bin')

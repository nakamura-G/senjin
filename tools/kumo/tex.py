"""絵の具の筆あと・葉・雲・空の絵を作る（全部ここで描く。外の素材は使わない）。→ out/*.webp"""
import numpy as np, cv2, os
os.makedirs('out', exist_ok=True); R = np.random.default_rng(7)
def tile_noise(n, f, seed, fy=None):
    """つなぎ目の無い雑音（周期 f）"""
    fy = fy or f; r = np.random.default_rng(seed); g = r.random((fy, f)).astype(np.float32); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap')
    x = np.linspace(0, f, n, endpoint=False); y = np.linspace(0, fy, n, endpoint=False); xi, yi = x.astype(int), y.astype(int); u, v = x - xi, y - yi; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a, b, c, d = g[np.ix_(yi, xi)], g[np.ix_(yi, xi + 1)], g[np.ix_(yi + 1, xi)], g[np.ix_(yi + 1, xi + 1)]; v = v[:, None]
    return ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v).astype(np.float32)
def strokes(n, cnt, L, W, ang, jit, seed):
    """重なる平筆のあと（周期つき）"""
    r = np.random.default_rng(seed); im = np.full((n, n), .5, np.float32)
    for i in range(cnt):
        x, y, a, l, w, v = r.random() * n, r.random() * n, ang + r.normal() * jit, L * (.5 + r.random()), W * (.5 + r.random()), np.clip(.5 + r.normal() * .22, 0, 1)
        box = cv2.boxPoints(((0, 0), (l, w), np.degrees(a)))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                q = box + (x + ox, y + oy)
                if q[:, 0].max() < 0 or q[:, 1].max() < 0 or q[:, 0].min() > n or q[:, 1].min() > n: continue
                o = im.copy() if False else im; m = np.zeros((n, n), np.uint8); 
                x0, y0 = np.maximum(q.min(0).astype(int) - 1, 0); x1, y1 = np.minimum(q.max(0).astype(int) + 2, n)
                sub = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillConvexPoly(sub, np.round((q - (x0, y0)) * 16).astype(np.int32), 255, cv2.LINE_AA, 4); k = sub.astype(np.float32) / 255 * .75
                im[y0:y1, x0:x1] = im[y0:y1, x0:x1] * (1 - k) + v * k
    return im
def detail():
    n = 512; rock = strokes(n, 900, 90, 34, np.pi / 2 * .92, .35, 1) * .6 + strokes(n, 1500, 40, 14, np.pi / 2, .6, 2) * .4
    crack = np.ones((n, n), np.float32); a = tile_noise(n, 5, 3) + tile_noise(n, 11, 4) * .5; rock = rock * .85 + .15 * (a / 1.5)
    wood = np.zeros((n, n), np.float32); u = tile_noise(n, 4, 5, 40) * .5 + tile_noise(n, 6, 6, 110) * .5; wood = u; ln = tile_noise(n, 3, 8, 64); wood = wood * .75 + .25 * (1 - np.exp(-((ln - .5) / .05) ** 2))
    grass = strokes(n, 2200, 26, 11, 1.1, 1.2, 9) * .6 + tile_noise(n, 9, 10) * .4
    st = lambda q: np.clip((q - q.mean()) / q.std() * .17 + .5, 0, 1); im = np.stack([st(grass), st(wood), st(rock)], -1)   # BGR = 草,木,岩
    cv2.imwrite('out/detail.webp', (im * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
def leaf_poly(l, w, n=9):
    t = np.linspace(0, 1, n); up = np.stack([t * l, w * np.sin(np.pi * t ** .8)], 1); return np.concatenate([up, up[::-1] * (1, -1)])
def atlas():
    """2×2：広葉の房・松葉の房・草の株・垂れる蔦。白黒の濃淡（色は点の色で）＋抜き"""
    n = 512; S = 4; N = n; L = np.zeros((2 * n, 2 * n), np.float32); A = np.zeros((2 * n, 2 * n), np.float32)
    TL = {k: (np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)) for k in ((0, 0), (1, 0), (0, 1), (1, 1))}
    def draw(cx, cy, poly, a, v, ox, oy):
        L, A = TL[(int(ox > 0), int(oy > 0))]; ox = oy = 0
        c, s = np.cos(a), np.sin(a); q = poly @ np.array([[c, s], [-s, c]]) + (cx + ox, cy + oy); p = np.round(q * 16).astype(np.int32); cv2.fillPoly(L, [p], float(v), cv2.LINE_AA, 4); cv2.fillPoly(A, [p], 1., cv2.LINE_AA, 4)
    r = np.random.default_rng(3)
    # 広葉の房：外は葉先がのぞき、内は詰まる。奥（暗）→手前（明）
    for i in range(520):
        k = i / 520; rr = 178 * np.sqrt(r.random()) * (1.0 - .18 * k); t = r.random() * 6.283; x, y = 256 + np.cos(t) * rr, 256 + np.sin(t) * rr * .92; v = .42 + .50 * k + .12 * (1 - y / 256) + r.normal() * .05
        draw(x, y, leaf_poly(38 + 22 * r.random(), 13 + 6 * r.random()), t + r.normal() * .7, np.clip(v, .2, 1.1), 0, 0)
    for i in range(300):   # 松：短い針の束
        k = i / 300; x = 256 + (r.random() * 2 - 1) * 195; y = 285 - 80 * (1 - ((x - 256) / 215) ** 2) * r.random() + 25; v = .40 + .5 * k + .2 * (285 - y) / 90
        for j in range(11): a = -np.pi / 2 + (j - 5) * .27 + r.normal() * .07; draw(x, y, leaf_poly(46 + 16 * r.random(), 3.1, 5), a, np.clip(v + r.normal() * .04, .2, 1.1), n, 0)
    for i in range(46):   # 草の株：反る細い葉。下はそろう
        k = i / 46; x0 = 256 + (r.random() * 2 - 1) * 120; h = 190 + 240 * r.random() * (1 - abs(x0 - 256) / 190); b = (x0 - 256) * 1.0 + r.normal() * 60; w = 15 + 9 * r.random(); t = np.linspace(0, 1, 12); cx = x0 + b * t ** 2; cy = 508 - h * t * (1 - .12 * t * abs(b) / 120); ww = w * (1 - t) ** .8
        L, A = TL[(0, 1)]; q = np.concatenate([np.stack([cx - ww, cy], 1), np.stack([cx + ww, cy], 1)[::-1]]); p = np.round(q * 16).astype(np.int32); v = .45 + .45 * k + r.normal() * .05; cv2.fillPoly(L, [p], float(v), cv2.LINE_AA, 4); cv2.fillPoly(A, [p], 1., cv2.LINE_AA, 4)
    for i in range(17):   # 蔦：上から垂れる（真ん中ほど長く、端は短い）
        x = 46 + 420 * (i + r.random() * .7) / 17; e = 1 - abs(x - 256) / 230; h = 50 + 420 * max(0, e) ** .7 * (.35 + .65 * r.random())
        for j in range(int(h / 13)):
            y = 8 + j * 13; k = j / 34; xx = x + 14 * np.sin(j * .4 + i); 
            for sg in (-1, 1): draw(xx, y, leaf_poly(27 * (1 - .45 * y / 512), 9), np.pi / 2 + sg * (.7 + r.normal() * .25), np.clip(.85 - .35 * (y / 512) + r.normal() * .1, .3, 1), n, n)
    L, A = np.zeros((2 * n, 2 * n), np.float32), np.zeros((2 * n, 2 * n), np.float32)
    for (i, j), (l, a) in TL.items():
        a[:4] = a[:, :4] = a[:, -4:] = 0; L[j * n:j * n + n, i * n:i * n + n] = l; A[j * n:j * n + n, i * n:i * n + n] = a
    # 抜けの外へ色を広げる（縁の黒ずみ止め）
    m = (A > .5).astype(np.float32); b = cv2.GaussianBlur(L * m, (0, 0), 9); w = cv2.GaussianBlur(m, (0, 0), 9); fill = np.where(w > 1e-3, b / np.maximum(w, 1e-3), .5); Lf = np.where(A > .5, L, fill)
    im = np.zeros((2 * n, 2 * n, 4), np.uint8); im[..., :3] = np.clip(Lf[..., None] * 230, 0, 255); im[..., 3] = A * 255; im = cv2.resize(im, (768, 768), interpolation=cv2.INTER_AREA); cv2.imwrite('out/leaf.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 86])

def cumulus(w, h, balls, light=(-.45, -.80), seed=0, soft=1.):
    """球を重ねた雲：高さの場から向きを出し、上を白く・下を薄紫に塗る。縁はもこもこ"""
    H = np.zeros((h, w), np.float32); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for x, y, r in balls:
        x0, x1, y0, y1 = int(max(0, x - r)), int(min(w, x + r + 1)), int(max(0, y - r)), int(min(h, y + r + 1))
        if x1 <= x0 or y1 <= y0: continue
        d = r * r - (xx[y0:y1, x0:x1] - x) ** 2 - (yy[y0:y1, x0:x1] - y) ** 2; H[y0:y1, x0:x1] = np.maximum(H[y0:y1, x0:x1], np.sqrt(np.maximum(d, 0)))
    m = (H > 0).astype(np.float32); Hs = cv2.GaussianBlur(H, (0, 0), 2.2 * soft); gx, gy = cv2.Sobel(Hs, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(Hs, cv2.CV_32F, 0, 1) / 8; nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    l = (-gx * -light[0] * -1 - gy * -light[1] * -1) * nz * 1. ; l = (-(gx * light[0] + gy * light[1])) * -1 * nz; l = (-gx * light[0] - gy * light[1]) * nz * -1 if False else (-(gx * light[0]) - (gy * light[1])) * nz
    big = cv2.GaussianBlur(H, (0, 0), 14 * soft); bx, by = cv2.Sobel(big, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(big, cv2.CV_32F, 0, 1) / 8; lb = -(bx * light[0] + by * light[1]) / np.sqrt(1 + bx * bx + by * by)
    v = np.clip(.50 + .42 * l + .62 * lb + .18 * nz, 0, 1); a = np.clip(cv2.GaussianBlur(m, (0, 0), 1.6 * soft) * 1.5 - .25, 0, 1); return v, a
PAL = np.array([[176, 150, 150], [226, 190, 178], [246, 222, 210], [255, 246, 240], [255, 255, 255]], np.float32)   # BGR：影の薄紫→白
def ramp(v): t = np.clip(v, 0, .999) * 4; i = t.astype(int); f = (t - i)[..., None]; f = f * f * (3 - 2 * f); return PAL[i] * (1 - f) + PAL[i + 1] * f
def cloudballs(r, cx, base, W, Ht, n):
    B = []
    for i in range(n):
        u = r.random() * 2 - 1; hh = Ht * (1 - abs(u) ** 1.7) * (.35 + .65 * r.random()); rad = (W * .11 + W * .10 * r.random()) * (1 - .55 * abs(u)); B.append((cx + u * W * .5, base - hh * r.random() ** .7 * .9 - rad * .3, rad))
    for x, y, q in list(B):
        for k in range(5): a = r.random() * 6.283; B.append((x + np.cos(a) * q * .85, y + np.sin(a) * q * .8, q * (.25 + .25 * r.random())))
    return B
def puffs():
    n = 256; im = np.zeros((n, n * 3, 4), np.uint8)
    for i in range(3):
        r = np.random.default_rng(20 + i); W = 420; v, a = cumulus(n * 2, n * 2, cloudballs(r, n, n * 1.42, W, 190 - i * 40, 15), soft=2); yy = np.mgrid[0:n * 2, 0:n * 2][0] / (n * 2); a = a * np.clip((1. - (yy - .62) / .16), 0, 1); 
        q = np.dstack([ramp(v), a * 255]).astype(np.uint8); im[:, i * n:(i + 1) * n] = cv2.resize(q, (n, n), interpolation=cv2.INTER_AREA)
    # 端は必ず透明に
    for i in range(3): im[:, i * n:i * n + 2, 3] = 0; im[:, (i + 1) * n - 2:(i + 1) * n, 3] = 0
    im[:2, :, 3] = 0; im[-2:, :, 3] = 0; cv2.imwrite('out/puff.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 84])
def sky():
    """ぐるり一周の空（上半分＋地平の少し下）。正面（-z）が真ん中"""
    W, H = 2048, 640; v = np.linspace(0, 1, H)[:, None]; el = 80 - v * 90   # 上=80° 下=-10°
    key = [(80, (214, 104, 40)), (45, (232, 134, 58)), (24, (244, 172, 98)), (10, (250, 206, 156)), (0, (251, 222, 196)), (-10, (248, 214, 200))]   # BGR
    e = [k[0] for k in key][::-1]; col = np.stack([np.interp(el[:, 0], e, [k[1][c] for k in key][::-1]) for c in range(3)], -1); im = np.repeat(col[:, None], W, 1).astype(np.float32)
    r = np.random.default_rng(11); Y = lambda d: (80 - d) / 90 * H
    def lay(cx, base, w, h, n, seed, op=1., haze=0.):
        rr = np.random.default_rng(seed); vv, a = cumulus(W + 800, H, cloudballs(rr, cx + 400, base, w, h, n), soft=1.1); c = ramp(vv); y = np.mgrid[0:H, 0:W + 800][0]; a = a * np.clip(1 - (y - base + h * .02) / (h * .22 + 6), 0, 1) * op
        c = c * (1 - haze) + np.array((250, 218, 190), np.float32) * haze
        for ox in (-W, 0, W):
            x0 = -400 + ox; s0, s1 = max(0, -x0), min(W + 800, W - x0)
            if s1 > s0: d0 = s0 + x0; k = a[:, s0:s1, None]; im[:, d0:d0 + s1 - s0] = im[:, d0:d0 + s1 - s0] * (1 - k) + c[:, s0:s1] * k
    for i in range(13): lay(r.random() * W, Y(3 + r.random() * 4), 190 + 170 * r.random(), 34 + 24 * r.random(), 16, 100 + i, .9, .45)       # 遠い列
    for cx, d, w, h, n, s in ((1235, 9, 250, 120, 20, 1), (800, 10, 270, 130, 20, 2), (1120, 15, 130, 40, 10, 9), (1500, 12, 260, 110, 20, 3), (300, 10, 300, 130, 22, 4), (930, 27, 150, 46, 12, 5), (560, 22, 200, 60, 14, 6), (1330, 30, 170, 50, 12, 7), (60, 26, 190, 60, 12, 8), (1800, 12, 280, 120, 20, 10), (1700, 32, 170, 46, 12, 11)): lay(cx, Y(d), w, h, n, 200 + s, .97, .08)
    for i in range(16):   # 刷毛雲
        cx, cy = r.random() * W, Y(30 + 38 * r.random()); ov = np.zeros((H, W), np.float32); L = 120 + 200 * r.random(); cv2.ellipse(ov, (int(cx), int(cy)), (int(L), int(3 + 4 * r.random())), -8 + 6 * r.random(), 0, 360, 1., -1, cv2.LINE_AA); ov = cv2.GaussianBlur(ov, (0, 0), 7, sigmaY=2.2) * .5; im = im * (1 - ov[..., None]) + 255 * ov[..., None]
    cv2.imwrite('out/sky.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
if __name__ == '__main__':
    detail(); atlas(); puffs(); sky()
    for f in os.listdir('out'): print(f, os.path.getsize('out/' + f))

"""形を「距離の式」（SDF）で書いて、なめらかな面にする道具。部品ごとに1つの色の面を作り、骨の重みと陰りを点に持たせる。"""
import numpy as np
from skimage import measure
import fast_simplification as fs
F = np.float32

def V(*a): return np.array(a, F)
def length(p): return np.sqrt((p * p).sum(-1))
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ell(p, c, r):
    q = (p - V(*c)); r = V(*r); k0 = length(q / r); k1 = length(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def sph(p, c, r): return length(p - V(*c)) - r
def cap(p, a, b, r0, r1=None):
    a, b = V(*a), V(*b); r1 = r0 if r1 is None else r1; ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return length(p - a - h[..., None] * ba) - (r0 + (r1 - r0) * h)
def rbox(p, c, half, r):
    q = np.abs(p - V(*c)) - (V(*half) - r); return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def torus(p, c, R, r, sy=1.):
    q = p - V(*c); a = np.hypot(q[..., 0], q[..., 2]) - R; return np.hypot(a, q[..., 1] / sy) - r
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (X @ Y @ Z).astype(F)
class Fr:
    """局所の座標（原点 o、回転 R）。loc(p) で局所の点に"""
    def __init__(s, o, R=np.eye(3)): s.o = V(*o); s.R = np.asarray(R, F)
    def loc(s, p): return (p - s.o) @ s.R
    def pt(s, q): return s.R @ V(*q) + s.o

def grad(f, p, e=1.5e-3):
    g = np.stack([f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))], -1)
    return g / np.maximum(length(g)[..., None], 1e-9)

def mesh(f, lo, hi, vox, tris, cull=None, agg=3):
    lo, hi = np.array(lo, F), np.array(hi, F); n = np.ceil((hi - lo) / vox).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * vox for i in range(3)]
    d = np.empty(n, F)
    for i in range(0, n[0], 24):
        g = np.stack(np.meshgrid(ax[0][i:i + 24], ax[1], ax[2], indexing='ij'), -1).astype(F); d[i:i + 24] = f(g)
    v, t, _, _ = measure.marching_cubes(d, 0., spacing=(vox,) * 3); v = (v + lo).astype(F); t = t[:, ::-1].astype(np.int32)
    if cull is not None:   # 見えない所（ほかの部品の奥）は先に捨てる
        t = t[~cull(v)[t].all(1)]; u = np.unique(t); m = -np.ones(len(v), np.int64); m[u] = np.arange(len(u)); v, t = v[u], m[t].astype(np.int32)
    if tris and len(t) > tris: v, t = fs.simplify(v, np.ascontiguousarray(t), target_count=int(tris), agg=agg)
    v = v.astype(F)
    for _ in range(2):   # 面の上へ寄せる
        nn = grad(f, v); v = v - nn * np.clip(f(v), -vox, vox)[:, None]
    nn = grad(f, v)
    # 向き：外向きにそろえる
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); s = (fn * nn[t].mean(1)).sum(-1)
    if (s < 0).mean() > .5: t = t[:, ::-1]
    return v, nn, t
def hexc(h):
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.; return c.astype(F)   # sRGB のまま

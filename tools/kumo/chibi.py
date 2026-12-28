"""主人公（猫耳頭巾の伊賀忍者）と笠の敵の体。python3 chibi.py → art/kumo-chars.bin
関節の名前は chars.js と同じ。作る時の姿勢は腕を開いた形で、骨の逆行列もここで決める。"""
import sys, json, gzip, struct, numpy as np
from sdf import *
JN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR']
JI = {n: i for i, n in enumerate(JN)}
PAR = dict(spine='pelvis', chest='spine', neck='chest', head='neck', shL='chest', elL='shL', haL='elL', shR='chest', elR='shR', haR='elR', hipL='pelvis', knL='hipL', anL='knL', hipR='pelvis', knR='hipR', anR='knR')
P0 = dict(pelvis=(0, .46, 0), spine=(0, .53, 0), chest=(0, .635, 0), neck=(0, .79, 0), head=(0, .83, 0))
SH, UP, LO = (.168, .742, -.005), .15, .135
HP, TH, SN = (.098, .43, 0), .165, .165
AR, LR = .78, .10            # 作る時の腕・脚の開き
fr = {n: Fr(P0[n]) for n in P0}
for s, sg in (('L', 1), ('R', -1)):
    Ra, Rl = rot(0, 0, sg * AR), rot(0, 0, sg * LR)
    fr['sh' + s] = Fr((sg * SH[0], SH[1], SH[2]), Ra); fr['el' + s] = Fr(fr['sh' + s].pt((0, -UP, 0)), Ra); fr['ha' + s] = Fr(fr['el' + s].pt((0, -LO, 0)), Ra)
    fr['hip' + s] = Fr((sg * HP[0], HP[1], HP[2]), Rl); fr['kn' + s] = Fr(fr['hip' + s].pt((0, -TH, 0)), Rl); fr['an' + s] = Fr(fr['kn' + s].pt((0, -SN, 0)), Rl)

def W(p, *pairs):
    """[(関節, 重み)] → 4つまでの骨と重み"""
    n = len(p); I = np.zeros((n, 4), np.uint8); w = np.zeros((n, 4), F)
    for k, (j, a) in enumerate(pairs[:4]): I[:, k] = JI[j]; w[:, k] = a
    return I, w / np.maximum(w.sum(1, keepdims=True), 1e-6)
rigid = lambda j: (lambda p: W(p, (j, np.ones(len(p), F))))
def w_torso(p):
    y = p[:, 1]; a = ss(.46, .58, y); b = ss(.58, .70, y); return W(p, ('pelvis', 1 - a), ('spine', a * (1 - b)), ('chest', a * b))
def w_arm(s):
    def f(p):
        q = fr['sh' + s].loc(p); a = ss(.05, -.035, q[:, 1]); b = ss(-UP + .045, -UP - .045, q[:, 1]); return W(p, ('chest', 1 - a), ('sh' + s, a * (1 - b)), ('el' + s, a * b))
    return f
def w_leg(p):
    x, y = p[:, 0], p[:, 1]; r = ss(-.045, .045, x); a = ss(.47, .345, y); k = ss(.325, .215, y)
    return W(p, ('pelvis', 1 - a), ('hipL', a * r * (1 - k)), ('hipR', a * (1 - r) * (1 - k)), ('knL', a * k * r)) if False else _wl(p, a, r, k)
def _wl(p, a, r, k):
    L = p[:, 0] >= 0; n = len(p); I = np.zeros((n, 4), np.uint8); w = np.zeros((n, 4), F)
    I[:, 0] = JI['pelvis']; w[:, 0] = 1 - a; I[:, 1] = JI['hipL']; w[:, 1] = a * r * (1 - k * L); I[:, 2] = JI['hipR']; w[:, 2] = a * (1 - r) * (1 - k * ~L); I[:, 3] = np.where(L, JI['knL'], JI['knR']); w[:, 3] = a * k * np.where(L, r, 1 - r)
    return I, w / w.sum(1, keepdims=True)

ang = lambda p, c=(0, 0, 0): np.arctan2(p[..., 0] - c[0], p[..., 2] - c[2])
frac = lambda x: x - np.floor(x)

# ---------------- 体の芯（ほかの部品の土台にも使う）
def torso0(p):
    d = smin(ell(p, (0, .70, -.004), (.188, .125, .142)), ell(p, (0, .575, 0), (.172, .13, .142)), .07)
    q = p.copy(); y = q[..., 1]; R = .176 + .05 * ss(.52, .425, y)      # 帯の下の裾
    sk = np.maximum(np.hypot(p[..., 0], p[..., 2] * 1.16) - R, np.abs(y - .495) - .068) * .9
    return smin(d, sk, .035)
def folds(p, k=1.):   # 帯のまわりのしわ
    a = ang(p); y = p[..., 1]; m = np.exp(-((y - .545) / .035) ** 2); return .004 * k * m * np.sin(a * 11 + np.sin(a * 3) * 2)
def torso(p): return torso0(p) + folds(p) - .0035 * np.exp(-((p[..., 1] - .437) / .008) ** 2)
def sleeve(s, thick=0.):
    A = fr['sh' + s]
    def f(p):
        q = A.loc(p); y = q[..., 1]; t = -y
        r = np.interp(t, [-.06, 0, .08, .15, .20, .25, .285], [.078, .082, .078, .073, .073, .066, .05]).astype(F) + thick
        d = np.hypot(q[..., 0], q[..., 2] * 1.04) - r; d = smax(d * .92, np.abs(y + .11) - .175, .03)
        fo = .0035 * np.sin(y * 120 + q[..., 0] * 30) * np.exp(-((t - .15) / .035) ** 2) + .003 * np.sin(y * 150 + q[..., 2] * 40) * np.exp(-((t - .225) / .02) ** 2)
        return d + fo
    return f
def pants(p):
    d = ell(p, (0, .445, -.004), (.205, .095, .165))
    for s, sg in (('L', 1), ('R', -1)):
        q = fr['hip' + s].loc(p); y = q[..., 1]; t = -y
        r = np.interp(t, [-.08, 0, .06, .12, .17, .21, .235, .26], [.10, .128, .143, .145, .132, .105, .078, .06]).astype(F)
        a = np.arctan2(q[..., 0], q[..., 2]); g = ss(.10, .22, t); cx = sg * .014 * ss(0, .1, t)
        rr = r + .0085 * g * np.sin(a * 9 + sg) + .003 * np.sin(a * 5 + y * 25)
        leg = smax((np.hypot(q[..., 0] - cx, (q[..., 2] - .004) * 1.02) - rr) * .8, np.abs(y + .085) - .165, .035)
        d = smin(d, leg, .045)
    return d

# ---------------- 頭
HC = (0, 1.115, 0)
def hood_out(p):
    d = smin(ell(p, (0, 1.135, -.006), (.318, .292, .302)), ell(p, (0, 1.045, .004), (.312, .205, .288)), .10)
    # 首へ落ちる布
    return smin(d, ell(p, (0, .885, -.02), (.20, .10, .175)), .07)
def ear(sg, grow=0.):
    E = Fr((sg * .205, 1.335, -.012), rot(0, 0, -sg * .40) @ rot(-.10, 0, 0) @ rot(0, sg * .22, 0))
    def f(p):
        q = E.loc(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]; H = .225
        y2 = y + .05; t = np.clip(y2 / (H + .05), 0, 1.1); u = np.clip(1 - t, 0, 1); hw = .135 * u ** .86 + .004        # 少しふくらんだ三角
        th = .062 * u ** .8 + .010; front = .02 * np.maximum(0, 1 - np.abs(x) / np.maximum(hw, .01)) * ss(.0, .5, t) * ss(1, .7, t)   # 耳の前のくぼみ
        d = smax(np.abs(x) - hw, np.abs(z) - th + np.where(z > 0, front, 0), .022); return smax(d, y2 - (H + .046), .02) * .8 - grow
    return f
eL, eR = ear(1), ear(-1)
def opening(p):   # 目元の窓：上は額当ての弧、下は口布の縁（鼻のところが少し上がる）
    x, y = p[..., 0], p[..., 1]; ax = np.abs(x)
    top = 1.186 - 1.1 * x * x; bot = 1.052 + .020 * np.exp(-(x / .035) ** 2) + .30 * np.maximum(ax - .08, 0) ** 1.25
    d = smax(smax(y - top, bot - y, .012), ax - .212, .03); return np.maximum(d, -p[..., 2] + .05)
def hood(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; d = hood_out(p); d = smin(d, eL(p), .028); d = smin(d, eR(p), .028)
    a = np.abs(ang(p))
    # 額当ての布（一段上がった帯）と、耳の前から顎へ下りる縁
    band = ss(1.172 - 1.1 * x * x, 1.186 - 1.1 * x * x, y) * ss(1.290 - .75 * x * x, 1.278 - .75 * x * x, y) * ss(1.32, .92, a)
    d = d - .013 * band
    # 口布：鼻から下にかかる一枚
    msk = ss(1.075, 1.05, y) * ss(.93, .955, y) * ss(1.25, .85, a); d = d - .010 * msk
    # 後ろの縫い目と、うなじの布のしわ
    seam = np.exp(-(x / .006) ** 2) * (z < 0) * ss(.95, 1.02, y); d = d + .0045 * seam
    fold = np.exp(-((y - .915) / .03) ** 2); d = d + .0025 * fold * np.sin(ang(p) * 10 + 1.2 * np.sin(ang(p) * 3))
    d = smax(d, -opening(p), .010)
    return smax(d, -(hood_out(p) + .034 + 10 * (z < .06)), .004) if False else d
face_s = lambda p: ell(p, (0, 1.122, -.004), (.286, .25, .276))
def face(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; d = face_s(p) - .010 * np.exp(-(x / .022) ** 2 - ((y - 1.076) / .022) ** 2)
    return smax(d, np.maximum(np.maximum(np.abs(x) - .25, np.abs(y - 1.12) - .10), .08 - z), .004)
EC = 1.236
def emblem_fr():
    p = V(0, EC, .4)[None]; 
    for _ in range(40): p = p - V(0, 0, 1)[None] * hood(p)[:, None] * .8
    n = grad(hood, p)[0]; z = n; x = V(1, 0, 0); y = np.cross(z, x); return Fr(p[0] + n * .001, np.stack([x, y, z], 1))
EF = emblem_fr()
def dia(q, r): return (np.abs(q[..., 0]) * 1.0 + np.abs(q[..., 1]) * 1.0 - r) * .7071
def emblem(p):   # 四つ目菱の額金
    q = EF.loc(p); z = q[..., 2]; d = smax(dia(q, .050), np.abs(z) - .010, .004)
    for cx, cy in ((.0205, 0), (-.0205, 0), (0, .0205), (0, -.0205)):
        c = q - V(cx, cy, 0); d = smax(d, -np.maximum(dia(c, .0125), .0055 - z), .002)
    return d

# ---------------- 首巻き
def wrap(p):
    a = ang(p); d = 9.
    for y0, R, r, ph in ((.832, .165, .046, 0.), (.792, .178, .044, 1.4)):
        y1 = y0 + .012 * np.sin(a + ph) - .018 * np.cos(a); b = np.hypot(p[..., 0], p[..., 2] * 1.12 - .008) - R
        t = np.hypot(b, (p[..., 1] - y1) * .92) - r - .005 * np.sin(a * 7 + b * 40 + ph * 3); d = smin(d, t, .010)
    return d
def knot(p):   # 左の後ろの結び目
    d = ell(p, (.10, .80, -.17), (.052, .042, .036)); q = p - V(.10, .80, -.19); return d + .004 * np.sin(np.arctan2(q[..., 1], q[..., 0]) * 7)

# ---------------- 重ね襟・帯・紐・袋
def shell(base, t, reg, k=.006): return lambda p: smax(base(p) - t, reg(p), k)
def collar(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; b = torso0(p)
    u = x * .80 + (y - .62) * .60; l1 = np.maximum(np.abs(u - .012) - .021, -z)      # 右前（内）
    v = -x * .80 + (y - .62) * .60; l2 = np.maximum(np.abs(v - .012) - .021, -z)
    lo = np.maximum(b - .008, l2); hi = np.maximum(b - .015, np.maximum(l1, .0)) if False else np.maximum(b - .015, l1)
    return smax(np.minimum(lo, hi), np.maximum(y - .80, .545 - y), .004)
def strap(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; pl = (x * .72 + (y - .635) * .69); pl = pl + .02 * np.sin(ang(p)) * 0
    return smax(torso0(p) - .017, np.abs(pl) - .0195, .005)
def belt(p):
    y = p[..., 1]; x = p[..., 0]; b = torso0(p); a = np.maximum(b - .021, np.abs(y - .527) - .024); a = smax(b - .021, np.abs(y - .527) - .024, .010)
    c = smax(b - .027, np.abs(y - .492 - .10 * x - .012 * np.cos(ang(p))) - .0125, .007); return np.minimum(a, c)
def buckle(p):
    q = p - V(0, .527, .168); d = smax(np.maximum(np.abs(q[..., 0]) - .036, np.abs(q[..., 1]) - .031), np.abs(q[..., 2]) - .013, .008)
    return smax(d, -np.maximum(np.maximum(np.abs(q[..., 0]) - .021, np.abs(q[..., 1]) - .016), .004 - q[..., 2]), .003)
PF = Fr((-.115, .468, -.178), rot(0, np.pi + .56, 0) @ rot(.10, 0, 0))
def pouch(p): q = PF.loc(p); return rbox(q, (0, -.004, 0), (.057, .055, .036), .020)
def flap(p):
    q = PF.loc(p); bot = -.004 + .010 * np.cos(q[..., 0] * 40); d = rbox(q, (0, .012, .004), (.061, .050, .039), .018); return smax(d, bot - q[..., 1], .005)
def pbtn(p): q = PF.loc(p); return smax(length(q - V(0, .012, .040)) - .012, -q[..., 2] + .035, .002)
SF = Fr((.02, .505, -.205), rot(0, 0, 0) @ rot(0, .0, 1.86))     # 忍刀：腰の後ろに横たえる（+y が鞘の先＝右下）
def saya(p): q = SF.loc(p); return smax(np.hypot(q[..., 0] - .10 * q[..., 1] ** 2, q[..., 2] * 1.5) - .026, np.abs(q[..., 1] + 0) * 0 + np.maximum(-.05 - q[..., 1], q[..., 1] - .40), .006)
def kojiri(p):
    q = SF.loc(p); r = np.hypot(q[..., 0] - .10 * q[..., 1] ** 2, q[..., 2] * 1.5) - .031; a = smax(r, np.maximum(.372 - q[..., 1], q[..., 1] - .426), .008); return np.minimum(a, smax(r, np.abs(q[..., 1] + .035) - .014, .004))
def sageo(p):   # 下緒（紫の組紐）を鞘に巻く
    q = SF.loc(p); y = q[..., 1]; d = 9.
    for c in (.268, .286): d = np.minimum(d, np.hypot(np.hypot(q[..., 0] - .10 * y ** 2, q[..., 2] * 1.5) - .029, y - c - .15 * q[..., 0]) - .0085)
    d = np.minimum(d, cap(q, (.03, .275, .0), (.075, .30, -.020), .008, .007)); return np.minimum(d, cap(q, (.075, .30, -.020), (.115, .27, -.016), .009, .013))
HF = fr['hipR']
def holster(p): q = HF.loc(p) - V(-.142, -.085, .015); d = smax(rbox(q, (0, 0, 0), (.024, .060, .040), .014), .0 - (q[..., 1] + .058), .004); return d
def hstrap(p): q = HF.loc(p); y = q[..., 1]; return smax(pants(p) - .008, np.abs(y + .085 + .12 * q[..., 0]) - .0125, .005)
def hring(p):
    q = HF.loc(p) - V(-.144, -.0, .015); d = 9.
    for z in (-.018, .018): c = q - V(0, 0, z); d = np.minimum(d, np.hypot(np.hypot(c[..., 1] - .012, c[..., 2]) - .013, c[..., 0]) - .0052); d = np.minimum(d, cap(q, (0, -.045, z), (0, -.002, z), .007))
    return d

# ---------------- 手足
def band(s):
    A = fr['el' + s]
    def f(p):
        q = A.loc(p); y = q[..., 1]; t = -y; r = np.interp(t, [.03, .07, .115], [.077, .076, .067]).astype(F)
        return smax((np.hypot(q[..., 0], q[..., 2] * 1.04) - r - .0045 * np.abs(np.sin((y + .10 * q[..., 0]) * 95))) * .85, np.abs(t - .072) - .038, .008)
    return f
def hand(s, sg):
    A = fr['ha' + s]
    def f(p):
        q = A.loc(p); x, y, z = q[..., 0] * sg, q[..., 1], q[..., 2]
        d = rbox(q, (0, -.052, .004), (.043, .050, .049), .036); d = smin(d, cap(q, (0, .03, 0), (0, -.02, 0), .043), .02)
        for i in range(3): d = d + .0045 * np.exp(-((z - (-.022 + i * .024)) / .0045) ** 2) * ss(-.045, -.07, y)      # 指の溝
        th = np.minimum(cap(np.stack([x, y, z], -1), (-.030, -.022, .036), (-.040, -.064, .052), .020, .0165), 9); return smin(d, th, .010)
    return f
def cuff(s):
    A = fr['ha' + s]; 
    return lambda p: smax(np.abs(np.hypot(A.loc(p)[..., 0], A.loc(p)[..., 2]) - .046) - .011, np.abs(A.loc(p)[..., 1] - .012) - .013, .006)
def shin(s):
    A = fr['kn' + s]; return lambda p: smax((np.hypot(A.loc(p)[..., 0], A.loc(p)[..., 2]) - np.interp(-A.loc(p)[..., 1], [.0, .08, .16], [.064, .060, .052])).astype(F), np.abs(A.loc(p)[..., 1] + .09) - .09, .01)
def gband(s):
    A = fr['kn' + s]
    def f(p):
        q = A.loc(p); y = q[..., 1]; return smax((np.hypot(q[..., 0], q[..., 2]) - .070 - .0045 * np.abs(np.sin((y + .10 * q[..., 0]) * 100))) * .9, np.abs(y + .092) - .031, .008)
    return f
FY = fr['anL'].o[1]
def foot(s, sg, sole=False):
    A = Fr(fr['an' + s].o, rot(0, sg * .10, 0))
    def f(p):
        q = A.loc(p); x, y, z = q[..., 0], q[..., 1], q[..., 2]; w = np.interp(z, [-.08, 0, .09, .16], [.050, .052, .064, .050]).astype(F)
        o = np.maximum(np.abs(x) - w, np.maximum(-.068 - z, z - .148)); 
        e = np.hypot(np.maximum(np.abs(x) - w + .045, 0), np.maximum(np.maximum(z - .148 + .055, -.068 + .05 - z), 0)) - .048
        if sole: return smax(e - .006, np.abs(y + FY - .014) - .014, .006)
        h = np.interp(z, [-.08, -.02, .04, .10, .15], [.105, .108, .085, .066, .045]).astype(F)
        d = smax(e, y + FY - h, .045); d = smax(d, .012 - (y + FY), .006); d = d + .010 * np.exp(-((x + sg * .012) / .006) ** 2) * ss(.07, .11, z)   # 割れた爪先
        return smin(d, cap(q, (0, .04, -.005), (0, -.02, 0), .054, .05), .02)
    return f

NAVY, PURP, PURPL, LEA, LEAD, GREY, SKIN, BRASS, STEEL, SHOE, SOLE, SAYA = 0x3a3278, 0x7a42c0, 0x8d5bd6, 0x7a4a34, 0x5e3728, 0x7d7690, 0xf6cfb2, 0xd9a24e, 0xaeb0d0, 0x5a3e40, 0xa8755e, 0x54302a

def hero():
    A = []
    def add(n, f, lo, hi, vox, tris, col, w, **k): A.append(dict(n=n, f=f, lo=lo, hi=hi, vox=vox, tris=tris, col=col, w=w, **k))
    def hoodc(p, n):
        c = np.tile(hexc(NAVY), (len(p), 1)); x, y, z = p.T; a = np.abs(ang(p))
        band_ = ss(1.178 - 1.1 * x * x, 1.182 - 1.1 * x * x, y) * ss(1.286 - .75 * x * x, 1.281 - .75 * x * x, y) * ss(1.3, .95, a)
        c = c * (1 + .10 * band_[:, None]); m = ss(1.072, 1.055, y) * ss(.932, .95, y) * ss(1.2, .9, a); c = c * (1 + .06 * m[:, None])
        # 耳の内側はほんのり紫
        for sg in (1, -1):
            E = Fr((sg * .205, 1.335, -.012), rot(0, 0, -sg * .40) @ rot(-.10, 0, 0) @ rot(0, sg * .22, 0)); q = E.loc(p); t = (q[:, 1] + .05) / .275
            k = ss(.030, -.025, np.abs(q[:, 0]) - .085 * (1 - t)) * ss(.25, .35, t) * (q[:, 2] > 0) * ss(.3, .6, n @ E.R[:, 2]); c = c * (1 - k[:, None] * .75) + hexc(0x5a3a92) * k[:, None] * .75
        return c
    add('hood', hood, (-.42, .77, -.36), (.42, 1.62, .37), .0052, 8200, hoodc, lambda p: W(p, ('chest', 1 - ss(.80, .93, p[:, 1])), ('head', ss(.80, .93, p[:, 1]))), full=1)
    def facec(p, n):   # 頭巾の影が上から落ち、頬は少し赤い
        x, y, z = p.T; c = np.tile(hexc(SKIN), (len(p), 1)); s = ss(1.135, 1.185, y + .35 * x * x)[:, None]; c = c * (1 - s) + hexc(0xa0637a) * s
        b = (np.exp(-((np.abs(x) - .15) / .035) ** 2 - ((y - 1.068) / .018) ** 2) * .45)[:, None]; return c * (1 - b) + hexc(0xf09a90) * b
    add('face', face, (-.27, 1.0, .05), (.27, 1.24, .30), .006, 900, facec, rigid('head'))
    add('emblem', emblem, tuple(EF.o - .07), tuple(EF.o + .07), .0021, 900, STEEL, rigid('head'), metal=1)
    add('wrap', lambda p: np.minimum(wrap(p), knot(p)), (-.25, .72, -.25), (.25, .91, .25), .0055, 2600, PURP, rigid('chest'))
    add('torso', torso, (-.26, .41, -.24), (.26, .84, .24), .007, 2300, NAVY, w_torso)
    add('collar', collar, (-.2, .53, .0), (.2, .82, .2), .0045, 900, PURPL, w_torso)
    add('strap', strap, (-.24, .43, -.21), (.24, .85, .21), .0050, 1000, GREY, w_torso)
    add('belt', belt, (-.26, .45, -.24), (.26, .57, .24), .0045, 1700, LEA, rigid('pelvis'))
    add('buckle', buckle, (-.05, .48, .14), (.05, .57, .2), .003, 400, BRASS, rigid('pelvis'), metal=1)
    add('pouch', pouch, (-.22, .38, -.27), (-.03, .56, -.08), .005, 500, LEAD, rigid('pelvis')); add('flap', flap, (-.22, .38, -.28), (-.03, .56, -.08), .0045, 700, LEA, rigid('pelvis'))
    add('pbtn', pbtn, (-.2, .42, -.26), (-.09, .53, -.17), .003, 160, BRASS, rigid('pelvis'), metal=1)
    add('saya', saya, (-.50, .26, -.27), (.12, .60, -.14), .0055, 700, SAYA, rigid('pelvis')); add('kojiri', kojiri, (-.50, .26, -.28), (.12, .60, -.13), .0045, 500, BRASS, rigid('pelvis'), metal=1)
    add('sageo', sageo, (-.36, .28, -.28), (.0, .56, -.13), .0045, 900, PURPL, rigid('pelvis'))
    add('pants', pants, (-.30, .15, -.22), (.30, .56, .22), .0066, 4200, lambda p, n: hexc(NAVY) * (.93 + .07 * ss(.2, .45, p[:, 1]))[:, None], w_leg)
    add('holster', holster, (-.32, .24, -.06), (-.18, .44, .09), .0045, 420, LEA, rigid('hipR')); add('hstrap', hstrap, (-.30, .27, -.2), (.0, .42, .2), .005, 700, LEAD, w_leg); add('hring', hring, (-.32, .3, -.05), (-.18, .47, .08), .003, 520, STEEL, rigid('hipR'), metal=1)
    for s, sg in (('L', 1), ('R', -1)):
        bx = lambda j, r: (tuple(fr[j + s].o - r), tuple(fr[j + s].o + r))
        lo, hi = np.minimum(fr['sh' + s].o, fr['ha' + s].o) - .11, np.maximum(fr['sh' + s].o, fr['ha' + s].o) + .11
        add('sleeve' + s, sleeve(s), tuple(lo), tuple(hi), .006, 1100, NAVY, w_arm(s)); add('band' + s, band(s), *bx('el', .16), .005, 700, GREY, rigid('el' + s)); add('cuff' + s, cuff(s), *bx('ha', .08), .004, 260, LEAD, rigid('el' + s))
        add('hand' + s, hand(s, sg), *bx('ha', .14), .0045, 950, LEA, rigid('ha' + s))
        add('shin' + s, shin(s), *bx('kn', .22), .006, 260, 0x2a2656, rigid('kn' + s)); add('gband' + s, gband(s), *bx('kn', .19), .005, 600, GREY, rigid('kn' + s))
        add('foot' + s, foot(s, sg), *bx('an', .19), .0050, 900, SHOE, rigid('an' + s)); add('sole' + s, foot(s, sg, True), *bx('an', .19), .005, 420, SOLE, rigid('an' + s))
    return A

# ---------------- 敵：笠の足軽忍び（主人公より小さく、丸い）
KC = (0, 1.275, 0)
def kasa(p):
    q = p - V(*KC); q = q @ rot(-.05, 0, 0); r = np.hypot(q[..., 0], q[..., 2]); a = np.arctan2(q[..., 0], q[..., 2]); y = q[..., 1]
    h = .245 * np.clip(1 - r / .44, 0, 1) ** .92 - .035 + .01 * np.exp(-(r / .05) ** 2)
    d = np.maximum((np.abs(y - h) - .010 - .0035 * np.abs(np.sin(a * 20)) * ss(.03, .1, r)) * .80, r - .43); rim = np.hypot(r - .428, y + .037) - .013
    return np.minimum(d, rim)
def fhead(p):
    d = smin(ell(p, (0, 1.085, -.006), (.268, .235, .25)), ell(p, (0, .90, -.01), (.18, .10, .155)), .07); x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x)
    o = np.maximum(smax(np.maximum(y - 1.128 + .5 * x * x, 1.066 + .25 * np.maximum(ax - .06, 0) - y), ax - .17, .02), .05 - z); d = d - .008 * ss(1.062, 1.045, y) * ss(.93, .95, y) * ss(1., .95, np.abs(ang(p)))
    d = d + .005 * np.exp(-((y - .93) / .03) ** 2) * np.sin(ang(p) * 9); return smax(d, -o, .008)
def fface(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; return smax(ell(p, (0, 1.085, -.004), (.245, .21, .232)), np.maximum(np.maximum(np.abs(x) - .2, np.abs(y - 1.09) - .07), .07 - z), .004)
def himo(p):   # 笠の紐
    d = 9.
    for sg in (1, -1): d = np.minimum(d, cap(p, (sg * .262, 1.22, .03), (sg * .245, 1.0, .09), .009)); d = np.minimum(d, cap(p, (sg * .245, 1.0, .09), (0, .885, .185), .009))
    d = np.minimum(d, ell(p, (0, .885, .188), (.024, .018, .014))); return np.minimum(d, np.minimum(cap(p, (0, .885, .188), (.022, .82, .19), .008, .011), cap(p, (0, .885, .188), (-.018, .83, .192), .008, .011)))
def foe(bow=False, cap_=False):
    A = []; NV, ST = (0x3b4478, 0x8a5a3c) if not cap_ else (0x40306c, 0x8a5a3c)
    def add(n, f, lo, hi, vox, tris, col, w, **k): A.append(dict(n=n, f=f, lo=lo, hi=hi, vox=vox, tris=tris, col=col, w=w, **k))
    def kc(p, n):
        q = p - V(*KC); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); up = ss(-.1, .2, n[:, 1])[:, None]; c = hexc(0xc6935f) * (.78 + .20 * ss(.0, .43, r))[:, None]; g = (.90 + .10 * np.abs(np.sin(a * 20))) * np.where(frac(r * 13) < .16, .82, 1); c = c * g[:, None]
        if cap_: k = ((r > .26) & (r < .31))[:, None]; c = np.where(k, hexc(0x7a42c0), c)
        return c * up + hexc(0x5a3a3a) * (1 - up)
    add('kasa', kasa, (-.46, 1.18, -.46), (.46, 1.54, .46), .0085 if not cap_ else .007, 1500 if not cap_ else 5200, kc, rigid('head'))
    add('head', fhead, (-.3, .78, -.3), (.3, 1.34, .3), .0075, 900, 0x333a68, lambda p: W(p, ('chest', 1 - ss(.80, .88, p[:, 1])), ('head', ss(.80, .88, p[:, 1]))))
    add('face', fface, (-.22, 1.0, .05), (.22, 1.18, .26), .007, 300, lambda p, n: hexc(0xe0b096) * (1 - .55 * ss(1.09, 1.13, p[:, 1]))[:, None], rigid('head')); add('himo', himo, (-.29, .79, .0), (.29, 1.24, .22), .0055, 240, 0xb98a5a, rigid('head'))
    add('torso', torso, (-.26, .41, -.24), (.26, .84, .24), .009, 700, NV, w_torso); add('collar', collar, (-.2, .53, .0), (.2, .82, .2), .0055, 240, 0x5c669c if not cap_ else PURPL, w_torso)
    add('strap', strap, (-.24, .43, -.21), (.24, .85, .21), .0065, 260, ST, w_torso); add('belt', belt, (-.26, .45, -.24), (.26, .57, .24), .006, 420, ST if not cap_ else PURP, rigid('pelvis'))
    add('pants', pants, (-.30, .15, -.22), (.30, .56, .22), .0085, 1000, NV, w_leg)
    for s, sg in (('L', 1), ('R', -1)):
        bx = lambda j, r: (tuple(fr[j + s].o - r), tuple(fr[j + s].o + r)); lo, hi = np.minimum(fr['sh' + s].o, fr['ha' + s].o) - .11, np.maximum(fr['sh' + s].o, fr['ha' + s].o) + .11
        add('sleeve' + s, sleeve(s), tuple(lo), tuple(hi), .0075, 320, NV, w_arm(s)); add('band' + s, band(s), *bx('el', .16), .0065, 170, 0x6a5a5a, rigid('el' + s)); add('hand' + s, hand(s, sg), *bx('ha', .14), .006, 260, 0xc08a68, rigid('ha' + s))
        add('shin' + s, shin(s), *bx('kn', .22), .007, 160, 0x2c3260, rigid('kn' + s)); add('gband' + s, gband(s), *bx('kn', .19), .0065, 160, 0x6a5a5a, rigid('kn' + s)); add('foot' + s, foot(s, sg), *bx('an', .19), .0065, 260, 0x4a3a40, rigid('an' + s))
    return A

def bake(A, name):
    U = [a['f'] for a in A]; boxes = [(np.array(a['lo'], F) - .12, np.array(a['hi'], F) + .12) for a in A]
    def D(p):
        d = np.full(len(p), .3, F)
        for f, (lo, hi) in zip(U, boxes):
            m = ((p > lo) & (p < hi)).all(1)
            if m.any(): d[m] = np.minimum(d[m], f(p[m]))
        return d
    out = dict(p=[], n=[], c=[], bi=[], bw=[], t=[], m=[]); off = 0; info = []
    for a in A:
        o = [b for b in A if b is not a]
        def hid(v):   # ほかの部品の奥に埋まっている点
            dm = np.full(len(v), .3, F)
            for b in o:
                m = ((v > np.array(b['lo'], F) - .02) & (v < np.array(b['hi'], F) + .02)).all(1)
                if m.any(): dm[m] = np.minimum(dm[m], b['f'](v[m]))
            return dm < -.013
        v, n, t = mesh(a['f'], a['lo'], a['hi'], a['vox'], a['tris'], None if a.get('full') else hid)
        ao = np.zeros(len(v), F); w = 1.; tot = 0
        for h in (.012, .03, .06, .11): ao += w * np.clip((h - D(v + n * h)) / h, 0, 1); tot += w; w *= .8
        ao = np.clip(1 - 1.15 * ao / tot, 0, 1)
        c = a['col']; c = np.tile(hexc(c), (len(v), 1)) if isinstance(c, int) else c(v, n); I, wt = a['w'](v)
        out['m'].append(np.full(len(v), a.get('metal', 0) * 127, np.int8)); out['p'].append(v); out['n'].append(n); out['c'].append(np.concatenate([np.clip(c, 0, 1), ao[:, None]], 1)); out['bi'].append(I); out['bw'].append(wt); out['t'].append(t + off); off += len(v); info.append((a['n'], len(t)))
        sys.stdout.flush()
    R = {k: np.concatenate(x) for k, x in out.items()}; print(name, 'verts', off, 'tris', len(R['t']), info); return R
def rel(n):
    if n not in PAR: return [0, 0, 0]
    q = PAR[n]; return [round(float(x), 5) for x in fr[q].loc(fr[n].o[None])[0]]
def pack(models, path):
    blob = b''; H = {}
    def put(a):
        nonlocal blob
        while len(blob) % 4: blob += b'\0'
        o = len(blob); blob += a.tobytes(); return [o, int(a.size)]
    for k, R in models.items():
        S = 1 / 16000; nv = len(R['p']); q = np.round(R['p'] / S).astype(np.int16); n = np.zeros((nv, 4), np.int8); n[:, :3] = np.round(R['n'] * 127); n[:, 3] = R['m']
        bw = np.round(R['bw'] * 255).astype(int); bw[:, 0] += 255 - bw.sum(1); 
        # 足りない分は一番大きい重みへ
        bad = bw[:, 0] < 0; bw[bad, 0] = 0; i = bw.argmax(1); bw[np.arange(nv), i] += 255 - bw.sum(1)
        q4 = np.zeros((nv, 4), np.int16); q4[:, :3] = q; cc = np.round(R['c'] * 255).astype(np.uint8)
        H[k] = dict(s=S, nv=nv, p=put(q4), n=put(n), c=put(cc), bi=put(R['bi'].astype(np.uint8)), bw=put(bw.astype(np.uint8)), t=put(R['t'].astype(np.uint16)))
    H['J'] = {n: dict(par=PAR.get(n), pos=rel(n), rz=(AR if n in ('shL',) else -AR if n == 'shR' else LR if n == 'hipL' else -LR if n == 'hipR' else 0)) for n in JN}
    H['pelvis'] = P0['pelvis'][1]; H['eye'] = eyes_data()
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(path, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob, 9, mtime=0)); print(path, len(h) + len(blob))
def eyes_data():
    """目と眉の置き場所：顔の面の点と向き（頭の関節から）"""
    o = {}
    for k, f, x, y in (('hero', face, .098, 1.108), ('foe', fface, .078, 1.094)):
        p = V(x, y, .4)[None]
        for _ in range(60): p = p - V(0, 0, 1)[None] * f(p)[:, None] * .8
        n = grad(f, p)[0]; o[k] = dict(p=[round(float(v), 4) for v in p[0] - fr['head'].o], n=[round(float(v), 4) for v in n])
    return o
if __name__ == '__main__':
    M = {'hero': bake(hero(), 'hero')}
    if len(sys.argv) < 2: M['foe'] = bake(foe(), 'foe'); M['oyabun'] = bake(foe(cap_=True), 'oyabun')
    pack(M, '../../art/kumo-chars.bin')

// 閃迅 — 造形の道具（ArtKit）。画像ファイルなしで「デザインされた」形を作るための部品。
// 方針：面取りした角・先細りの幹・反った屋根・布の重なりを形そのもので作り、色は頂点色で塗る（テクスチャを使わず軽い）。
// 1つのモデル（または関節1つ）は材質ごとに1メッシュへまとめる → 描画の呼び出しが少ない。
//   const b = ArtKit.builder(); b.add(geo, color, {p,r,s,grad,flat,m}); const group = b.build();
(function () {
  const T = THREE, V = T.Vector3, PI = Math.PI, TAU = PI * 2;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const lin = c => (c && c.isColor) ? c.clone() : new T.Color(c).convertSRGBToLinear();

  // ---- 乱数・ノイズ（種で同じ形になる）
  function rng(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function h3(x, y, z) { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  function noise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), L = (a, b, t) => a + (b - a) * t;
    const c = (a, b, d) => h3(xi + a, yi + b, zi + d);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
  }
  const fbm = (x, y, z) => noise(x, y, z) * .6 + noise(x * 2.1, y * 2.1, z * 2.1) * .28 + noise(x * 4.3, y * 4.3, z * 4.3) * .12;

  // ---- 頂点をつなぐ（同じ位置の頂点を1つにして、なめらかな法線にする）
  function weld(g, tol = 1e-4) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, map = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x / tol) + ',' + Math.round(y / tol) + ',' + Math.round(z / tol);
      let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(x, y, z); } idx.push(j);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
  }

  // ---- 形
  // 面取りした箱（r＝角の丸み）。seg を増やすと丸く、少ないと面取り。
  // dens＝この長さ(m)ごとに面を分ける（頂点色の模様を細かく塗るとき）
  function rbox(w, h, d, r = .02, seg = 2, dens = 0) {
    if (seg <= 1) { const n = L => dens ? Math.max(1, Math.ceil(L / dens)) : 1; return new T.BoxGeometry(w, h, d, n(w), n(h), n(d)); } // 小さな部品は面取りなし（軽く）
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const sg = L => Math.max(seg * 2 + 1, dens ? Math.ceil(L / dens) : 0);
    const g = new T.BoxGeometry(w, h, d, sg(w), sg(h), sg(d)), p = g.attributes.position, v = new V(), q = new V(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.set(cl(v.x, -hx, hx), cl(v.y, -hy, hy), cl(v.z, -hz, hz)); v.sub(q);
      if (v.lengthSq() > 1e-12) v.normalize().multiplyScalar(r); q.add(v); p.setXYZ(i, q.x, q.y, q.z);
    }
    return weld(g);
  }
  // 回転体（[半径, 高さ] の列）
  function lathe(pts, seg = 16, a0 = 0, al = TAU) { return weld(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(1e-4, r), y)), seg, a0, al)); }
  // 先細りの管（曲線に沿う）。rad(t) か [r0,r1]
  function tube(pts, rad, rs = 8, ls = 12) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new V(...p))), g = new T.TubeGeometry(curve, ls, 1, rs, false), p = g.attributes.position, v = new V(), c = new V();
    const R = typeof rad === 'function' ? rad : t => rad[0] + (rad[1] - rad[0]) * t;
    for (let j = 0; j <= ls; j++) { curve.getPointAt(j / ls, c); const r = R(j / ls); for (let i = 0; i <= rs; i++) { const k = j * (rs + 1) + i; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
    // 先端をふさぐ
    const o = weld(g), end = curve.getPointAt(1), pos = Array.from(o.attributes.position.array), idx = Array.from(o.index.array), ci = pos.length / 3; pos.push(end.x, end.y, end.z);
    const ring = []; for (let i = 0; i < rs; i++) { v.fromBufferAttribute(p, ls * (rs + 1) + i); let best = 0, bd = 1e9; for (let k = 0; k < ci; k++) { const d = (pos[k * 3] - v.x) ** 2 + (pos[k * 3 + 1] - v.y) ** 2 + (pos[k * 3 + 2] - v.z) ** 2; if (d < bd) { bd = d; best = k; } } ring.push(best); }
    for (let i = 0; i < rs; i++) idx.push(ring[i], ring[(i + 1) % rs], ci);
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return q;
  }
  // ふくらんだ塊（葉・岩・雲）。amp＝でこぼこ、flat＝平たさ
  function blob(r, o = {}) {
    const seed = o.seed || 1, amp = o.amp ?? .18, det = o.det ?? 2, g = weld(new T.IcosahedronGeometry(r, det)), p = g.attributes.position, v = new V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize(), f = o.freq || 1.7, k = 1 + fbm(n.x * f + seed * 3.1, n.y * f + seed, n.z * f - seed * 2.3) * amp + (o.amp2 ? Math.abs(fbm(n.x * 6 + seed, n.y * 6, n.z * 6 - seed)) * o.amp2 : 0);
      v.multiplyScalar(k); if (o.flatBottom && v.y < -r * o.flatBottom) v.y = -r * o.flatBottom + (v.y + r * o.flatBottom) * .25; p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return o.facet ? g.toNonIndexed() : g;
  }
  // 板を押し出す（2Dの輪郭 → 厚み）。輪郭は [[x,y],...]
  function extrude(pts, depth, bevel = 0) {
    const sh = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -depth / 2); g.deleteAttribute('uv'); return g;
  }
  // 円弧の板（袖・肩当て・桶のたが）。半径 r、厚み t、角度 a0..a1、高さ h
  function arcPlate(r, t, a0, a1, h, seg = 10, bevel = .006) {
    const pts = []; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; pts.push([Math.cos(a) * (r - t), Math.sin(a) * (r - t)]); }
    const g = extrude(pts, h, bevel); g.rotateX(PI / 2); return g;
  }
  // 布の帯（中心線に沿う幅つきの帯、厚み t）。襟巻きの垂れ、のれん、紐
  function ribbon(pts, w, t = .012, seg = 10, twist = 0, upv = [0, 0, 1]) {
    const c = new T.CatmullRomCurve3(pts.map(p => new V(...p))), P = [], I = [], side = new V(), tan = new V(), up = new V(...upv), n = new V();
    const W = typeof w === 'function' ? w : () => w;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, p = c.getPointAt(u); c.getTangentAt(u, tan); side.crossVectors(tan, up).normalize(); if (side.lengthSq() < .1) side.set(1, 0, 0);
      side.applyAxisAngle(tan, twist * u); n.crossVectors(side, tan).normalize(); const ww = W(u) / 2;
      for (const [s, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(p.x + side.x * ww * s + n.x * t * f / 2, p.y + side.y * ww * s + n.y * t * f / 2, p.z + side.z * ww * s + n.z * t * f / 2);
      if (i < seg) { const a = i * 4, b = a + 4; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; I.push(a + k, b + k, b + k1, a + k, b + k1, a + k1); } }
    }
    I.push(0, 1, 2, 0, 2, 3); const e = seg * 4; I.push(e, e + 2, e + 1, e, e + 3, e + 2);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // 反った切妻屋根（瓦の波・軒の反り・下面つき）。W＝棟の長さ、D＝軒から軒、H＝高さ、sides＝2（切妻）か1（庇）
  function roof(W, D, H, o = {}) {
    const tile = o.tile ?? .26, nx = o.nx || Math.max(8, Math.round(W / tile) * 2), nv = o.nv || 10, sori = o.sori ?? .22, lift = o.lift ?? .18, th = o.th ?? .14, amp = o.amp ?? .045;
    const sides = o.sides || 2, hip = !!o.hip, RL = hip ? Math.max(0, (W - D) / 2) : W / 2, P = [], C = [], I = [], cT = lin(o.color || 0x3a4552), cT2 = lin(o.color2 || 0x232a33), cU = lin(o.under || 0x5a4030);
    const yv = (u, v) => H * (1 - v) - sori * H * Math.sin(PI * v) * .55 + lift * Math.pow(v, 2) * Math.pow(Math.abs(u), 6);
    // u: -1..1 along the ridge, v: 0 ridge → 1 eave. 寄棟(hip) は棟が短く、端は三角の面（end）
    const surf = (u, v, s) => hip ? [u * (RL + (W / 2 - RL) * v), yv(u, v), s * v * D / 2] : [u * W / 2, yv(u, v), s * v * D / 2];
    const surfE = (u, v, s) => [s * (RL + (W / 2 - RL) * v), yv(u, v), u * v * D / 2];
    let base = 0;
    const face = (F, s, n, tileLen, flip) => {
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= n; i++) {
        const u = i / n * 2 - 1, v = j / nv, [x, y, z] = F(u, v, s), wv = Math.abs(Math.sin((flip ? z : x) / tile * PI)) * (o.flatTile ? 0 : 1), crs = (v * D / 2 / tile * 1.3) % 1;
        P.push(x, y + wv * amp + th * .5, z); const c = cT.clone().lerp(cT2, (1 - wv) * (o.flatTile ? 0 : .7) + (crs < .12 && !o.flatTile ? .35 : 0)); if (o.paint) o.paint(c, x, y, z, u, v); C.push(c.r, c.g, c.b);
      }
      const ccw = flip ? s < 0 : s > 0;
      for (let j = 0; j < nv; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; ccw ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
      base = P.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= 2; i++) { const [x, y, z] = F(i - 1, j / nv, s); P.push(x, y - th * .5, z); C.push(cU.r, cU.g, cU.b); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < 2; i++) { const a = base + j * 3 + i, b = a + 3; ccw ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); }
      base = P.length / 3;
    };
    for (const s of sides === 2 ? [1, -1] : [1]) face(surf, s, nx, tile, false);
    if (hip) for (const s of [1, -1]) face(surfE, s, Math.max(6, Math.round(D / tile) * 2), tile, true);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    g.userData.surf = surf; g.userData.surfE = surfE; g.userData.RL = RL; return g;
  }

  // ---- 組み立て：形＋色＋置き方を集め、材質ごとに1メッシュへ
  const MATS = {};
  // 't_' で始まる種類はキャラ用（gfx.js のアニメ調の陰影）
  function material(kind) {
    if (MATS[kind]) return MATS[kind];
    if (kind.startsWith('t_')) { const m = material(kind.slice(2)); if (m.isMeshBasicMaterial) return m; const c = m.clone(); if (window.Gfx) Gfx.toonize(c); return MATS[kind] = c; }
    const o = { vertexColors: true, roughness: .82, metalness: 0 };
    if (kind === 'metal') { o.roughness = .38; o.metalness = .55; }
    if (kind === 'glow') return MATS[kind] = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    if (kind === 'double') o.side = T.DoubleSide;
    return MATS[kind] = new T.MeshStandardMaterial(o);
  }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _n3 = new T.Matrix3();
  function builder(opt = {}) {
    const parts = {};
    const B = {
      // grad: [下の色, 上の色, 下のy, 上のy]（形のローカル座標）、ao: 下向きの面を暗く（既定 .25）、vc: 形自身の頂点色を使う
      add(geo, color, o = {}) {
        let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (o.flat) g.computeVertexNormals();
        const kind = (opt.toon ? 't_' : '') + (o.m || 'std'), p = g.attributes.position, n = g.attributes.normal, N = p.count, col = new Float32Array(N * 3), c0 = lin(color), tmp = new T.Color();
        const G = o.grad && [lin(o.grad[0]), lin(o.grad[1]), o.grad[2], o.grad[3]], ao = o.ao ?? .22, src = o.vc && g.attributes.color;
        for (let i = 0; i < N; i++) {
          if (src) tmp.setRGB(src.getX(i), src.getY(i), src.getZ(i)); else if (G) tmp.copy(G[0]).lerp(G[1], cl((p.getY(i) - G[2]) / (G[3] - G[2]), 0, 1)); else tmp.copy(c0);
          if (o.paint) o.paint(tmp, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
          const k = 1 - ao * cl(-n.getY(i), 0, 1); col[i * 3] = tmp.r * k; col[i * 3 + 1] = tmp.g * k; col[i * 3 + 2] = tmp.b * k;
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv2) g.deleteAttribute('uv2');
        _e.set(...(o.r || [0, 0, 0])); _q.setFromEuler(_e); const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
        _m.compose(new V(...(o.p || [0, 0, 0])), _q, new V(...s)); if (o.mat) _m.premultiply(o.mat); g.applyMatrix4(_m); fixFlip(g, _m);
        (parts[kind] = parts[kind] || []).push(g); return B;
      },
      // 左右対称に（x を反転して2つ置く）
      mirror(geo, color, o = {}) { const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0]; B.add(geo, color, o); B.add(geo, color, Object.assign({}, o, { p: [-p[0], p[1], p[2]], r: [r[0], -r[1], -r[2]], s: o.s === undefined ? [-1, 1, 1] : typeof o.s === 'number' ? [-o.s, o.s, o.s] : [-o.s[0], o.s[1], o.s[2]] })); return B; },
      geos() { return parts; },
      build(name) {
        const grp = new T.Group(); grp.name = name || '';
        for (const k in parts) { const g = merge(parts[k]); const m = new T.Mesh(g, material(k)); m.castShadow = k !== 'glow'; m.receiveShadow = true; if (k === 'glow') m.userData.noLine = true; grp.add(m); }
        return grp;
      }
    };
    return B;
  }
  function merge(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const g of list) {
      const a = g.attributes;
      pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); col.set(a.color.array, o * 3); o += a.position.count;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeBoundingSphere(); return g;
  }
  // 反転（負の拡大）で裏返った三角形の向きを戻す（add() の中で使う）
  function fixFlip(g, m) { if (m.determinant() < 0) { const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color && g.attributes.color.array; for (let i = 0; i < p.length; i += 9) for (const A of [p, n, c]) { if (!A) continue; for (let k = 0; k < 3; k++) { const t = A[i + 3 + k]; A[i + 3 + k] = A[i + 6 + k]; A[i + 6 + k] = t; } } } }

  window.ArtKit = { T, V, PI, TAU, lin, rng, noise, fbm, weld, rbox, lathe, tube, blob, extrude, arcPlate, ribbon, roof, builder, material, merge, fixFlip };
})();

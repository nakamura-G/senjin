// 閃迅 — 自然物の造形（ArtNature）。種ごとに形が少しずつ違う。
//   pine(seed) 松（雲のような葉の段・うねる幹）／ broad(seed, kind) 広葉樹 kind='green'|'maple'|'sakura'
//   rock(seed) 苔むした岩 ／ tuft(seed) 草の株 ／ bush(seed) 低木 ／ bamboo(seed) 竹の株
//   lod: 0＝近く（細かい）、1＝遠く（粗い）
(function () {
  const K = ArtKit, { T, V, PI, TAU, lin, rng, fbm } = K;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const LEAF = {
    pine: [0x142a22, 0x355e30, 0x6e9a44], green: [0x1a3a22, 0x467e30, 0x8cba50],
    maple: [0x5a1812, 0xa8341a, 0xdc7a2c], sakura: [0x8a4a64, 0xd88aa6, 0xf2c4d2], kiri: [0x5a4a1e, 0xb88a2a, 0xf0d070]
  };
  // 葉の塊の塗り：下は暗く、上と外側は明るく、ところどころ色むら
  function leafPaint(pal, seed, o) {
    const a = lin(pal[0]), b = lin(pal[1]), c = lin(pal[2]);
    return (t, x, y, z, nx, ny, nz) => {
      const up = cl(ny * .5 + .5, 0, 1), n = fbm(x * .9 + seed, y * .9, z * .9 - seed) * .5 + .5;
      const cav = o && o.c ? cl(Math.hypot(x - o.c[0], (y - o.c[1]) * 1.6, z - o.c[2]) / o.r, 0, 1) : 1; t.copy(a).lerp(b, cl(up * 1.3 * (.35 + cav * .75), 0, 1)); t.lerp(c, cl((up - .6) * 2.2 + (n - .5) * .8, 0, 1) * cav * .55); t.multiplyScalar(.82 + n * .22);
    };
  }
  function barkPaint(c0, c1, seed) {
    const a = lin(c0), b = lin(c1);
    return (t, x, y, z) => { const n = Math.abs(fbm(Math.atan2(z, x) * 1.4 + seed, y * 2.2, seed)); t.copy(a).lerp(b, cl(n * 2.2, 0, 1)); };
  }
  // 葉の段（平たい雲）。中心と、周りに小さな塊を重ねる
  function pad(b, x, y, z, r, pal, R, o = {}) {
    const n = o.n || 3 + (R() * 3 | 0), det = o.lod ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = i ? r * (.45 + R() * .35) : 0, rr = r * (i ? .55 + R() * .3 : 1);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = y + (i ? (R() - .3) * r * .25 : 0);
      b.add(K.blob(rr, { seed: R() * 99, amp: .22, amp2: o.lod ? 0 : .16, freq: 2.2, det, flatBottom: .35 }), 0xffffff, { p: [px, py, pz], s: [1, o.flat ?? .42, 1], r: [0, R() * TAU, 0], paint: leafPaint(pal, R() * 9, { c: [x, y, z], r: r * 1.1 }), ao: 0 });
    }
  }

  function pine(seed = 1, o = {}) {
    const R = rng(seed * 977 + 3), b = K.builder(), lod = o.lod || 0, H = 5.2 + R() * 1.8, lean = (R() - .5) * 1.2, lean2 = (R() - .5) * .8;
    const pts = [[0, 0, 0], [lean * .2, H * .3, lean2 * .2], [lean * .9, H * .6, lean2 * .3], [lean * .6, H * .85, lean2 * .8], [lean * .2, H, lean2 * .5]];
    b.add(K.tube(pts, t => .34 * (1 - t * .7) + (t < .06 ? (.06 - t) * 3 : 0), lod ? 6 : 9, lod ? 6 : 14), 0xffffff, { paint: barkPaint(0x7a4b30, 0x3a251a, seed) });
    const curve = new T.CatmullRomCurve3(pts.map(p => new V(...p))), nb = 4 + (R() * 3 | 0);
    for (let i = 0; i < nb; i++) {
      const t = .42 + i / nb * .5, s = curve.getPointAt(t), a = i * 2.4 + R(), L = (1.3 + R() * 1.4) * (1.1 - t * .5), dx = Math.cos(a), dz = Math.sin(a);
      const e = [s.x + dx * L, s.y + (R() - .2) * .5, s.z + dz * L], m = [s.x + dx * L * .5, s.y + .35, s.z + dz * L * .5];
      b.add(K.tube([[s.x, s.y, s.z], m, e], [.11 * (1.2 - t * .6), .04], lod ? 5 : 6, lod ? 4 : 8), 0xffffff, { paint: barkPaint(0x6a4028, 0x33221a, seed + i) });
      pad(b, e[0], e[1] + .15, e[2], 1.0 + R() * .5, LEAF.pine, R, { lod });
    }
    const top = curve.getPointAt(1); pad(b, top.x, top.y + .2, top.z, 1.25, LEAF.pine, R, { n: 4, lod });
    if (o.snow) snowCap(b, R);
    return b.build('pine');
  }
  function snowCap() { }

  function broad(seed = 1, kind = 'green', o = {}) {
    const R = rng(seed * 613 + 7), b = K.builder(), lod = o.lod || 0, pal = LEAF[kind] || LEAF.green, H = 1.5 + R() * .5, rs = lod ? 5 : 8;
    const bark = kind === 'sakura' ? [0x5a3a36, 0x2e1e1e] : kind === 'maple' ? [0x5a4636, 0x2e241e] : [0x6a5a44, 0x342a20];
    const tips = [];
    function branch(p, dir, len, r, depth) {
      const e = p.clone().addScaledVector(dir, len), m = p.clone().addScaledVector(dir, len * .5).add(new V((R() - .5) * .3, .1, (R() - .5) * .3));
      b.add(K.tube([p.toArray(), m.toArray(), e.toArray()], [r, r * .62], rs, lod ? 3 : 6), 0xffffff, { paint: barkPaint(bark[0], bark[1], seed + depth) });
      if (depth <= 0) { tips.push(e); return; }
      const n = 2 + (R() < .4 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, d = dir.clone().multiplyScalar(.4).add(new V(Math.cos(a) * .9, .3 + R() * .3, Math.sin(a) * .9)).normalize();
        branch(e, d, len * (.72 + R() * .2), r * .66, depth - 1);
      }
    }
    const base = new V(0, 0, 0), up = new V((R() - .5) * .25, 1, (R() - .5) * .25).normalize();
    b.add(K.lathe([[.42, -.2], [.36, 0], [.27, .35], [.24, .6]], rs), 0xffffff, { paint: barkPaint(bark[0], bark[1], seed) }); // 根元のふくらみ
    branch(base, up, H, .26, 2);
    // 葉：枝先ごとに塊、上にかぶさる大きな塊
    for (const t of tips) pad(b, t.x, t.y + .25, t.z, 1.2 + R() * .45, pal, R, { n: 2 + (R() * 2 | 0), flat: .8, lod });
    let cx = 0, cy = 0, cz = 0; for (const t of tips) { cx += t.x; cy = Math.max(cy, t.y); cz += t.z; } cx /= tips.length; cz /= tips.length;
    pad(b, cx, cy + .2, cz, 2.1, pal, R, { n: 3, flat: .75, lod });
    return b.build(kind);
  }

  function rock(seed = 1, o = {}) {
    const R = rng(seed * 331 + 1), b = K.builder(), moss = lin(o.moss || 0x5a7a34), g0 = lin(0x6b6862), g1 = lin(0x9c978c);
    const paint = (t, x, y, z, nx, ny) => { const n = fbm(x * 1.3 + seed, y * 3, z * 1.3) * .5 + .5; t.copy(g0).lerp(g1, n); if (Math.abs(fbm(0, y * 5 + seed, 0)) < .08) t.multiplyScalar(.8); if (ny > .5) t.lerp(moss, cl((ny - .5) * 3 * (.6 + n * .6), 0, 1)); };
    b.add(K.blob(1, { seed: seed * 1.7, amp: .42, det: 1, facet: true }), 0xffffff, { s: [1.3 + R() * .5, .7 + R() * .3, 1 + R() * .4], r: [0, R() * TAU, 0], paint, ao: .3 });
    if (R() < .7) b.add(K.blob(.5, { seed: seed * 2.9, amp: .4, det: 1, facet: true }), 0xffffff, { p: [1.1, -.15, .3], s: [1, .7, 1], paint, ao: .3 });
    return b.build('rock');
  }
  // 草の株：曲がった細い葉。根元は濃く、先は明るい
  function tuftGeo(seed = 1, o = {}) {
    const R = rng(seed * 71 + 5), P = [], C = [], c0 = lin(o.c0 || 0x2c5222), c1 = lin(o.c1 || 0x9cc85a), n = o.n || 11, t = new T.Color();
    for (let k = 0; k < n; k++) {
      const a = R() * TAU, h = (.35 + R() * .4) * (o.h || 1), lean = .15 + R() * .35, w = .035 + R() * .02, ox = Math.cos(a) * R() * .12, oz = Math.sin(a) * R() * .12, seg = 4;
      const pt = i => { const u = i / seg, d = lean * u * u * h * 1.6; return [ox + Math.cos(a) * d, u * h, oz + Math.sin(a) * d]; };
      for (let i = 0; i < seg; i++) {
        const [x0, y0, z0] = pt(i), [x1, y1, z1] = pt(i + 1), w0 = w * (1 - i / seg), w1 = w * (1 - (i + 1) / seg), sx = -Math.sin(a), sz = Math.cos(a);
        const q = [[x0 - sx * w0, y0, z0 - sz * w0], [x0 + sx * w0, y0, z0 + sz * w0], [x1 + sx * w1, y1, z1 + sz * w1], [x1 - sx * w1, y1, z1 - sz * w1]];
        for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); const u = (j < 2 ? i : i + 1) / seg; t.copy(c0).lerp(c1, Math.pow(u, .8)); C.push(t.r, t.g, t.b); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    const N = []; for (let i = 0; i < P.length / 3; i++) N.push(0, 1, 0); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
  }
  let tuftMat = null;
  function tuft(seed = 1, o = {}) { tuftMat = tuftMat || new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); const m = new T.Mesh(tuftGeo(seed, o), tuftMat); m.userData.noLine = true; return m; }
  function bush(seed = 1, o = {}) {
    const R = rng(seed * 59 + 2), b = K.builder(), pal = o.pal || [0x1e3e22, 0x3e7a32, 0x8cbc52];
    for (let i = 0; i < 5; i++) { const a = R() * TAU, d = i ? .45 : 0; b.add(K.blob(.55 + R() * .25, { seed: R() * 50, amp: .3, det: 2, flatBottom: .3 }), 0xffffff, { p: [Math.cos(a) * d, .35 + R() * .15, Math.sin(a) * d], s: [1, .75, 1], paint: leafPaint(pal, seed + i), ao: 0 }); }
    if (o.flowers) for (let i = 0; i < 14; i++) { const a = R() * TAU, u = R() * .9 + .1; b.add(K.blob(.06, { det: 0, amp: 0 }), o.flowers, { p: [Math.cos(a) * .7 * u, .55 + (1 - u) * .35, Math.sin(a) * .7 * u], ao: 0 }); }
    return b.build('bush');
  }
  function bamboo(seed = 1, o = {}) {
    const R = rng(seed * 41 + 9), b = K.builder(), n = o.n || 5;
    for (let k = 0; k < n; k++) {
      const x = (R() - .5) * 1.6, z = (R() - .5) * 1.6, H = 8 + R() * 5, lx = (R() - .5) * 1.2, lz = (R() - .5) * 1.2, r = .07 + R() * .03;
      b.add(K.tube([[x, 0, z], [x + lx * .3, H * .5, z + lz * .3], [x + lx, H, z + lz]], [r, r * .7], 7, 10), 0xffffff, { grad: [0x4f7a2c, 0x8fb84a, 0, H] });
      for (let j = 1; j < 9; j++) { const u = j / 9, px = x + lx * u * u, pz = z + lz * u * u; b.add(K.lathe([[r * 1.25, -.03], [r * 1.25, .03]], 7), 0x3f5f22, { p: [px, H * u, pz] }); }
      for (let j = 0; j < 7; j++) { // 葉の房
        const u = .55 + j / 7 * .45, px = x + lx * u * u, pz = z + lz * u * u, a = R() * TAU;
        for (let l = 0; l < 5; l++) {
          const aa = a + l * .5 - 1, L = .35 + R() * .2, sx = Math.cos(aa), sz = Math.sin(aa);
          b.add(K.ribbon([[px, H * u, pz], [px + sx * L * .5, H * u + .04, pz + sz * L * .5], [px + sx * L, H * u - .12, pz + sz * L]], q => Math.sin(PI * Math.min(1, q * 1.1)) * .07, .004, 5), 0xffffff, { m: 'double', grad: [0x3f6e2a, 0xa6cc5a, H * u - .1, H * u + .05], ao: 0 });
        }
      }
    }
    return b.build('bamboo');
  }

  window.ArtNature = { pine, broad, rock, tuft, tuftGeo, bush, bamboo, LEAF, leafPaint };
})();

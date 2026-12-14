// 閃駆 — 閃の里 (the hub village). Hand-made layout, built through the helpers index.html passes in.
// Coordinates: y up, ground y=0, +z = north. The village is about 340m across (walls at ±170).
// B(x0,x1,y0,y1,z0,z1,mat,opt) = solid box (collision), D(geo,mat,x,y,z,ry,sx,sy,sz) = scenery only.
(function () {
  function build(c) {
    const { B, D, G, M, rng, setPool } = c;
    // 新しい見た目（art/*.js）：当たり判定の箱は見せずに残し（ghost）、作り込んだ形を置く（c.art が全部を材質ごとにまとめる）
    const ART = !!(c.art && window.ArtArch && window.ArtNature), A = window.ArtArch, N = window.ArtNature, K = window.ArtKit, GH = ART ? { ghost: true } : {};
    const put = (o, x, y, z, ry = 0, s = 1) => c.art(o, x, y, z, ry, s);
    let seedN = 1; const sd = () => seedN++;
    const BURNT = !!c.burnt, BUILT = c.built || {};   // BUILT＝建て直した施設（焼け跡が元の建物に戻る）   // 焼けた里（メイン）：鬼灯家の夜討ちで焼かれたあと。頭領の屋敷・社・塔・大門は残る
    const HB = 170, info = { spawn: [0, 0, -36], spawnYaw: 0, spots: [], coins: [], walkers: [], deco: {} };

    // ---- ground, pond, mountains
    setPool(-130, -62, -40, 75);
    // mountains: organic peaks (scenery) in front of invisible walls; green foothills in front of the rock
    const T3 = THREE;
    function mtnGeo(sd, peak) {
      const g = new T3.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = Math.sin(x * 2.3 + sd) * Math.cos(z * 1.9 + sd * .7) * .55 + Math.sin((x + z) * 4.7 + sd * 2) * .25 + Math.sin(y * 7 + x * 3 - z * 2) * .12;
        const r = (1 + .22 * n) * (1 - peak * .25 * y * y), yy = Math.max(0, y) * (1 + peak * .25 * y) * (1 + .2 * n) - (y < .02 ? .05 : 0);
        p.setXYZ(i, x * r, yy, z * r);
      }
      g.computeVertexNormals(); g.userData.wuv = 'side'; return g;
    }
    const MG = [0, 1, 2, 3, 4].map(i => mtnGeo(i * 2.7 + 1, 1)), HGm = [0, 1, 2].map(i => mtnGeo(i * 1.9 + 9, 0));
    const W = (x0, x1, z0, z1, h) => B(x0, x1, 0, h, z0, z1, 'rock', { hide: true });
    W(-HB - 10, HB + 10, HB - 6, HB + 10, 90); W(-HB - 10, HB + 10, -HB - 10, -HB + 6, 90); W(-HB - 10, -HB + 6, -HB, HB, 90); W(HB - 6, HB + 10, -HB, HB, 90);
    const edge = (x, z, s, base) => {
      D(MG[(rng() * 5) | 0], M.rock, x, base, z, rng() * 6, s * (24 + rng() * 6), s * (34 + rng() * 34), s * (24 + rng() * 6));
      D(HGm[(rng() * 3) | 0], M.grass, x + (x > 0 ? -1 : x < -100 ? 1 : 0) * 8 * Math.abs(x) / HB, base, z + (z > 0 ? -1 : 1) * 8 * Math.abs(z) / HB, rng() * 6, s * 20, s * (9 + rng() * 8), s * 20);
    };
    for (let t = -HB; t <= HB; t += 30) {
      edge(t + rng() * 10, HB + 30, 1.05, 14); edge(t + rng() * 10, -HB - 30, 1, 0);
      edge(-HB - 30, t + rng() * 10, 1, t > 70 ? 14 : 0); edge(HB + 30, t + rng() * 10, 1, t > 70 ? 14 : 0);
    }
    B(-26, -14, 40, 41, 156, 166, 'wood'); info.coins.push([-20, 42.4, 160]);             // ledge on the north mountain
    D(MG[2], M.rock, -20, 14, 186, 0, 24, 34, 18);

    // ---- the high terrace (高台), with a cave behind the waterfall
    const terr = (x0, x1, z0, z1, top) => { B(x0, x1, 0, top - .4, z0, z1, 'rock'); B(x0, x1, top - .4, top, z0, z1, 'grass'); };
    terr(-HB, -100, 75, HB, 16); terr(-86, HB, 75, HB, 16);
    B(-100, -86, 5, 15.6, 75, HB, 'rock'); B(-100, -86, 15.6, 16, 75, HB, 'grass'); B(-100, -86, 0, 5, 86, HB, 'rock');
    info.coins.push([-93, 1.3, 81]); info.deco.fall = { x0: -100, x1: -86, z: 74.6, y0: -1, y1: 16 };
    for (let k = 1; k <= 32; k++) B(18, 28, 0, k * .5, 43 + k - 1, 43 + k, 'stone');      // stone steps up to the terrace
    const rockG = (() => { const g = new T3.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .22 * Math.sin(x * 5 + z * 3) * Math.cos(y * 4); p.setXYZ(i, x * n, y * n * .8, z * n); } g.computeVertexNormals(); g.userData.wuv = 'side'; return g; })();
    for (let x = -HB; x < HB; x += 5 + rng() * 5) { if (x > 15 && x < 31) continue; if (x > -101 && x < -85) continue;      // the cliff face is broken up by boulders and shrubs
      if (ART) { put(N.rock(sd()), x, rng() * 12, 75 - rng() * 1.2, rng() * 6, 1.6 + rng() * 1.4); if (rng() < .5) put(N.bush(sd()), x + 2, 15.6, 75.6, rng() * 6, 1.6 + rng()); continue; }
      D(rockG, M.rock, x, rng() * 12, 75 - rng() * 1.2, rng() * 6, 2.5 + rng() * 3, 2 + rng() * 3, 1.5 + rng());
      if (rng() < .5) D(G.ball, M.leaf2, x + 2, 15.6 + rng() * .4, 75.4, 0, 3 + rng() * 2, 1.6, 2); }
    for (let i = 0; i < 40; i++) { const x = -HB + 10 + rng() * (2 * HB - 20), z = -150 + rng() * 220; if (Math.hypot(x, z) < 34 || (x > -135 && x < -58 && z > -44 && z < 79)) continue; if (ART) { put(N.rock(sd()), x, 0, z, rng() * 6, .4 + rng() * .6); continue; } D(rockG, M.rock, x, 0, z, rng() * 6, .5 + rng() * .9, .4 + rng() * .6, .5 + rng() * .8); }
    lantern(15.5, 0, 41); lantern(30.5, 0, 41); lantern(15.5, 16, 78); lantern(30.5, 16, 78);

    // ---- helpers for buildings
    function roof(x, y, z, w, d, rh, mat, draw = true) { // hip roof: eaves slab + sloped top (stepped collision so you can stand on it)
      B(x - w / 2 - 1.4, x + w / 2 + 1.4, y, y + .5, z - d / 2 - 1.4, z + d / 2 + 1.4, mat || 'roof', GH);
      if (!ART) { D(G.roof, M[mat || 'roof'], x, y + .5 + rh / 2, z, 0, w + 2.6, rh, d + 2.6);
        for (let k = 1; k <= 3; k++) { const f = 1 - .7 * k / 4, W = (w + 2.6) * f, Dd = (d + 2.6) * f; B(x - W / 2, x + W / 2, y + .5, y + .5 + rh * k / 4, z - Dd / 2, z + Dd / 2, 'roof', { hide: true }); } }
      else { // 寄棟の形に合わせた段（見た目の屋根の面の少し下）
        const Wt = w + 2.8, Dt = d + 2.8, L = Math.max(Wt, Dt), S = Math.min(Wt, Dt), RL = (L - S) / 2;
        for (let k = 1; k <= 3; k++) { const v = (1 - k / 4) * .97, hl = RL + (L / 2 - RL) * v, hs = S / 2 * v, hx = Wt >= Dt ? hl : hs, hz = Wt >= Dt ? hs : hl; B(x - hx, x + hx, y + .5, y + .45 + rh * k / 4, z - hz, z + hz, 'roof', { hide: true }); }
        if (draw) { const b = K.builder(); A.hipRoof(b, w + 2.8, d + 2.8, rh, .35, { style: mat === 'red' ? 'red' : mat === 'straw' ? 'straw' : 'tile' }); b.add(K.rbox(w + .4, .5, d + .4, .05, 1), A.C.woodD, { p: [0, .2, 0] }); put(b.build('roof'), x, y, z); }
      }
      return y + .5 + rh;
    }
    // 焼け跡：低い石の土台、炭になった柱（高さまちまち）、崩れた壁の切れ端、倒れた梁、灰の山。土台と壁の切れ端には乗れる
    function ruin(x, z, w, d, h) {
      B(x - w / 2, x + w / 2, 0, .45, z - d / 2, z + d / 2, 'stone');
      const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]];
      for (const [sx, sz] of posts) { if (rng() < .25) continue; const ph = .8 + rng() * (h * .8), px = x + sx * (w / 2 - .3), pz = z + sz * (d / 2 - .3);
        B(px - .28, px + .28, .45, .45 + ph, pz - .28, pz + .28, 'char'); D(G.box, M.ember, px, .45 + ph + .05, pz, 0, .5, .12, .5, false); }
      for (let i = 0; i < 2; i++) { const along = rng() < .5, L = (along ? w : d) * (.3 + rng() * .3), wh = .7 + rng() * 1.6, sg = rng() < .5 ? -1 : 1,
          cx = along ? x + (rng() - .5) * (w - L) : x + sg * (w / 2 - .2), cz = along ? z + sg * (d / 2 - .2) : z + (rng() - .5) * (d - L);
        if (along) B(cx - L / 2, cx + L / 2, .45, .45 + wh, cz - .2, cz + .2, 'char'); else B(cx - .2, cx + .2, .45, .45 + wh, cz - L / 2, cz + L / 2, 'char'); }
      for (let i = 0; i < 2; i++) D(G.box, M.char, x + (rng() - .5) * w * .6, .7, z + (rng() - .5) * d * .6, rng() * 3, .35, .35, Math.max(w, d) * (.4 + rng() * .3));
      for (let i = 0; i < 3; i++) D(G.ball, M.ash, x + (rng() - .5) * w * .7, .45, z + (rng() - .5) * d * .7, 0, 2 + rng() * 2, .5, 2 + rng() * 2, false);
      (info.smoke = info.smoke || []).push([x, .8, z]);
      return 2.5;
    }
    function house(x, z, w, d, h, face, opt = {}) {
      if (BURNT && !opt.keep) return ruin(x, z, w, d, h);
      if (ART) return houseArt(x, z, w, d, h, face, opt);
      B(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, opt.wall || 'plaster');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) D(G.box, M.wood, x + sx * (w / 2 + .05), h / 2, z + sz * (d / 2 + .05), 0, .5, h, .5);
      D(G.box, M.stone, x, .35, z, 0, w + .7, .7, d + .7);                                // stone footing
      D(G.box, M.wood, x, 1.2, z, 0, w + .2, 1, d + .2);                                  // dark wainscot
      D(G.box, M.wood, x, h - .35, z, 0, w + .25, .35, d + .25);                          // top beam
      for (let k = 1; k < Math.floor(w / 4); k++) for (const sz of [-1, 1]) D(G.box, M.wood, x - w / 2 + k * w / Math.floor(w / 4), h / 2, z + sz * (d / 2 + .04), 0, .25, h, .2, false);   // posts
      for (let k = 1; k < Math.floor(d / 4); k++) for (const sx of [-1, 1]) D(G.box, M.wood, x + sx * (w / 2 + .04), h / 2, z - d / 2 + k * d / Math.floor(d / 4), 0, .2, h, .25, false);
      const f = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] }[face], fx = x + f[0] * (w / 2 + .06), fz = z + f[1] * (d / 2 + .06), along = f[0] ? 0 : 1;
      for (const sg of [-1, 1]) {                                                         // lattice windows on the side walls
        if (along) D(G.box, M.lattice, x + sg * (w / 2 + .08), h * .55, z + (rng() - .5) * d * .3, 0, .1, 1.4, Math.min(2.4, d * .4), false);
        else D(G.box, M.lattice, x + (rng() - .5) * w * .3, h * .55, z + sg * (d / 2 + .08), 0, Math.min(2.4, w * .4), 1.4, .1, false);
      }
      { const vw = along ? w : d, vx = fx + f[0] * 1.2, vz = fz + f[1] * 1.2;                // veranda (engawa) along the front, step-able
        B(vx - (along ? vw / 2 : 1.1), vx + (along ? vw / 2 : 1.1), 0, .55, vz - (along ? 1.1 : vw / 2), vz + (along ? 1.1 : vw / 2), 'wood'); }
      D(G.box, M.paper, fx, h * .45, fz, 0, along ? Math.min(w * .5, 8) : .1, h * .45, along ? .1 : Math.min(d * .5, 8));   // lit shoji
      if (opt.noren) D(G.box, M[opt.noren], fx + f[0] * .3, h * .62, fz + f[1] * .3, 0, along ? 5 : .08, 1.6, along ? .08 : 5);
      let top = roof(x, h, z, w, d, opt.rh || Math.min(w, d) * .28, opt.roof);
      D(G.box, M.roofDark, x, top + .15, z, 0, w > d ? w * .55 : .6, .5, w > d ? .6 : d * .55);    // ridge
      if (rng() < .35 && !opt.noProps) { const sx = x + (rng() - .5) * w, sz = z + (along ? -f[1] : 1) * (d / 2 + 1.2); barrel(sx, sz); if (rng() < .6) crate(sx + 1.6, sz); }
      if (opt.second) { B(x - w * .3, x + w * .3, h + .5, h + 5, z - d * .3, z + d * .3, opt.wall || 'plaster'); top = roof(x, h + 5, z, w * .6, d * .6, Math.min(w, d) * .2, opt.roof); }
      return top;
    }
    function houseArt(x, z, w, d, h, face, opt) {
      B(x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, opt.wall || 'plaster', GH);
      const f = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] }[face], fx = x + f[0] * (w / 2 + .06), fz = z + f[1] * (d / 2 + .06), along = f[0] ? 0 : 1;
      { const vw = along ? w : d, vx = fx + f[0] * 1.2, vz = fz + f[1] * 1.2;
        B(vx - (along ? vw / 2 : 1.1), vx + (along ? vw / 2 : 1.1), 0, .55, vz - (along ? 1.1 : vw / 2), vz + (along ? 1.1 : vw / 2), 'wood', GH); }
      const rh = opt.rh || Math.min(w, d) * .28, ry = { n: 0, s: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
      put(A.house({ w: along ? w : d, d: along ? d : w, h, rh, noren: opt.noren, wall: opt.wall, roof: opt.roof, second: opt.second, seed: sd() }), x, 0, z, ry);
      let top = roof(x, h, z, w, d, rh, opt.roof, false);
      if (rng() < .35 && !opt.noProps) { const sx = x + (rng() - .5) * w, sz = z + (along ? -f[1] : 1) * (d / 2 + 1.2); barrel(sx, sz); if (rng() < .6) crate(sx + 1.6, sz); }
      if (opt.second) { B(x - w * .3, x + w * .3, h + .5, h + 5, z - d * .3, z + d * .3, opt.wall || 'plaster', GH); top = roof(x, h + 5, z, w * .6, d * .6, Math.min(w, d) * .2, opt.roof, false); }
      return top;
    }
    function lantern(x, y, z) { // stone lantern (low: you can step over the base)
      if (ART) { B(x - .5, x + .5, y, y + 1.6, z - .5, z + .5, 'stone', GH); put(A.props.toro(sd()), x, y, z, rng() * .3, 1.45); return; }
      B(x - .5, x + .5, y, y + 1.6, z - .5, z + .5, 'stone'); D(G.box, M.stone, x, y + 1.9, z, 0, 1.3, .3, 1.3); D(G.box, M.paper, x, y + 2.35, z, 0, .7, .6, .7); D(G.roof, M.stone, x, y + 2.95, z, 0, 1.5, .6, 1.5);
    }
    function sakura(x, z, s = 1, y = 0) {
      B(x - .5 * s, x + .5 * s, y, y + 5 * s, z - .5 * s, z + .5 * s, 'bark', { hide: true }); if (ART) { put(N.broad(sd() * 3 + 1, 'sakura', { lod: 1 }), x, y, z, rng() * 6, 1.55 * s); return; } D(G.cyl, M.bark, x, y + 3 * s, z, 0, .9 * s, 6 * s, .9 * s);
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + rng(), r = (1.2 + rng() * 1.5) * s; D(G.ball, M.sakura, x + Math.cos(a) * r, y + (6 + rng() * 2) * s, z + Math.sin(a) * r, 0, (2 + rng()) * s, (1.6 + rng() * .6) * s, (2 + rng()) * s); }
    }
    function pine(x, z, s = 1, y = 0) {
      B(x - .4 * s, x + .4 * s, y, y + 6 * s, z - .4 * s, z + .4 * s, 'bark', { hide: true }); if (ART) { put(N.pine(sd() * 5 + 2, { lod: 1 }), x, y, z, rng() * 6, 1.45 * s); return; } D(G.cyl, M.bark, x, y + 3 * s, z, 0, .7 * s, 6 * s, .7 * s);
      for (let i = 0; i < 3; i++) D(G.cone, M.leaf, x, y + (5 + i * 2.2) * s, z, 0, (5 - i * 1.3) * s, 3 * s, (5 - i * 1.3) * s);
    }
    function spot(x, y, z, kind, label, face) { info.spots.push({ x, y, z, kind, label, face }); }
    function path(x0, x1, z0, z1, y = 0) { D(G.plane, M.dirt, (x0 + x1) / 2, y + .03, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, false); }
    function barrel(x, z, y = 0) { B(x - .55, x + .55, y, y + 1.2, z - .55, z + .55, 'wood', { hide: true }); if (ART) { put(A.props.barrel(sd()), x, y, z, rng() * 6, 1.3); return; } D(G.cyl, M.wood, x, y + .6, z, rng() * 3, 1.1, 1.2, 1.1); D(G.cyl, M.metal, x, y + .9, z, 0, 1.14, .08, 1.14, false); D(G.cyl, M.metal, x, y + .3, z, 0, 1.14, .08, 1.14, false); }
    let crateG = null;
    function crate(x, z, y = 0, s = 1) { B(x - .5 * s, x + .5 * s, y, y + s, z - .5 * s, z + .5 * s, 'wood', GH);
      if (ART) { if (!crateG) { const b = K.builder(), plank = (t, px, py, pz) => { t.copy(K.lin(0x9a7046)).lerp(K.lin(0x6a4a2e), Math.abs(K.fbm(px * 6, py * 6, pz * 6))); if (((py + 5) * 4.2) % 1 < .06) t.multiplyScalar(.6); };
          b.add(K.rbox(.96, .96, .96, .03, 1, .2), 0xffffff, { p: [0, .48, 0], paint: plank }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(K.rbox(.1, 1, .1, .01, 1), 0x4a3220, { p: [sx * .45, .5, sz * .45] }); crateG = b; }
        put(crateG.build('crate'), x, y, z, (rng() - .5) * .3, s); } }
    function bush(x, z, s = 1, y = 0) { if (ART) { put(N.bush(sd()), x, y, z, rng() * 6, s * .85); return; } for (let i = 0; i < 3; i++) D(G.ball, i % 2 ? M.leaf2 : M.leaf, x + (rng() - .5) * 1.6 * s, y + .5 * s, z + (rng() - .5) * 1.6 * s, 0, (1.6 + rng()) * s, (1.1 + rng() * .5) * s, (1.6 + rng()) * s); }
    function fence(x0, z0, x1, z1, y = 0) { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.ceil(L / 2.4); if (ART) { put(A.fence(L), (x0 + x1) / 2, y, (z0 + z1) / 2, a); return; }
      for (let i = 0; i <= n; i++) { const t = i / n; D(G.box, M.wood, x0 + (x1 - x0) * t, y + .6, z0 + (z1 - z0) * t, a, .18, 1.2, .18); }
      for (const hy of [.45, .95]) D(G.box, M.wood, (x0 + x1) / 2, y + hy, (z0 + z1) / 2, a, .08, .1, L); }
    function stall(x, z, ry, cloth) { if (BURNT) { crate(x, z, 0, 1.2); crate(x + 1.4, z + .3, 0, .9); return; } // yatai: counter, posts, cloth canopy, a lantern and goods
      const c = Math.cos(ry), s2 = Math.sin(ry), P = (dx, dz) => [x + dx * c + dz * s2, z - dx * s2 + dz * c];
      const [ax, az] = P(0, .4); B(ax - (c ? 1.7 : .6), ax + (c ? 1.7 : .6), 0, 1.05, az - (c ? .6 : 1.7), az + (c ? .6 : 1.7), 'wood', GH);
      if (ART) { put(A.stall(cloth, sd()), x, 0, z, ry); return; }
      for (const dx of [-1.6, 1.6]) for (const dz of [-.9, .9]) { const [px, pz] = P(dx, dz); D(G.box, M.wood, px, 1.3, pz, ry, .14, 2.6, .14); }
      const [rx, rz] = P(0, 0); D(G.box, M[cloth], rx, 2.65, rz, ry, 3.8, .12, 2.4); const [fx, fz] = P(0, -1.2); D(G.box, M[cloth], fx, 2.3, fz, ry, 3.8, .6, .06, false);
      const [lx, lz] = P(1.5, -1.25); D(G.ball, M.paper, lx, 1.9, lz, 0, .45, .6, .45, false);
      for (let i = 0; i < 4; i++) { const [gx, gz] = P(-1.2 + i * .8, .4); D(G.ball, M[['red', 'straw', 'leaf2', 'paper'][i]], gx, 1.15, gz, 0, .45, .25, .45, false); }
    }
    function nobori(x, z, cloth, y = 0) { if (BURNT) return; if (ART) { put(A.nobori(cloth), x, y, z, 0); return; } D(G.cyl, M.wood, x, y + 2.5, z, 0, .1, 5, .1); D(G.box, M[cloth], x + .45, y + 3, z, 0, .8, 3.2, .04, false); }
    function well(x, z) { if (ART) { B(x - 1.3, x + 1.3, 0, .9, z - 1.3, z + 1.3, 'stone', { hide: true }); put(A.well(), x, 0, z, rng() * 6); return; } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; D(G.box, M.stone, x + Math.cos(a) * 1.1, .45, z + Math.sin(a) * 1.1, -a, .5, .9, .9); }
      B(x - 1.3, x + 1.3, 0, .9, z - 1.3, z + 1.3, 'stone', { hide: true }); D(G.disc, M.water, x, .7, z, 0, .9, 1, .9, false);
      for (const sx of [-1, 1]) D(G.box, M.wood, x + sx * 1.1, 1.6, z, 0, .16, 2.2, .16); D(G.box, M.wood, x, 2.7, z, 0, 2.6, .16, .16); D(G.roof, M.roof, x, 3.1, z, 0, 3, .8, 2.2); }
    function cart(x, z, ry) { if (BURNT) { crate(x, z, 0, 1.1); return; } if (ART) { B(x - 1, x + 1, 0, 1.4, z - 1, z + 1, 'wood', { hide: true }); put(A.cart(), x, 0, z, ry); return; } D(G.box, M.wood, x, .9, z, ry, 1.6, .3, 2.8); for (const sx of [-1, 1]) D(G.cyl, M.wood, x + sx * .95 * Math.cos(ry), .6, z - sx * .95 * Math.sin(ry), ry, 1.2, .12, 1.2);
      D(G.ball, M.straw, x, 1.3, z, ry, 1.3, .7, 2.2); B(x - 1, x + 1, 0, 1.4, z - 1, z + 1, 'wood', { hide: true }); }
    function laundry(x, z, ry, n = 4) { if (BURNT) return; if (ART) { put(A.laundry(n), x, 0, z, ry); return; } const c = Math.cos(ry), s2 = Math.sin(ry); for (const k of [-1, 1]) D(G.box, M.wood, x + k * 3 * c, 1.3, z - k * 3 * s2, 0, .12, 2.6, .12);
      D(G.box, M.wood, x, 2.5, z, ry, 6, .05, .05, false); for (let i = 0; i < n; i++) { const t = -2.2 + i * 4.4 / (n - 1); D(G.box, M[['clothW', 'clothB', 'clothR', 'clothY'][i % 4]], x + t * c, 2, z - t * s2, ry, 1, 1, .04, false); } }
    const pots = info.pots = [];
    const pot = (x, y, z) => pots.push([x, y, z]);

    // ---- roads
    path(-5, 5, -160, -28); path(28, 150, -6, 6); path(-60, -28, 6, 14); path(-75, -5, -94, -88); path(-5, 5, 28, 43);
    D(G.disc, M.plaza, 0, .04, 0, 0, 30, 1, 30, false);                                    // central plaza

    // ---- the great sakura in the plaza (climb the branches; a coin on top)
    B(-1.4, 1.4, 0, 13, -1.4, 1.4, 'bark', GH); if (!ART) D(G.cyl, M.bark, 0, 7, 0, 0, 3.4, 14, 3.4);
    for (const [x0, x1, y, z0, z1] of [[1, 9, 9, -1, 1], [-9, -1, 11, -1, 1], [-1, 1, 13, 1, 8], [-1, 1, 15, -8, -1]]) B(x0, x1, y, y + .9, z0, z1, 'bark', GH);
    if (ART) { // 大桜：太い幹、登れる4本の枝（当たり判定の枝に沿う）、枝先と頭上の花の塊
      const b = K.builder(), bark = (t, x, y, z) => { const n = Math.abs(K.fbm(Math.atan2(z, x) * 1.6, y * .7, 3)); t.copy(K.lin(0x5a3a36)).lerp(K.lin(0x2a1a1a), Math.min(1, n * 2.2)); }, pal = [0xb06c8c, 0xf0a2be, 0xffdce8];
      b.add(K.tube([[0, -.5, 0], [.25, 4, .15], [-.1, 9, 0], [0, 13, 0], [.1, 16.5, .1]], t => 1.75 - t * .9 + (t < .08 ? (.08 - t) * 9 : 0), 14, 16), 0xffffff, { paint: bark });
      for (const [p0, p1] of [[[0, 9.45, 0], [9.2, 9.9, 0]], [[0, 11.45, 0], [-9.2, 11.9, 0]], [[0, 13.45, 0], [0, 13.9, 8.2]], [[0, 15.45, 0], [0, 15.9, -8.2]]]) {
        const m = [(p0[0] + p1[0]) / 2, p0[1] + .3, (p0[2] + p1[2]) / 2]; b.add(K.tube([p0, m, p1], [.62, .4], 10, 10), 0xffffff, { paint: bark });
        for (let i = 0; i < 3; i++) { const e = [p1[0] * (.75 + i * .12) + (rng() - .5) * 2, p1[1] + 1.3 + rng(), p1[2] * (.75 + i * .12) + (rng() - .5) * 2]; b.add(K.blob(1.8 + rng(), { seed: sd(), amp: .25, amp2: .14, freq: 2.2, det: 2, flatBottom: .3 }), 0xffffff, { p: e, s: [1, .6, 1], paint: N.leafPaint(pal, rng() * 9, { c: e, r: 2.4 }), ao: 0 }); }
      }
      for (let i = 0; i < 12; i++) { const a = i * .9, r = i < 4 ? 2 : 4 + rng() * 4.5, e = [Math.cos(a) * r, 16.2 + rng() * 2.8 - (r > 6 ? 1.2 : 0), Math.sin(a) * r];
        b.add(K.blob(3 + rng() * 1.4, { seed: sd(), amp: .25, amp2: .14, freq: 2.2, det: 2, flatBottom: .35 }), 0xffffff, { p: e, s: [1, .62, 1], paint: N.leafPaint(pal, rng() * 9, { c: [0, 17, 0], r: 10 }), ao: 0 }); }
      put(b.build('bigSakura'), 0, 0, 0);
    } else for (let i = 0; i < 9; i++) { const a = i * .7, r = 4 + rng() * 4; D(G.ball, M.sakura, Math.cos(a) * r, 15 + rng() * 4, Math.sin(a) * r, 0, 5 + rng() * 2, 3.4, 5 + rng() * 2); }
    info.coins.push([0, 20.5, 0]);
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) lantern(x, 0, z);

    // ---- mission hall (任務所) north of the plaza, with the notice board
    const hallTop = house(0, 46, 24, 12, 7, 's', { noren: 'noren', rh: 4, second: true, keep: BUILT.lib });
    D(G.box, M.wood, 0, 3.2, 39.6, 0, 7, 4, .4); for (let i = 0; i < 6; i++) D(G.box, M.paper, -2.6 + (i % 3) * 2.6, 4.2 - Math.floor(i / 3) * 1.8, 39.3, 0, 1.6, 1.3, .1, false);
    if (!BURNT) spot(0, 0, 35, 'board', '任務所', 's'); else spot(0, 0, 35, 'lib', BUILT.lib ? '書庫' : '大工（書庫の跡）', 's'); info.coins.push([0, hallTop + 1.4, 46]);

    // ---- shopping street (east)
    house(48, 17, 16, 12, 6, 's', { noren: 'red' }); 
    for (const x of [44, 52]) { if (ART) { put(A.props.bench(x), x, 0, 9, 0, 1.6); continue; } D(G.cyl, M.wood, x, 1.6, 8.5, 0, .15, 3.2, .15); D(G.cone, M.red, x, 3.4, 8.5, 0, 4, .8, 4); D(G.box, M.red, x, .5, 8.5, 0, 3, .4, 1, false); }
    house(68, 17, 14, 12, 6, 's'); house(86, 18, 16, 12, 7, 's', { second: true }); house(104, 17, 14, 12, 6, 's');
    house(49, -17, 18, 12, 6, 'n', { noren: 'noren', keep: BUILT.saiku }); if (!BURNT) spot(49, 0, -9, 'shop', '道具屋', 'n'); else if (BUILT.saikuOk) spot(49, 0, -9, 'saiku', BUILT.saiku ? '細工所' : '大工（細工所の跡）', 'n');   // 細工所：甲賀を救い出すと建てられる
    house(70, -17, 16, 12, 6, 'n', { noren: 'purple', keep: BUILT.mono }); if (!BURNT) spot(70, 0, -9, 'cloth', '呉服屋', 'n'); else if (BUILT.monoOk) spot(70, 0, -9, 'mono', BUILT.mono ? '物見' : '大工（物見の跡）', 'n');   // 物見：くノ一を救い出すと建てられる
    house(90, -18, 16, 12, 7, 'n'); house(108, -17, 14, 12, 6, 'n');
    // blacksmith at the end of the street: open forge, tall chimney (coin on top)
    house(132, 12, 20, 14, 7, 's', { wall: 'wood', keep: BUILT.smith });
    B(138, 142, 0, 19, 10, 14, 'stone'); info.coins.push([140, 20.4, 12]);
    D(G.box, M.stone, 128, .8, 1.5, 0, 4, 1.6, 3); D(G.box, M.glow, 128, 1.7, 1.5, 0, 2.4, .3, 1.8, false); D(G.box, M.metal, 123.5, .6, 1, 0, 1.6, 1.2, .8);
    spot(124, 0, 3, 'smith', !BURNT || BUILT.smith ? '鍛冶屋' : '大工（鍛冶屋の跡）', 's'); info.deco.forge = [128, 2, 1.5];
    for (const x of [36, 60, 80, 100, 118]) { lantern(x, 0, 7.5); lantern(x, 0, -7.5); }

    // ---- homes west of the plaza and around the south road
    house(-42, 26, 14, 12, 6, 'e'); house(-42, 2, 14, 12, 6, 'e', { second: true }); house(-42, -24, 14, 12, 6, 'e');
    house(-26, -60, 14, 12, 6, 'e'); house(26, -60, 14, 12, 6, 'w'); house(-26, -86, 14, 12, 6, 'e', { second: true }); house(26, -88, 16, 12, 6, 'w');
    house(50, -50, 12, 10, 5, 'w'); house(40, 50, 14, 12, 6, 's'); house(64, 56, 12, 10, 5, 's');
    for (const [x, z] of [[-20, -40], [20, -40], [-20, -110], [20, -112], [32, 32], [-30, 40], [-55, -60], [60, -75]]) sakura(x, z, 1 + rng() * .3);

    // ---- arched red bridge over the pond (and a coin under it, under water)
    const seg = [0.5, 1, 1.5, 2, 2.5, 2.5, 2, 1.5, 1, .5];
    seg.forEach((t, i) => { const x0 = -60 - i * 7.2, x1 = x0 - 7.2; B(x1, x0, t - .5, t, 8, 12, 'red', GH); if (!ART) { D(G.box, M.red, (x0 + x1) / 2, t + .6, 7.8, 0, 7.2, .2, .2, false); D(G.box, M.red, (x0 + x1) / 2, t + .6, 12.2, 0, 7.2, .2, .2, false); } });
    if (ART) put(A.bridge(72, 4.6, 2.55, .45), -96, 0, 10); else for (const x of [-60, -132]) for (const z of [7.8, 12.2]) D(G.cyl, M.red, x, 1, z, 0, .3, 2.2, .3);
    info.coins.push([-96, -5.6, 10]); info.coins.push([-104, 14, 40]);               // under the bridge / high over the pond
    for (let i = 0; i < 6; i++) B(-124 + i * 9, -121 + i * 9, -8, -1.3 + (i % 2) * 2.3, 50 + (i % 3) * 6, 53 + (i % 3) * 6, 'rock');   // stepping rocks
    // west bank: a small shrine in the bamboo
    for (let i = 0; i < 26; i++) { const x = -165 + rng() * 32, z = -60 + rng() * 120; if (Math.abs(z - 10) < 6) continue; B(x - .6, x + .6, 0, 18 + rng() * 22, z - .6, z + .6, 'bamboo', { look: 'bamboo' }); }
    house(-150, 10, 8, 6, 4, 'e', { roof: 'red' });

    // ---- dojo (south-west) with a training yard
    house(-80, -122, 28, 18, 8, 'n', { rh: 5, noren: 'noren' }); 
    for (let i = 0; i < 5; i++) { const x = -94 + i * 7; B(x - .45, x + .45, 0, 2.2, -98 - .45, -98 + .45, 'straw', { hide: true });
      if (ART) { const b = K.builder(); b.add(K.lathe([[.42, 0], [.45, .9], [.42, 2.0], [.2, 2.2], [.001, 2.22]], 12), 0xc9a95a, { paint: (t, px, py, pz) => { const a = Math.atan2(pz, px); t.multiplyScalar(.8 + .3 * Math.abs(Math.sin(a * 17))); if (Math.abs(py - .6) < .07 || Math.abs(py - 1.5) < .07) t.copy(K.lin(0x5a3a22)); } }); b.add(K.lathe([[.1, -.3], [.1, 0]], 8), A.C.wood, {}); put(b.build('makiwara'), x, 0, -98, rng()); }
      else D(G.cyl, M.straw, x, 1.1, -98, 0, .9, 2.2, .9); }

    // ---- main gate and watchtower (south)
    if (ART) { B(-10, -7.5, 0, 12, -156.5, -153.5, 'red', GH); B(7.5, 10, 0, 12, -156.5, -153.5, 'red', GH); B(-12, 12, 12, 13.2, -157, -153, 'red', GH);
      put(A.gate({ X: 8.75, H: 12, noRoof: true }), 0, 0, -155); const gt = roof(0, 13.2, -155, 22.2, 2.6, 2.2); info.coins.push([0, gt + 1.2, -155]); }
    else { B(-10, -7.5, 0, 12, -156.5, -153.5, 'red'); B(7.5, 10, 0, 12, -156.5, -153.5, 'red'); B(-12, 12, 12, 13.2, -157, -153, 'red'); B(-13.5, 13.5, 13.2, 13.8, -157.5, -152.5, 'roof');
      info.coins.push([0, 15.2, -155]); }
    for (const [x, z] of [[-33, -143], [-27, -143], [-33, -137], [-27, -137]]) B(x - .3, x + .3, 0, 18, z - .3, z + .3, 'wood');
    B(-34, -26, 18, 18.8, -144, -136, 'wood'); roof(-30, 23, -140, 6, 6, 2.2); info.coins.push([-30, 20.2, -140]);
    for (let z = -150; z < -60; z += 18) { pine(-15, z + rng() * 6); pine(15, z + 9 + rng() * 6); }

    // ---- bamboo grove and hot spring (south-east)
    for (let i = 0; i < 70; i++) { const x = 92 + rng() * 70, z = -162 + rng() * 105; if (x > 104 && x < 142 && z > -132 && z < -98) continue; B(x - .6, x + .6, 0, 16 + rng() * 26, z - .6, z + .6, 'bamboo', { look: 'bamboo' }); }
    info.coins.push([126, 23, -64]);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = 122 + Math.cos(a) * 14, z = -115 + Math.sin(a) * 9.5; B(x - 1.2, x + 1.2, 0, .55, z - 1.2, z + 1.2, 'rock'); }
    info.deco.onsen = { x: 122, z: -115, rx: 12.5, rz: 8 };
    house(146, -112, 10, 12, 5, 'w', { wall: 'wood', keep: true });

    // ---- on the terrace: five-storey pagoda, chief's house, shrine with torii
    let y = 16; for (let i = 0; i < 5; i++) { const s = 11 - i * 1.6; B(60 - s / 2, 60 + s / 2, y, y + 5.5, 120 - s / 2, 120 + s / 2, i % 2 ? 'wood' : 'plaster', GH);
      if (ART) { const b = K.builder(); A.tier(b, s, 5.5, 0); put(b.build('tier'), 60, y, 120); } y = roof(60, y + 5.5, 120, s, s, 1.6) - .2; }
    B(59.6, 60.4, y, y + 8, 119.6, 120.4, 'metal', { hide: true }); D(G.cyl, M.metal, 60, y + 4, 120, 0, .5, 8, .5); for (let i = 0; i < 5; i++) D(G.cyl, M.metal, 60, y + 1.5 + i * 1.2, 120, 0, 1.4, .2, 1.4);
    info.coins.push([60, y + 8.8, 120]);
    const chiefTop = house(-40, 126, 26, 16, 7, 's', { rh: 4.5, second: true, noren: 'noren', keep: true }); if (!BURNT) spot(-40, 16, 113, 'chief', '頭領の屋敷', 's');
    D(G.box, M.wood, -40, 16.4, 116.4, 0, 26, .8, 3);
    info.coins.push([-40, chiefTop + 1.2, 126]);
    for (let i = 0; i < 6; i++) { const z = 92 + i * 8; B(117, 118, 16, 22, z - .5, z + .5, 'red', { hide: true }); B(126, 127, 16, 22, z - .5, z + .5, 'red', { hide: true });
      if (ART) { put(A.torii(i, { Wd: 9, H: 6.3 }), 122, 16, z); continue; }
      D(G.cyl, M.red, 117.5, 19, z, 0, .9, 6, .9); D(G.cyl, M.red, 126.5, 19, z, 0, .9, 6, .9); D(G.box, M.red, 122, 22.2, z, 0, 13, .7, 1); D(G.box, M.wood, 122, 23, z, 0, 14, .5, 1.2); }
    const shrineTop = house(122, 148, 12, 10, 6, 's', { roof: 'red', rh: 3, keep: true }) ; 
    void shrineTop;
    for (const [x, z] of [[20, 100], [95, 100], [-75, 100], [140, 150], [-10, 150]]) sakura(x, z, 1.2, 16);
    for (const [x, z] of [[0, 90], [-20, 160], [90, 160], [150, 95]]) pine(x, z, 1.1, 16);

    // ---- lived-in details: stalls, banners, wells, carts, laundry, bushes, fences
    const tip = (x, z, ry, cloth, line, y = 0) => { if (BURNT) return; stall(x, z, ry, cloth); const c = Math.cos(ry), s2 = Math.sin(ry); info.spots.push({ x: x - 1.9 * s2, y, z: z - 1.9 * c, kind: 'tip', label: '屋台', line, kx: x + 1.4 * s2, kz: z + 1.4 * c }); };
    tip(21, -21, Math.PI * .75, 'clothR', '焼き団子はいかが？ 池の底には、昔の忍が落とした物が沈んでるって話さ。');
    tip(-21, -21, -Math.PI * .75, 'clothB', '壺を見かけたら斬ってごらん。いい音で割れるよ。');
    tip(-21, 21, -Math.PI * .25, 'clothY', '屋根の上は見張りの目が届きにくい。忍なら上を通るもんさ。');
    tip(21, 21, Math.PI * .25, 'purple', '伊賀・甲賀・くノ一・鷹匠、流派ごとに得物も戦い方もまるで違うんだとさ。');
    tip(-10, -72, -Math.PI / 2, 'clothR', '竹林のてっぺんまで登ると、里がぜんぶ見渡せるよ。');
    tip(10, -104, Math.PI / 2, 'clothW', '南の大門の上に、何か光る物が見えた気がするねえ。');
    tip(-58, 22, -Math.PI / 2, 'clothB', '滝の裏には洞があるって話だ。濡れてもいいならね。');
    tip(-62, -100, Math.PI, 'clothY', '道場の師範は、壁を蹴って登る稽古が好きでねえ。');
    tip(122, -100, 0, 'clothW', '湯上がりの一杯は格別さ。温泉に浸かると次の任務で体が丈夫になるよ。');
    for (const [x, z, c] of [[56.5, 10, 'red'], [40.5, 10, 'red'], [61.5, -10, 'noren'], [78.5, -10, 'purple'], [-66, -106, 'clothW'], [-94, -106, 'clothW'], [116, 0, 'clothR'], [36, -10, 'clothY']]) nobori(x, z, c);
    for (const z of [100, 120, 136]) { nobori(113, z, 'red', 16); nobori(131, z, 'red', 16); }
    well(-28, -36); well(36, -34);
    cart(10, -34, .3); cart(146, -4, 1.2); cart(-64, -78, 2.2);
    laundry(-42, -44, 0); laundry(40, -72, Math.PI / 2); laundry(-50, -10, Math.PI / 2, 3);
    for (const [x, z] of [[-30, -28], [30, -28], [-34, 30], [34, 30], [-30, 0], [30, 30], [-58, -30], [-58, 50], [-58, 66], [-140, -40], [-56, -8], [12, -50], [-12, -40],
      [16, -150], [-18, -146], [60, -40], [74, -40], [88, 30], [116, 30], [150, 30], [150, -30], [-70, -140], [-90, -140], [-150, -130], [-120, -140], [-100, -100]]) bush(x, z, .8 + rng() * .5);
    for (const [x, z] of [[-60, 90], [-20, 96], [40, 96], [80, 100], [100, 150], [-80, 150], [20, 160], [-140, 100], [-150, 140], [150, 140]]) bush(x, z, 1 + rng() * .5, 16);
    fence(-19, -48, -33, -48); fence(-19, -72, -33, -72); fence(19, -72, 33, -72); fence(19, -46, 33, -46); fence(-150, -150, -110, -150); fence(-50, -150, -15, -150);
    // rice paddies (south-west): shallow water, raised banks you can walk, rows of rice, a scarecrow and a hut
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x0 = -158 + i * 18, z0 = -104 + j * 19, x1 = x0 + 16, z1 = z0 + 17;
      D(G.plane, M.paddy, (x0 + x1) / 2, .12, (z0 + z1) / 2, 0, x1 - x0, 1, z1 - z0, false);
      B(x0 - 1, x1 + 1, 0, .3, z0 - 1, z0, 'dirt'); B(x0 - 1, x1 + 1, 0, .3, z1, z1 + 1, 'dirt'); B(x0 - 1, x0, 0, .3, z0, z1, 'dirt'); B(x1, x1 + 1, 0, .3, z0, z1, 'dirt');
      for (let a = 1; a < 8; a++) for (let b = 1; b < 8; b++) for (const o of [-.15, .15]) D(G.cone, M.rice, x0 + a * 2 + o, .45, z0 + b * 2.1 - o, 0, .22, .75, .22, false);
    }
    { const x = -122, z = -84; D(G.cyl, M.wood, x, 1.3, z, 0, .12, 2.6, .12); D(G.box, M.wood, x, 2.1, z, 0, 2, .12, .12); D(G.box, M.clothB, x, 1.8, z, 0, 1, .9, .3); D(G.ball, M.paper, x, 2.6, z, 0, .55, .55, .55); D(G.cone, M.straw, x, 3, z, 0, 1.2, .5, 1.2); }
    house(-150, -116, 8, 6, 3.6, 'n', { wall: 'wood', roof: 'straw', noProps: true });

    // 焼けた里の本陣：大門の内側の天幕と焚き火。頭領と生き残りが集まる
    if (BURNT) {
      const hx = 0, hz = -46;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(hx + sx * 4.6 - .15, hx + sx * 4.6 + .15, 0, 3.4, hz + sz * 3.2 - .15, hz + sz * 3.2 + .15, 'wood');
      D(G.roof, M.clothW, hx, 3.9, hz, 0, 10.6, 1.4, 7.8); B(hx - 5.3, hx + 5.3, 3.4, 3.7, hz - 3.9, hz + 3.9, 'clothW', { hide: true });
      for (const sx of [-1, 1]) D(G.box, M.clothW, hx + sx * 4.75, 1.9, hz + 1.2, 0, .06, 3, 5);
      D(G.box, M.wood, hx, .5, hz + 1.5, 0, 4, 1, 1.4);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; D(G.box, M.stone, hx + Math.cos(a) * 1.1, .2, hz - 8 + Math.sin(a) * 1.1, a, .5, .4, .5, false); }
      D(G.box, M.glow, hx, .35, hz - 8, .6, .9, .3, .25, false); D(G.box, M.glow, hx, .35, hz - 8, -.6, .9, .3, .25, false);
      info.deco.fire = [hx, .9, hz - 8]; info.spawn = [0, 0, -66];
      spot(hx, 0, hz - 3.6, 'honjin', '本陣', 's');
      spot(-40, 16, 113, 'chief', '頭領の屋敷', 's');
      for (const [x, z] of [[-14, -40], [16, -52], [-8, -60], [12, -36]]) crate(x, z, 0, 1 + rng() * .3);
    }

    // ---- breakable pots
    for (const p of [[22, 0, -26], [-24, 0, -26], [-48, 0, 14], [-36, 0, -34], [12, 0, -60], [-12, 0, -128], [48, 0, 25.5], [-99, 2.5, 10], [-90, 0, 83], [60, 16, 108],
      [-25, 16, 112], [112, 16, 136], [112, 0, -104], [-80, 0, -102], [-110, 0, -62], [145, 0, 2], [92, 0, -26], [-6, 13.8, -155]]) pot(...p);

    // ---- people walking around (paths are loops of points)
    if (BURNT) { info.walkers = [[[-6, -56], [6, -56], [6, -40], [-6, -40]], [[-20, -30], [-20, -70]], [[30, -40], [12, -40]]]; return info; }
    info.walkers = [
      [[-18, -18], [18, -18], [18, 18], [-18, 18]], [[30, 0], [120, 0]], [[0, -140], [0, -30]], [[-55, -40], [-55, 30]],
      [[12, -40], [12, -130], [-12, -130], [-12, -40]], [[100, -40], [40, -40]], [[-60, 90, 16], [40, 90, 16], [40, 150, 16]], [[-90, -90], [-60, -90]],
      [[40, 4], [140, -4]], [[-130, -110], [-104, -64]], [[80, 100, 16], [140, 100, 16]], [[-28, 10], [-55, -30]], [[3, -60], [3, -150]], [[60, 30], [150, 30]]
    ];
    return info;
  }
  window.SatoMap = { build };
})();

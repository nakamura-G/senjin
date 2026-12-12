// 天梯（てんてい）: 雲海から突き出た浮島と崖を、場面転換なしで登って頂上の天守へ。配置は種ごとに毎回ちがう。
// 天守は外から見て城とわかる本物の形（石垣・下見板と白漆喰・層ごとに違う屋根・破風・格子窓・華頭窓・廻縁）で、
// 中は穴蔵〜四階を階段で実際に歩いて登る。城主は最上階（望楼）にいる。
// SoraMap.build(ctx, {seed}) → info. ctx:
//   B(x0,x1,y0,y1,z0,z1,matKey,{hide})  当たり判定つきの箱（hide＝見えない）
//   geo(geometry, matKey)               見た目だけの形（世界座標で作って渡す）
//   art(object3D, x,y,z, ry, s)         art/*.js の形を置く（頂点色。最後にまとめて焼く）
(function () {
  const T = window.THREE, TAU = Math.PI * 2, PI = Math.PI;
  const rngOf = s => { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const L = 300, CLOUD = 0;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  function plankGeo(a, b, w, th) {
    const d = new T.Vector3().subVectors(b, a), l = d.length(), g = new T.BoxGeometry(l + .05, th, w);
    const m = new T.Matrix4(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d.clone().normalize());
    m.compose(a.clone().add(b).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)); g.applyMatrix4(m); return g;
  }
  function ropeGeo(a, b, r) {
    const d = new T.Vector3().subVectors(b, a), l = d.length(), g = new T.CylinderGeometry(r, r, l, 5, 1, true);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), m = new T.Matrix4();
    m.compose(a.clone().add(b).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)); g.applyMatrix4(m); return g;
  }
  // a grid surface P(u,v) (u,v in 0..1) → indexed geometry with vertex colours; up=true makes the faces look up
  function gridGeo(nu, nv, P, col, up = true) {
    const pos = [], C = [], I = [], c = new T.Color();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = P(i / nu, j / nv); pos.push(p[0], p[1], p[2]); col(c, p, i / nu, j / nv); C.push(c.r, c.g, c.b); }
    // which way do the faces look? sum the up-component of every quad's normal
    let ny = 0; const Q = (i, j) => { const k = (j * (nu + 1) + i) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = Q(i, j), b = Q(i + 1, j), d = Q(i, j + 1), e = Q(i + 1, j + 1); ny += (e[2] - a[2]) * (d[0] - b[0]) - (e[0] - a[0]) * (d[2] - b[2]); }
    const flip = (ny > 0) === up; // (a,b,d) faces along (b-a)×(d-a)
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, k2 = k + nu + 1; flip ? I.push(k, k + 1, k2, k + 1, k2 + 1, k2) : I.push(k, k2, k + 1, k + 1, k2, k2 + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }

  // seasons: the colours of one climb (picked by the seed)
  const SEASON = [
    { name: '春', g0: 0x4a7a34, g1: 0x7a9e44, edge: 0x4a6a2e, trees: ['sakura', 'sakura', 'green', 'pine'], flower: 0xf6c4d4 },
    { name: '夏', g0: 0x3a6a2c, g1: 0x5e8e38, edge: 0x34582a, trees: ['green', 'green', 'pine', 'pine'], flower: 0xf0e2a0 },
    { name: '秋', g0: 0x6a7434, g1: 0x9a8a3e, edge: 0x5a5a2c, trees: ['maple', 'maple', 'pine', 'green'], flower: 0xe8a040 }
  ];

  function build(ctx, o = {}) {
    const seed = o.seed || 1, R = rngOf(seed * 7919 + 13), A = window.ArtArch, N = window.ArtNature, K = window.ArtKit, ART = !!(A && N && K);
    const SS = SEASON[seed % 3];
    const info = { L, cloudY: CLOUD, islands: [], camps: [], air: [], fuda: [], falls: [], spawn: null, castle: null, home: null, route: [], season: SS.name };
    const B = ctx.B, put = (ob, x, y, z, ry = 0, s = 1) => ctx.art(ob, x, y, z, ry, s);
    const clear = []; // spots kept free of trees
    const used = (x, z, r) => clear.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + r);
    const lin = c => new T.Color(c).convertSRGBToLinear();
    const G0 = lin(SS.g0), G1 = lin(SS.g1), GE = lin(SS.edge), SOIL = lin(0x6b4a30), SOILD = lin(0x3e2a1c);
    const ROCK = [lin(0x9a9284), lin(0x7a7266), lin(0xa89a80), lin(0x6a645a)], MOSS = lin(0x58783a);
    const fbm = K ? K.fbm : () => 0;

    // ---- an island outline: a closed, lumpy shape. rAt(θ) is shared by the look and the collision.
    function outline(s, round) {
      const M = 40, rs = [], h = [[2, .08 + R() * .12 * (1 - round)], [3, .05 + R() * .1 * (1 - round)], [5, .03 + R() * .05 * (1 - round)]].map(([k, a]) => [k, a, R() * TAU]);
      const st = round ? 1 : .78 + R() * .44, sa = R() * PI;
      for (let i = 0; i < M; i++) {
        const t = i / M * TAU; let r = 1; for (const [k, a, p] of h) r += Math.sin(t * k + p) * a;
        const ex = Math.cos(t - sa), ez = Math.sin(t - sa); r *= 1 / Math.sqrt(ex * ex / (st * st) + ez * ez * st * st) * .97;
        rs.push(s / 2 * r);
      }
      const rAt = t => { const f = ((t / TAU) % 1 + 1) % 1 * M, i = Math.floor(f), u = f - i; return rs[i % M] * (1 - u) + rs[(i + 1) % M] * u; };
      return { M, rs, rAt, rmax: Math.max(...rs), rmin: Math.min(...rs) };
    }
    const inside = (ol, x, z, inset) => Math.hypot(x, z) <= ol.rAt(Math.atan2(z, x)) - inset;
    // collision: strips (rows of ~3m) inside the outline, scaled by sc, from y0 to y1
    function strips(cx, cz, ol, sc, y0, y1, mat, hide = true) {
      const step = 3, R0 = ol.rmax * sc;
      for (let z = -R0; z < R0; z += step) {
        const z0 = z, z1 = Math.min(R0, z + step); let run = null;
        const ok = x => { const a = Math.atan2(z0, x), b = Math.atan2(z1, x); return Math.hypot(x, z0) <= ol.rAt(a) * sc - .35 && Math.hypot(x, z1) <= ol.rAt(b) * sc - .35; };
        for (let x = -R0; x <= R0 + .01; x += .5) {
          const inn = ok(x);
          if (inn && run === null) run = x; else if (!inn && run !== null) { if (x - .5 - run > .6) B(cx + run, cx + x - .5, y0, y1, cz + z0, cz + z1, mat, { hide }); run = null; }
        }
        if (run !== null && R0 - run > .6) B(cx + run, cx + R0, y0, y1, cz + z0, cz + z1, mat, { hide });
      }
    }
    // the look of an island: grass cap, a soil lip, strata rock tapering down, moss on ledges, hanging roots
    function islandArt(ol, depth, o2 = {}) {
      const b = K.builder(), M = ol.M, sd = R() * 100;
      const capR = [0, .3, .55, .75, .9, 1], DK = lin(0x2e4a22);
      const capP = (u, v) => { const t = u * TAU, r = ol.rAt(t) * capR[Math.round(v * 5)]; return [Math.cos(t) * r, .04, Math.sin(t) * r]; };
      b.add(gridGeo(M, 5, capP, (c, p, u, v) => { const n = fbm(p[0] * .09 + sd, p[2] * .09, 1.7) * .5 + .5; const f = fbm(p[0] * .45, p[2] * .45, sd) * .5 + .5; c.copy(G0).lerp(G1, cl(n * 1.3 - .15, 0, 1)).lerp(DK, cl((.45 - f) * 1.2, 0, .35)); if (v > .85) c.lerp(GE, (v - .85) * 4); }, true), 0xffffff, { vc: true, ao: 0 });
      // the side: lip (soil under the grass), then rock strata down to a rough point
      const rings = [[1.0, -.02], [1.035, -.35], [1.0, -.9], [.97, -1.5]];
      const nb = 9; for (let k = 1; k <= nb; k++) { const t = k / nb; rings.push([(Math.pow(1 - t, .85) * .93 + .04) * (o2.pillar ? 1 - t * .05 : 1), -1.5 - depth * Math.pow(t, 1.08)]); }
      if (o2.pillar) for (const r of rings) if (r[1] < -2) r[0] = Math.max(r[0], .82 - (-(r[1]) / depth) * .15);
      const noise = (t, y) => 1 + fbm(Math.cos(t) * 1.6 + sd, y * .14, Math.sin(t) * 1.6) * .22;
      const sideP = (u, v) => { const j = Math.round(v * (rings.length - 1)), [f, y] = rings[j], t = u * TAU, r = ol.rAt(t) * f * (j > 2 ? noise(t, y) : 1); return [Math.cos(t) * r, y, Math.sin(t) * r]; };
      const sg = gridGeo(M, rings.length - 1, sideP, () => {}, false);
      b.add(sg, 0xffffff, {
        ao: .3, paint: (c, x, y, z, nx, ny) => {
          if (y > -.2) { c.copy(GE); return; } if (y > -1.55) { c.copy(SOIL).lerp(SOILD, cl((-y - .3) / 1.2, 0, 1)); return; }
          const band = Math.floor((y + fbm(x * .05, z * .05, sd) * 3) / 2.2), n = fbm(x * .3, y * .5, z * .3) * .5 + .5;
          c.copy(ROCK[((band % 4) + 4) % 4]).lerp(ROCK[3], n * .4);
          if (ny > .25) c.lerp(MOSS, cl((ny - .25) * 1.8, 0, .85));
          c.multiplyScalar(cl(1 + y / (depth * 2.6), .55, 1));
        }
      });
      // hanging roots and moss
      const nr = Math.round(ol.rmax / 3) + (R() * 3 | 0);
      for (let i = 0; i < nr; i++) {
        const t = R() * TAU, r = ol.rAt(t) * .98, x = Math.cos(t) * r, z = Math.sin(t) * r, len = 1.5 + R() * (o2.pillar ? 3 : 5.5), sw = (R() - .5) * .8, moss = R() < .35;
        b.add(K.tube([[x, -1.1, z], [x * 1.01 + sw * .3, -1.1 - len * .4, z * 1.01], [x * .99 + sw, -1.1 - len, z * .99 + sw * .5]], [moss ? .16 : .09, .02], 4, 5), moss ? 0x4a6a2e : 0x4a3424, { ao: 0 });
      }
      // a few rock lumps sticking out of the side
      for (let i = 0, n = 1 + (ol.rmax / 6 | 0); i < n; i++) { const t = R() * TAU, y = -2 - R() * depth * .45, f = rings.find(r => r[1] <= y) || rings[rings.length - 1], r = ol.rAt(t) * f[0] * .95;
        b.add(K.blob(1 + R() * 1.4, { seed: R() * 50, amp: .35, det: 1, facet: true }), 0xffffff, { p: [Math.cos(t) * r, y, Math.sin(t) * r], s: [1.2, .8, 1.1], paint: (c, x, y2, z, nx, ny) => { c.copy(ROCK[1]).lerp(ROCK[0], fbm(x, y2, z) * .5 + .5); if (ny > .4) c.lerp(MOSS, .6); }, ao: .3 }); }
      return b.build('island');
    }
    // dress the top: grass tufts, flowers, bushes, rocks near the edge, trees inside
    function dress(isl, o2) {
      const { x, y, z, ol } = isl, rr = ol.rmin;
      const nt = Math.round(ol.rmax * ol.rmin / 9) + 3;
      for (let i = 0; i < nt; i++) { const a = R() * TAU, d = Math.sqrt(R()) * ol.rAt(a) * .92, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (used(tx, tz, 0)) continue; put(N.tuft(R() * 99 | 0, { h: .8 + R() * .6 }), tx, y + .02, tz, R() * TAU, 1 + R() * .5); }
      if (o2.bare) return;
      const nb = R() * (rr / 5) | 0; for (let i = 0; i < nb; i++) { const a = R() * TAU, d = ol.rAt(a) * (.55 + R() * .3), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d; if (used(bx, bz, 1.5)) continue; put(N.bush(R() * 99 | 0, R() < .5 ? { flowers: SS.flower } : {}), bx, y, bz, R() * TAU, .9 + R() * .6); }
      const nr = 1 + (R() * 2.5 | 0); for (let i = 0; i < nr; i++) { const a = R() * TAU, d = ol.rAt(a) * (.7 + R() * .18); put(N.rock(R() * 999 | 0), x + Math.cos(a) * d, y - .25, z + Math.sin(a) * d, R() * TAU, .7 + R() * 1.1); }
      const ntr = o2.trees != null ? o2.trees : rr > 9 ? 2 + (R() * (rr / 4) | 0) : R() < .6 ? 1 : 0;
      for (let i = 0; i < ntr; i++) {
        const a = R() * TAU, d = ol.rAt(a) * (.12 + R() * .5), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (used(tx, tz, 2.5)) continue; clear.push([tx, tz, 1.5]);
        const kind = SS.trees[R() * 4 | 0];
        put(kind === 'pine' ? N.pine(R() * 999 | 0, { lod: 1 }) : N.broad(R() * 999 | 0, kind, { lod: 1 }), tx, y, tz, R() * TAU, kind === 'pine' ? 1 + R() * .4 : .85 + R() * .35);
        B(tx - .35, tx + .35, y, y + 4, tz - .35, tz + .35, 'wood', { hide: true });
      }
    }
    // an island: outline + look + collision (3 layers that follow the taper)
    function island(x, y, z, s, o2 = {}) {
      const ol = o2.ol || outline(s, o2.round || 0), depth = o2.depth || s * (.7 + R() * .6) + 4;
      const isl = { x, y, z, s, ol, r: ol.rmax }; info.islands.push(isl);
      if (ART) put(islandArt(ol, depth, o2), x, y, z, 0, 1);
      strips(x, z, ol, 1, y - 2.6, y, 'grass', ART); if (!ART) B(x - .1, x + .1, y - 1, y, z - .1, z + .1, 'grass');
      if (depth > 8) strips(x, z, ol, .78, y - Math.min(depth * .45, 9), y - 2.6, 'rock', true);
      if (ART) dress(isl, o2);
      return isl;
    }
    // a rock column rising out of the clouds (a wall to cling to all the way up)
    function cliff(x, z, s, top) {
      const ol = outline(s, 0), h = top - CLOUD + 30;
      const isl = { x, y: top, z, s, ol, r: ol.rmax, cliff: true }; info.islands.push(isl);
      if (ART) {
        const b = K.builder(), M = ol.M, sd = R() * 100, nv = Math.max(6, Math.round(h / 7));
        b.add(gridGeo(M, 5, (u, v) => { const t = u * TAU, r = ol.rAt(t) * [0, .3, .55, .75, .9, 1][Math.round(v * 5)]; return [Math.cos(t) * r, .04, Math.sin(t) * r]; }, (c, p, u, v) => { c.copy(G0).lerp(G1, fbm(p[0] * .1, p[2] * .1, sd) * .5 + .5); if (v > .85) c.lerp(GE, (v - .85) * 4); }, true), 0xffffff, { vc: true, ao: 0 });
        const prof = v => v < .04 ? 1 - v * .5 : (1 + fbm(v * 4 + sd, 0, 0) * .12) * (1 + v * .12);
        b.add(gridGeo(M, nv, (u, v) => { const t = u * TAU, y = v < .04 ? -v / .04 * 1.2 : -1.2 - (h - 1.2) * (v - .04) / .96, r = ol.rAt(t) * prof(v) * (v > .04 ? 1 + fbm(Math.cos(t) * 1.5 + sd, y * .08, Math.sin(t) * 1.5) * .18 : 1); return [Math.cos(t) * r, y, Math.sin(t) * r]; }, () => {}, false), 0xffffff, {
          ao: .3, paint: (c, x2, y2, z2, nx, ny) => { if (y2 > -.2) { c.copy(GE); return; } if (y2 > -1.25) { c.copy(SOIL); return; } const band = Math.floor((y2 + fbm(x2 * .05, z2 * .05, sd) * 4) / 3); c.copy(ROCK[((band % 4) + 4) % 4]).lerp(ROCK[3], fbm(x2 * .2, y2 * .3, z2 * .2) * .3 + .2); if (ny > .3) c.lerp(MOSS, .7); c.multiplyScalar(cl(.75 + (y2 - CLOUD + top) / (top + 30) * .3, .6, 1)); }
        });
        put(b.build('cliff'), x, top, z, 0, 1);
      }
      strips(x, z, ol, 1, CLOUD - 30, top, 'rock', ART);
      if (ART) dress(isl, { trees: 1 + (R() * 2 | 0) });
      if (R() < .5) { const t = R() * TAU, r = ol.rAt(t) + .3; info.falls.push({ x: x + Math.cos(t) * r, z: z + Math.sin(t) * r, y: top - .4, h: top + 30, w: 3 + R() * 3, ry: -t + PI / 2 }); }
      return isl;
    }
    // watchtower (櫓): four legs, a floor at h, a little roof. Returns the floor height.
    function yagura(x, y, z, h = 8) {
      for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) B(x + sx - .2, x + sx + .2, y, y + h + 2.6, z + sz - .2, z + sz + .2, 'wood');
      B(x - 2.2, x + 2.2, y + h - .3, y + h, z - 2.2, z + 2.2, 'wood');
      for (const s of [-1, 1]) { B(x - 2.2, x + 2.2, y + h, y + h + 1, z + s * 2.1 - .08, z + s * 2.1 + .08, 'wood'); B(x + s * 2.1 - .08, x + s * 2.1 + .08, y + h, y + h + 1, z - 2.2, z + 2.2, 'wood'); }
      B(x - 2.8, x + 2.8, y + h + 2.6, y + h + 3, z - 2.8, z + 2.8, 'roof');
      for (let k = 1; k < 4; k++) B(x - 1.85, x - 1.35, y + k * h / 4 - .12, y + k * h / 4 + .12, z - 1.6, z + 1.6, 'wood');
      clear.push([x, z, 3]); return y + h;
    }
    function hut(x, y, z, ry) {
      const W = 9, D = 7, H = 4.2; clear.push([x, z, 7]);
      if (ART) put(A.house({ w: W, d: D, h: H, rh: 2.6, seed: R() * 99 | 0, wall: R() < .5 ? 'wood' : undefined }), x, y, z, ry);
      const sw = (Math.abs(ry) % PI) > .1, w = sw ? D : W, d = sw ? W : D;
      B(x - w / 2, x + w / 2, y, y + H + .3, z - d / 2, z + d / 2, 'plaster', { hide: ART });
      B(x - w / 2 - 1.4, x + w / 2 + 1.4, y + H + .35, y + H + .85, z - d / 2 - 1.4, z + d / 2 + 1.4, 'roof', { hide: ART });
      B(x - w / 4, x + w / 4, y + H + .85, y + H + 2.4, z - d / 4, z + d / 4, 'roof', { hide: ART });
    }
    function bridge(a, b) {
      const d = new T.Vector3().subVectors(b, a), l = Math.hypot(d.x, d.z), n = Math.max(3, Math.ceil(l / 1.6)), sag = Math.min(3, l * .06), pts = [];
      for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new T.Vector3(a.x + d.x * u, a.y + d.y * u - Math.sin(PI * u) * sag, a.z + d.z * u)); }
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1], m = p.clone().add(q).multiplyScalar(.5); B(m.x - 1.1, m.x + 1.1, m.y - .35, m.y, m.z - 1.1, m.z + 1.1, 'wood', { hide: true }); ctx.geo(plankGeo(p, q, 2.3, .18), 'wood'); }
      for (const s of [-1, 1]) { const nx = -d.z / l * 1.2 * s, nz = d.x / l * 1.2 * s;
        for (let i = 0; i < n; i++) { const p = pts[i].clone().add(new T.Vector3(nx, 1.05, nz)), q = pts[i + 1].clone().add(new T.Vector3(nx, 1.05, nz)); ctx.geo(ropeGeo(p, q, .05), 'rope'); if (i % 2 === 0) ctx.geo(ropeGeo(pts[i].clone().add(new T.Vector3(nx, 0, nz)), p, .04), 'rope'); } }
      for (const p of [a, b]) for (const s of [-1, 1]) { const nx = -d.z / l * 1.2 * s, nz = d.x / l * 1.2 * s; B(p.x + nx - .15, p.x + nx + .15, p.y, p.y + 1.4, p.z + nz - .15, p.z + nz + .15, 'wood'); }
    }
    const edgePt = (isl, tx, tz) => { const a = Math.atan2(tz - isl.z, tx - isl.x), r = isl.ol.rAt(a) * .9; return new T.Vector3(isl.x + Math.cos(a) * r, isl.y, isl.z + Math.sin(a) * r); };
    const free = (x, z, r) => Math.abs(x) < L - 20 - r && Math.abs(z) < L - 20 - r && !info.islands.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + 5);

    // ---- the route: a random walk from the shrine island to the castle plateau (different every climb)
    const a0 = R() * TAU, S = { x: Math.cos(a0) * 225, y: 14, z: Math.sin(a0) * 225 };
    const a1 = a0 + PI + (R() - .5) * 1.3, C = { x: Math.cos(a1) * 165, y: 128 + R() * 20, z: Math.sin(a1) * 165 };
    const PR = 50; // plateau radius
    clear.push([S.x, S.z, 12]);
    const start = island(S.x, S.y, S.z, 34, { trees: 3, round: .6 });
    const toC = Math.atan2(C.z - S.z, C.x - S.x);
    info.spawn = [S.x, S.y + .05, S.z]; info.home = [S.x - Math.cos(toC) * 6.5, S.y, S.z - Math.sin(toC) * 6.5];
    { const hx = S.x - Math.cos(toC) * 9, hz = S.z - Math.sin(toC) * 9; B(hx - 2.6, hx + 2.6, S.y, S.y + 3.4, hz - 2.6, hz + 2.6, 'wood', { hide: true }); }
    if (ART) { const ry = Math.atan2(Math.cos(toC), Math.sin(toC)); put(A.torii(3, { H: 5, Wd: 5 }), S.x + Math.cos(toC) * 6, S.y, S.z + Math.sin(toC) * 6, ry); put(A.shrine(seed), S.x - Math.cos(toC) * 9, S.y, S.z - Math.sin(toC) * 9, ry);
      for (const sx of [-1, 1]) put(A.nobori('clothR', 3 + sx), S.x + Math.cos(toC) * 3 - Math.sin(toC) * sx * 4, S.y, S.z + Math.sin(toC) * 3 + Math.cos(toC) * sx * 4, ry); }
    // pass 1: plan the path. It bends through a waypoint off to one side so the climb winds (about 16–20 islands).
    const side0 = R() < .5 ? -1 : 1, perp = toC + PI / 2 * side0;
    const Wp = { x: cl((S.x + C.x) / 2 + Math.cos(perp) * (125 + R() * 65), -L + 70, L - 70), z: cl((S.z + C.z) / 2 + Math.sin(perp) * (125 + R() * 65), -L + 70, L - 70) };
    const plan = []; let q = { x: S.x, z: S.z, r: start.r }, head = Math.atan2(Wp.z - S.z, Wp.x - S.x), leg = 0;
    for (let n = 0; n < 40; n++) {
      if (leg === 0 && Math.hypot(Wp.x - q.x, Wp.z - q.z) < 45) leg = 1;
      if (Math.hypot(C.x - q.x, C.z - q.z) < PR + 36) break;
      const Tg = leg ? C : Wp, kind = n % 4 === 3 ? 'big' : R() < .15 ? 'cluster' : R() < .18 ? 'pillar' : 'plain';
      const sz = kind === 'big' ? 26 + R() * 8 : kind === 'cluster' ? 7 : kind === 'pillar' ? 10 + R() * 5 : 10 + R() * 8;
      const want = Math.atan2(Tg.z - q.z, Tg.x - q.x); head += (R() - .5) * 1.1 + Math.atan2(Math.sin(want - head), Math.cos(want - head)) * .5;
      let x = 0, z = 0, ok = false;
      for (let t = 0; t < 7 && !ok; t++) { const h = head + (t ? (t % 2 ? 1 : -1) * Math.ceil(t / 2) * .4 : 0), dist = q.r * .9 + sz * .5 + 4 + R() * 11;
        x = cl(q.x + Math.cos(h) * dist, -L + 45, L - 45); z = cl(q.z + Math.sin(h) * dist, -L + 45, L - 45);
        ok = plan.every((o, j) => j === plan.length - 1 || Math.hypot(o.x - x, o.z - z) > o.s * .55 + sz * .55 + 6) && (n === 0 || Math.hypot(S.x - x, S.z - z) > start.r + sz * .55 + 6);
        if (ok) head = h; }
      plan.push({ x, z, s: sz, kind, head }); q = { x, z, r: sz * .55 };
    }
    // pass 2: heights by the distance walked, so each hop climbs about the same
    let walked = 0, lx = S.x, lz = S.z; for (const o of plan) { walked += Math.hypot(o.x - lx, o.z - lz); o.d = walked; lx = o.x; lz = o.z; }
    const Dtot = walked + Math.max(1, Math.hypot(C.x - lx, C.z - lz) - PR);
    let p = { x: S.x, y: S.y, z: S.z }, prev = start, i = 0, campK = 0;
    const names = ['苔の砦', '紅葉の関', '滝見の陣', '雲隠れの砦'];
    for (const o of plan) {
      i++;
      const prog = o.d / Dtot, camp = o.kind === 'big' && campK < 4, kind = o.kind, s = o.s, head = o.head;
      let nx = o.x, nz = o.z;
      const ny = S.y + (C.y - 2 - S.y) * prog + (camp ? 0 : (R() - .5) * 5);
      let isl;
      if (kind === 'cluster') { // stepping stones: 3–4 small islands around the node
        const n = 3 + (R() * 2 | 0);
        for (let k = 0; k < n; k++) { const al = (k - (n - 1)) * 9, lat = (k % 2 ? 1 : -1) * 6, x = nx + Math.cos(head) * al + Math.cos(head + PI / 2) * lat, z = nz + Math.sin(head) * al + Math.sin(head + PI / 2) * lat;
          isl = island(x, ny + (k - n + 1) * 2.2, z, 6 + R() * 4, { trees: R() < .3 ? 1 : 0, depth: 6 + R() * 6 }); }
        nx = isl.x; nz = isl.z;
      } else if (kind === 'pillar') isl = cliff(nx, nz, s, ny);
      else isl = island(nx, ny, nz, s, { trees: camp ? 3 : undefined, round: kind === 'big' ? .5 : 0 });
      info.route.push({ x: nx, y: ny, z: nz });
      // a rope bridge when the next island is near and about level
      const dh = Math.abs(ny - prev.y), gp = Math.hypot(nx - prev.x, nz - prev.z) - prev.r * .9 - isl.r * .9;
      if (kind !== 'cluster' && dh < 4 && gp > 4 && gp < 30 && R() < .6) bridge(edgePt(prev, nx, nz), edgePt(isl, prev.x, prev.z));
      if (camp) {
        const k = campK++, ry = Math.round(Math.atan2(S.x - nx, S.z - nz) / (PI / 2)) * PI / 2;
        hut(nx - isl.r * .25, ny, nz - isl.r * .15, ry);
        const tx = nx + isl.r * .35, tz = nz + isl.r * .25, ty = yagura(tx, ny, tz, 7 + k);
        if (ART) for (const sx of [-1, 1]) put(A.nobori('clothR', k + sx), nx + sx * 3, ny, nz + isl.r * .4, ry);
        const g = [], type = j => j === 0 && k >= 2 ? 'samu' : k >= 3 && j === 1 ? 'shino' : k >= 1 && j % 3 === 2 ? 'samu' : 'ashi';
        for (let j = 0; j < 3 + k; j++) { const a = j / (3 + k) * TAU + R(), d = isl.r * (.15 + R() * .25); g.push({ type: type(j), x: nx + Math.cos(a) * d, y: ny, z: nz + Math.sin(a) * d, yaw: R() * TAU, post: j % 2 === 0 }); }
        g.push({ type: 'yumi', x: tx, y: ty, z: tz, yaw: ry, post: true });
        if (k >= 2) g.push({ type: 'mihari', x: nx - isl.r * .35, y: ny, z: nz + isl.r * .3, yaw: ry, post: true });
        info.camps.push({ name: names[k], x: nx, y: ny, z: nz, r: isl.r * .8, guards: g, k });
      } else if (kind !== 'cluster' && R() < .4 && i > 1) {
        info.camps.push({ name: null, x: nx, y: ny, z: nz, r: isl.r * .5, guards: [{ type: R() < .3 && prog > .4 ? 'shino' : 'ashi', x: nx + 2, y: ny, z: nz, yaw: R() * TAU }], k: -1 });
      }
      // a side branch: two islands off the route with a scroll box at the end
      if (R() < .35 && i > 1) {
        const side = R() < .5 ? -1 : 1, bh = head + side * (1.1 + R() * .6); let bx = nx, by = ny, bz = nz, br = isl;
        for (let k = 0; k < 2; k++) { const s2 = 7 + R() * 5, d2 = br.r * .9 + s2 * .5 + 10 + R() * 12, x2 = bx + Math.cos(bh) * d2, z2 = bz + Math.sin(bh) * d2, y2 = by + 2 + R() * 8;
          if (!free(x2, z2, s2 * .6)) break; br = island(x2, y2, z2, s2, { trees: k ? 0 : undefined }); bx = x2; by = y2; bz = z2; if (k) info.fuda.push([x2, y2 + .1, z2]); }
      }
      // tall cliffs beside the route
      if (i % 3 === 1) { const side = R() < .5 ? -1 : 1, d2 = 44 + R() * 22, cx = nx + Math.cos(head + side * PI / 2) * d2, cz = nz + Math.sin(head + side * PI / 2) * d2, cs = 14 + R() * 12, ct = ny + 4 + R() * 22;
        if (free(cx, cz, cs * .6)) { const cf = cliff(cx, cz, cs, ct); if (R() < .5) { const ty = yagura(cx, ct, cz, 6); info.camps.push({ name: null, x: cx, y: ct, z: cz, r: 6, guards: [{ type: 'yumi', x: cx, y: ty, z: cz, yaw: Math.atan2(nx - cx, nz - cz), post: true }], k: -1 }); } else if (R() < .5) info.fuda.push([cx, ct + .1, cz]); } }
      if (i > 2 && i % 3 === 0) info.air.push({ type: prog > .55 ? 'shiki' : 'tako', x: (nx + prev.x) / 2, y: Math.max(ny, prev.y) + 9, z: (nz + prev.z) / 2, R: 12, n: prog > .55 ? 3 : 1 });
      p = { x: nx, y: ny, z: nz }; prev = isl;
    }
    // stepping islands from the last route island up to the plateau edge
    { const a = Math.atan2(p.z - C.z, p.x - C.x), ex = C.x + Math.cos(a) * (PR - 4), ez = C.z + Math.sin(a) * (PR - 4), dd = Math.hypot(ex - p.x, ez - p.z), n = Math.max(1, Math.round(dd / 22));
      for (let k = 1; k <= n; k++) { const u = k / (n + 1), x = p.x + (ex - p.x) * u, z = p.z + (ez - p.z) * u, y = p.y + (C.y - p.y) * u + (R() - .5) * 3; island(x, y, z, 8 + R() * 4, { trees: 0, depth: 7 }); } }
    // distant islands and columns for the view (you can still go there)
    for (let k = 0; k < 18; k++) { const a = R() * TAU, d = 120 + R() * 160, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 10 + R() * 16;
      if (!free(x, z, s * .6 + 6)) continue;
      if (R() < .45) cliff(x, z, s + 6, 20 + R() * 100); else { const isl = island(x, 25 + R() * 120, z, s); if (R() < .3) info.fuda.push([x, isl.y + .1, z]); } }

    // ---- the castle plateau and the keep
    const pol = outline(PR * 2, .75);
    // the keep faces the way you arrive (a quarter turn so its boxes stay square to the world)
    const arr = Math.atan2(p.x - C.x, p.z - C.z), kq = ((Math.round(arr / (PI / 2)) % 4) + 4) % 4, rot = kq * PI / 2;
    const ca = Math.round(Math.cos(rot)), sa = Math.round(Math.sin(rot)), fx = sa, fz = ca; // local +z (front) in the world
    const KX = C.x - fx * 8, KZ = C.z - fz * 8, KY = C.y; // the keep sits a little behind the middle
    clear.push([KX, KZ, 27]);
    island(C.x, C.y, C.z, PR * 2, { ol: pol, depth: 110, bare: true });
    info.castle = tenshu(KX, KY, KZ, rot);
    // courtyard: a gate on the edge where you arrive, two towers, guards, lanterns, pines
    { const gx = C.x + fx * (PR - 8), gz = C.z + fz * (PR - 8);
      if (ART) put(A.gate({ X: 3.2, H: 6.5 }), gx, C.y, gz, rot);
      const px = -fz, pz = fx; for (const s of [-1, 1]) { const x = gx + px * s * 3.2, z = gz + pz * s * 3.2, ex = Math.abs(px) * 1.1 + Math.abs(fx) * 1.35, ez = Math.abs(pz) * 1.1 + Math.abs(fz) * 1.35; B(x - ex, x + ex, C.y, C.y + 6.5, z - ez, z + ez, 'wood', { hide: ART }); }
      clear.push([gx, gz, 6], [KX, KZ, 26]);
      const cg = [];
      for (const s of [-1, 1]) { const tx = C.x + fx * 26 + px * s * 22, tz = C.z + fz * 26 + pz * s * 22, ty = yagura(tx, C.y, tz, 9); cg.push({ type: 'yumi', x: tx, y: ty, z: tz, yaw: rot, post: true }); }
      [['samu', -6, 30], ['samu', 6, 30], ['yaku', 0, 36], ['ashi', -18, 18], ['ashi', 18, 18], ['shino', 0, 22], ['mihari', -24, 2]].forEach(([t, dx, dz]) => cg.push({ type: t, x: C.x + px * dx + fx * dz, y: C.y, z: C.z + pz * dx + fz * dz, yaw: rot, post: t !== 'ashi' }));
      info.camps.push({ name: '天守の前庭', x: C.x + fx * 20, y: C.y, z: C.z + fz * 20, r: 34, guards: cg, k: 4, yard: true });
      info.air.push({ type: 'shiki', x: C.x, y: C.y + 34, z: C.z, R: 26, n: 4 });
      if (ART) {
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + .2, r = pol.rAt(a) * .86, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; if (used(x, z, 4)) continue; put(k % 3 ? N.pine(k + 50, { lod: 1 }) : N.broad(k + 60, SS.trees[0], { lod: 1 }), x, C.y, z, a, 1.3); B(x - .4, x + .4, C.y, C.y + 4, z - .4, z + .4, 'wood', { hide: true }); }
        for (const s of [-1, 1]) for (const d of [16, 34]) put(A.props.toro(d + s), C.x + px * s * 6 + fx * d, C.y, C.z + pz * s * 6 + fz * d, rot);
        const nt = 60; for (let k = 0; k < nt; k++) { const a = R() * TAU, d = Math.sqrt(R()) * pol.rAt(a) * .9, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; if (Math.hypot(x - KX, z - KZ) < 24) continue; put(N.tuft(k, { h: 1 }), x, C.y + .02, z, R() * TAU, 1.2); }
      }
      for (const t of [Math.atan2(pz, px) - fz * 0 + .35, Math.atan2(-pz, -px) - .4]) { const r = pol.rAt(t) + .3; info.falls.push({ x: C.x + Math.cos(t) * r, z: C.z + Math.sin(t) * r, y: C.y - .5, h: C.y + 30, w: 6, ry: -t + PI / 2 }); }
    }
    return info;

    // ================= 天守（てんしゅ）=================
    // Local frame: front (entrance) = +z, the keep's middle = (0,0), the plateau top = y 0.
    //   穴蔵 (stone base, y0–6.5, door in the front of the 石垣) → 一階 y7 (24×20, 武者走りと武具蔵) → 二階 y12 (20×16, 大広間)
    //   → 三階 y16.6 (15×12, 屋根裏) → 四階 望楼 y20.4 (12×10, 城主の間、外に廻縁)。上に入母屋の屋根。
    function tenshu(CX, CY, CZ, a) {
      const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
      const W = (x, z) => [CX + x * c + z * s, CZ - x * s + z * c];
      const CB = (x0, x1, y0, y1, z0, z1, m, o3) => { const p = W(x0, z0), q = W(x1, z1); B(Math.min(p[0], q[0]), Math.max(p[0], q[0]), CY + y0, CY + y1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), m, o3); };
      const wp = (x, y, z) => { const [wx, wz] = W(x, z); return [wx, CY + y, wz]; };
      const out = { x: CX, y: CY, z: CZ, rot: a, floors: [], rooms: [], guards: [], stairs: [], lord: null, door: wp(0, 0, 17.5), top: CY + 31, inside: { hx: 12.2, hz: 10.2 } };
      out.local = (wx, wz) => { const dx = wx - CX, dz = wz - CZ; return [dx * c - dz * s, dx * s + dz * c]; };
      // slab with a rectangular hole (hole = [x0,x1,z0,z1] or null)
      const slab = (x0, x1, z0, z1, y0, y1, m, h) => {
        if (!h) { CB(x0, x1, y0, y1, z0, z1, m); return; }
        if (h[2] > z0) CB(x0, x1, y0, y1, z0, h[2], m); if (h[3] < z1) CB(x0, x1, y0, y1, h[3], z1, m);
        if (h[0] > x0) CB(x0, h[0], y0, y1, h[2], h[3], m); if (h[1] < x1) CB(h[1], x1, y0, y1, h[2], h[3], m);
      };
      // a wall along x (at z) or along z (at x) with door gaps [a,b] (2.3m high, lintel above)
      const wallX = (z, x0, x1, y0, y1, gaps, m, th = .2) => { let u = x0; for (const [ga, gb] of gaps.concat([[x1, x1]])) { if (ga > u) CB(u, ga, y0, y1, z - th / 2, z + th / 2, m); if (gb > ga && y1 - y0 > 2.4) CB(ga, gb, y0 + 2.3, y1, z - th / 2, z + th / 2, m); u = gb; } };
      const wallZ = (x, z0, z1, y0, y1, gaps, m, th = .2) => { let u = z0; for (const [ga, gb] of gaps.concat([[z1, z1]])) { if (ga > u) CB(x - th / 2, x + th / 2, y0, y1, u, ga, m); if (gb > ga && y1 - y0 > 2.4) CB(x - th / 2, x + th / 2, y0 + 2.3, y1, ga, gb, m); u = gb; } };
      const rail = (x0, x1, z0, z1, y) => CB(x0, x1, y, y + 1, z0, z1, 'ylacq');
      // a steep stair going -z from zb (bottom) to zt (top), x0..x1, from y0 up to y1
      const stair = (x0, x1, zb, zt, y0, y1, m = 'yfloor') => { const n = Math.ceil((y1 - y0) / .47), tr = (zb - zt) / n; for (let k = 0; k < n; k++) CB(x0, x1, y0, y0 + (y1 - y0) * (k + 1) / n, zb - tr * (k + 1), zb - tr * k, m); out.stairs.push({ bot: wp((x0 + x1) / 2, y0, zb + .8), top: wp((x0 + x1) / 2, y1, zt - .8), y0: CY + y0, y1: CY + y1 }); };
      const room = (name, fl, x0, x1, z0, z1) => { const p = W(x0, z0), q = W(x1, z1); out.rooms.push({ name, fl, x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]) }); };
      const guard = (type, x, y, z, yaw, post = true) => { const [wx, wy, wz] = wp(x, y, z); out.guards.push({ type, x: wx, y: wy, z: wz, yaw: yaw + a, post }); };
      const FL = [{ name: '穴蔵', y: 0 }, { name: '一階', y: 7 }, { name: '二階', y: 12 }, { name: '三階', y: 16.6 }, { name: '四階', y: 20.4 }];
      out.floors = FL.map(f => ({ name: f.name, y: CY + f.y }));

      // ---- 石垣 and 穴蔵: a hollow stone base (ring of boxes in 4 layers following the batter), the door in the front
      const BH = 7, HX = 11, HZ = 9;
      for (let j = 0; j < 4; j++) {
        const y0 = j * BH / 4, y1 = (j + 1) * BH / 4, ins = 3 * Math.pow((j + .7) / 4, 1.4), ox = 18 - ins, oz = 16 - ins;
        CB(-ox, ox, y0, y1, -oz, -HZ, 'stone', { hide: ART }); CB(-ox, -HX, y0, y1, -HZ, HZ, 'stone', { hide: ART }); CB(HX, ox, y0, y1, -HZ, HZ, 'stone', { hide: ART });
        if (y0 < 3.6) { CB(-ox, -1.8, y0, y1, HZ, oz, 'stone', { hide: ART }); CB(1.8, ox, y0, y1, HZ, oz, 'stone', { hide: ART }); if (y1 > 3.6) CB(-1.8, 1.8, 3.6, y1, HZ, oz, 'stone', { hide: ART }); }
        else CB(-ox, ox, y0, y1, HZ, oz, 'stone', { hide: ART });
      }
      // the inside faces of the 穴蔵 and the door passage (seen from inside)
      if (ART) { CB(-HX - .3, -HX, 0, 6.5, -HZ, HZ, 'ystone'); CB(HX, HX + .3, 0, 6.5, -HZ, HZ, 'ystone'); CB(-HX, HX, 0, 6.5, -HZ - .3, -HZ, 'ystone'); CB(-HX, -1.8, 0, 6.5, HZ, HZ + .3, 'ystone'); CB(1.8, HX, 0, 6.5, HZ, HZ + .3, 'ystone'); CB(-1.8, 1.8, 3.6, 6.5, HZ, HZ + .3, 'ystone');
        for (const sx of [-1, 1]) CB(sx * 1.8 - (sx > 0 ? 0 : .25), sx * 1.8 + (sx > 0 ? .25 : 0), 0, 3.6, HZ, 15.6, 'ystone'); CB(-1.8, 1.8, 3.6, 3.85, HZ, 15.6, 'ywoodO'); }
      CB(-HX, HX, -.2, .07, -HZ, 15.5, 'ydoma');
      // 穴蔵: pillars, rice, barrels; the stair to 一階 along the west wall (going north)
      for (const x of [-5, 0, 5]) for (const z of [-5, 1]) CB(x - .25, x + .25, 0, 6.5, z - .25, z + .25, 'ywoodO');
      stair(-10.6, -8.6, 6.4, -2.6, 0, 7);
      CB(-11, -8.4, 6.5, 7, 6.6, 9, 'ywoodO'); // the stair's top landing support (just looks)
      room('穴蔵', 0, -HX, HX, -HZ, HZ);
      guard('ashi', 0, 0, 7.5, PI, true); guard('ashi', 6, 0, -3, 0, false); guard('mihari', -6, 0, -6, PI / 2, true);

      // ---- 一階: 武者走り (a corridor ring) around the inner rooms: 武具蔵 (west) and 板の間 (east)
      const H1 = [-10.7, -8.5, -2.7, 6.6];
      slab(-11.9, 11.9, -9.9, 9.9, 6.5, 7, 'yfloor', H1);
      rail(-10.7, -10.55, -2.7, 6.6, 7); rail(-10.7, -8.5, 6.6, 6.75, 7);
      // outer walls (the outside look is a skin of art just outside these)
      const ow = (hx, hz, y0, y1, m, t = .35) => { CB(-hx, hx, y0, y1, hz - t, hz, m); CB(-hx, hx, y0, y1, -hz, -hz + t, m); CB(-hx, -hx + t, y0, y1, -hz + t, hz - t, m); CB(hx - t, hx, y0, y1, -hz + t, hz - t, m); };
      ow(12, 10, 7, 12, 'yplaster');
      wallZ(-8.5, -7, 7, 7, 11.6, [[-5.5, -3.5]], 'yitado'); wallZ(8.5, -7, 7, 7, 11.6, [[-6, -4.5]], 'yitado');
      wallX(-7, -8.5, 8.5, 7, 11.6, [[2, 4]], 'yitado'); wallX(7, -8.5, 8.5, 7, 11.6, [[-4, -2], [4, 6]], 'yitado');
      wallZ(0, -7, 7, 7, 11.6, [[-1, 1]], 'yitado');
      stair(6.3, 8.3, 5, -1.6, 7, 12);
      room('武具蔵', 1, -8.5, 0, -7, 7); room('板の間', 1, 0, 8.5, -7, 7); room('武者走り', 1, -12, 12, -10, 10);
      guard('samu', -4.5, 7, 3, PI); guard('yumi', -6.5, 7, -5, PI / 2); guard('samu', 4, 7, 9, -PI / 2, false); guard('ashi', 3, 7, -3, 0, false);
      for (const x of [-6, -3]) for (const z of [-4.5, 4.5]) CB(x - .9, x + .9, 7, 9, z - .35, z + .35, 'ydark'); // weapon racks

      // ---- 二階: 大広間 (west, 4 pillars, a 床の間) and the stair room (east)
      const H2 = [6.2, 8.4, -1.7, 5.1];
      slab(-11.9, 11.9, -9.9, 9.9, 11.6, 11.97, 'yceil', H2); slab(-9.7, 9.7, -7.7, 7.7, 11.97, 12, 'ytatami', H2);
      rail(6.05, 6.2, -1.7, 5.1, 12); rail(8.4, 8.55, -1.7, 5.1, 12); rail(6.2, 8.4, 5.1, 5.25, 12);
      ow(10, 8, 12, 16.6, 'yfusuma3');
      wallZ(5, -7.65, 7.65, 12, 16.2, [[-6.5, -4.5], [-1, 1]], 'yshojiD');
      for (const x of [-2.5, 2]) for (const z of [-3.5, 3.5]) CB(x - .2, x + .2, 12, 16.2, z - .2, z + .2, 'ywoodO');
      CB(-8, -3, 12, 12.35, -7.65, -6.4, 'ywoodO'); // 床の間
      stair(-6.8, -4.8, 3.6, -3, 12, 16.6);
      room('大広間', 2, -10, 5, -8, 8); room('控えの間', 2, 5, 10, -8, 8);
      guard('samu', -2.5, 12, -5, 0); guard('shino', 2, 12, 5, PI, false); guard('yaku', -8, 12, 5.5, PI / 2); guard('shino', 7.5, 12, -6, PI);

      // ---- 三階: 屋根裏 (low, beams, chests), split by a board wall
      const H3 = [-6.9, -4.7, -3.1, 3.7];
      slab(-9.7, 9.7, -7.7, 7.7, 16.2, 16.6, 'yfloor', H3);
      rail(-4.7, -4.55, -3.1, 3.7, 16.6); rail(-6.9, -4.7, 3.7, 3.85, 16.6); rail(-7.15, -6.9, -3.1, 3.7, 16.6);
      ow(7.5, 6, 16.6, 20.4, 'yitado');
      wallZ(-1, -5.65, 5.65, 16.6, 20, [[-5, -3.5], [2.5, 4]], 'yitado');
      for (const [x, z] of [[1.5, 4.6], [5.8, 4.6], [5.8, -.5], [-3, 4.8]]) CB(x - .7, x + .7, 16.6, 17.5, z - .45, z + .45, 'ydark');
      stair(2.6, 4.6, 3, -2.6, 16.6, 20.4);
      for (const z of [-1.5, 2.2]) CB(-7.15, 2.2, 19.35, 19.65, z - .15, z + .15, 'ywoodO'); CB(-1.15, -.85, 19.35, 19.65, -5.65, 5.65, 'ywoodO');
      room('屋根裏', 3, -7.5, 7.5, -6, 6);
      guard('shino', -3, 16.6, -4.5, 0); guard('samu', 1, 16.6, -4, PI / 2, false);

      // ---- 四階 望楼: 城主の間 (tatami, gold walls, a raised 上段), the 廻縁 balcony outside (from the outside only)
      const H4 = [2.5, 4.7, -2.7, 3.1];
      slab(-7.6, 7.6, -6.6, 6.6, 20, 20.4, 'yfloor', H4); slab(-5.65, 5.65, -4.65, 4.65, 20.4, 20.43, 'ytatami', H4);
      rail(2.35, 2.5, -2.7, 3.1, 20.4); rail(2.5, 4.7, 3.1, 3.25, 20.4); rail(4.7, 5.65, -2.7, 3.1, 20.4);
      ow(6, 5, 20.4, 24.4, 'ygold');
      CB(-5.65, 1.5, 20.4, 20.7, -4.65, -2.4, 'ytatami'); // 上段
      CB(-5.65, 5.65, 24.0, 24.4, -4.65, 4.65, 'yceilg');
      for (const [x0, x1, z0, z1] of [[-7.6, 7.6, 6.45, 6.6], [-7.6, 7.6, -6.6, -6.45], [-7.6, -7.45, -6.45, 6.45], [7.45, 7.6, -6.45, 6.45]]) CB(x0, x1, 20.4, 21.3, z0, z1, 'ylacqr', { hide: ART });
      room('城主の間', 4, -6, 6, -5, 5);
      const lp = wp(-2, 20.7, -3.4); out.lord = { x: lp[0], y: lp[1], z: lp[2], yaw: a };
      guard('samu', 0, 20.4, 1, PI, true);

      // ---- roofs (collision: rings of boxes stepping up the slope) and the top 入母屋
      const ringCol = (ix, iz, ox, oz, yi, yo, n = 3) => { for (let k = 0; k < n; k++) { const f = (k + 1) / n, hx = ox - (ox - ix) * k / n, hz = oz - (oz - iz) * k / n, yt = yo + (yi - yo) * f; CB(-hx, hx, yo - .3, yt, iz, hz, 'roof', { hide: ART }); CB(-hx, hx, yo - .3, yt, -hz, -iz, 'roof', { hide: ART }); CB(-hx, -ix, yo - .3, yt, -iz, iz, 'roof', { hide: ART }); CB(ix, hx, yo - .3, yt, -iz, iz, 'roof', { hide: ART }); } };
      const RF = [[10, 8, 14.2, 12.2, 13.2, 10.8], [7.5, 6, 12.2, 10.2, 17.6, 15.6], [7.6, 6.6, 9.6, 8.6, 20.3, 19.2]];
      RF.forEach(r => ringCol(...r));
      CB(-7.2, 7.2, 24.4, 25.4, -6.2, 6.2, 'roof', { hide: ART }); CB(-5.6, 5.6, 25.4, 26.6, -4.6, 4.6, 'roof', { hide: ART }); CB(-4.4, 4.4, 26.6, 27.8, -3, 3, 'roof', { hide: ART }); CB(-4.6, 4.6, 27.8, 28.8, -1.3, 1.3, 'roof', { hide: ART });
      if (ART) put(keepArt(RF), CX, CY, CZ, a, 1);
      return out;
    }

    // the outside of the keep (all vertex colour, one model): 石垣, walls by storey, roofs, 破風, windows, 廻縁, 鯱
    function keepArt(RF) {
      const b = K.builder(), AC = A.C, cK = lin(0x1d1b19), cKl = lin(0x34302a), WOOD = AC.woodD;
      const pl = A.plaster(0xf2ece0, 0xcfc6b4);
      // 石垣: a curved batter (扇の勾配), corner stones lighter, the door cut out of the front
      { const ofs = t => 3 * Math.pow(1 - t, 1.6), BH = 7, st = A.stones(0x9a948a, 0x6a665e, .9);
        const face = (side, u0, u1, t0, t1) => { const nu = Math.max(2, Math.round((u1 - u0) / .45)), nv = 18;
          const P = (u, v) => { const t = t0 + (t1 - t0) * v, y = t * BH, hx = 15 + ofs(t), hz = 13 + ofs(t), w = u0 + (u1 - u0) * u; const along = side < 2 ? cl(w, -hx, hx) : cl(w, -hz, hz);
            return side === 0 ? [along, y, hz] : side === 1 ? [-along, y, -hz] : side === 2 ? [hx, y, -along] : [-hx, y, along]; };
          b.add(gridGeo(nu, nv, P, () => {}, true), 0xffffff, { paint: (cc, x, y, z) => { st(cc, x, y, z); const hx = 15 + ofs(y / BH), hz = 13 + ofs(y / BH); if (Math.abs(Math.abs(x) - hx) < 1.2 && Math.abs(Math.abs(z) - hz) < 1.2) cc.lerp(lin(0xb8b2a6), .5); }, ao: .2 }); };
        face(0, -18, -1.8, 0, 1); face(0, 1.8, 18, 0, 1); face(0, -1.8, 1.8, 3.6 / BH, 1); face(1, -18, 18, 0, 1); face(2, -18, 18, 0, 1); face(3, -18, 18, 0, 1);
        // the top of the stone base around the first storey (犬走り)
        b.add(K.rbox(30, .12, 3, .02, 1), 0xffffff, { p: [0, 7.0, 11.5], paint: st }); b.add(K.rbox(30, .12, 3, .02, 1), 0xffffff, { p: [0, 7.0, -11.5], paint: st });
        b.add(K.rbox(3, .12, 20, .02, 1), 0xffffff, { p: [13.5, 7.0, 0], paint: st }); b.add(K.rbox(3, .12, 20, .02, 1), 0xffffff, { p: [-13.5, 7.0, 0], paint: st });
        // the door: a heavy frame, iron-clad leaves standing open, a small roof
        for (const sx of [-1, 1]) { b.add(K.rbox(.4, 3.8, .45, .04), WOOD, { p: [sx * 2, 1.9, 16.05] }); b.add(K.rbox(1.7, 3.4, .14, .02, 1), 0x2a2420, { p: [sx * 2.75, 1.7, 16.9], r: [0, sx * 1.2, 0], m: 'metal' }); }
        b.add(K.rbox(4.6, .45, .5, .04), WOOD, { p: [0, 3.8, 16.05] });
        const gr = K.roof(5.6, 2.6, 1.1, { sides: 2, sori: .2, tile: .3 }); b.add(gr, 0xffffff, { vc: true, p: [0, 4.05, 16.3] });
      }
      // a storey's outside: wall skin (black boards below, white plaster above), posts, windows
      const storey = (hx, hz, y0, y1, o) => {
        const H = y1 - y0, kb = o.board ?? .45, off = .06;
        const sides = [[0, 1, 2 * hx], [PI, 1, 2 * hx], [PI / 2, 0, 2 * hz], [-PI / 2, 0, 2 * hz]];
        for (const [ry, zx, Lf] of sides) {
          const nrm = [Math.sin(ry), Math.cos(ry)], d = (zx ? hz : hx) + off, at = (u, y, dd = 0) => [nrm[0] * (d + dd) + Math.cos(ry) * u, y, nrm[1] * (d + dd) - Math.sin(ry) * u];
          const pos = (u, y, dd) => at(u, y, dd), R2 = [0, ry, 0];
          if (o.lacquer) b.add(K.rbox(Lf, H, .06, .01, 1), 0x2a1a12, { p: at(0, y0 + H / 2), r: R2 });
          else {
            const hb = H * kb; if (hb > 0) b.add(K.rbox(Lf, hb, .06, .01, 1), 0xffffff, { p: at(0, y0 + hb / 2), r: R2, paint: c => c.copy(cK) });
            b.add(K.rbox(Lf, H - hb, .06, .01, 1, 1.2), 0xffffff, { p: at(0, y0 + hb + (H - hb) / 2), r: R2, paint: pl });
            // 下見板: board shadows and battens
            for (let y = y0 + .3; y < y0 + hb - .05; y += .3) b.add(K.rbox(Lf, .035, .03, .005, 1), 0x0e0d0c, { p: pos(0, y, .03), r: R2 });
            for (let u = -Lf / 2 + .45; u < Lf / 2; u += .9) b.add(K.rbox(.06, hb, .05, .005, 1), cKl, { p: pos(u, y0 + hb / 2, .04), r: R2 });
            b.add(K.rbox(Lf + .1, .14, .1, .01, 1), WOOD, { p: pos(0, y0 + hb, .03), r: R2 }); // 長押
          }
          // windows
          const nw = Math.max(1, Math.floor(Lf / (o.win === 'kato' ? 3.2 : 3.4))), wy = o.wy ?? (y0 + Math.max(H * kb + .25, H * .5));
          for (let k = 0; k < nw; k++) { const u = -Lf / 2 + Lf * (k + .5) / nw;
            if (o.win === 'kato') { // 華頭窓: bell-shaped window in a gold frame
              const bell = [[-.5, 0], [.5, 0], [.5, .7], [.64, .82], [.46, .98], [.26, 1.12], [0, 1.28], [-.26, 1.12], [-.46, .98], [-.64, .82], [-.5, .7]];
              b.add(K.extrude(bell.map(([x, y]) => [x * 1.25, y * 1.25 - .08]), .05), AC.gold, { p: pos(u, wy - .7, .04), r: R2, m: 'metal' });
              b.add(K.extrude(bell, .05), 0x1a120c, { p: pos(u, wy - .62, .08), r: R2 });
              for (let j = -2; j <= 2; j++) b.add(K.rbox(.035, .82, .03, .005, 1), AC.gold, { p: pos(u + j * .18, wy - .2, .12), r: R2, m: 'metal' });
            } else { const ww = 1.1, wh = .9;
              b.add(K.rbox(ww + .22, wh + .22, .05, .01, 1), WOOD, { p: pos(u, wy, .04), r: R2 });
              b.add(K.rbox(ww, wh, .04, .005, 1), 0x15110e, { p: pos(u, wy, .07), r: R2 });
              for (let j = 1; j < 6; j++) b.add(K.rbox(.06, wh, .05, .005, 1), 0x6a5a48, { p: pos(u - ww / 2 + ww * j / 6, wy, .1), r: R2 }); }
          }
          // 石落とし on the first storey's corners
          if (o.ishi) for (const sgn of [-1, 1]) b.add(K.rbox(1.6, 1.1, .6, .03, 1), 0xffffff, { p: pos(sgn * (Lf / 2 - 1), y0 + .55, .25), r: R2, paint: c => c.copy(cK) });
        }
        // corner posts
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(K.rbox(.3, H, .3, .03, 1), o.lacquer ? 0x1a100a : WOOD, { p: [sx * (hx + .02), y0 + H / 2, sz * (hz + .02)] });
      };
      storey(12, 10, 7, 11.2, { board: .62, ishi: true });
      storey(10, 8, 12, 16.0, { board: .4 });
      storey(7.5, 6, 16.6, 19.6, { board: 0 });
      storey(6, 5, 20.4, 24.4, { lacquer: true, win: 'kato', wy: 22.3 });
      // inside: bright paper windows on the inner faces (the light coming in)
      const inWin = (hx, hz, y, n) => { for (const [ry, zx] of [[0, 1], [PI, 1], [PI / 2, 0], [-PI / 2, 0]]) { const Lf = (zx ? hx : hz) * 2, d = (zx ? hz : hx) - .4, nrm = [Math.sin(ry), Math.cos(ry)];
        for (let k = 0; k < n; k++) { const u = -Lf / 2 + Lf * (k + .5) / n, p = [nrm[0] * d + Math.cos(ry) * u, y, nrm[1] * d - Math.sin(ry) * u]; b.add(K.rbox(1.1, .9, .03, .005, 1), 0xbcc8d0, { p, r: [0, ry, 0], m: 'glow', ao: 0 }); for (let j = 1; j < 6; j++) b.add(K.rbox(.06, .9, .05, .005, 1), 0x3a2a1a, { p: [p[0] - nrm[0] * .03 + Math.cos(ry) * (-.55 + 1.1 * j / 6), y, p[2] - nrm[1] * .03 - Math.sin(ry) * (-.55 + 1.1 * j / 6)], r: [0, ry, 0] }); } } };
      inWin(12, 10, 9.6, 6); inWin(10, 8, 14.2, 5); inWin(7.5, 6, 18.4, 4);
      // ring roofs: tiles from the upper wall out to the curved eave
      const tileC = lin(0x3a4350), tileD = lin(0x1c222b);
      const ringRoof = (ix, iz, ox, oz, yi, yo) => {
        const sori = .22, lift = .55, nv = 7;
        for (const sd of [0, 1, 2, 3]) {
          const P = (u, v, th = 0) => { const hx = ix + (ox - ix) * v, hz = iz + (oz - iz) * v, w = u * 2 - 1, y = yi + (yo - yi) * v - (yi - yo) * sori * Math.sin(PI * v) * .5 + lift * v * v * Math.pow(Math.abs(w), 6) - th;
            return sd === 0 ? [w * hx, y, hz] : sd === 1 ? [-w * hx, y, -hz] : sd === 2 ? [hx, y, -w * hz] : [-hx, y, w * hz]; };
          const Lw = sd < 2 ? ox * 2 : oz * 2, nu = Math.round(Lw / .32);
          b.add(gridGeo(nu, nv, (u, v) => { const p = P(u, v), al = sd < 2 ? p[0] : p[2], wv = Math.abs(Math.sin(al / .32 * PI)); p[1] += wv * .07; return p; }, (cc, p, u, v) => { const al = (sd < 2 ? p[0] : p[2]), wv = Math.abs(Math.sin(al / .32 * PI)); cc.copy(tileC).lerp(tileD, (1 - wv) * .7); }, true), 0xffffff, { vc: true, ao: 0 });
          b.add(gridGeo(4, nv, (u, v) => P(u, v, .22), () => {}, false), 0x4a3424, { ao: .1 });
          // the eave edge (鼻隠し) and the hip ridge
          const pts = []; for (let k = 0; k <= 16; k++) { const p = P(k / 16, 1); pts.push([p[0], p[1] - .06, p[2]]); } b.add(K.ribbon(pts, .26, .16, 24, 0, [0, 1, 0]), 0xf0ece4, { ao: 0 });
          const rp = []; for (let k = 0; k <= 6; k++) { const p = P(0, k / 6); rp.push([p[0], p[1] + .12, p[2]]); } b.add(K.tube(rp, [.16, .13], 6, 8), tileD, {});
        }
      };
      RF.forEach(r => ringRoof(...r));
      // 千鳥破風 (triangular gables) and the 唐破風 (curved gable) on the first roof's front
      const gable = (x, z, ry, y, w, h, dep) => { const rf = K.roof(dep, w, h, { sides: 2, sori: .18, tile: .3 }); b.add(rf, 0xffffff, { vc: true, p: [x, y, z], r: [0, ry + PI / 2, 0] });
        const fx = Math.sin(ry), fz = Math.cos(ry); b.add(K.extrude([[-w / 2 + .3, 0], [w / 2 - .3, 0], [0, h - .15]], .1), 0xffffff, { p: [x + fx * dep / 2, y - .02, z + fz * dep / 2], r: [0, ry, 0], paint: pl });
        b.add(K.extrude([[-w / 2, -.05], [w / 2, -.05], [w / 2 - .2, .12], [0, h + .1], [-w / 2 + .2, .12]], .08).translate(0, 0, .02), AC.woodD, { p: [x + fx * (dep / 2 + .05), y, z + fz * (dep / 2 + .05)], r: [0, ry, 0] });
        b.add(K.extrude([[-.3, 0], [.3, 0], [0, -.55]], .06), AC.gold, { p: [x + fx * (dep / 2 + .12), y + h - .25, z + fz * (dep / 2 + .12)], r: [0, ry, 0], m: 'metal' }); };
      // first roof: 千鳥破風 on the sides and back, 唐破風 in front
      gable(12, 0, PI / 2, 11.6, 6, 2.2, 4.4); gable(-12, 0, -PI / 2, 11.6, 6, 2.2, 4.4); gable(0, -10.1, PI, 11.6, 7, 2.4, 4.4);
      { const wd = 5.2, P = (u, v) => { const x = (u * 2 - 1) * wd / 2, w = Math.abs(u * 2 - 1); return [x, 11.2 + 1.5 * Math.pow(Math.cos(w * PI / 2), .7) - .35 * w * w + v * -.3, 8.2 + v * 5.0]; };
        b.add(gridGeo(16, 4, P, (cc, p) => { const wv = Math.abs(Math.sin(p[0] / .3 * PI)); cc.copy(tileC).lerp(tileD, (1 - wv) * .7); }, true), 0xffffff, { vc: true, ao: 0 });
        const pts = []; for (let k = 0; k <= 16; k++) { const q = P(k / 16, 1); pts.push([q[0], q[1] - .1, q[2] + .05]); } b.add(K.ribbon(pts, .5, .14, 24, 0, [0, 0, 1]), AC.woodD, { ao: 0 });
        b.add(K.ribbon(pts.map(q => [q[0], q[1] - .32, q[2] + .08]), .08, .05, 24, 0, [0, 0, 1]), AC.gold, { m: 'metal', ao: 0 });
        b.add(K.rbox(4.2, 1.3, .1, .02, 1), 0xffffff, { p: [0, 11.55, 12.9], paint: pl }); }
      // second roof: two 千鳥破風 on the front, one on the back
      gable(0, 8.1, 0, 15.9, 5.6, 2.1, 4.4); gable(0, -8.1, PI, 15.9, 5.6, 2.1, 4.4);
      // 廻縁 and 高欄 (red lacquer rail) around the lookout
      { const red = AC.shu; b.add(K.rbox(15.2, .25, 13.2, .03, 1), WOOD, { p: [0, 20.28, 0] });
        for (const [w, d, x, z] of [[15.2, .1, 0, 6.52], [15.2, .1, 0, -6.52], [.1, 13.2, 7.52, 0], [.1, 13.2, -7.52, 0]]) { b.add(K.rbox(w, .12, d + .02, .02, 1), red, { p: [x, 21.2, z] }); b.add(K.rbox(w, .08, d, .02, 1), red, { p: [x, 20.65, z] }); }
        for (let k = 0; k <= 12; k++) for (const [x, z] of [[-7.52 + 15.04 * k / 12, 6.52], [-7.52 + 15.04 * k / 12, -6.52]]) b.add(K.rbox(.12, .95, .12, .02, 1), red, { p: [x, 20.85, z] });
        for (let k = 0; k <= 10; k++) for (const [x, z] of [[7.52, -6.52 + 13.04 * k / 10], [-7.52, -6.52 + 13.04 * k / 10]]) b.add(K.rbox(.12, .95, .12, .02, 1), red, { p: [x, 20.85, z] }); }
      // the top: 入母屋 (hipped lower part + a gable on top), gold 鯱 on the ridge
      ringRoof(4.5, 3.3, 8.2, 7.2, 27.4, 24.4);
      { const rf = K.roof(9.6, 7.4, 2.2, { sides: 2, sori: .2, tile: .32, lift: .3 }); b.add(rf, 0xffffff, { vc: true, p: [0, 27.4, 0] });
        for (const sx of [-1, 1]) { b.add(K.extrude([[-3.4, 0], [3.4, 0], [0, 2.1]], .1), 0xffffff, { p: [sx * 4.45, 27.38, 0], r: [0, sx * PI / 2, 0], paint: pl });
          b.add(K.extrude([[-3.75, -.05], [3.75, -.05], [3.5, .15], [0, 2.35], [-3.5, .15]], .08), AC.woodD, { p: [sx * 4.6, 27.4, 0], r: [0, sx * PI / 2, 0] });
          b.add(K.extrude([[-.35, 0], [.35, 0], [0, -.6]], .06), AC.gold, { p: [sx * 4.7, 29.2, 0], r: [0, sx * PI / 2, 0], m: 'metal' }); }
        b.add(K.rbox(9.8, .4, .45, .1), tileD, { p: [0, 29.75, 0] });
        for (const sx of [-1, 1]) { // 鯱: body, tail curling up
          b.add(K.blob(.5, { seed: 3 + sx, amp: .15, det: 1 }), AC.gold, { p: [sx * 4.5, 30.3, 0], s: [.7, 1.2, .5], m: 'metal' });
          b.add(K.tube([[sx * 4.5, 30.6, 0], [sx * 4.25, 31.2, 0], [sx * 3.95, 31.35, 0], [sx * 3.85, 31.05, 0]], [.22, .08], 6, 8), AC.gold, { m: 'metal' });
          b.add(K.extrude([[0, 0], [.4, .25], [.1, .45]], .05), AC.gold, { p: [sx * 3.85, 31.05, 0], r: [0, sx > 0 ? PI : 0, 0], m: 'metal' }); } }
      return b.build('tenshu');
    }
  }
  window.SoraMap = { build, L, CLOUD };
})();

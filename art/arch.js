// 閃迅 — 建物と小物の造形（ArtArch）。正面は +z。
//   machiya(seed,{sign,noren,lit}) 城下町の町家（2階建ての商家）／ shrine(seed) 社 ／ torii(seed) 鳥居
//   props.barrel / crates / lantern（提灯の柱）/ toro（石灯籠）/ bench（縁台と野点傘）
(function () {
  const K = ArtKit, { T, V, PI, TAU, lin, rng, fbm } = K;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // 色の決まり（世界全体で同じ素材は同じ色）
  const C = {
    wood: 0x4a2e1e, woodD: 0x2a1a12, woodL: 0x7a5236, plaster: 0xefe6d4, plasterS: 0xc9bca4, stone: 0x8a857a, stoneD: 0x5e5a52,
    tile: 0x3c4756, tileD: 0x1e252e, shu: 0xc23a22, shuD: 0x7e1e14, gold: 0xd8aa3a, indigo: 0x24365e, paper: 0xf4e6c8, ink: 0x15110e
  };
  // 木目：縦の筋と少しのむら
  const grain = (c0, c1, axis = 'y', f = 9) => { const a = lin(c0), b = lin(c1); return (t, x, y, z) => { const u = axis === 'y' ? x + z * .7 : axis === 'x' ? y + z * .5 : x + y * .5; const n = Math.abs(fbm(u * f, (axis === 'y' ? y : axis === 'x' ? x : z) * 1.2, 3.3)); t.copy(a).lerp(b, cl(n * 2.4, 0, 1)); }; };
  const plaster = (c0 = C.plaster, c1 = C.plasterS) => { const a = lin(c0), b = lin(c1); return (t, x, y, z) => { const n = fbm(x * 1.3, y * 1.3, z * 1.3) * .5 + .5; t.copy(a).lerp(b, n * .35); }; };
  const stones = (c0 = C.stone, c1 = C.stoneD, sz = .55) => { const a = lin(c0), b = lin(c1); return (t, x, y, z) => { const u = (x + z) / sz, row = Math.floor(y / (sz * .6)), j = (u + row * .5) % 1, n = fbm(Math.floor(u + row * .5) * 3.1, row * 7.7, 0) * .5 + .5; t.copy(a).lerp(b, n * .6); if (j < .06 || (y / (sz * .6)) % 1 < .08) t.copy(b).multiplyScalar(.7); }; };
  function textTex(txt, o = {}) {
    const W = 128, H = o.h || 384, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = o.bg || '#2a1a10'; g.fillRect(0, 0, W, H); g.strokeStyle = o.edge || '#c8a050'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = o.fg || '#f0dca0'; g.font = `900 ${o.size || 96}px "Hiragino Mincho ProN","Yu Mincho",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ch = [...txt]; ch.forEach((s, i) => g.fillText(s, W / 2, H / 2 + (i - (ch.length - 1) / 2) * (o.size || 96) * 1.05));
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  // ---- 町家
  function machiya(seed = 1, o = {}) {
    const R = rng(seed * 131 + 17), b = K.builder(), W = o.w || 6.4 + (R() - .5) * .8, D = o.d || 7, F1 = 2.9, base = .35, y1 = base + F1, F2 = 1.75, y2 = y1 + F2;
    const lit = o.lit, wood = grain(C.wood, C.woodD), woodV = grain(C.wood, C.woodD, 'y', 14);
    // 石の基礎
    b.add(K.rbox(W + .3, base, D + .3, .05, 1, .12), 0xffffff, { p: [0, base / 2, 0], paint: stones() });
    // 側面と背面の壁：下は腰板、上は漆喰
    // 腰板（縦の板）＋漆喰の上半分＋見切りの横木
    const koshi = (t, x, y, z) => { grain(C.woodL, C.wood, 'y', 6)(t, x, y, z); if ((((x + z) * 4.5) % 1 + 1) % 1 < .1) t.multiplyScalar(.6); };
    const KH = 1.35;
    for (const s of [1, -1]) {
      b.add(K.rbox(.16, KH, D - .2, .02, 1, .2), 0xffffff, { p: [s * (W / 2 - .1), base + KH / 2, -.1], paint: koshi });
      b.add(K.rbox(.14, y2 - base - KH, D - .3, .02, 1, .5), 0xffffff, { p: [s * (W / 2 - .1), base + KH + (y2 - base - KH) / 2, -.1], paint: plaster() });
      b.add(K.rbox(.2, .1, D - .1, .02, 1), C.woodD, { p: [s * (W / 2 - .1), base + KH, -.1] });
      for (const z of [-D / 2 + .15, -.1, D / 2 - .4]) b.add(K.rbox(.2, y2 - base, .2, .02), 0xffffff, { p: [s * (W / 2 - .1), (y2 + base) / 2, z], paint: woodV });
    }
    b.add(K.rbox(W - .2, y2 - base, .16, .02, 1, .5), 0xffffff, { p: [0, (y2 + base) / 2, -D / 2 + .1], paint: plaster() });
    // 正面1階：柱・差鴨居・敷居
    const px = [-W / 2 + .12, -1.05, 1.05, W / 2 - .12];
    for (const x of px) b.add(K.rbox(.22, F1 + .1, .22, .025), 0xffffff, { p: [x, base + F1 / 2, D / 2 - .15], paint: woodV });
    b.add(K.rbox(W + .1, .26, .26, .03), 0xffffff, { p: [0, y1 - .05, D / 2 - .14], paint: grain(C.wood, C.woodD, 'x') });
    b.add(K.rbox(W, .1, .24, .02), 0xffffff, { p: [0, base + .05, D / 2 - .14], paint: grain(C.wood, C.woodD, 'x') });
    // 千本格子（長い桟と短い桟を交互に）＋奥の部屋（夜は灯り）
    for (const [x0, x1] of [[px[0] + .12, px[1] - .12], [px[2] + .12, px[3] - .12]]) {
      const n = Math.round((x1 - x0) / .075);
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, long = i % 3 === 0, h = long ? F1 - .25 : F1 - .75; b.add(K.rbox(.04, h, .06, .008, 1), i % 3 ? C.woodL : C.wood, { p: [x, base + .12 + h / 2, D / 2 - .12] }); }
      b.add(K.rbox(x1 - x0 + .05, .07, .08, .01, 1), C.wood, { p: [(x0 + x1) / 2, base + 1.0, D / 2 - .12] });
      b.add(K.rbox(x1 - x0, F1 - .15, .04, .005, 1), lit ? 0xffb35a : 0x1c140e, { p: [(x0 + x1) / 2, base + F1 / 2, D / 2 - .45], m: lit ? 'glow' : 'std', ao: 0, grad: lit ? [0xff9a3a, 0xffd28a, base, y1] : undefined });
    }
    // 入口：格子戸（少し奥）
    const dx = px[2] - px[1] - .24;
    b.add(K.rbox(dx, F1 - .2, .05, .01, 1), lit ? 0xffa64a : 0x22180f, { p: [0, base + F1 / 2 - .05, D / 2 - .55], m: lit ? 'glow' : 'std', ao: 0 });
    for (let i = 0; i <= 6; i++) b.add(K.rbox(.035, F1 - .3, .05, .006, 1), C.woodL, { p: [-dx / 2 + dx * i / 6, base + F1 / 2 - .1, D / 2 - .5] });
    for (let j = 1; j < 5; j++) b.add(K.rbox(dx, .035, .05, .006, 1), C.woodL, { p: [0, base + .2 + j * .55, D / 2 - .5] });
    // のれん（3枚、白い家紋）
    const nc = lin(o.noren || C.indigo), wc = lin(0xf2ead8);
    for (let i = 0; i < 3; i++) {
      const w = dx / 3 - .03, xm = -dx / 3 + i * dx / 3;
      const mon = (t, x, y) => { t.copy(nc); const dd = Math.hypot(x, y + .25); if (i === 1 && dd < .17 && dd > .1) t.copy(wc); if (i === 1 && dd < .05) t.copy(wc); if (y > .38) t.multiplyScalar(.8); };
      b.add(K.rbox(w, 1.0, .02, .008, 1, .04), 0xffffff, { p: [xm, y1 - .65, D / 2 - .05], r: [.04 + (R() - .5) * .04, 0, (R() - .5) * .03], paint: mon, m: 'double' });
    }
    b.add(K.rbox(dx + .2, .05, .05, .02, 1), C.woodD, { p: [0, y1 - .14, D / 2 - .04] });
    // 庇（1階の上の小さな屋根）と垂木
    const pent = K.roof(W + .7, 2.6, .55, { sides: 1, lift: .1, sori: .18, th: .1, nv: 6 });
    b.add(pent, 0xffffff, { vc: true, p: [0, y1 + .05, D / 2 - .2], ao: .3 });
    eave(b, pent, W + .7, 1, [0, y1 + .05, D / 2 - .2]);
    for (let x = -W / 2; x <= W / 2 + .01; x += .5) b.add(K.rbox(.07, .07, 1.2, .01, 1), C.woodL, { p: [x, y1 - .02, D / 2 + .45], r: [.33, 0, 0] });
    b.add(K.rbox(W + .7, .08, .12, .02, 1), C.woodD, { p: [0, y1 - .38, D / 2 + 1.14] });
    // 2階正面：漆喰の壁＋虫籠窓
    b.add(K.rbox(W - .1, F2, .2, .02, 1, .4), 0xffffff, { p: [0, y1 + F2 / 2, D / 2 - .35], paint: plaster() });
    for (const sx of [-1, 1]) {
      const wx = sx * W * .22, ww = W * .28, wh = .62;
      const wy = y1 + F2 * .5, zf = D / 2 - .25; // 壁の表
      for (const sy of [1, -1]) b.add(K.rbox(ww + .2, .1, .08, .04, 2), C.plasterS, { p: [wx, wy + sy * (wh / 2 + .05), zf + .03] });
      for (const sx2 of [1, -1]) b.add(K.rbox(.1, wh + .2, .08, .04, 2), C.plasterS, { p: [wx + sx2 * (ww / 2 + .05), wy, zf + .03] });
      b.add(K.rbox(ww, wh, .04, .01, 1), lit ? 0xffa040 : 0x1a1410, { p: [wx, wy, zf - .03], m: lit ? 'glow' : 'std', ao: 0 });
      const n = Math.round(ww / .13); for (let i = 1; i < n; i++) b.add(K.rbox(.06, wh, .07, .025, 1), C.plaster, { p: [wx - ww / 2 + ww * i / n, wy, zf + .01] });
    }
    // 大屋根（棟は通りと平行）・妻壁・破風・棟と鬼瓦
    const RW = W + 1.1, RD = D + 2.0, RH = 1.75, rf = K.roof(RW, RD, RH, { lift: .22, sori: .24 });
    b.add(rf, 0xffffff, { vc: true, p: [0, y2, -.1], ao: .25 }); eave(b, rf, RW, 1, [0, y2, -.1]); eave(b, rf, RW, -1, [0, y2, -.1]);
    const gable = [[-D / 2 + .05, 0], [D / 2 - .05, 0], [0, RH * .92]];
    for (const s of [1, -1]) {
      b.add(K.extrude(gable, .14, .01), 0xffffff, { p: [s * (W / 2 - .09), y2, -.1], r: [0, PI / 2, 0], paint: plaster() });
      for (const side of [1, -1]) { // 破風板：屋根の端に沿う板
        const pts = []; for (let i = 0; i <= 6; i++) { const [x, y, z] = rf.userData.surf(s, i / 6, side); pts.push([x + s * .02, y + y2 - .06, z - .1]); }
        b.add(K.ribbon(pts, .24, .07, 8, 0, [1, 0, 0]), C.woodD, { ao: 0 });
      }
    }
    b.add(K.rbox(RW + .1, .3, .36, .1, 2), C.tileD, { p: [0, y2 + RH + .14, -.1] });
    b.add(K.rbox(RW - .2, .12, .44, .04, 1), C.tile, { p: [0, y2 + RH + .02, -.1] });
    const oni = [[-.3, 0], [.3, 0], [.28, .35], [.16, .5], [0, .58], [-.16, .5], [-.28, .35]];
    for (const s of [1, -1]) b.add(K.extrude(oni, .16, .03), C.tileD, { p: [s * (RW / 2 + .05), y2 + RH - .05, -.1], r: [0, PI / 2, 0] });
    // 卯建（隣との境の防火壁、小さな屋根つき）
    const ux = (W / 2 + .12) * (R() < .5 ? 1 : -1);
    b.add(K.rbox(.26, F2 + .2, 1.6, .03), 0xffffff, { p: [ux, y1 + F2 / 2, D / 2 - 1.0], paint: plaster() });
    b.add(K.roof(2.0, .9, .25, { th: .08, lift: .05, nv: 4 }), 0xffffff, { vc: true, p: [ux, y2 + .05, D / 2 - 1.0], r: [0, PI / 2, 0] });
    // 看板（縦）と提灯
    const props = new T.Group();
    if (o.sign) {
      const sg = new T.Mesh(new T.PlaneGeometry(.42, 1.26), new T.MeshStandardMaterial({ map: textTex(o.sign), roughness: .7 })); sg.position.set(px[1] - .24, base + 1.95, D / 2 + .02); sg.userData.noLine = true;
      b.add(K.rbox(.5, 1.36, .06, .02, 1), C.woodD, { p: [px[1] - .24, base + 1.95, D / 2 - .03] }); props.add(sg);
    }
    for (const x of [px[1] - .1, px[2] + .1]) props.add(chochin(x, y1 - .5, D / 2 + .35, lit, R));
    if (o.bench) { const bn = bench(seed); bn.position.set(px[3] - .9, 0, D / 2 + 1.1); props.add(bn); }
    const g = b.build('machiya'); g.add(props); return g;
  }
  // 軒先：瓦の端の列（丸い軒瓦）と鼻隠しの板
  function eave(b, rf, W, side, at) {
    const S = rf.userData.surf, pts = []; for (let i = 0; i <= 16; i++) { const [x, y, z] = S(i / 8 - 1, 1, side); pts.push([x + at[0], y + at[1] - .02, z + at[2] + side * .02]); }
    b.add(K.ribbon(pts, .16, .1, 24, 0, [0, 0, 1]), C.tileD, { ao: 0 });
    const n = Math.round(W / .26); for (let i = 0; i <= n; i++) { const [x, y, z] = S(i / n * 2 - 1, 1, side); b.add(K.lathe([[.075, 0], [.075, .05], [0, .06]], 8), C.tile, { p: [x + at[0], y + at[1] + .03, z + at[2] + side * .06], r: [side * PI / 2, 0, 0] }); }
  }
  // 提灯（あばら骨の帯・上下の黒い輪）。lit で光る
  function chochin(x, y, z, lit, R) {
    const b = K.builder(), body = lit ? 0xffb050 : 0xe8d6b0, red = 0xc23a22;
    const paint = (t, px, py) => { const band = (py * 18) % 1 < .14; t.copy(lin(lit ? 0xffc070 : C.paper)); if (Math.abs(py) < .12) t.copy(lin(red)).multiplyScalar(lit ? 1.6 : 1); if (band) t.multiplyScalar(.8); };
    b.add(K.lathe([[.01, -.3], [.12, -.27], [.19, -.14], [.21, 0], [.19, .14], [.12, .27], [.01, .3]], 14), body, { paint, m: lit ? 'glow' : 'std', ao: 0 });
    b.add(K.lathe([[.1, -.34], [.11, -.34], [.11, -.26], [.1, -.26]], 12), C.ink, {}); b.add(K.lathe([[.1, .26], [.11, .26], [.11, .34], [.1, .34]], 12), C.ink, {});
    b.add(K.rbox(.02, .3, .02, .005, 1), C.ink, { p: [0, .48, 0] });
    const g = b.build('chochin'); g.position.set(x, y, z); return g;
  }
  // 縁台と野点傘（茶屋の前）
  function bench(seed = 1) {
    const b = K.builder();
    b.add(K.rbox(1.6, .08, .6, .02), C.shu, { p: [0, .48, 0] }); b.add(K.rbox(1.64, .06, .64, .02), C.woodL, { p: [0, .42, 0] });
    for (const x of [-.7, .7]) for (const z of [-.24, .24]) b.add(K.rbox(.07, .42, .07, .01, 1), C.wood, { p: [x, .21, z] });
    b.add(K.tube([[0, 0, -.45], [0, 1.4, -.45], [0, 2.4, -.45]], [.025, .02], 6, 4), C.woodL, {});
    const um = (t, x, y, z) => { t.copy(lin(C.shu)); const a = Math.atan2(z, x); if (((a / TAU * 24) % 1 + 1) % 1 < .06) t.multiplyScalar(.75); };
    b.add(K.lathe([[0, .36], [.5, .3], [1.0, .14], [1.3, 0], [1.32, -.03], [0, .02]], 24), 0xffffff, { p: [0, 2.2, -.45], paint: um, m: 'double' });
    return b.build('bench');
  }

  // ---- 社と鳥居
  function shrine(seed = 1) {
    const b = K.builder(), W = 5.2, D = 4.2, base = .7, H = 2.8;
    b.add(K.rbox(W + 1.6, base, D + 1.6, .06), 0xffffff, { p: [0, base / 2, 0], paint: stones() });
    for (let i = 0; i < 3; i++) b.add(K.rbox(2.2, .2, .4, .03), 0xffffff, { p: [0, base - .1 - i * .22, D / 2 + 1 + i * .38], paint: stones(C.stone, C.stoneD, .8) });
    b.add(K.rbox(W + .6, .14, D + .6, .02), 0xffffff, { p: [0, base + .5, 0], paint: grain(C.woodL, C.wood, 'x') }); // 縁
    for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (const z of [-D / 2, D / 2]) b.add(K.lathe([[.15, 0], [.14, H], [.17, H + .08], [0, H + .1]], 10), 0xffffff, { p: [x, base, z], grad: [C.shuD, C.shu, 0, 1.2] });
    for (const z of [-D / 2 + .05, D / 2 - .05]) for (let i = 0; i < 3; i++) { const x0 = [-W / 2, -W / 6, W / 6][i], x1 = [-W / 6, W / 6, W / 2][i]; if (z > 0 && i === 1) continue; b.add(K.rbox(x1 - x0 - .3, H - .8, .08, .01), 0xffffff, { p: [(x0 + x1) / 2, base + .6 + (H - .8) / 2, z], paint: plaster() }); }
    b.add(K.rbox(W / 3 - .3, H - .8, .06, .01), 0x2a1810, { p: [0, base + .6 + (H - .8) / 2, D / 2 - .2] });
    for (const z of [-D / 2, D / 2]) { b.add(K.rbox(W + .4, .22, .26, .03), C.shu, { p: [0, base + H - .05, z] }); b.add(K.rbox(W + .2, .14, .2, .03), C.shu, { p: [0, base + .6, z] }); }
    // 組物（柱の上の金の飾り）
    for (const x of [-W / 2, -W / 6, W / 6, W / 2]) b.add(K.rbox(.36, .18, .36, .04), C.gold, { p: [x, base + H + .15, D / 2], m: 'metal' });
    const rf = K.roof(W + 2.4, D + 3.2, 2.0, { lift: .45, sori: .32, color: 0x46525e, color2: 0x232a32 });
    b.add(rf, 0xffffff, { vc: true, p: [0, base + H + .25, 0] });
    b.add(K.rbox(W + 2.5, .34, .4, .12, 2), 0x1e252e, { p: [0, base + H + 2.4, 0] });
    for (const s of [1, -1]) { b.add(K.extrude([[-D / 2, 0], [D / 2, 0], [0, 1.85]], .12, .01), 0xffffff, { p: [s * W / 2, base + H + .2, 0], r: [0, PI / 2, 0], paint: plaster() }); }
    // 千木（棟の端で交差する板）
    for (const s of [1, -1]) for (const r of [.5, -.5]) b.add(K.rbox(.08, 1.1, .2, .02, 1), C.gold, { p: [s * (W / 2 + 1.2), base + H + 2.7, 0], r: [r, 0, 0], m: 'metal' });
    // 賽銭箱と鈴の緒
    b.add(K.rbox(1.0, .55, .55, .03), 0xffffff, { p: [0, base + .85, D / 2 + .7], paint: grain(C.wood, C.woodD, 'x') });
    b.add(K.tube([[0, base + H - .1, D / 2 + .3], [0, base + 1.6, D / 2 + .35], [0, base + 1.1, D / 2 + .38]], [.05, .04], 6, 6), 0xffffff, { paint: (t, x, y) => { t.copy(lin(((y * 4) % 1) < .5 ? C.shu : 0xf0ead8)); } });
    b.add(K.lathe([[0, -.12], [.13, -.06], [.12, .06], [0, .13]], 12), C.gold, { p: [0, base + H - .2, D / 2 + .3], m: 'metal' });
    return b.build('shrine');
  }
  function torii(seed = 1, o = {}) {
    const b = K.builder(), H = o.H || 4.6, Wd = o.Wd || 4.6;
    for (const s of [1, -1]) {
      b.add(K.lathe([[.2, 0], [.18, H], [0, H]], 14), 0xffffff, { p: [s * Wd / 2, 0, 0], r: [0, 0, -s * .04], grad: [C.shuD, C.shu, 0, 1.5] });
      b.add(K.lathe([[.28, 0], [.27, .45], [.2, .55], [0, .55]], 14), 0x1a1a1a, { p: [s * Wd / 2, 0, 0] }); // 根巻
    }
    // 笠木（両端が反り上がる）と島木・貫・額束
    const kas = []; for (let i = 0; i <= 12; i++) { const u = i / 12 * 2 - 1; kas.push([u * (Wd / 2 + 1.1), H + .35 + Math.pow(Math.abs(u), 3) * .45, 0]); }
    b.add(K.ribbon(kas, .34, .5, 16), 0x1c1c1c, { ao: .1 });
    const shm = kas.map(([x, y, z]) => [x * .93, y - .3, z]); b.add(K.ribbon(shm, .26, .4, 16), C.shu, {});
    b.add(K.rbox(Wd + 1.2, .3, .22, .05), C.shu, { p: [0, H - .55, 0] });
    b.add(K.rbox(.4, .7, .14, .03), 0x1c1c1c, { p: [0, H - .05, .03] });
    return b.build('torii');
  }

  // ---- 小物
  const props = {
    barrel(seed = 1) {
      const b = K.builder(), R = rng(seed), h = .9 + R() * .15, staves = (t, x, y, z) => { const a = Math.atan2(z, x); t.copy(lin(C.woodL)).lerp(lin(C.wood), Math.abs(fbm(Math.floor(a / TAU * 18) * 3.1, y * 2, seed)) * 2); if (((a / TAU * 18) % 1 + 1) % 1 < .07) t.multiplyScalar(.65); };
      b.add(K.lathe([[.3, 0], [.36, h * .3], [.38, h * .5], [.36, h * .7], [.3, h], [.0, h]], 18), 0xffffff, { paint: staves });
      for (const y of [.12, .38, .62, .88]) { const r = .3 + Math.sin(PI * y) * .08; b.add(K.lathe([[r + .012, -.03], [r + .016, 0], [r + .012, .03]], 18), 0x2a2420, { p: [0, y * h, 0], m: 'metal' }); }
      if (R() < .6) { b.add(K.rbox(.5, .03, .5, .01, 1), 0xf0e6d0, { p: [0, h + .02, 0], r: [0, R(), 0] }); }
      return b.build('barrel');
    },
    crates(seed = 1) {
      const b = K.builder(), R = rng(seed * 7), plank = (t, x, y, z) => { t.copy(lin(0x9a7046)).lerp(lin(0x6a4a2e), Math.abs(fbm(x * 6, y * 6, z * 6))); if (((y + 5) * 4.2) % 1 < .06) t.multiplyScalar(.6); };
      const put = (x, y, z, s, r) => { b.add(K.rbox(s, s * .8, s, .02), 0xffffff, { p: [x, y + s * .4, z], r: [0, r, 0], paint: plank }); for (const sx of [-1, 1]) b.add(K.rbox(.05, s * .82, s * 1.02, .01, 1), 0x4a3220, { p: [x + sx * (s / 2 - .04) * Math.cos(r), y + s * .4, z - sx * (s / 2 - .04) * Math.sin(r)], r: [0, r, 0] }); };
      put(0, 0, 0, .7, .1); put(.75, 0, .1, .6, -.2); put(.3, .56, .05, .55, .5);
      b.add(K.lathe([[.2, 0], [.25, .1], [.2, .45], [.12, .5], [0, .5]], 12), 0xe0d0a8, { p: [-.6, 0, .4] }); // 米俵ふうの袋
      return b.build('crates');
    },
    lantern(seed = 1, lit) { // 柱に下げた提灯
      const g = new T.Group(), b = K.builder();
      b.add(K.rbox(.14, 2.6, .14, .02), 0xffffff, { p: [0, 1.3, 0], paint: grain(C.wood, C.woodD) }); b.add(K.rbox(.7, .1, .1, .02, 1), C.wood, { p: [.3, 2.5, 0] });
      g.add(b.build('post')); g.add(chochin(.55, 1.95, 0, lit)); return g;
    },
    toro(seed = 1, lit) { // 石灯籠
      const b = K.builder(), st = stones(0x9a958a, 0x6a665e, .4);
      b.add(K.lathe([[.42, 0], [.42, .16], [.3, .2], [.3, .26], [0, .26]], 8), 0xffffff, { paint: st, flat: true });
      b.add(K.lathe([[.13, 0], [.12, .9], [0, .9]], 8), 0xffffff, { p: [0, .26, 0], paint: st });
      b.add(K.lathe([[.32, 0], [.36, .12], [0, .12]], 6), 0xffffff, { p: [0, 1.14, 0], paint: st, flat: true });
      b.add(K.rbox(.46, .42, .46, .04), 0xffffff, { p: [0, 1.48, 0], paint: st });
      for (const r of [0, PI / 2]) b.add(K.rbox(.26, .24, .5, .02, 1), lit ? 0xffb050 : 0x24201a, { p: [0, 1.48, 0], r: [0, r, 0], m: lit ? 'glow' : 'std', ao: 0 });
      b.add(K.lathe([[.6, 0], [.58, .06], [.3, .3], [.1, .42], [0, .44]], 6), 0xffffff, { p: [0, 1.69, 0], paint: st, flat: true });
      b.add(K.lathe([[0, 0], [.1, .05], [.08, .16], [0, .24]], 8), 0xffffff, { p: [0, 2.12, 0], paint: st });
      return b.build('toro');
    },
    bench
  };

  // ================= 里の建物（当たり判定の箱に合わせる汎用の形）。正面は +z、足元 y=0、中心が原点 =================
  const NOREN = { noren: 0x24365e, red: 0xb8322a, purple: 0x55306e, clothR: 0xc0402e, clothB: 0x2c4a7a, clothY: 0xd9a63a, clothW: 0xe8e0cc, indigo: 0x24365e };
  const ROOFC = { tile: [0x3c4756, 0x1e252e], red: [0x8e3a2c, 0x4e1c16], copper: [0x4f8a7a, 0x2e5a50], straw: [0x9a7c48, 0x6a5232] };
  // 壁の塊：腰板＋漆喰（wood なら板壁）、柱・梁。sides＝[前,後,左,右] のどれを描くか
  function block(b, W, H, D, o = {}) {
    const y0 = o.y0 || 0, wood = o.wall === 'wood', woodV = grain(C.wood, C.woodD, 'y', 10), KH = Math.min(1.7, H * .32), inset = .1, sides = o.sides || [1, 1, 1, 1];
    const koshi = (t, x, y, z) => { grain(C.woodL, C.wood, 'y', 5)(t, x, y, z); if ((((x + z) * 3.2) % 1 + 1) % 1 < .08) t.multiplyScalar(.62); };
    const board = (t, x, y, z) => { grain(0x6a4630, C.woodD, 'y', 5)(t, x, y, z); if ((((x + z) * 2.6) % 1 + 1) % 1 < .07) t.multiplyScalar(.6); };
    const walls = [[0, D / 2, W, 0], [0, -D / 2, W, 0], [-W / 2, 0, D, 1], [W / 2, 0, D, 1]];
    walls.forEach(([cx, cz, L, rot], k) => {
      if (!sides[k]) return; const n = Math.max(1, Math.round(L / 3.2)), at = (u, y) => rot ? [cx + Math.sign(cx) * 0, y, -L / 2 + u] : [-L / 2 + u, y, cz];
      const slab = (h, yy, paint, th = .18, dn = 1.5) => b.add(K.rbox(rot ? th : L - .1, h, rot ? L - .1 : th, .02, 1, dn), 0xffffff, { p: [cx - Math.sign(cx) * inset * (rot ? 1 : 0), y0 + yy, cz - Math.sign(cz) * inset * (rot ? 0 : 1)], paint });
      if (wood) slab(H - .1, H / 2, board, .18, .4); else { slab(KH, KH / 2, koshi, .18, .45); slab(H - KH, KH + (H - KH) / 2, plaster()); }
      for (let i = 0; i <= n; i++) { const [x, , z] = at(L * i / n, 0); b.add(K.rbox(.3, H, .3, .03, 1), 0xffffff, { p: [rot ? cx : x, y0 + H / 2, rot ? z : cz], paint: woodV }); }
      for (const [yy, hh] of [[KH, .16], [H - .2, .34]]) b.add(K.rbox(rot ? .3 : L + .3, hh, rot ? L + .3 : .3, .03, 1), 0xffffff, { p: [cx, y0 + yy, cz], paint: grain(C.wood, C.woodD, rot ? 'z' : 'x') });
      // 窓（横と後ろ）：格子の窓
      if (k > 0 && !wood && L > 5 && !o.noWin) for (let i = 0; i < n; i++) { if ((i + k) % 2) continue; const u = L * (i + .5) / n, [x, , z] = at(u, 0), ww = Math.min(1.8, L / n * .55), wh = Math.min(1.2, (H - KH) * .4), wy = y0 + KH + (H - KH) * .45, off = rot ? [Math.sign(cx) * .02, 0] : [0, Math.sign(cz) * .02];
        b.add(K.rbox(rot ? .06 : ww + .24, wh + .24, rot ? ww + .24 : .06, .02, 1), C.woodD, { p: [(rot ? cx : x) + off[0] * 3, wy, (rot ? z : cz) + off[1] * 3] });
        b.add(K.rbox(rot ? .04 : ww, wh, rot ? ww : .04, .01, 1), 0x1a1410, { p: [(rot ? cx : x) + off[0] * 4, wy, (rot ? z : cz) + off[1] * 4] });
        const m = Math.round(ww / .16); for (let j = 1; j < m; j++) b.add(K.rbox(rot ? .05 : .05, wh, rot ? .05 : .05, .01, 1), C.woodL, { p: [(rot ? cx : x - ww / 2 + ww * j / m) + off[0] * 5, wy, (rot ? z - ww / 2 + ww * j / m : cz) + off[1] * 5] }); }
    });
  }
  // 反った寄棟の瓦屋根（軒瓦の列・棟・降り棟・鬼瓦）。W×D の軒の外寸、高さ H、y0 から
  function hipRoof(b, W, D, H, y0, o = {}) {
    const st = o.style || 'tile', [c1, c2] = ROOFC[st] || ROOFC.tile, straw = st === 'straw';
    const opt = straw ? { hip: true, color: c1, color2: c2, sori: .05, lift: .05, th: .7, amp: 0, flatTile: true, nv: 8, tile: .5, paint: (c, x, y, z, u, v) => { const n = fbm(x * .8, z * .8, 1.3) * .5 + .5; c.multiplyScalar(.7 + n * .5); if ((v * 7) % 1 < .18) c.multiplyScalar(.72); if (((x + z) * 3.1 % 1 + 1) % 1 < .3) c.multiplyScalar(.9); } }
      : { hip: true, color: c1, color2: c2, sori: o.sori ?? .16, lift: o.lift ?? .5, th: .22, amp: .08, tile: o.tile || .6, nv: 8 };
    const rf = K.roof(W, D, H, opt); b.add(rf, 0xffffff, { vc: true, p: [0, y0, 0], ao: .2 });
    const S = rf.userData.surf, SE = rf.userData.surfE, RL = rf.userData.RL, dark = c2;
    // 軒先：鼻隠し＋軒瓦（4辺）
    const edge = (F, s, n, L) => { const pts = []; for (let i = 0; i <= 16; i++) { const [x, y, z] = F(i / 8 - 1, 1, s); pts.push([x, y + y0 - .05, z]); }
      b.add(K.ribbon(pts, straw ? .7 : .26, .14, 24, 0, [0, 1, 0]), straw ? c2 : C.woodD, { ao: 0 });
      if (!straw) { const m = Math.round(L / (o.tile || .6)); for (let i = 0; i <= m; i++) { const [x, y, z] = F(i / m * 2 - 1, 1, s), dx = F === S ? 0 : s, dz = F === S ? s : 0; b.add(K.lathe([[.1, 0], [.1, .06], [0, .08]], 5), c1, { p: [x + dx * .06, y + y0 + .05, z + dz * .06], r: [dz * PI / 2, 0, -dx * PI / 2] }); } } };
    for (const s of [1, -1]) { edge(S, s, 0, W); edge(SE, s, 0, D); }
    // 棟と降り棟
    const rc = straw ? 0x5a4a2a : dark, rr = straw ? .35 : .2;
    if (RL > .2) b.add(K.rbox(RL * 2 + .4, rr * 1.6, rr * 2, rr * .6, 2), rc, { p: [0, y0 + H + rr * .4, 0] });
    for (const sx of [1, -1]) for (const sz of [1, -1]) { const pts = []; for (let i = 0; i <= 6; i++) { const v = i / 6, [x, y, z] = S(sx, v, sz); pts.push([x, y + y0 + rr * .5, z]); } b.add(K.tube(pts, [rr * .8, rr * .6], 6, 8), rc, {}); }
    if (!straw) for (const sx of [1, -1]) b.add(K.extrude([[-.45, 0], [.45, 0], [.42, .5], [.24, .75], [0, .85], [-.24, .75], [-.42, .5]], .25, .04), dark, { p: [sx * (RL + .2), y0 + H + .05, 0], r: [0, PI / 2, 0] });
    else b.add(K.rbox(RL * 2 + 1, .25, .9, .1, 1), 0x3a2a18, { p: [0, y0 + H + .55, 0] });
    // 軒下の垂木（前後）
    if (!straw) for (const s of [1, -1]) { const n = Math.round(W / .9); for (let i = 1; i < n; i++) { const x = -W / 2 + W * i / n; b.add(K.rbox(.1, .12, 1.3, .02, 1), C.woodL, { p: [x * .94, y0 - .16, s * (D / 2 - .75)], r: [-s * .18, 0, 0] }); } }
    return rf;
  }
  // 家（里の house() と同じ寸法）：W＝正面の幅、D＝奥行き、H＝壁の高さ、rh＝屋根の高さ
  function house(o = {}) {
    const b = K.builder(), W = o.w, D = o.d, H = o.h, R = rng((o.seed || 1) * 97 + 5), woodV = grain(C.wood, C.woodD, 'y', 10), wood = o.wall === 'wood';
    b.add(K.rbox(W + .7, .7, D + .7, .08, 1, 1.2), 0xffffff, { p: [0, .35, 0], paint: stones(C.stone, C.stoneD, 1.2) });
    block(b, W, H, D, { wall: o.wall, sides: [0, 1, 1, 1] });
    // 正面：柱の間に 障子／格子／入口（のれん）
    const n = Math.max(3, Math.round(W / 3.2)), mid = Math.floor(n / 2), zf = D / 2 - .1, KH = Math.min(1.7, H * .32);
    for (let i = 0; i <= n; i++) b.add(K.rbox(.32, H, .32, .03, 1), 0xffffff, { p: [-W / 2 + W * i / n, H / 2, zf + .04], paint: woodV });
    b.add(K.rbox(W + .3, .36, .34, .03, 1), 0xffffff, { p: [0, H - .2, zf + .04], paint: grain(C.wood, C.woodD, 'x') });
    const dh = Math.min(H - 1.2, 3.2);
    b.add(K.rbox(W + .2, .26, .3, .03, 1), 0xffffff, { p: [0, .55 + dh, zf + .02], paint: grain(C.wood, C.woodD, 'x') });
    b.add(K.rbox(W - .1, H - .75 - dh, .16, .02, 1, 1.5), 0xffffff, { p: [0, .65 + dh + (H - .75 - dh) / 2, zf - .04], paint: wood ? grain(0x6a4630, C.woodD, 'y', 5) : plaster() });
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + W * i / n + .18, x1 = -W / 2 + W * (i + 1) / n - .18, cx = (x0 + x1) / 2, bw = x1 - x0, y0 = .62;
      if (i === mid) { // 入口
        b.add(K.rbox(bw, dh, .06, .01, 1), 0x20160e, { p: [cx, y0 + dh / 2, zf - .25] });
        for (let k = 0; k <= 4; k++) b.add(K.rbox(.05, dh, .06, .01, 1), C.woodL, { p: [x0 + bw * k / 4, y0 + dh / 2, zf - .2] });
        if (o.noren) { const nc = lin(NOREN[o.noren] || o.noren), wc = lin(0xf2ead8), m = 3; for (let k = 0; k < m; k++) { const w = bw / m - .04, xm = x0 + bw * (k + .5) / m;
          b.add(K.rbox(w, 1.3, .03, .01, 1, .1), 0xffffff, { p: [xm, y0 + dh - .7, zf + .14], r: [.05, 0, 0], m: 'double', paint: (t, x, y) => { t.copy(nc); const dd = Math.hypot(x - xm, y - (y0 + dh - .85)); if (k === 1 && ((dd < .22 && dd > .14) || dd < .07)) t.copy(wc); } }); } }
      } else if ((i + (o.seed || 0)) % 2) { // 障子
        b.add(K.rbox(bw, dh - .5, .05, .01, 1), C.paper, { p: [cx, y0 + .5 + (dh - .5) / 2, zf - .06], ao: 0 }); b.add(K.rbox(bw, .5, .06, .01, 1), C.woodL, { p: [cx, y0 + .25, zf - .06] });
        for (let k = 1; k < 4; k++) b.add(K.rbox(.04, dh - .5, .04, .01, 1), C.woodL, { p: [x0 + bw * k / 4, y0 + .5 + (dh - .5) / 2, zf - .02] });
        for (let k = 1; k < 6; k++) b.add(K.rbox(bw, .04, .04, .01, 1), C.woodL, { p: [cx, y0 + .5 + (dh - .5) * k / 6, zf - .02] });
      } else { // 千本格子
        b.add(K.rbox(bw, dh, .04, .01, 1), 0x1c140e, { p: [cx, y0 + dh / 2, zf - .2] });
        const m = Math.round(bw / .14); for (let k = 0; k <= m; k++) { const long = k % 3 === 0, h = long ? dh : dh - .5; b.add(K.rbox(.045, h, .07, .008, 1), k % 3 ? C.woodL : C.wood, { p: [x0 + bw * k / m, y0 + h / 2, zf - .1] }); }
        b.add(K.rbox(bw, .07, .09, .01, 1), C.wood, { p: [cx, y0 + 1.1, zf - .1] });
      }
    }
    // 縁側（当たり判定は 0〜0.55、奥行き 2.2）と庇
    b.add(K.rbox(W, .14, 2.2, .03, 1), 0xffffff, { p: [0, .48, D / 2 + 1.1], paint: (t, x, y, z) => { grain(C.woodL, C.wood, 'x', 4)(t, x, y, z); if (((z * 5) % 1 + 1) % 1 < .08) t.multiplyScalar(.7); } });
    for (let i = 0; i <= n; i++) b.add(K.rbox(.16, .42, .16, .02, 1), C.woodD, { p: [-W / 2 + W * i / n + (i === 0 ? .1 : i === n ? -.1 : 0), .21, D / 2 + 2.1] });
    const py = .55 + dh + .35;
    if (py + 1 < H) { const pent = K.roof(W + .4, 3.4, .7, { sides: 1, lift: .1, sori: .12, th: .12, nv: 5, tile: .42, color: (ROOFC[o.roof] || ROOFC.tile)[0], color2: (ROOFC[o.roof] || ROOFC.tile)[1] });
      b.add(pent, 0xffffff, { vc: true, p: [0, py, D / 2], ao: .3 });
      for (let i = 0; i <= n; i++) b.add(K.rbox(.12, .16, 1.6, .02, 1), C.woodL, { p: [-W / 2 + W * i / n, py - .08, D / 2 + .8], r: [.2, 0, 0] }); }
    // 大屋根（当たり判定：H〜H+0.5 の軒の板、その上に段）
    hipRoof(b, W + 2.8, D + 2.8, o.rh, H + .35, { style: o.roof === 'red' ? 'red' : o.roof === 'straw' ? 'straw' : 'tile' });
    b.add(K.rbox(W + .4, .5, D + .4, .05, 1), C.woodD, { p: [0, H + .2, 0] });
    if (o.second) { // 二階（当たり判定：幅0.6倍、H+0.5〜H+5）
      const W2 = W * .6, D2 = D * .6; block(b, W2, 4.5, D2, { y0: H + .5, wall: o.wall });
      hipRoof(b, W2 + 2.8, D2 + 2.8, Math.min(o.w, o.d) * .2, H + 5.35, { style: o.roof === 'red' ? 'red' : 'tile' });
      b.add(K.rbox(W2 + .4, .5, D2 + .4, .05, 1), C.woodD, { p: [0, H + 5.2, 0] });
    }
    return b.build('house');
  }
  // 大門（朱の柱2本・貫・瓦屋根・扁額）。柱の中心 ±X、高さ H
  function gate(o = {}) {
    const b = K.builder(), X = o.X || 8.75, H = o.H || 12, red = (t, x, y) => { t.copy(lin(C.shu)).lerp(lin(C.shuD), cl(1 - y / 3, 0, 1) * .6); };
    for (const s of [1, -1]) { b.add(K.rbox(2.2, H, 2.7, .15, 2), 0xffffff, { p: [s * X, H / 2, 0], paint: red }); b.add(K.rbox(2.6, .9, 3.1, .1, 1), 0x1a1a1a, { p: [s * X, .45, 0] }); b.add(K.rbox(2.6, .5, 3.1, .08, 1), C.gold, { p: [s * X, H - 3, 0], m: 'metal' }); }
    b.add(K.rbox(2 * X + 6.6, 1.2, 4, .08, 1), C.shu, { p: [0, H + .6, 0] }); b.add(K.rbox(2 * X + 1, .7, 1.6, .06, 1), C.shu, { p: [0, H - 3.6, 0] });
    for (let i = 0; i < 9; i++) b.add(K.rbox(.6, .5, 4.2, .06, 1), C.gold, { p: [-X - 1 + (2 * X + 2) * i / 8, H + 1.3, 0], m: 'metal' });
    if (!o.noRoof) hipRoof(b, 2 * X + 7, 8, 3.2, H + 1.6, { sori: .22, lift: .9 });
    b.add(K.rbox(3.2, 1.8, .3, .1, 1), 0x1a120c, { p: [0, H - 1.7, 1.2] }); b.add(K.rbox(2.8, 1.4, .1, .05, 1), C.gold, { p: [0, H - 1.7, 1.38], m: 'metal' });
    return b.build('gate');
  }
  // 屋台：台・柱・布の屋根・提灯・品物
  function stall(cloth = 'clothR', seed = 1) {
    const b = K.builder(), R = rng(seed * 11), cc = lin(NOREN[cloth] || 0xc0402e), wc = lin(0xf0e8d6);
    b.add(K.rbox(3.4, 1.05, 1.2, .04, 1), 0xffffff, { p: [0, .525, .4], paint: grain(C.woodL, C.wood, 'x', 5) });
    b.add(K.rbox(3.6, .1, 1.4, .03, 1), C.wood, { p: [0, 1.08, .4] });
    for (const x of [-1.6, 1.6]) for (const z of [-.9, .9]) b.add(K.rbox(.14, 2.7, .14, .02, 1), 0xffffff, { p: [x, 1.35, z], paint: grain(C.wood, C.woodD) });
    const stripe = (t, x) => { t.copy(((x * 1.6) % 1 + 1) % 1 < .5 ? cc : wc); };
    b.add(K.roof(4.0, 2.8, .5, { sides: 2, flatTile: true, color: 0xffffff, color2: 0xffffff, th: .06, sori: .1, lift: 0, nv: 3, nx: 8, paint: (c, x) => stripe(c, x) }), 0xffffff, { vc: true, p: [0, 2.7, 0] });
    for (let i = 0; i < 6; i++) b.add(K.rbox(.6, .55, .02, .01, 1), 0xffffff, { p: [-1.6 + i * .64, 2.45, -1.38], r: [-.08, 0, 0], m: 'double', paint: t => t.copy(cc) });
    for (let i = 0; i < 5; i++) { const x = -1.3 + i * .65, k = i % 3; if (k === 0) b.add(K.lathe([[.001, 0], [.2, .02], [.22, .1], [.001, .12]], 10), 0xd8c8a0, { p: [x, 1.13, .4] });
      for (let j = 0; j < (k ? 3 : 0); j++) b.add(K.blob(.07, { det: 1, amp: 0 }), [0xf2c8d0, 0xf4f0e0, 0x8ab060, 0xc86a3a][(i + j) % 4], { p: [x + (j - 1) * .15, 1.2, .4 + (R() - .5) * .3] }); }
    const g = b.build('stall'); g.add(chochin(1.5, 1.9, -1.25, false)); return g;
  }
  // 幟（竿と布、紋の丸）
  function nobori(cloth = 'clothR', seed = 1) {
    const b = K.builder(), cc = lin(NOREN[cloth] || 0xc0402e), wc = lin(0xf2ead8);
    b.add(K.lathe([[.06, 0], [.05, 5.2], [.0, 5.25]], 6), 0xffffff, { paint: grain(C.wood, C.woodD) });
    b.add(K.rbox(.9, .05, .05, .02, 1), C.wood, { p: [.45, 4.85, 0] });
    b.add(K.rbox(.82, 3.2, .03, .01, 1, .1), 0xffffff, { p: [.47, 3.2, 0], m: 'double', paint: (t, x, y) => { t.copy(cc); if (y > 4.55) t.copy(wc); const d = Math.hypot(x - .47, y - 4.0); if (d < .26 && d > .17) t.copy(wc); if (((y * 2.5) % 1) < .03) t.multiplyScalar(.85); } });
    return b.build('nobori');
  }
  // 柵（杭と2本の横木）。長さ L、+z 方向
  function fence(L) {
    const b = K.builder(), n = Math.max(1, Math.ceil(L / 2.4));
    for (let i = 0; i <= n; i++) b.add(K.lathe([[.1, 0], [.1, 1.15], [.05, 1.25], [0, 1.27]], 6), 0xffffff, { p: [0, 0, -L / 2 + L * i / n], paint: grain(C.woodL, C.wood) });
    for (const y of [.45, .95]) b.add(K.rbox(.07, .1, L, .02, 1), 0xffffff, { p: [.08, y, 0], paint: grain(C.woodL, C.wood, 'z') });
    return b.build('fence');
  }
  // 井戸（石の井筒・屋根・つるべ）
  function well() {
    const b = K.builder(); b.add(K.lathe([[1.3, 0], [1.3, .9], [1.0, .9], [1.0, .1], [.001, .1]], 14), 0xffffff, { paint: stones(0x9a958a, 0x6a665e, .45), flat: true });
    b.add(K.lathe([[.98, 0], [.001, 0]], 14), 0x2a4a5a, { p: [0, .7, 0] });
    for (const sx of [-1, 1]) b.add(K.rbox(.18, 2.3, .18, .02, 1), 0xffffff, { p: [sx * 1.15, 1.6, 0], paint: grain(C.wood, C.woodD) });
    b.add(K.rbox(2.7, .18, .18, .02, 1), C.wood, { p: [0, 2.7, 0] }); b.add(K.lathe([[.08, -.3], [.08, .3]], 8), C.woodL, { p: [0, 2.45, 0], r: [0, 0, PI / 2] });
    b.add(K.roof(3.2, 2.4, .7, { lift: .1, sori: .2, th: .12, nv: 4, tile: .4 }), 0xffffff, { vc: true, p: [0, 2.85, 0] });
    b.add(K.lathe([[.2, 0], [.22, .3], [.001, .3]], 10), C.woodL, { p: [.4, 1.5, 0] }); b.add(K.tube([[.4, 1.8, 0], [.2, 2.45, 0]], [.015, .015], 4, 2), 0xd8c8a0, {});
    return b.build('well');
  }
  // 荷車（車輪・荷台・俵）。前は +z
  function cart() {
    const b = K.builder(); b.add(K.rbox(1.6, .14, 2.8, .03, 1), 0xffffff, { p: [0, .95, 0], paint: grain(C.woodL, C.wood, 'z', 4) });
    for (const sx of [-1, 1]) { b.add(K.rbox(.08, .3, 2.8, .02, 1), C.wood, { p: [sx * .8, 1.15, 0] });
      b.add(K.lathe([[.6, -.06], [.62, 0], [.6, .06], [.5, .06], [.5, -.06]], 18), C.woodD, { p: [sx * .95, .62, -.2], r: [0, 0, PI / 2] });
      for (let k = 0; k < 6; k++) b.add(K.rbox(.05, 1.0, .05, .01, 1), C.wood, { p: [sx * .95, .62, -.2], r: [k * PI / 6, 0, 0] }); }
    for (const sx of [-1, 1]) b.add(K.rbox(.08, .08, 2.2, .02, 1), C.wood, { p: [sx * .5, .9, 2.2], r: [-.25, 0, 0] });
    for (let i = 0; i < 3; i++) b.add(K.lathe([[.001, -.5], [.3, -.46], [.36, -.2], [.36, .2], [.3, .46], [.001, .5]], 10), 0xd8c08a, { p: [(i - 1) * .5, 1.38, (i % 2 - .5) * .6], r: [PI / 2, 0, 0], paint: (t, x, y, z) => { t.copy(lin(0xd8c08a)); if (Math.abs(((y * 3) % 1)) < .1) t.copy(lin(0x8a6a3a)); } });
    return b.build('cart');
  }
  // 物干し（竿と布）。長さ 6、x 方向
  function laundry(n = 4) {
    const b = K.builder(); for (const sx of [-3, 3]) b.add(K.rbox(.12, 2.6, .12, .02, 1), C.wood, { p: [sx, 1.3, 0] }); b.add(K.lathe([[.04, -3.1], [.04, 3.1]], 6), C.woodL, { p: [0, 2.5, 0], r: [0, 0, PI / 2] });
    const cols = [0xf0ebe0, 0x2c4a7a, 0xc0402e, 0xd9a63a];
    for (let i = 0; i < n; i++) { const t = -2.2 + i * 4.4 / (n - 1); b.add(K.ribbon([[t - .5, 2.45, 0], [t - .45, 1.95, .05], [t - .5, 1.45, 0]], .05, .02, 4), cols[i % 4], { m: 'double' }); b.add(K.rbox(1, 1, .03, .01, 1, .1), cols[i % 4], { p: [t, 1.95, 0], r: [0, 0, (i % 2 - .5) * .06], m: 'double' }); }
    return b.build('laundry');
  }
  // 太鼓橋（朱の欄干と擬宝珠）。長さ L を x 方向、幅 Wd、頂の高さ Hp（両端は h0）
  function bridge(L, Wd, Hp, h0 = .5) {
    const b = K.builder(), N = 28, yAt = u => h0 + (Hp - h0) * Math.sin(PI * u);
    for (let i = 0; i < N; i++) { const u = (i + .5) / N, x = -L / 2 + L * u, sl = Math.atan((Hp - h0) * PI / L * Math.cos(PI * u)); b.add(K.rbox(L / N + .02, .25, Wd, .02, 1), 0xffffff, { p: [x, yAt(u) - .12, 0], r: [0, 0, sl], paint: grain(C.woodL, C.wood, 'z', 3) }); }
    for (const s of [1, -1]) {
      const rail = [], low = []; for (let i = 0; i <= 20; i++) { const u = i / 20; rail.push([-L / 2 + L * u, yAt(u) + 1.05, s * (Wd / 2 - .1)]); low.push([-L / 2 + L * u, yAt(u) + .45, s * (Wd / 2 - .1)]); }
      b.add(K.tube(rail, [.08, .08], 6, 40), C.shu, {}); b.add(K.tube(low, [.06, .06], 5, 40), C.shu, {});
      for (let i = 0; i <= 10; i++) { const u = i / 10, x = -L / 2 + L * u; b.add(K.rbox(.18, 1.15, .18, .03, 1), C.shu, { p: [x, yAt(u) + .55, s * (Wd / 2 - .1)] });
        if (i === 0 || i === 10 || i === 5) b.add(K.lathe([[.14, 0], [.14, .08], [.1, .12], [.13, .22], [.08, .34], [0, .44]], 10), C.gold, { p: [x, yAt(u) + 1.12, s * (Wd / 2 - .1)], m: 'metal' }); }
    }
    for (const x of [-L / 2 + 1, L / 2 - 1, -L * .22, L * .22]) for (const s of [1, -1]) b.add(K.lathe([[.32, -6], [.3, 0]], 10), C.shuD, { p: [x, yAt((x + L / 2) / L) - .2, s * (Wd / 2 - .4)] });
    return b.build('bridge');
  }
  // 塔の1層（壁・欄干・屋根）
  function tier(b, s, h, y0, o = {}) {
    block(b, s, h, s, { y0, noWin: true });
    for (const x of [-s / 2 - .6, s / 2 + .6]) b.add(K.rbox(.12, .9, s + 1.4, .02, 1), C.shu, { p: [x, y0 + .45, 0] }); for (const z of [-s / 2 - .6, s / 2 + .6]) b.add(K.rbox(s + 1.4, .9, .12, .02, 1), C.shu, { p: [0, y0 + .45, z] });
  }
  window.ArtArch = { machiya, shrine, torii, props, chochin, C, textTex, grain, plaster, stones, house, block, hipRoof, gate, stall, nobori, fence, well, cart, laundry, bridge, tier, NOREN, ROOFC };
})();

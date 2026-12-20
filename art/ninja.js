// 閃迅 — デザインした忍者の体。chars.js と同じ関節の名前・つながりに、関節ごとに1メッシュ（材質ごと）を着せる。
//   ArtNinja.dress(J, style, C, o)  … chars.js が使う。style＝iga|koga|kuno|taka|kage|tetsu、C＝色（palFrom(d) で作る）
//   ArtNinja.build('kage'|'tetsu')  … 案のページ用（関節も作る）。前は +z、足元が y=0。
//   ArtNinja.blade(kind, C, sheathed) … 忍刀・小太刀（握りは y<0、刃は +y）
(() => {
  const K = window.ArtKit, { T, V, PI, rbox, lathe, tube, blob, arcPlate, ribbon } = K;

  const PAL = {
    kage: { gi: 0x2c3346, gi2: 0x1f2433, under: 0x48506a, pants: 0x262b3a, obi: 0x8a2c26, cord: 0xd0a650, scarf: 0xc8372e, scarf2: 0x8e2420, wrap: 0x3a4152, wrap2: 0xcfc4a8,
      leather: 0x5c3b26, metal: 0x9aa0aa, metal2: 0x5d636e, skin: 0xeac4a2, eye: 0x17151a, sole: 0x1a1a1e, tabi: 0x2a2e3a, saya: 0x1b1b22, tsuka: 0x2a1e1a, ito: 0xd8c9a0, glove: 0x1f2433, B: 1 },
    tetsu: { gi: 0x3a3f3a, gi2: 0x262a27, under: 0x5a5e52, pants: 0x30332f, obi: 0x2c3a52, cord: 0xb08a48, scarf: 0x56606c, scarf2: 0x3a424c, wrap: 0x45493f, wrap2: 0xc2b89e,
      leather: 0x4a3222, metal: 0xa4aab2, metal2: 0x60666f, skin: 0xd9ab88, eye: 0x17151a, sole: 0x1a1a1e, tabi: 0x2a2c2a, saya: 0x2a2018, tsuka: 0x1e1e22, ito: 0x3a5a8a, glove: 0x262a27, B: 1.12 }
  };
  const frac = x => x - Math.floor(x);
  const hx = c => new T.Color(c);
  const dk = (c, k) => hx(c).multiplyScalar(k).getHex();
  const mix = (a, b, t) => hx(a).lerp(hx(b), t).getHex();
  const mat = (p, r, s) => new T.Matrix4().compose(new V(...p), new T.Quaternion().setFromEuler(new T.Euler(...(r || [0, 0, 0]))), new V(...(s ? (typeof s === 'number' ? [s, s, s] : s) : [1, 1, 1])));
  const limb = (len, prof, seg = 14) => lathe(prof.map(([r, t]) => [r, -t * len]).reverse(), seg);

  // chars.js の DEFS（＋着物の色違い）から色を作る
  function palFrom(d) {
    return {
      gi: d.cloth, gi2: dk(d.cloth, .68), under: d.cloth2, pants: dk(d.cloth, .85), obi: d.obi || d.accent, cord: d.trim || 0xd0a650,
      scarf: d.accent, scarf2: dk(d.accent, .7), wrap: mix(d.cloth, 0x101014, .35), wrap2: d.wrap, leather: 0x5c3b26, metal: d.metal, metal2: dk(d.metal, .55),
      skin: d.skin, eye: 0x17151a, sole: 0x1a1a1e, tabi: mix(d.cloth, 0x101014, .5), saya: 0x1b1b22, tsuka: 0x2a1e1a, ito: d.trim || 0xd8c9a0, glove: d.glove, hair: d.hair || 0x1a1412, kwrap: d.kwrap, pat: d.pat, pat2: d.pat2, B: d.build || 1
    };
  }

  // ---- 頭（頭巾＋口布、目元だけ肌）／素顔（甲賀）
  function headShape(hr) { const hp = []; for (let y = -.012; y <= .245; y += .006) { const t = (y - .115) / (y > .115 ? .13 : .127), r = hr * Math.sqrt(Math.max(0, 1 - t * t)) * (y < .08 ? .9 + (y + .012) / .092 * .1 : 1); hp.push([r, y]); } const g = lathe(hp, 30), pa = g.attributes.position;   // 布ごしの鼻の高まり（別の部品にすると輪郭線が出て口ひげに見える）
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); if (z > 0) pa.setZ(i, z + .011 * Math.exp(-(x * x) / (.02 * .02) - ((y - .094) ** 2) / (.02 * .02))); }
    g.computeVertexNormals(); return g; }
  function eyes(H, C, brow = -.2, y = .127, z = .124) {
    for (const sg of [1, -1]) {
      H.add(blob(.0095, { det: 2, amp: 0 }), C.eye, { p: [sg * .041, y, z], s: [.85, 1.2, .45] });
      H.add(blob(.0032, { det: 1, amp: 0 }), 0xffffff, { m: 'glow', p: [sg * .041 + .0035, y + .0045, z + .004] });   // ハイライトは両目とも同じ側（左右対称にすると寄り目・離れ目に見える）
      H.add(rbox(.04, .007, .008, .003, 1), C.eye, { p: [sg * .044, y + .019, z - .002], r: [0, sg * -.25, sg * brow] });
    }
  }
  function hood(H, C, o = {}) {
    const hr = .118, skin = K.lin(C.skin), sk2 = K.lin(C.skin).multiplyScalar(.8), maskC = K.lin(o.mask || C.gi);
    H.add(headShape(hr), C.gi, { s: [.96, 1, 1.08], paint: (c, x, y, z) => { const a = Math.atan2(x, z); if (z > 0 && Math.abs(a) < 1.05 && Math.abs(y - .128) < .024) c.copy(y - .128 > .017 ? sk2 : skin); else if (y < .104 && z > -.02) c.copy(maskC); } });
    eyes(H, C, o.brow ?? -.2);
    
    if (o.knot !== false) { H.add(blob(.032, { seed: 5, amp: .12, det: 1 }), C.gi2, { p: [0, .13, -.12] });
      for (const sg of [1, -1]) H.add(ribbon([[sg * .015, .13, -.135], [sg * .04, .07, -.17], [sg * .05, -.02, -.19], [sg * .07, -.08, -.2]], .045, .01, 8, 0, [1, 0, 0]), C.gi2, { m: 'double' }); }
  }

  // ---- 体を着せる
  function dress(J, style, C, o = {}) {
    const B = C.B, heavy = style === 'tetsu', kuno = style === 'kuno', koga = style === 'koga', taka = style === 'taka', ninja = style === 'iga' || style === 'kage' || heavy;
    const KW = C.kwrap || 0x2c201f, STRAW = 0xc9a46a, PAT = K.lin(C.pat || 0x7f86b8), PAT2 = K.lin(C.pat2 || 0xb8955a);
    // くノ一の上衣の柄（花と葉の型染め。位置から決まる斑）
    const flor = (c, x, y, z) => { const a = Math.atan2(x, z), u = a * 3.2 + y * 5 + x * 20, v = y * 38 + Math.sin(a * 7) * 2 + z * 15;
      const f = Math.sin(u * 3.1) * Math.sin(v * 1.1) + .45 * Math.sin(u * 7 + v * 2.3); if (f > 1.05) c.lerp(PAT2, .5); else if (f > .7) c.lerp(PAT, .3); };
    const P = {}; for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR']) P[k] = K.builder({ toon: true });

    // ---- 骨盤：袴の腰、帯、袋
    if (!kuno) P.pelvis.add(lathe([[.001, -.16], [.15 * B, -.15], [.172 * B, -.07], [.165 * B, .02], [.15 * B, .09]], 18), C.pants, { s: [1, 1, .78] });
    else P.pelvis.add(lathe([[.001, -.16], [.16 * B, -.15], [.18 * B, -.07], [.165 * B, .02], [.15 * B, .09]], 18), C.under, { s: [1, 1, .82] });
    P.pelvis.add(lathe([[.168 * B, -.015], [.176 * B, .0], [.176 * B, kuno ? .11 : .085], [.163 * B, kuno ? .125 : .1]], 20), koga ? C.leather : C.obi, { s: [1, 1, .8] });
    P.pelvis.add(tube([[-.17 * B, .04, 0], [0, .03, .143], [.17 * B, .04, 0], [0, .05, -.143], [-.17 * B, .04, 0]].map(([x, y, z]) => [x * 1.03, y, z * 1.03]), [.011, .011], 6, 24), C.cord);
    if (kuno) { // 縄の帯（二重に巻いて前で結び、端を垂らす）
      for (const [y, r] of [[.035, 1.06], [.075, 1.05]]) P.pelvis.add(tube([[-.17 * B, y, 0], [0, y - .01, .143], [.17 * B, y, 0], [0, y + .01, -.143], [-.17 * B, y, 0]].map(([x, yy, z]) => [x * r, yy, z * r]), [.014, .014], 6, 24), STRAW, { paint: (c, x, y) => { if (frac(Math.atan2(x, 1e-3 + y) * 9 + x * 60) < .35) c.multiplyScalar(.8); } });
      P.pelvis.add(blob(.03, { det: 2, amp: .15, seed: 4 }), STRAW, { p: [.06, .05, .148], s: [1.2, .9, .7] });
      for (const [dx, l] of [[.05, .17], [.075, .13]]) P.pelvis.add(tube([[dx, .045, .15], [dx + .015, -.03, .155], [dx + .01, -l, .15]], [.011, .008], 5, 8), STRAW);
        } else {
      P.pelvis.add(blob(.05, { seed: 3, amp: .1, det: 1 }), koga ? C.leather : C.obi, { p: [.04, .05, -.15], s: [1.3, .9, .7] });
      for (const [x, l, a] of [[.02, .3, .1], [.07, .24, .25]]) P.pelvis.add(ribbon([[x, .04, -.15], [x + .02, -.05, -.17], [x + a * .2, -l * .6, -.18], [x + a * .3, -l, -.16]], .075, .012, 8, 0, [0, 0, 1]), koga ? C.under : C.obi, { m: 'double' });
      P.pelvis.add(K.arcPlate(.172 * B, .012, -PI * .72, -PI * .28, .19, 8), C.gi2, { p: [0, -.1, .0], s: [1, 1, .82] });
    }
    if (kuno) { // 腰の袋（生成りの丸い巾着）
      P.pelvis.add(blob(.06, { det: 2, amp: .08, seed: 6 }), 0xb39264, { p: [.175 * B, -.04, .05], s: [.9, 1, .75] });
      P.pelvis.add(lathe([[.03, 0], [.04, .01], [.026, .03]], 10), 0x8a6a40, { p: [.175 * B, .01, .05] });
      P.pelvis.add(rbox(.05, .07, .035, .012, 2), 0x4a3222, { p: [-.17 * B, -.02, -.06], r: [0, -.9, 0] });
    }
    // 房
    if (!kuno) P.pelvis.add(tube([[-.13 * B, .03, .07], [-.135 * B, -.05, .085], [-.13 * B, -.12, .085]], [.006, .006], 5, 6), C.cord);
    if (!kuno) P.pelvis.add(lathe([[.001, 0], [.018, -.01], [.022, -.05], [.012, -.07], [.001, -.07]], 8), C.cord, { p: [-.13 * B, -.12, .085] });
    // 腰の袋
    for (const sg of (kuno ? [] : koga ? [1, -1, .45, -.45] : [1, -1])) {
      const a = sg * .6, xs = Math.abs(sg) < 1 ? sg * .3 * B : sg * .155 * B, zs = Math.abs(sg) < 1 ? .135 : .05;
      P.pelvis.add(rbox(.075, .085, .045, .014, 2), C.leather, { p: [xs, -.03, zs], r: [0, Math.abs(sg) < 1 ? 0 : a, 0] });
      P.pelvis.add(rbox(.08, .035, .05, .01, 2), 0x46301f, { p: [xs * 1.005, .015, zs + .003], r: [0, Math.abs(sg) < 1 ? 0 : a, 0] });
    }
    if (koga) P.pelvis.add(K.lathe([[.06, -.02], [.085, -.03], [.09, 0], [.085, .03], [.06, .02]], 16), 0x9a8256, { p: [-.17 * B, -.02, -.03], r: [0, 0, PI / 2], paint: (c, x, y, z) => { if (frac(Math.atan2(z, x) * 3) < .3) c.multiplyScalar(.8); } });

    // ---- 腹・胸：重ね襟の着物
    P.spine.add(lathe([[.001, -.02], [.142 * B, -.01], [.138 * B, .08], [.15 * B, .2], [.001, .21]], 18), C.gi, { s: [1, 1, .78], paint: kuno ? flor : null });
    if (kuno) P.spine.add(lathe([[.15 * B, -.04], [.156 * B, -.03], [.152 * B, .07], [.145 * B, .08]], 20), C.obi, { s: [1, 1, .8] });   // 紅の帯（縄の下）
    P.chest.add(lathe([[.001, -.02], [.152 * B, -.01], [.176 * B, .09], [.186 * B, .18], [.16 * B, .245], [.07, .275], [.001, .28]], 20), C.gi, { s: [1.08, 1, kuno ? .76 : .72], paint: kuno ? flor : null });
    const lap = (sg, w, ext) => ribbon([[sg * .07, .27, -.02], [sg * .085, .235, .085], [sg * .04, .14, .135], [0, .05, .14], ...(ext ? [[-sg * .08, -.06, .125], [-sg * .13, -.16, .095]] : [[-sg * .01, .02, .138]])], w, .016, 12, 0, [0, 0, 1]);
    P.chest.add(lap(-1, .06, false), kuno ? C.gi2 : C.under, { s: [B, 1, 1] }); P.chest.add(lap(1, .065, true), kuno ? C.gi2 : C.under, { s: [B, 1, 1], p: [0, 0, .004] });
    if (!kuno) P.chest.add(lap(1, .03, true), C.gi2, { s: [B, 1, 1], p: [.018, -.004, .01] });
    if (ninja || taka) { // 斜めの負い紐と金具
      P.chest.add(ribbon([[-.15 * B, .22, .07], [-.06, .12, .145], [.06, -.03, .14], [.15 * B, -.2, .1]], .04, .014, 10), C.leather);
      P.chest.add(rbox(.045, .045, .02, .006, 1), C.metal, { m: 'metal', p: [0, .045, .148], r: [0, 0, .85] });
    }
    if (koga) { // 弾帯（袋が並ぶ）と背負いの道具箱
      P.chest.add(ribbon([[.16 * B, .24, .06], [.06, .13, .15], [-.06, -.02, .15], [-.16 * B, -.18, .1]], .055, .016, 10), C.leather);
      for (let i = 0; i < 4; i++) { const t = .2 + i * .2, x = .12 - i * .08, y = .19 - i * .1; P.chest.add(rbox(.05, .06, .04, .01, 2), 0x6b4a2c, { p: [x, y, .165 - Math.abs(1.5 - i) * .01], r: [0, 0, -.85] }); P.chest.add(rbox(.054, .02, .044, .006, 1), C.scarf, { p: [x, y + .03, .168 - Math.abs(1.5 - i) * .01], r: [0, 0, -.85] }); }
      P.chest.add(lathe([[.065, -.2], [.068, -.18], [.068, .18], [.065, .2], [.001, .2]], 14), 0x3a2a1a, { p: [0, .14, -.17], r: [0, 0, .25] });
      for (const y of [-.17, .17]) P.chest.add(lathe([[.071, -.015], [.073, 0], [.071, .015]], 14), C.scarf, { p: [Math.sin(.25) * -y, .14 + Math.cos(.25) * y, -.17], r: [0, 0, .25] });
    }
    if (heavy) {
      for (let i = 0; i < 4; i++) P.chest.add(arcPlate(.165 * B + i * .006, .016, PI * .18, PI * .82, .055, 10, .004), i % 2 ? C.metal2 : C.metal, { m: 'metal', p: [0, .2 - i * .05, -.005], s: [1.06, 1, .78], r: [-.08, 0, 0] });
    }
    if (taka) { // 蓑（肩から背中を覆う藁の重ね）
      const straw = (c, x, y, z) => { const a = Math.atan2(x, z); c.multiplyScalar(.82 + .3 * Math.abs(Math.sin(a * 23 + y * 4))); };
      for (const [r0, r1, y0, y1, col] of [[.15, .3, .31, -.02, 0xb59a5e], [.16, .33, .2, -.17, 0x9a804a], [.17, .35, .06, -.3, 0x8a7040]])
        P.chest.add(lathe([[r1, y1], [r1 * .9, (y0 + y1) / 2], [r0, y0]], 28, PI * .3, PI * 1.4), col, { s: [1.05 * B, 1, .84], m: 'double', paint: straw });
      P.chest.add(lathe([[.12, .3], [.15, .32], [.1, .34]], 16), 0x6b4a2c, {});
    }
    // 首と襟巻き
    if (kuno) { // 紅の襟巻き（首に巻いて、前に端を垂らす。後ろの端は揺れもの）
      P.chest.add(lathe([[.08, .225], [.128, .245], [.12, .29], [.098, .335], [.072, .345], [.066, .3]], 20), C.scarf, { s: [1.05, 1, .95], paint: (c, x, y) => { if (frac(y * 26 + Math.atan2(x, .001) * .3) < .22) c.multiplyScalar(.8); } });
      P.chest.add(blob(.045, { seed: 8, amp: .14, det: 1 }), C.scarf2, { p: [.07, .26, .08], s: [1, 1, .8] });
      P.chest.add(ribbon([[.075, .25, .1], [.1, .16, .14], [.11, .05, .15], [.13, -.06, .14]], u => .085 - u * .02, .014, 10, .3, [0, 0, 1]), C.scarf, { m: 'double' });
    }
    P.neck.add(kuno ? lathe([[.056, -.02], [.05, .03], [.047, .09]], 14) : lathe([[.068, -.02], [.07, .04], [.066, .09]], 14), kuno ? C.skin : C.gi2);
    if (style === 'iga' || style === 'kage' || heavy) {
      P.chest.add(lathe([[.085, .235], [.122, .25], [.112, .3], [.094, .345], [.075, .352], [.07, .3]], 18), C.scarf, { s: [1.05, 1, .95] });
      P.chest.add(arcPlate(.12, .01, -PI * .2, PI * .9, .012, 12), C.scarf2, { p: [0, .3, 0], s: [.95, 1, .9] });
      P.chest.add(blob(.045, { seed: 7, amp: .12, det: 1 }), C.scarf2, { p: [.06, .27, -.1], s: [1.2, 1, 1] });
      if (o.tails) { const tail = heavy ? .45 : .95;
        P.chest.add(ribbon([[.06, .27, -.11], [.09, .15, -.2], [.05, .0, -.25 - tail * .1], [.12, -.18 * tail, -.3 - tail * .3], [.08, -.3 * tail, -.36 - tail * .45], [.14, -.4 * tail, -.42 - tail * .6]], u => .1 - u * .02, .014, 18, .5, [1, 0, 0]), C.scarf, { m: 'double' });
        P.chest.add(ribbon([[.03, .27, -.11], [.0, .12, -.18], [-.04, -.04, -.22 - tail * .08], [.0, -.16 * tail, -.27 - tail * .22], [-.06, -.26 * tail, -.3 - tail * .35]], u => .085 - u * .02, .014, 14, -.4, [1, 0, 0]), C.scarf2, { m: 'double' }); }
    }

    // ---- 頭
    const H = P.head;
    if (ninja) hood(H, C, { brow: heavy ? -.28 : -.2 });
    if (taka) { hood(H, C, { mask: C.wrap2, knot: false, brow: -.26 });
      // 笠（藁の放射の筋、縁、頂の飾り）と顎紐
      const kasa = (c, x, y, z) => { const a = Math.atan2(x, z); if (frac(a / (2 * PI) * 28) < .16) c.multiplyScalar(.75); if (frac(Math.hypot(x, z) * 22) < .1) c.multiplyScalar(.88); };
      H.add(lathe([[.001, .17], [.05, .155], [.2, .085], [.33, .02], [.345, .005], [.33, -.004], [.2, .065], [.05, .13], [.001, .14]], 32), 0xc4a466, { p: [0, .2, 0], r: [-.08, 0, 0], m: 'double', paint: kasa });
      H.add(lathe([[.001, 0], [.02, 0], [.016, .03], [.001, .035]], 8), 0x6b4a2c, { p: [0, .37, -.013] });
      H.add(tube([[-.116, .2, -.01], [-.108, .1, .02], [-.085, .03, .05], [-.04, -.008, .066], [0, -.014, .07], [.04, -.008, .066], [.085, .03, .05], [.108, .1, .02], [.116, .2, -.01]], [.0045, .0045], 5, 20), 0x2a2520);   // 顎紐（顎の下を通る）
    }
    if (koga) {
      const skin = K.lin(C.skin), maskC = K.lin(C.gi2), hairC = K.lin(C.hair);
      H.add(headShape(.118), C.skin, { s: [.96, 1, 1.08], paint: (c, x, y, z) => { if (y < .104 && z > -.03) c.copy(maskC); else if (y > .165 || (z < -.02 && y > .06)) c.copy(hairC); } });
      eyes(H, C, -.32, .12);
      // 逆立った髪
      const R = K.rng(9); for (let i = 0; i < 11; i++) { const a = -2.4 + i * .48, rr = .1, ux = Math.sin(a), uz = Math.cos(a) * .9 - .25;
        H.add(lathe([[.03, 0], [.022, .04], [.001, .1 + R() * .03]], 6), C.hair, { p: [ux * rr * .75, .19 + R() * .02, uz * rr * .75], r: [-.4 * Math.cos(a) - .25, 0, -.6 * ux] }); }
      // 鉢巻とゴーグル、額当て
      H.add(arcPlate(.124, .012, -PI, PI, .032, 24), C.scarf, { p: [0, .158, 0], s: [.97, 1, 1.09] });
      for (const sg of [1, -1]) { H.add(lathe([[.03, -.012], [.034, -.008], [.034, .008], [.028, .012]], 14), 0xd8a030, { m: 'metal', p: [sg * .047, .2, .108], r: [PI / 2 - .85, 0, 0] });
        H.add(lathe([[.001, .002], [.028, .0], [.001, -.004]], 14), 0x8fd8f0, { m: 'glow', p: [sg * .047, .2, .108], r: [PI / 2 - .85, 0, 0] }); }
      
    }

    // ---- 腕
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const S = P['sh' + s], E = P['el' + s], Hd = P['ha' + s], hand = kuno ? KW : C.glove;
      S.add(blob(.07 * B, { det: 2, amp: 0 }), kuno ? C.skin : C.gi, { s: [1, .9, 1] });
      S.add(limb(.28, [[.068 * B, 0], [.074 * B, .3], [.066 * B, .75], [.056 * B, 1]]), kuno ? C.skin : C.gi);
      if (kuno) { // 袖なしの上衣。二の腕から肘までは離れた袖（腕抜き）、上の端に紅の紐
        S.add(lathe([[.07 * B, -.31], [.078 * B, -.28], [.086 * B, -.2], [.09 * B, -.1], [.086 * B, -.07]], 16), C.gi, { paint: flor });
        S.add(lathe([[.088 * B, -.092], [.093 * B, -.088], [.093 * B, -.075], [.088 * B, -.07]], 16), C.scarf);
      } else S.add(lathe([[.058 * B, -.24], [.062 * B, -.235], [.062 * B, -.215], [.058 * B, -.21]], 12), C.cord);
      E.add(blob(.05 * B, { det: 2, amp: 0 }), kuno ? KW : C.gi);
      if (taka && s === 'L') { // 鷹を乗せる革の大きな籠手
        E.add(limb(.25, [[.06, 0], [.068, .2], [.08, .6], [.084, .9], [.08, 1]]), 0x5a3a22, { paint: (c, x, y) => { if (frac(-y * 9) < .12) c.multiplyScalar(.7); } });
        E.add(lathe([[.084, -.24], [.09, -.235], [.09, -.215], [.084, -.21]], 14), 0x3a2414, {});
      } else {
        E.add(limb(.24, [[.052 * B, 0], [.05 * B, .1], [.058 * B, .35], [.05 * B, .85], [.042 * B, 1]]), kuno ? KW : C.wrap, { paint: (c, x, y, z) => { if (frac(-y * 22 + Math.atan2(x, z) * .5) < .18) c.lerp(K.lin(kuno ? 0x5a4038 : C.wrap2), kuno ? .5 : .55); } });
        E.add(arcPlate(.06 * B, .012, -PI * .5 + sg * PI * .5 - .9, -PI * .5 + sg * PI * .5 + .9, .16, 8), kuno ? 0x3e2c26 : C.leather, { p: [0, -.13, 0] });
        if (!kuno) for (let i = 0; i < 3; i++) E.add(rbox(.012, .045, .028, .004, 1), C.metal, { m: 'metal', p: [sg * .063 * B, -.07 - i * .055, 0] });
        E.add(lathe([[.058 * B, -.05], [.064 * B, -.045], [.064 * B, -.028], [.058 * B, -.024]], 12), kuno ? C.cord : C.leather);
      }
      if (kuno) { // 指の出る手甲
        Hd.add(rbox(.07, .055, .082, .022, 2), hand, { p: [0, -.03, .008] });
        Hd.add(rbox(.064, .042, .074, .02, 2), C.skin, { p: [0, -.07, .01] });
        Hd.add(rbox(.03, .05, .03, .012, 2), C.skin, { p: [sg * .035, -.04, .04], r: [0, 0, sg * .3] });
      } else {
      Hd.add(rbox(.068, .085, .08, .025, 2), hand, { p: [0, -.045, .008] });
      Hd.add(rbox(.03, .05, .03, .012, 2), hand, { p: [sg * .035, -.04, .04], r: [0, 0, sg * .3] }); }
      if (!kuno) Hd.add(rbox(.04, .05, .008, .004, 1), C.metal, { m: 'metal', p: [sg * .037, -.04, 0], r: [0, PI / 2, 0] });
      // 肩当て（伊賀・影鴉は左、鉄心は両方、甲賀は右に革）
      if (heavy || ((style === 'iga' || style === 'kage') && s === 'L') || (koga && s === 'R')) {
        const n = heavy ? 4 : 3, rr = heavy ? .1 : .088, mt = heavy ? 'metal' : 'std';
        S.add(lathe([[.001, .06], [.05, .055], [.08, .03], [.092, -.0]], 14, -PI * .5 - sg * PI * .5 - 1.3, 2.6), heavy ? C.metal : C.leather, { m: mt, s: [B, 1, 1] });
        for (let i = 0; i < n; i++) S.add(arcPlate(rr + i * .006, .014, -1.25, 1.25, .055, 10, .004), i % 2 ? (heavy ? C.metal2 : C.gi2) : (heavy ? C.metal : C.leather), { m: mt, p: [0, -i * .05, 0], r: [0, sg > 0 ? 0 : PI, sg * .2], s: [B, 1, 1] });
        S.add(tube([[0, .05, .07], [sg * .06, .02, .08], [sg * .1, -.04, .06]], [.006, .006], 5, 6), C.cord);
      }
    }

    // ---- 脚
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const Hp = P['hip' + s], Kn = P['kn' + s], An = P['an' + s];
      if (kuno) { // たっぷりした袴（たるみのひだ）と、腰から垂れる前後の柄の布・脇の紅の布
        const fold = (c, x, y, z) => { const a = Math.atan2(x, z); c.multiplyScalar(.86 + .18 * Math.abs(Math.sin(a * 3.5 + y * 9))); };
        Hp.add(limb(.44, [[.105 * B, -.05], [.13 * B, .2], [.145 * B, .55], [.14 * B, .85], [.12 * B, 1.03]], 18), C.under, { paint: fold });
        for (const [z, f] of [[.1, 1], [-.1, -1]]) Hp.add(ribbon([[-sg * .03, .07, z * B * 1.05], [-sg * .03, -.08, z * B * 1.3], [-sg * .035, -.26, z * B * 1.45], [-sg * .04, -.4, z * B * 1.5]], u => .15 + u * .02, .01, 8, 0, [0, 0, 1]), f > 0 ? C.gi : C.gi2, { m: 'double', paint: flor });
        Hp.add(ribbon([[sg * .1 * B, .06, .03], [sg * .125 * B, -.1, .05], [sg * .14 * B, -.3, .06], [sg * .15 * B, -.47, .05]], u => .09 + u * .03, .01, 8, sg * .2, [1, 0, 0]), C.obi, { m: 'double' });
      }
      else Hp.add(limb(.44, [[.09 * B, -.05], [.098 * B, .2], [.09 * B, .6], [.07 * B, .95], [.064 * B, 1.03]], 16), C.pants);
      Kn.add(blob(.062 * B, { det: 2, amp: 0 }), kuno ? C.under : C.pants);
      if (kuno) { // 膝下でふくらみ、ふくらはぎで紅の紐で絞る
        Kn.add(lathe([[.062 * B, -.25], [.09 * B, -.22], [.13 * B, -.15], [.14 * B, -.06], [.128 * B, .02], [.11 * B, .06]], 18), C.under, { paint: (c, x, y, z) => { c.multiplyScalar(.86 + .18 * Math.abs(Math.sin(Math.atan2(x, z) * 3 + y * 14))); } });
        for (const y of [-.235, -.25]) Kn.add(lathe([[.062 * B, y - .006], [.068 * B, y], [.062 * B, y + .006]], 12), C.scarf);
      }
      Kn.add(limb(.4, [[.062 * B, 0], [.066 * B, .2], [.058 * B, .55], [.045 * B, .95], [.044 * B, 1]]), kuno ? KW : C.wrap, { paint: (c, x, y, z) => { const a = Math.atan2(x, z); if (frac(-y * 20 + a * .45 * sg) < .2) c.lerp(K.lin(kuno ? 0x55403a : C.wrap2), kuno ? .45 : .5); if (kuno && y < -.3 && frac((-y * 9) + Math.abs(a) * .5) < .12) c.copy(K.lin(C.scarf)); } });
      if (!kuno) Kn.add(arcPlate(.072 * B, .014, PI * .25, PI * .75, .09, 8), heavy ? C.metal : C.leather, { m: heavy ? 'metal' : 'std', p: [0, -.02, 0] });
      for (const y of kuno ? [-.37] : [-.08, -.36]) Kn.add(lathe([[.063 * B, y - .006], [.067 * B, y], [.063 * B, y + .006]], 12), C.cord);
      if (s === 'R' && ninja) { // 太ももの苦無入れ
        Hp.add(lathe([[.1 * B, -.2], [.104 * B, -.195], [.104 * B, -.17], [.1 * B, -.165]], 14), C.leather);
        Hp.add(rbox(.06, .1, .03, .01, 2), C.leather, { p: [-.095 * B, -.25, .02], r: [0, -PI / 2 + .3, 0] });
        for (let i = 0; i < 3; i++) { Hp.add(tube([[-.1 * B, -.2, -.01 + i * .02], [-.1 * B, -.13, -.01 + i * .02]], [.006, .006], 5, 2), C.wrap2); Hp.add(lathe([[.001, 0], [.012, -.004], [.001, -.01]], 8), C.metal, { m: 'metal', p: [-.1 * B, -.125, -.01 + i * .02] }); }
      }
      // 足袋（つま先が割れた形）。くノ一は草履
      An.add(blob(.045, { det: 2, amp: 0 }), (kuno ? KW : C.tabi), { s: [1, .9, 1.1] });
      An.add(rbox(.085, .065, .17, .028, 2), (kuno ? KW : C.tabi), { p: [0, -.03, .04] });
      An.add(rbox(.032, .045, .07, .016, 2), (kuno ? KW : C.tabi), { p: [sg * .022, -.04, .14] });
      An.add(rbox(.048, .045, .065, .018, 2), (kuno ? KW : C.tabi), { p: [-sg * .016, -.04, .135] });
      An.add(rbox(.092, .016, .25, .008, 1), kuno ? STRAW : C.sole, { p: [0, -.066, .055], paint: kuno ? (c, x, y, z) => { if (frac(z * 40) < .3) c.multiplyScalar(.8); } : null });
      An.add(ribbon([[-.045, -.005, .06], [0, .015, .085], [.045, -.005, .06]], .012, .008, 6, 0, [0, 0, 1]), kuno ? C.obi : C.wrap2);
    }

    // ---- 背中の刀（案のページだけ。ゲームでは chars.js が刀を持たせる）
    if (o.swords) {
      const sword = (m, len) => { const g = blade('ninjato', C, true, len); g.applyMatrix4(m); J.chest.add(g); };
      if (heavy) { sword(mat([.02, .05, -.17], [0, 0, PI - .62]), .6); sword(mat([-.02, .05, -.19], [0, 0, PI + .62]), .6); }
      else sword(mat([0, .05, -.17], [0, 0, PI - .5]), .64);
    }
    for (const k in P) J[k].add(P[k].build(k));
  }

  // 刀：握りは 0〜-0.2、鍔は +0.01、刃（か鞘）は +y へ L
  function blade(kind, C, sheathed, L) {
    L = L || (kind === 'kodachi' ? .42 : .6); const b = K.builder({ toon: true }), ito = K.lin(C.ito || 0xd8c9a0);
    b.add(rbox(.034, .2, .026, .01, 2), C.tsuka || 0x2a1e1a, { p: [0, -.1, 0], paint: (c, x, y) => { if (Math.abs(frac(y * 30 + Math.abs(x) * 30) - .5) < .22) c.copy(ito); } });
    b.add(lathe([[.001, 0], [.02, 0], [.016, .016], [.001, .018]], 10), C.metal2 || 0x5d636e, { m: 'metal', p: [0, -.218, 0], r: [PI, 0, 0], s: [1, 1, .7] });
    b.add(lathe([[.001, -.006], [.028, -.006], [.03, 0], [.028, .006], [.001, .006]], 14), C.metal2 || 0x5d636e, { m: 'metal', p: [0, .008, 0], s: [1, 1, .75] });
    if (sheathed) {
      b.add(rbox(.046, L, .03, .012, 2), C.saya || 0x1b1b22, { p: [0, .02 + L / 2, 0], paint: (c, x, y) => { if (frac(y * 4) < .04) c.multiplyScalar(1.7); } });
      b.add(rbox(.05, .025, .034, .006, 1), C.metal2 || 0x5d636e, { m: 'metal', p: [0, .02 + L, 0] });
      b.add(ribbon([[.02, .1, 0], [.05, .16, .01], [.03, .24, 0]], .014, .006, 6), C.cord || 0xd0a650, {});
    } else {
      const sh = [[-.014, 0], [.016, 0], [.012, L * .6], [-.002, L], [-.016, L * .55]], g = K.extrude(sh, .006, .001);
      b.add(g, 0xdfe6ee, { m: 'metal', p: [0, .02, 0], paint: (c, x) => { if (x > .006) c.multiplyScalar(1.25); } });
    }
    return b.build('blade');
  }

  // ---- 案のページ用
  function build(key = 'kage') {
    const C = PAL[key] || PAL.kage, B = C.B, root = new T.Group(), body = new T.Group(); root.add(body);
    const J = { body }, G = (name, parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); J[name] = g; return g; };
    G('pelvis', body, 0, .98, 0); G('spine', J.pelvis, 0, .08, 0); G('chest', J.spine, 0, .2, 0); G('neck', J.chest, 0, .27, 0); G('head', J.neck, 0, .07, 0);
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      G('sh' + s, J.chest, sg * .19 * B, .2, -.01); G('el' + s, J['sh' + s], 0, -.28, 0); G('ha' + s, J['el' + s], 0, -.25, 0);
      G('hip' + s, J.pelvis, sg * .1 * B, -.06, 0); G('kn' + s, J['hip' + s], 0, -.43, 0); G('an' + s, J['kn' + s], 0, -.42, 0);
    }
    dress(J, key, C, { tails: true, swords: true });
    if (window.Gfx) Gfx.outline(root);
    root.userData.J = J; pose(J, 'idle'); return root;
  }
  function pose(J, k) {
    const r = (n, x, y, z) => J[n].rotation.set(x, y, z);
    if (k === 'idle') {
      r('shL', .1, 0, .2); r('elL', -.35, 0, 0); r('shR', .05, 0, -.18); r('elR', -.3, 0, 0);
      r('hipL', -.06, 0, .06); r('knL', .1, 0, 0); r('anL', -.04, 0, -.06);
      r('hipR', .1, 0, -.05); r('knR', .06, 0, 0); r('anR', -.16, 0, .05);
      r('spine', .04, 0, 0); r('chest', .02, .08, 0); r('head', -.04, -.08, 0);
    }
  }

  // ---- 里の人（着物姿、動かない1つの形）。i で色・男女・髪が変わる、hat で笠
  const KIMONO = [[0x8a3b3b, 0xe8d8b0], [0x2f5d7c, 0xd9c27a], [0x5a6b3a, 0xe0d0a8], [0x7a5a2a, 0x2a2a3a], [0x6a3b7a, 0xe8c8a0], [0x3b5a5a, 0xc8a050], [0xa86a3a, 0x3a2a2a], [0x4a4a6a, 0xd8b070]];
  function villager(i = 0, hat = false, col) {
    i = Math.abs(i | 0); const b = K.builder({ toon: true }), R = K.rng(i * 71 + 3), female = i % 2 === 1, [c0, obiC] = KIMONO[i % KIMONO.length], cloth = col || c0, skin = [0xf0cfae, 0xe6bf9c, 0xd9ab88][i % 3], hair = [0x1a1412, 0x2a1c16, 0x3a3434][(i >> 1) % 3];
    const kim = (t, x, y, z) => { const a = Math.atan2(x, z); if (i % 3 === 0 && (Math.floor(y * 6) + Math.floor(a * 3)) % 2 === 0) t.multiplyScalar(.85); };
    // 着物（裾広がり）と帯、襟
    b.add(lathe([[.001, .04], [.24, .04], [.23, .3], [.2, .7], [.19, .95], [.2, 1.12], [.22, 1.3], [.2, 1.38], [.08, 1.44], [.001, 1.45]], 18), cloth, { s: [1, 1, .78], paint: kim });
    b.add(lathe([[.205, .86], [.212, .88], [.212, 1.06], [.205, 1.08]], 18), obiC, { s: [1, 1, .8] });
    if (female) { b.add(blob(.1, { det: 1, amp: .05, seed: i }), obiC, { p: [0, 1.0, -.17], s: [1.5, 1, .5] }); }
    else b.add(lathe([[.21, .9], [.215, .905], [.215, .93], [.21, .935]], 18), 0x2a2018, { s: [1, 1, .8] });
    const lap = sg => ribbon([[sg * .07, 1.42, -.01], [sg * .07, 1.38, .1], [sg * .02, 1.28, .155], [-sg * .05, 1.12, .165]], .045, .012, 6);
    b.add(lap(-1), 0xf0ead8); b.add(lap(1), 0xf0ead8, { p: [.004, 0, .004] });
    // 袖（垂れた大きな袖）と手
    for (const sg of [1, -1]) {
      b.add(lathe([[.001, -.46], [.1, -.42], [.085, -.3], [.07, -.02], [.001, 0]], 10), cloth, { p: [sg * .25, 1.36, .02], r: [.25, 0, sg * .12], s: [1, 1, 1.4], paint: kim });
      b.add(blob(.04, { det: 1, amp: 0 }), skin, { p: [sg * .2, .98, .17] });
    }
    // 頭と顔
    b.add(lathe([[.03, 1.44], [.045, 1.5]], 8), skin);
    const hy = 1.49, hr = .105;
    b.add(headShape(hr), skin, { p: [0, hy, 0], s: [.95, 1, 1.05] });
    for (const sg of [1, -1]) { b.add(blob(.009, { det: 1, amp: 0 }), 0x17151a, { p: [sg * .036, hy + .11, .107], s: [.9, 1.15, .5] }); b.add(rbox(.032, .007, .007, .002, 1), hair, { p: [sg * .037, hy + .128, .105], r: [0, sg * -.25, sg * (female ? .1 : -.15)] }); }
    b.add(rbox(.024, .005, .005, .002, 1), 0x8a4a40, { p: [0, hy + .055, .11] });
    if (female) { // 結い髪とかんざし
      b.add(lathe([[hr * .98, .13], [hr * 1.03, .16], [hr * .85, .21], [hr * .45, .24], [.001, .245]], 22), hair, { p: [0, hy, -.004], s: [.98, 1, 1.07] });
      b.add(lathe([[hr * .9, -.01], [hr * 1.06, .06], [hr * 1.06, .15], [hr * .98, .2]], 16, PI * .55, PI * .9), hair, { p: [0, hy, 0], s: [.98, 1, 1.07] });
      b.add(blob(.075, { det: 2, amp: .04, seed: i }), hair, { p: [0, hy + .25, -.05], s: [1.3, .8, .9] });
      b.add(lathe([[.004, -.1], [.004, .1]], 5), 0xd9a520, { p: [.04, hy + .25, -.03], r: [0, 0, 1.2] });
      b.add(blob(.018, { det: 1, amp: 0 }), [0xc8283a, 0xf0c0d0, 0x2f6fd0][i % 3], { p: [-.07, hy + .26, -.03] });
    } else { // 月代と髷
      b.add(lathe([[hr * .9, .0], [hr * 1.05, .05], [hr * 1.06, .14], [hr * .95, .18]], 16, PI * .62, PI * .76), hair, { p: [0, hy, 0], s: [.96, 1, 1.06] });
      b.add(rbox(.03, .03, .12, .012, 2), hair, { p: [0, hy + .235, -.02], r: [-.2, 0, 0] });
    }
    // 足（下駄）
    for (const sg of [1, -1]) { b.add(rbox(.08, .03, .2, .01, 1), 0x8a6a46, { p: [sg * .08, .02, .03] }); b.add(rbox(.07, .03, .08, .02, 2), 0xf0ead8, { p: [sg * .08, .055, .05] }); }
    if (hat) { const kasa = (c, x, y, z) => { const a = Math.atan2(x, z); if (frac(a / (2 * PI) * 24) < .16) c.multiplyScalar(.75); };
      b.add(lathe([[.001, .16], [.05, .15], [.2, .08], [.3, .015], [.31, .005], [.29, .002], [.2, .06], [.05, .12], [.001, .13]], 24), 0xc9a95a, { p: [0, hy + .17, 0], paint: kasa }); }
    const g = b.build('villager'); if (window.Gfx) Gfx.outline(g); return g;
  }

  // ---- 鷹（鷹匠の相棒）。前は +z、翼は ±x。o.fold＝翼をたたんだ形（籠手の上）
  //   返り値 g.userData.wing＝{L:[内,外],R:[内,外]}（羽ばたきは内の z 回転、外は少し遅れて）
  function hawk(o = {}) {
    const L = K.lin, D = L(0x120c09), D2 = L(0x241911), M2 = L(0x45301f), CR = L(0xe6dac2), BR = L(0x4a3020), PR = L(0x0b0807);
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // 体：背は濃い焦げ茶、腹は生成りに横縞（大鷹の胸）
    const bodyP = (c, x, y, z, nx, ny) => { const d = sm(-.35, .35, ny); c.copy(CR).lerp(D2, d); if (d < .6 && Math.sin(z * 46 + Math.abs(x) * 8) > .35) c.lerp(BR, .65 * (1 - d)); if (d > .5 && K.noise(x * 9, y * 9, z * 9) > .3) c.lerp(M2, .35); };
    // 翼の上：雨覆（前の縁）は明るく羽の縁取り、風切り（後ろ）は暗く帯。下は淡く横縞
    const wingP = (z0, z1) => (c, x, y, z, nx, ny) => {
      if (ny < -.2) { const f = (z - z1) / (z0 - z1); c.copy(L(0x5e4a3a)).lerp(CR, sm(.55, .95, f) * .55); if (Math.sin(x * 22 + z * 4) > .35) c.lerp(PR, .6); if (f < .12) c.lerp(PR, .8); return; }
      const f = (z - z1) / (z0 - z1); c.copy(PR).lerp(D2, sm(.15, .5, f)).lerp(M2, sm(.65, .9, f) * .8);
      if (f > .55 && frac(x * 7) < .12) c.lerp(L(0xb89a6e), .5); if (f < .45 && Math.sin(x * 18) > .7) c.lerp(L(0x6b5440), .5); };
    const featherP = (len) => (c, x, y, z, nx, ny) => { const t = (x + len / 2) / len; c.copy(D2).lerp(PR, sm(.3, .9, t)); if (ny < -.2) c.copy(L(0x5a4c40)).lerp(PR, sm(.6, .95, t)); if (Math.sin(t * 26) > .6) c.lerp(ny < -.2 ? PR : L(0x9c8466), .45); if (t > .95 && ny >= -.2) c.lerp(CR, .35); };
    const B = K.builder({ toon: true }), g = new T.Group();
    const lb = lathe([[.001, -.5], [.11, -.42], [.2, -.22], [.26, .02], [.25, .22], [.19, .38], [.13, .48], [.001, .52]], 18); lb.rotateX(PI / 2);
    B.add(lb, 0xffffff, { p: [0, 0, 0], s: [.9, 1, 1], paint: bodyP });
    // 頭：低く鋭い頭。黒い頭頂、白い眉斑、黒い頬
    const hp = (c, x, y, z, nx, ny) => { c.copy(CR); if (ny > .25) c.copy(D); if (ny < .25 && ny > -.1 && Math.abs(nx) > .5 && z < .12) c.copy(D); };
    B.add(blob(.15, { det: 3, amp: 0 }), 0xffffff, { p: [0, .12, .58], s: [.85, .82, 1.12], paint: hp });
    for (const sg of [1, -1]) {
      B.add(rbox(.03, .022, .2, .01, 2), 0xf4eee0, { p: [sg * .11, .175, .56], r: [-.18, sg * .12, sg * .35] });                     // 白い眉斑
      B.add(rbox(.05, .028, .09, .012, 2), 0x1a1310, { p: [sg * .105, .2, .66], r: [-.3, sg * -.35, sg * .55] });                    // 張り出した眉（鋭い目つき）
      B.add(blob(.032, { det: 2, amp: 0 }), 0xe8a820, { m: 'glow', p: [sg * .11, .145, .66], s: [.55, .9, 1] });                  // 金の目
      B.add(blob(.016, { det: 1, amp: 0 }), 0x0a0808, { p: [sg * .125, .145, .67], s: [.5, 1, 1] });
    }
    B.add(blob(.045, { det: 2, amp: 0 }), 0xe8b830, { p: [0, .135, .71], s: [1, .8, 1] });                                                // 蝋膜
    B.add(tube([[0, .14, .7], [0, .13, .8], [0, .08, .86], [0, .01, .855]], t => .048 * (1 - t) + .006, 8, 10), 0x2b2a30, { m: 'metal' }); // 鉤くちばし
    // 尾：帯のある扇
    for (let i = -3; i <= 3; i++) { const a = i * .12, ln = .58 - Math.abs(i) * .02;
      B.add(rbox(ln, .022, .13, .01, 1, .04), 0xffffff, { p: [-Math.sin(a) * ln / 2, .02 - Math.abs(i) * .006, -.36 - Math.cos(a) * ln / 2], r: [0, PI / 2 + a, 0], paint: featherP(ln) }); }
    // 脚：羽毛の脛当て・黄の脚・黒い爪。足首に緋の足緒（組紐）と金の鈴
    for (const sg of [1, -1]) {
      B.add(blob(.08, { det: 2, amp: .1, seed: sg + 3 }), 0xffffff, { p: [sg * .12, -.25, .03], s: [.9, 1.9, 1], paint: bodyP });
      B.add(new T.CylinderGeometry(.03, .027, .3, 8), 0xcf9e2c, { p: [sg * .13, -.56, .05] });
      for (const [a, ln] of [[-.35, .16], [0, .18], [.35, .16], [PI, .12]]) {
        const dx = Math.sin(a) * ln, dz = Math.cos(a) * ln;
        B.add(tube([[sg * .13, -.7, .05], [sg * .13 + dx * .6, -.72, .05 + dz * .6], [sg * .13 + dx, -.8, .05 + dz]], [.022, .012], 6, 6), 0xcf9e2c);
        B.add(tube([[sg * .13 + dx, -.8, .05 + dz], [sg * .13 + dx * 1.15, -.86, .05 + dz * 1.15], [sg * .13 + dx * 1.05, -.92, .05 + dz * 1.05]], [.014, .002], 5, 5), 0x141010, { m: 'metal' });
      }
      B.add(new T.TorusGeometry(.04, .012, 5, 12), 0xb01e28, { p: [sg * .13, -.62, .05], r: [PI / 2, 0, 0] });
      if (!o.fold) B.add(tube([[sg * .13, -.62, .02], [sg * .11, -.8, -.2], [sg * .07, -.95, -.48], [sg * .05, -1.02, -.7]], [.016, .012], 6, 10), 0xb01e28);   // 足緒
      else B.add(tube([[sg * .13, -.62, .02], [sg * .14, -.78, -.03], [sg * .12, -.95, .02]], [.016, .012], 6, 6), 0xb01e28);
      if (sg > 0) B.add(blob(.035, { det: 2, amp: 0 }), 0xd8b040, { m: 'metal', p: [sg * .16, -.66, .1] });                     // 鈴
    }
    if (o.fold) {                                                                                              // たたんだ翼：体の横に沿い、風切りが尾の上へ
      for (const sg of [1, -1]) {
        const sh = K.extrude([[0, .22], [.05, .3], [.06, .05], [.05, -.35], [0, -.62], [-.03, -.3], [-.04, .1]].map(([a, b]) => [b, a]), .05, .006); sh.rotateY(-PI / 2);
        B.add(sh, 0xffffff, { p: [sg * .2, .06, .05], r: [0, 0, sg * -.2], s: [1, 2.2, 1], paint: (c, x, y, z, nx, ny) => { const f = (z + .62) / .9; c.copy(PR).lerp(D2, sm(.2, .6, f)).lerp(M2, sm(.75, .95, f) * .8); if (Math.sin(z * 30) > .8) c.lerp(L(0x9c8466), .4); } });
      }
      const bg = B.build('hawk'); g.add(bg); g.userData.wing = null; if (window.Gfx && o.line !== false) Gfx.outline(g); return g;
    }
    g.add(B.build('hawk'));
    // 翼：内（腕＝次列風切りの丸い鋸の後縁）と外（手と6枚の尖った初列風切り）。上に雨覆を重ねる（淡い縁取り）
    const W = { L: [], R: [] }, vane = (ln, w) => { const v = K.extrude([[0, -w * .45], [ln * .55, -w * .5], [ln * .88, -w * .3], [ln, 0], [ln * .8, w * .42], [0, w * .45]], .016, .004); v.rotateX(-PI / 2); return v; };
    const cov = (c, x, y, z, nx, ny) => { if (ny < -.2) { c.copy(CR); if (Math.sin(x * 26) > .4) c.lerp(BR, .7); return; } c.copy(M2); if (K.noise(x * 14, 0, z * 14) > .2) c.lerp(D2, .5); };
    for (const sg of [1, -1]) {
      const inner = new T.Group(), outer = new T.Group(); inner.position.set(sg * .2, .1, .1); outer.position.set(sg * .98, .02, .02); inner.add(outer); g.add(inner);
      const bi = K.builder({ toon: true }), bo = K.builder({ toon: true }), ad = (b, geo, col, op) => b.add(geo, col, Object.assign({}, op, { p: [sg * op.p[0], op.p[1], op.p[2]], r: [op.r ? op.r[0] : 0, op.r ? sg * op.r[1] : 0, op.r ? sg * op.r[2] : 0], s: [sg, 1, 1] }));
      const pl = (pts, th) => { const q = K.extrude(pts.map(([x, z]) => [x, -z]), th, .006); q.rotateX(-PI / 2); return q; };
      const io = [[0, .16], [.3, .24], [.7, .23], [1.0, .2]]; for (let i = 8; i >= 0; i--) { const x = i / 8, z = -.5 + x * .08; io.push([x, z + .05]); if (i) io.push([x - .0625, z - .03]); }
      ad(bi, pl(io, .04), 0xffffff, { p: [0, 0, 0], paint: wingP(.24, -.5) });
      const ic = [[0, .17], [.3, .25], [.7, .24], [1.0, .21]]; for (let i = 8; i >= 0; i--) { const x = i / 8; ic.push([x, -.08]); if (i) ic.push([x - .0625, -.16]); }
      ad(bi, pl(ic, .03), 0xffffff, { p: [0, .03, .005], paint: cov });                                                                     // 雨覆
      ad(bo, pl([[0, .2], [.3, .17], [.5, .08], [.48, -.12], [.3, -.38], [0, -.46]], .035), 0xffffff, { p: [0, 0, 0], paint: wingP(.2, -.46) });
      ad(bo, pl([[0, .21], [.3, .18], [.42, .1], [.3, -.05], [0, -.12]], .026), 0xffffff, { p: [0, .028, 0], paint: cov });
      for (let i = 0; i < 6; i++) { const ln = .95 - i * .08, a = -.02 - i * .13, bz = .1 - i * .085;
        ad(bo, vane(ln, .13 - i * .005), 0xffffff, { p: [.28 + i * .015, -.006 * i, bz], r: [0, -a, .03 * i], paint: (c, x, y, z, nx, ny) => featherP(ln)(c, x - ln / 2, y, z, nx, ny) }); }
      const ib = bi.build('wi'), ob = bo.build('wo'); inner.add(ib); outer.add(ob); if (window.Gfx) { Gfx.outline(ib); Gfx.outline(ob); }
      W[sg > 0 ? 'L' : 'R'] = [inner, outer]; inner.name = sg > 0 ? 'wL' : 'wR'; outer.name = sg > 0 ? 'wLo' : 'wRo';
    }
    if (window.Gfx) Gfx.outline(g.children[0]);
    g.userData.wing = W; return g;
  }
  // 羽ばたき：f＝-1〜1（上〜下）。外は遅れて大きく
  function hawkFlap(g, f, t = 0) { for (const sg of [1, -1]) { const i = g.getObjectByName(sg > 0 ? 'wL' : 'wR'), o = g.getObjectByName(sg > 0 ? 'wLo' : 'wRo'); if (!i) continue; i.rotation.z = sg * (f * .55 + .14); o.rotation.z = sg * (f * .35 + Math.sin(t) * .1 - .12); } }
  window.ArtNinja = { build, dress, blade, pose, palFrom, PAL, villager, hawk, hawkFlap };
})();

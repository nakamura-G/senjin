// 閃駆 — 敵（人型・空の敵・城主）. Light rigs: each body part is one mesh made by merging simple shapes with vertex colours,
// so a soldier is about 6 draw calls. Foes.build(type) → { root, update(dt, st), mats, fall(t), dispose() }.
//   root: placed at the feet, rotated by yaw. st = { mode, spd, t } with mode: idle / walk / run / wind / strike / aim / shoot /
//   guard / stun / blind / sleep / hang / fly / dive / cast / slam / spin.
(function () {
  const T3 = THREE, V = T3.Vector3, TAU = Math.PI * 2;
  const lin = c => new T3.Color(c).convertSRGBToLinear();
  // ---- geometry building: shapes → one non-indexed geometry with vertex colours
  const _m = new T3.Matrix4(), _q = new T3.Quaternion(), _e = new T3.Euler();
  function P(list, geo, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); _e.set(rx, ry, rz); _q.setFromEuler(_e); _m.compose(new V(x, y, z), _q, new V(sx, sy, sz)); g.applyMatrix4(_m);
    const c = lin(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T3.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); list.push(g); return g;
  }
  function merge(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.BufferAttribute(nor, 3)); g.setAttribute('color', new T3.BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
  }
  const BOX = new T3.BoxGeometry(1, 1, 1), CYL = new T3.CylinderGeometry(.5, .5, 1, 8), CYLT = new T3.CylinderGeometry(.42, .5, 1, 8), CONE = new T3.ConeGeometry(.5, 1, 10), BALL = new T3.SphereGeometry(.5, 10, 8), BALLH = new T3.SphereGeometry(.5, 10, 6, 0, TAU, 0, Math.PI / 2), TOR = new T3.TorusGeometry(.5, .06, 5, 14, Math.PI), BOW = new T3.TorusGeometry(.8, .028, 4, 16, Math.PI * .7).rotateZ(Math.PI * .15).translate(0, -.8, 0), DISC = new T3.CylinderGeometry(.5, .5, .04, 12);
  const SKIN = 0xe7c09a, DARK = 0x1c1f26, WHITE = 0xf0ece0, METAL = 0xb9c2cc, WOOD = 0x6a4a2e;

  // ---- looks per type
  const LOOK = {
    ashi: { cloth: 0x34466a, cloth2: 0x283650, armor: 0x3b2c24, trim: 0xb8392a, hat: 'jingasa', hatC: 0x22262c, wep: 'yari', h: 1 },
    samu: { cloth: 0x3a2a3a, cloth2: 0x2a2030, armor: 0x8e2020, trim: 0xd8b04a, hat: 'kabuto', hatC: 0x262024, wep: 'katana', h: 1.06, sode: 1 },
    yaku: { cloth: 0x2a2a46, cloth2: 0x20203a, armor: 0x6e1a6e, trim: 0xe8c860, hat: 'eboshi', hatC: 0x15151a, wep: 'katana', h: 1.06, sode: 1 },
    yumi: { cloth: 0x3d5a3a, cloth2: 0x2c4430, armor: 0x3b2c24, trim: 0xa8a070, hat: 'jingasa', hatC: 0x2a2e22, wep: 'bow', h: 1 },
    mihari: { cloth: 0x6a6a62, cloth2: 0x4a4a46, armor: 0x4a3a2a, trim: 0xb8392a, hat: 'hachi', hatC: 0xd8d0c0, wep: 'lantern', h: .98 },
    shino: { cloth: 0x2c2638, cloth2: 0x221d2c, armor: 0x2c2638, trim: 0x6a5a8a, hat: 'hood', hatC: 0x2c2638, wep: 'tanto', h: .96, slim: 1 },
    kane: { cloth: 0x5a4a3a, cloth2: 0x3e3228, armor: 0x4a3a2a, trim: 0xd8a83a, hat: 'hachi', hatC: 0xd8d0c0, wep: 'shumoku', h: 1, bell: 1 },   // 鐘番：背中に大きな金の鐘
    tate: { cloth: 0x3a3a46, cloth2: 0x2a2a34, armor: 0x2c2420, trim: 0x8a8e96, hat: 'jingasa', hatC: 0x1e2024, wep: 'yari', h: 1.04, shield: 1 },   // 大盾：体より大きな木の盾（鉄の縁）
    horo: { cloth: 0x6a4a2a, cloth2: 0x4a3420, armor: 0x3b2c24, trim: 0xd86a2a, hat: 'hachi', hatC: 0xd8d0c0, wep: 'none', h: 1, pots: 1 },   // 焙烙担ぎ：背中に焙烙の束、導火線が火花
    teppo: { cloth: 0x2e3a2e, cloth2: 0x222c22, armor: 0x3b2c24, trim: 0xb8392a, hat: 'jingasa', hatC: 0x30281e, wep: 'gun', h: 1 },   // 鉄砲足軽：火縄銃、火縄の赤い火
    denrei: { cloth: 0xe8e0d0, cloth2: 0x8a2a22, armor: 0x3b2c24, trim: 0xc8202a, hat: 'hachi', hatC: 0xf0ece0, wep: 'none', h: .98, horo: 1, kyahan: 0xe8e0d0 },   // 伝令：背中に大きな母衣と旗
    kemuri: { cloth: 0x5a5a62, cloth2: 0x3e3e46, armor: 0x4a4a52, trim: 0x9aa0a8, hat: 'hood', hatC: 0x55555e, wep: 'tanto', h: .98, slim: 1, smokePot: 1 },   // 煙使い：腰に煙の壺（割れると煙が晴れる）
    amime: { cloth: 0x3a3228, cloth2: 0x2a241c, armor: 0x4a4038, trim: 0x8a8e96, hat: 'hachi', hatC: 0x8a8e96, wep: 'none', h: 1.04, net: 1 },   // 鎖網使い：頭上で鎖の網を回す
    inu: { cloth: 0x6a5430, cloth2: 0x4a3a22, armor: 0x3b2c24, trim: 0xc8a050, hat: 'jingasa', hatC: 0x3a2e1e, wep: 'none', h: 1, rope: 1 },   // 犬使い：腰に太い縄の束
    hiya: { cloth: 0x5a2a1e, cloth2: 0x3e1e16, armor: 0x3b2c24, trim: 0xe8902a, hat: 'jingasa', hatC: 0x2a1e18, wep: 'bow', h: 1, quiver: 1 },   // 火矢櫓の弓兵：火矢の箙
    jonin: { cloth: 0x15161a, cloth2: 0x101114, armor: 0x15161a, trim: 0xc8202a, hat: 'hood', hatC: 0x15161a, wep: 'tanto2', h: 1.02, slim: 1, scarf: 1 }
  };

  function humanoid(type, o = {}) {
    const L = Object.assign({}, LOOK[type] || LOOK.ashi, o), s = L.h, slim = L.slim ? .85 : 1;
    const mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .05 });
    const root = new T3.Group(), hips = new T3.Group(); hips.position.y = .92 * s; root.add(hips);
    // body: waist, torso, armour, head, hat
    const b = [];
    P(b, CYLT, L.cloth2, 0, -.05, 0, .42 * slim, .3, .3);                       // hakama top
    P(b, CYLT, L.cloth, 0, .3, 0, .46 * slim, .5, .3, 0, 0, Math.PI);            // torso
    if (!L.slim) { P(b, BOX, L.armor, 0, .3, .1, .44, .42, .12); P(b, BOX, L.trim, 0, .44, .165, .14, .1, .02); P(b, BOX, L.armor, 0, .3, -.11, .44, .42, .1); }
    P(b, BOX, L.trim, 0, .06, 0, .48 * slim, .07, .34);                          // belt
    if (L.sode) for (const sg of [-1, 1]) { P(b, BOX, L.armor, sg * .3, .44, 0, .16, .26, .3, 0, 0, sg * .25); P(b, BOX, L.trim, sg * .31, .33, 0, .17, .03, .31, 0, 0, sg * .25); }
    P(b, CYL, SKIN, 0, .62, 0, .14, .12, .14);                                   // neck
    P(b, BALL, SKIN, 0, .8, 0, .29, .32, .29);                                   // head
    P(b, BALL, DARK, -.06, .82, .135, .045, .05, .03); P(b, BALL, DARK, .06, .82, .135, .045, .05, .03);   // eyes
    P(b, BOX, DARK, -.065, .875, .135, .08, .018, .02, 0, 0, .3); P(b, BOX, DARK, .065, .875, .135, .08, .018, .02, 0, 0, -.3); // brows
    if (L.hat === 'jingasa') { P(b, CONE, L.hatC, 0, 1.02, 0, .78, .2, .78); P(b, DISC, L.trim, 0, .955, 0, .8, 1, .8); P(b, BALL, L.trim, 0, 1.08, .3, .07, .07, .03); }
    else if (L.hat === 'kabuto') { P(b, BALLH, L.hatC, 0, .86, 0, .36, .3, .36); P(b, CYL, L.hatC, 0, .8, -.06, .5, .08, .44); P(b, BOX, L.trim, -.1, 1.07, .14, .05, .26, .03, 0, 0, .4); P(b, BOX, L.trim, .1, 1.07, .14, .05, .26, .03, 0, 0, -.4); P(b, BOX, DARK, 0, .73, .14, .2, .1, .04); }
    else if (L.hat === 'eboshi') { P(b, CYLT, L.hatC, 0, 1.05, -.03, .22, .42, .2, -.25); P(b, BOX, L.trim, 0, .9, 0, .3, .04, .3); }
    else if (L.hat === 'hachi') { P(b, CYL, L.hatC, 0, .88, 0, .3, .07, .3); P(b, BALLH, 0x2a221c, 0, .86, -.02, .3, .2, .3); }
    else if (L.hat === 'hood') { P(b, BALL, L.hatC, 0, .82, -.015, .31, .34, .31); P(b, BOX, SKIN, 0, .83, .13, .2, .08, .06); P(b, BALL, DARK, -.055, .835, .158, .04, .04, .02); P(b, BALL, DARK, .055, .835, .158, .04, .04, .02); P(b, BOX, L.hatC, 0, .74, .12, .22, .12, .08); }
    if (L.scarf) { P(b, CYL, L.trim, 0, .64, 0, .2, .08, .2); P(b, BOX, L.trim, .05, .5, -.16, .08, .3, .03, .3); }
    const body = new T3.Mesh(merge(b), mat); body.castShadow = true; hips.add(body);
    let bellM = null, shield = null, fuseM = null, horoM = null, pot = null, net = null;
    if (L.smokePot) { // 腰の煙の壺：灰色の素焼き、口から細い煙
      const f = []; P(f, BALL, 0x6a6a70, 0, 0, 0, .3, .3, .3); P(f, CYL, 0x3a3a40, 0, .15, 0, .14, .08, .14); P(f, CYL, 0xc8b890, 0, .2, 0, .06, .06, .06); P(f, BOX, 0x8a7a60, 0, .22, -.08, .02, .2, .02);
      pot = new T3.Mesh(merge(f), mat); pot.castShadow = true; pot.position.set(.26, -.02, .14); hips.add(pot);
      const sm = new T3.Mesh(new T3.SphereGeometry(.16, 8, 6), new T3.MeshBasicMaterial({ color: 0xb8bcc4, transparent: true, opacity: .45, depthWrite: false })); sm.position.set(0, .34, 0); pot.add(sm); pot.userData.sm = sm; }
    if (L.net) { // 鎖の網：頭上で回す丸い網（鉄の輪と放射の鎖）
      const f = []; P(f, new T3.TorusGeometry(.75, .035, 4, 24), 0x8a8e96, 0, 0, 0, 1, 1, 1, Math.PI / 2);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; P(f, BOX, 0x6a6e76, Math.cos(a) * .37, 0, Math.sin(a) * .37, .74, .02, .02, 0, -a, 0); }
      P(f, new T3.TorusGeometry(.4, .02, 4, 18), 0x6a6e76, 0, 0, 0, 1, 1, 1, Math.PI / 2); P(f, BALL, 0x4a4e56, 0, 0, 0, .12, .12, .12);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; P(f, BALL, 0x3a3e46, Math.cos(a) * .78, 0, Math.sin(a) * .78, .1, .1, .1); }
      net = new T3.Mesh(merge(f), mat); const tilt = new T3.Group(); tilt.position.set(.25, 1.3, .1); tilt.rotation.set(.35, 0, -.3); tilt.add(net); hips.add(tilt); }
    if (L.rope) { const f = []; P(f, new T3.TorusGeometry(.16, .05, 5, 12), 0xc8b088, .26, .02, .05, 1, 1, 1, 0, Math.PI / 2); P(f, new T3.TorusGeometry(.13, .05, 5, 12), 0xb8a078, .28, -.02, .05, 1, 1, 1, 0, Math.PI / 2); const m = new T3.Mesh(merge(f), mat); hips.add(m); }
    if (L.quiver) { const f = []; P(f, CYL, 0x3a2418, 0, .3, -.2, .16, .6, .16, .35); for (let k = 0; k < 4; k++) { P(f, CYL, WOOD, (k - 1.5) * .05, .68, -.33, .02, .3, .02, .35); P(f, BALL, 0xff7a2a, (k - 1.5) * .05, .83, -.38, .06, .06, .06); } const m = new T3.Mesh(merge(f), mat); hips.add(m); }
    if (L.pots) { // 背負った焙烙の束（黒い素焼きの玉）と導火線の火
      const f = []; P(f, BOX, WOOD, -.18, .25, -.22, .05, .8, .05); P(f, BOX, WOOD, .18, .25, -.22, .05, .8, .05); P(f, BOX, WOOD, 0, .62, -.28, .5, .05, .05);
      for (const [x, y] of [[-.16, .15], [.16, .15], [0, .3], [-.16, .45], [.16, .45]]) { P(f, BALL, 0x2a2622, x, y, -.4, .26, .26, .26); P(f, CYL, 0xc8a870, x, y + .14, -.4, .05, .06, .05); }
      const fm = new T3.Mesh(merge(f), mat); fm.castShadow = true; hips.add(fm);
      fuseM = new T3.MeshBasicMaterial({ color: 0xffb030 }); const fz = new T3.Mesh(new T3.SphereGeometry(.07, 6, 5), fuseM); fz.position.set(0, .62, -.42); hips.add(fz); }
    if (L.horo) { // 母衣（ほろ）：背中にふくらんだ大きな布の袋と、小さな旗
      horoM = new T3.MeshStandardMaterial({ color: 0xc8202a, roughness: .8 }); const hb = new T3.Mesh(new T3.SphereGeometry(.5, 12, 9), horoM); hb.scale.set(1.05, .95, .8); hb.position.set(0, .55, -.5); hb.castShadow = true; hips.add(hb);
      const f = []; P(f, CYL, WOOD, 0, .95, -.3, .03, 1.3, .03); P(f, BOX, WHITE, .16, 1.38, -.3, .3, .44, .02); P(f, BALL, 0xc8202a, .16, 1.38, -.285, .12, .12, .02);
      const fm = new T3.Mesh(merge(f), mat); fm.castShadow = true; hips.add(fm); }
    if (L.bell) { // 背負った鐘（金色に光る）と背負い枠
      const f = []; P(f, BOX, WOOD, -.18, .25, -.22, .05, .9, .05); P(f, BOX, WOOD, .18, .25, -.22, .05, .9, .05); P(f, BOX, WOOD, 0, .66, -.3, .5, .05, .05);
      const fm = new T3.Mesh(merge(f), mat); fm.castShadow = true; hips.add(fm);
      bellM = new T3.MeshStandardMaterial({ color: 0xd8a030, metalness: .75, roughness: .3, emissive: 0x6a4200 });
      const bl = new T3.Mesh(new T3.LatheGeometry([[0, .62], [.14, .6], [.2, .5], [.22, .2], [.3, 0], [.28, -.02], [0, -.02]].map(([x, y]) => new T3.Vector2(x, y)), 14), bellM);
      bl.position.set(0, .02, -.36); bl.castShadow = true; hips.add(bl); }
    if (L.shield) { // 盾は左手の前に立てて持つ（正面を覆う）
      const sh = []; P(sh, BOX, 0x7a5a36, 0, 0, 0, .95, 1.55, .1); for (const y of [-.4, .1, .55]) P(sh, BOX, 0x5a3e24, 0, y, .055, .9, .06, .02);
      P(sh, BOX, 0x8a8e96, 0, .79, 0, 1.01, .06, .14); P(sh, BOX, 0x8a8e96, 0, -.79, 0, 1.01, .06, .14); P(sh, BOX, 0x8a8e96, .49, 0, 0, .06, 1.6, .14); P(sh, BOX, 0x8a8e96, -.49, 0, 0, .06, 1.6, .14);
      P(sh, BALL, 0xc8202a, 0, .25, .06, .2, .2, .03);
      shield = new T3.Mesh(merge(sh), mat); shield.castShadow = true; shield.position.set(-.08, .12, .5); hips.add(shield); }
    // legs (hip pivot)
    const legs = []; for (const sg of [-1, 1]) { const piv = new T3.Group(); piv.position.set(sg * .12, 0, 0); hips.add(piv); const l = [];
      P(l, CYLT, L.cloth2, 0, -.25, 0, .2, .5, .22); P(l, CYL, L.kyahan || 0x3a3630, 0, -.66, 0, .13, .34, .13); P(l, CYL, WHITE, 0, -.53, 0, .135, .04, .135); P(l, BOX, DARK, 0, -.87, .04, .13, .08, .24);
      const m = new T3.Mesh(merge(l), mat); m.castShadow = true; piv.add(m); piv.scale.y = s; legs.push(piv); }
    // arms (shoulder pivot); the weapon is part of the right arm
    const arms = []; for (const sg of [-1, 1]) { const piv = new T3.Group(); piv.position.set(sg * .3 * slim, .52, 0); hips.add(piv); const a = [];
      P(a, CYL, L.cloth, 0, -.16, 0, .14, .34, .14); P(a, CYL, L.slim ? L.cloth : SKIN, 0, -.44, 0, .11, .26, .11); P(a, BALL, SKIN, 0, -.6, 0, .12, .12, .12);
      const m = new T3.Mesh(merge(a), mat); m.castShadow = true; piv.add(m); arms.push(piv); }
    // weapons hang from a wrist pivot (local +y = along the weapon), turned each frame to a target angle (0 = up, π/2 = forward)
    const hand = new T3.Group(); hand.position.y = -.6; arms[1].add(hand); const w = [], wl = [];
    if (L.wep === 'yari') { P(w, CYL, WOOD, 0, .45, 0, .05, 2.7, .05); P(w, CONE, METAL, 0, 1.97, 0, .09, .36, .05); P(w, BALL, L.trim, 0, 1.72, 0, .09, .09, .09); }
    else if (L.wep === 'katana' || L.wep === 'tanto' || L.wep === 'tanto2') { const ln = L.wep === 'katana' ? .95 : .45; P(w, CYL, DARK, 0, .03, 0, .045, .28, .045); P(w, BOX, L.trim, 0, .18, 0, .13, .03, .13); P(w, BOX, METAL, 0, .2 + ln / 2, 0, .03, ln, .07); }
    else if (L.wep === 'lantern') { P(w, CYL, WOOD, 0, .35, 0, .035, .8, .035); }
    else if (L.wep === 'gun') { P(w, BOX, 0x4a2e1a, 0, .25, 0, .07, .55, .09); P(w, CYL, 0x26262a, 0, .85, 0, .04, .9, .04); P(w, BOX, 0x8a7a50, 0, .42, .05, .03, .08, .03); }
    else if (L.wep === 'shumoku') { P(w, CYL, WOOD, 0, .3, 0, .035, .6, .035); P(w, CYL, WOOD, 0, .62, 0, .11, .28, .11, 0, 0, Math.PI / 2); }
    if (w.length) { const m = new T3.Mesh(merge(w), mat); m.castShadow = true; hand.add(m); }
    const handL = new T3.Group(); handL.position.y = -.6; arms[0].add(handL);
    if (L.wep === 'bow') { P(wl, BOW, 0x5a2a1a, 0, 0, .05, 1, 1, 1, 0, -Math.PI / 2, -Math.PI / 2); P(wl, CYL, WHITE, 0, 0, -.39, .012, 1.43, .012); }
    if (L.wep === 'tanto2') { P(wl, BOX, METAL, 0, .4, 0, .03, .45, .07); }
    if (wl.length) { const m = new T3.Mesh(merge(wl), mat); m.castShadow = true; handL.add(m); }
    let lamp = null, match = null;
    if (L.wep === 'gun') { match = new T3.Mesh(new T3.SphereGeometry(.05, 6, 5), new T3.MeshBasicMaterial({ color: 0xff3a1a })); match.position.set(0, .4, .09); hand.add(match); }
    if (L.wep === 'lantern') { lamp = new T3.Mesh(new T3.CylinderGeometry(.16, .16, .36, 8), new T3.MeshBasicMaterial({ color: 0xffc070 })); lamp.position.set(0, .62, .12); hand.add(lamp); }
    const WA = { shumoku: { idle: .6, horn: -.6, walk: .6, run: .8, strike: 1.6, wind: -.4 }, yari: { idle: .15, wind: 1.25, strike: 1.57, run: .5, walk: .2 }, katana: { idle: 2.3, wind: -.35, strike: 1.9, guard: .55, run: 2.4, walk: 2.3 }, lantern: { idle: .8, walk: .8, run: .9 }, gun: { idle: 2.6, walk: 2.6, run: 2.7, aim: 1.57, shoot: 1.75, look: 2.6, reload: .6 } };
    WA.tanto = WA.tanto2 = { idle: 2.6, wind: -.2, strike: 1.7, throw: -.4, run: 2.8, walk: 2.6 };
    let ph = Math.random() * 6, t = 0, fallT = -1, base = 0;
    const lerpA = (o, k, a) => { o.x += (k[0] - o.x) * a; o.y += (k[1] - o.y) * a; o.z += (k[2] - o.z) * a; };
    function update(dt, st) {
      t += dt; const md = st.mode, sp = st.spd || 0, a = 1 - Math.exp(-12 * dt);
      if (fallT >= 0) { fallT += dt; const k = Math.min(1, fallT / .5); root.rotation.x = -k * 1.45; hips.position.y = .92 * s - k * .55; return; }
      ph += dt * (2.4 + sp * 1.3);
      const sw = Math.sin(ph), cw = Math.cos(ph), mv = Math.min(1, sp / 2.5), run = Math.min(1, Math.max(0, (sp - 3) / 3));
      let lt = .02 + run * .3, bob = Math.abs(cw) * .05 * mv, aL = [sw * .55 * mv, 0, -.08], aR = [-sw * .55 * mv, 0, .08], gL = [-sw * .7 * mv, 0, 0], gR = [sw * .7 * mv, 0, 0], hy = 0, roll = 0;
      if (md === 'idle') { const br = Math.sin(t * 1.6) * .03; aL = [br, 0, -.1]; aR = [-br + (L.wep === 'yari' ? .25 : 0), 0, .1]; hy = Math.sin(t * .5 + ph) * .3; }
      if (md === 'wind') { lt = -.15; if (L.wep === 'yari') { aR = [.9, 0, .25]; aL = [1.1, 0, -.3]; } else { aR = [-2.5, 0, .2]; aL = [-2.2, 0, -.2]; } }
      if (md === 'strike') { lt = .35; if (L.wep === 'yari') { aR = [1.55, 0, 0]; aL = [1.4, 0, 0]; } else { aR = [1.2, 0, -.2]; aL = [1, 0, .2]; } gL = [.5, 0, 0]; gR = [-.4, 0, 0]; }
      if (md === 'aim' || md === 'shoot') { lt = -.05; aL = [1.55, 0, -.05]; aR = [1.5, 0, md === 'aim' ? .5 : .1]; roll = .25; }
      if (md === 'guard') { aR = [1.1, 0, -.5]; aL = [1, 0, .4]; lt = .1; }
      if (md === 'horn') { aR = [-2.4, 0, .6]; aL = [.3, 0, -.2]; lt = -.25; }
      if (md === 'throw') { aR = [-2.8, 0, .3]; aL = [.6, 0, -.2]; lt = .2; }
      if (md === 'stun') { const w = Math.sin(t * 9) * .15; aL = [.2, 0, -.6]; aR = [.2, 0, .6]; lt = .3 + w; roll = w; }
      if (md === 'blind') { const w = Math.sin(t * 14) * .35, sw2 = Math.sin(t * 2.3) * .18; aL = [-2.2 + w, 0, .55]; aR = [-2.2 - w, 0, -.55]; lt = .32 + Math.sin(t * 3.1) * .08; roll = sw2; hy = sw2 * 1.5; }
      if (md === 'sleep') { lt = .9; aL = [.5, 0, -.1]; aR = [.5, 0, .1]; gL = [-1.4, 0, -.1]; gR = [-1.4, 0, .1]; base = -.45; } else base = 0;
      if (md === 'hang') { aL = [-2.9, 0, -.2]; aR = [-2.9, 0, .2]; gL = [.2 + sw * .1, 0, 0]; gR = [.1 - sw * .1, 0, 0]; lt = 0; }
      if (md === 'reload') { aL = [.9, 0, -.2]; aR = [.7, 0, .2]; lt = .25; hy = 0; }
      if (md === 'look') { aL = [0, 0, -.1]; aR = [.2, 0, .1]; hy = Math.sin(t * 1.3) * .9; }
      lerpA(arms[0].rotation, [-aL[0], aL[1], aL[2] - .08], a); lerpA(arms[1].rotation, [-aR[0], aR[1], aR[2] + .08], a);
      { const wa = WA[L.wep]; if (wa) { const tg = wa[md] != null ? wa[md] : wa[sp > 3 ? 'run' : sp > .3 ? 'walk' : 'idle'] != null ? wa[sp > 3 ? 'run' : sp > .3 ? 'walk' : 'idle'] : wa.idle; hand.rotation.x += (tg - arms[1].rotation.x - hand.rotation.x) * a; } }
      handL.rotation.x = L.wep === 'tanto2' ? 1.9 - arms[0].rotation.x : -arms[0].rotation.x;
      lerpA(legs[0].rotation, gL, a); lerpA(legs[1].rotation, gR, a);
      hips.rotation.x += (lt - hips.rotation.x) * a; hips.rotation.z += (roll - hips.rotation.z) * a; body.rotation.y += (hy * .5 - body.rotation.y) * a;
      hips.position.y = .92 * s + bob + base;
      if (lamp) lamp.material.color.setHSL(.09, 1, .62 + Math.sin(t * 13) * .05);
      if (bellM) { const k = md === 'horn' ? .7 + Math.abs(Math.sin(t * 9)) * .6 : .35 + Math.sin(t * 2) * .1; bellM.emissive.setRGB(.42 * k, .26 * k, 0); }
      if (fuseM) { const k = .7 + Math.random() * .3; fuseM.color.setRGB(1, .55 * k, .15 * k); }
      if (match) { const k = .6 + Math.sin(t * 17) * .2 + Math.random() * .2; match.material.color.setRGB(1, .25 * k, .1 * k); }
      if (horoM) { hips.children.forEach(o => { if (o.material === horoM) o.scale.set(1.05 + Math.sin(t * 7) * .06 * mv, .95, .8); }); }
      if (net) { net.visible = !st.noNet; net.rotation.y += dt * (md === 'wind' ? 16 : st.alert ? 9 : 3); }
      if (pot) { pot.visible = !st.noPot; pot.userData.sm.scale.setScalar(1 + Math.sin(t * 3) * .2); }
      if (shield) { const g = md === 'wind' || md === 'strike' ? .25 : 0; shield.rotation.y += (g - shield.rotation.y) * a; }
    }
    return { root, update, pot, net, mats: bellM ? [mat, bellM] : [mat], fall() { fallT = 0; }, dispose() { root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } }); mat.dispose(); }, h: 1.75 * s };
  }

  // ---- 猟犬：四つ足（胴・頭・耳・尾・脚4本）。mode は人型と同じ名前（walk/run/wind/strike/sleep/stun/blind/look）
  function dog() {
    const mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), root = new T3.Group(), body = new T3.Group(); body.position.y = .62; root.add(body);
    const C = 0x8a5a32, C2 = 0xd8b890, b = [];
    P(b, BALL, C, 0, 0, 0, .44, .42, .95); P(b, BALL, C2, 0, -.1, .05, .34, .26, .7); P(b, BALL, C, 0, .05, .32, .42, .44, .4);   // 胴・腹・胸
    P(b, CYL, 0xb8302a, 0, .16, .5, .3, .07, .3, .5);   // 首輪
    const bm = new T3.Mesh(merge(b), mat); bm.castShadow = true; body.add(bm);
    const head = new T3.Group(); head.position.set(0, .28, .58); body.add(head); const h = [];
    P(h, BALL, C, 0, 0, 0, .3, .3, .32); P(h, BOX, C2, 0, -.06, .2, .16, .13, .24); P(h, BALL, DARK, 0, -.02, .33, .07, .06, .05);
    P(h, BALL, DARK, -.08, .06, .14, .05, .05, .03); P(h, BALL, DARK, .08, .06, .14, .05, .05, .03);
    P(h, CONE, 0x6a4024, -.1, .2, -.02, .1, .2, .06, 0, 0, .25); P(h, CONE, 0x6a4024, .1, .2, -.02, .1, .2, .06, 0, 0, -.25);
    const hm = new T3.Mesh(merge(h), mat); hm.castShadow = true; head.add(hm);
    const tail = new T3.Group(); tail.position.set(0, .12, -.45); body.add(tail); { const t = []; P(t, CONE, C, 0, .18, 0, .1, .38, .1); const m = new T3.Mesh(merge(t), mat); tail.add(m); tail.rotation.x = -.6; }
    const legs = []; for (const [x, z] of [[-.13, .3], [.13, .3], [-.13, -.3], [.13, -.3]]) { const piv = new T3.Group(); piv.position.set(x, -.05, z); body.add(piv); const l = []; P(l, CYL, C, 0, -.25, 0, .1, .5, .1); P(l, BALL, C2, 0, -.52, .02, .11, .07, .14); const m = new T3.Mesh(merge(l), mat); m.castShadow = true; piv.add(m); legs.push(piv); }
    let t = 0, ph = 0, fallT = -1;
    function update(dt, st) {
      t += dt; const md = st.mode, sp = st.spd || 0, a = 1 - Math.exp(-12 * dt);
      if (fallT >= 0) { fallT += dt; const k = Math.min(1, fallT / .5); root.rotation.z = k * 1.5; body.position.y = .62 - k * .3; return; }
      ph += dt * (3 + sp * 1.6); const sw = Math.sin(ph), mv = Math.min(1, sp / 2), gal = sp > 5;
      let by = .62, bp = 0, hp = 0, hy = 0, wag = Math.sin(t * (md === 'look' || md === 'wind' ? 22 : 9)) * (md === 'sleep' ? 0 : .5);
      const lg = [sw, -sw, -sw, sw].map(v => v * .7 * mv); if (gal) { lg[0] = lg[1] = sw * .9; lg[2] = lg[3] = -sw * .9; bp = Math.cos(ph) * .12; }
      if (md === 'idle') hp = Math.sin(t * .8) * .15;
      if (md === 'look') { hp = .35 + Math.sin(t * 7) * .1; hy = Math.sin(t * 2) * .6; }   // 嗅ぐ：鼻を下げて左右
      if (md === 'wind') { bp = .25; by = .5; hp = -.2; }
      if (md === 'strike') { bp = -.25; hp = -.3; lg[0] = lg[1] = -1; lg[2] = lg[3] = .8; }
      if (md === 'horn') { hp = -.5; bp = -.1; }   // 吠える
      if (md === 'sleep') { by = .3; for (let i = 0; i < 4; i++) lg[i] = i < 2 ? -1.4 : 1.4; hp = .4; }
      if (md === 'stun' || md === 'blind') { hy = Math.sin(t * 14) * .5; by = .55; }
      body.position.y += (by + Math.abs(Math.cos(ph)) * .04 * mv - body.position.y) * a; body.rotation.x += (bp - body.rotation.x) * a;
      head.rotation.x += (hp - head.rotation.x) * a; head.rotation.y += (hy - head.rotation.y) * a; tail.rotation.z = wag;
      legs.forEach((l, i) => { l.rotation.x += (lg[i] - l.rotation.x) * a; });
    }
    return { root, update, mats: [mat], fall() { fallT = 0; }, dispose() { root.traverse(o => o.isMesh && o.geometry.dispose()); mat.dispose(); }, h: 1 };
  }

  // ---- sky foes
  function kite(type) { // 凧忍: an enemy ninja hanging under a big kite
    const g = new T3.Group(), mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T3.DoubleSide }), k = [];
    const sail = new T3.BufferGeometry(); sail.setAttribute('position', new T3.Float32BufferAttribute([0, 0, 1.6, 1.3, 0, 0, 0, 0, -1.8, 0, 0, 1.6, 0, 0, -1.8, -1.3, 0, 0], 3)); sail.computeVertexNormals();
    P(k, sail, 0x2a2440, 0, 0, 0, 1.4, 1, 1.4); P(k, DISC, 0xc8202a, 0, .03, .1, 1.3, 1, 1.3); P(k, BOX, WOOD, 0, .05, -.1, .08, .08, 4.8); P(k, BOX, WOOD, 0, .05, .1, 3.6, .08, .08);
    const km = new T3.Mesh(merge(k), mat); km.position.y = 2.4; km.rotation.x = -.35; g.add(km);
    const man = humanoid('shino'); man.root.position.y = -.2; g.add(man.root);
    let t = 0; return { root: g, mats: [mat, ...man.mats], update(dt, st) { t += dt; km.rotation.z = Math.sin(t * 2.2) * .12; man.update(dt, { mode: st.mode === 'throw' ? 'throw' : 'hang', spd: 1 }); }, fall() { man.fall(); }, dispose() { man.dispose(); km.geometry.dispose(); mat.dispose(); }, h: 3 };
  }
  function bird() { // 式神: a folded paper bird
    const g = new T3.Group(), mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T3.DoubleSide, emissive: new T3.Color(0x221a10) });
    const b = []; const tri = (pts) => { const q = new T3.BufferGeometry(); q.setAttribute('position', new T3.Float32BufferAttribute(pts, 3)); q.computeVertexNormals(); return q; };
    P(b, tri([0, 0, .7, .14, .05, -.4, -.14, .05, -.4, 0, 0, .7, 0, -.18, -.3, .14, .05, -.4, 0, 0, .7, -.14, .05, -.4, 0, -.18, -.3]), WHITE);
    P(b, BOX, 0xc8202a, 0, .07, .1, .06, .02, .06);
    const body = new T3.Mesh(merge(b), mat); g.add(body); const wings = [];
    for (const sg of [-1, 1]) { const w = []; P(w, tri([0, 0, .35, sg * 1.1, 0, -.1, 0, 0, -.35]), WHITE); P(w, tri([sg * .5, .005, .1, sg * .8, .005, -.02, sg * .5, .005, -.12]), 0xc8202a); const m = new T3.Mesh(merge(w), mat); g.add(m); wings.push(m); }
    let t = Math.random() * 9; return { root: g, mats: [mat], update(dt, st) { t += dt * (st.mode === 'dive' ? 22 : 12); const f = Math.sin(t) * .7; wings[0].rotation.z = -f; wings[1].rotation.z = f; }, fall() { }, dispose() { g.traverse(o => o.isMesh && o.geometry.dispose()); mat.dispose(); }, h: .5 };
  }
  function wisp() { // 鬼火: a ghost light
    const g = new T3.Group(), mat = new T3.MeshBasicMaterial({ color: 0x7fd8ff }), core = new T3.Mesh(new T3.SphereGeometry(.35, 10, 8), mat);
    const tail = new T3.Mesh(new T3.ConeGeometry(.33, 1.1, 8), new T3.MeshBasicMaterial({ color: 0x3a9aff, transparent: true, opacity: .55, depthWrite: false })); tail.position.y = .5; g.add(core, tail);
    let t = Math.random() * 9; return { root: g, mats: [], update(dt) { t += dt; tail.scale.set(1 + Math.sin(t * 9) * .15, 1 + Math.sin(t * 7) * .25, 1); core.scale.setScalar(1 + Math.sin(t * 11) * .08); }, fall() { }, dispose() { core.geometry.dispose(); tail.geometry.dispose(); }, h: .7, glow: true };
  }

  // ---- castle lords (bosses): a big humanoid with a look and a weapon per land
  const BOSS = {
    oni: { cloth: 0x3a1a1a, cloth2: 0x2a1414, armor: 0x5a1010, trim: 0xd8a040, skin: 0xb8402a, horns: 1, wep: 'kanabo', scale: 2.3 },
    ken: { cloth: 0x2a3a2a, cloth2: 0x1a2a1a, armor: 0x2a4a3a, trim: 0xe0e0d0, skin: SKIN, hair: 1, wep: 'nodachi', scale: 1.8 },
    sui: { cloth: 0x1a3050, cloth2: 0x142440, armor: 0x2a4a7a, trim: 0xe0c060, skin: SKIN, wep: 'naginata', scale: 2.1, kabuto: 1 },
    tengu: { cloth: 0xe8e0d0, cloth2: 0x3a3a46, armor: 0x7a2a2a, trim: 0xe0c060, skin: 0xd04030, nose: 1, wings: 1, wep: 'fan', scale: 2 },
    yuki: { cloth: 0xf0f4fa, cloth2: 0xd8e4f0, armor: 0xb8d0e8, trim: 0x7ab8e8, skin: 0xf4f0f0, hairW: 1, wep: 'ice', scale: 1.9, float: 1 },
    akakuma: { cloth: 0x4a1612, cloth2: 0x2a100c, armor: 0xb0201a, trim: 0xe8b030, skin: 0xc88a6a, wep: 'oodachi', scale: 1.75, kabuto: 1, beard: 1 },   // 侍大将・赤熊：赤い鎧と大太刀
    suzuran: { cloth: 0x4a2a5a, cloth2: 0x2a1a36, armor: 0x2a1a36, trim: 0xe8c060, skin: 0xf0d0b8, wep: 'tanto', scale: 1.22, hood: 1, suzu: 1, slim: 1 },   // 女忍頭・鈴蘭：紫の装束、腰に金の鈴、逆手の短刀
    genba: { cloth: 0x3a1010, cloth2: 0x200a0a, armor: 0x1a1a1a, trim: 0xe8402a, skin: 0xd8a888, wep: 'yari', scale: 1.9, kabuto: 1, beard: 1, cape: 1 },   // 城主・鬼灯玄蕃：黒と朱の鎧、火の槍
    maou: { cloth: 0x1a1420, cloth2: 0x100c14, armor: 0x202020, trim: 0xe8b020, skin: SKIN, horns: 1, cape: 1, wep: 'katana2', scale: 2.2, kabuto: 1 }
  };
  function boss(key) {
    const B = BOSS[key] || BOSS.oni, mat = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15 });
    const root = new T3.Group(), sc = new T3.Group(); sc.scale.setScalar(B.scale); root.add(sc); const hips = new T3.Group(); hips.position.y = .92; sc.add(hips);
    const b = [];
    P(b, CYLT, B.cloth2, 0, -.05, 0, .5, .32, .36); P(b, CYLT, B.cloth, 0, .3, 0, .56, .52, .36, 0, 0, Math.PI);
    P(b, BOX, B.armor, 0, .3, .12, .52, .44, .14); P(b, BOX, B.armor, 0, .3, -.12, .52, .44, .12); for (let k = 0; k < 3; k++) P(b, BOX, B.trim, 0, .16 + k * .12, .2, .5, .02, .02);
    for (const sg of [-1, 1]) { P(b, BOX, B.armor, sg * .36, .44, 0, .2, .3, .36, 0, 0, sg * .3); P(b, BOX, B.trim, sg * .37, .31, 0, .21, .03, .37, 0, 0, sg * .3); }
    P(b, CYL, B.skin, 0, .62, 0, .15, .12, .15); P(b, BALL, B.skin, 0, .8, 0, .32, .34, .32);
    P(b, BOX, 0xfff0c0, -.07, .83, .15, .07, .03, .02); P(b, BOX, 0xfff0c0, .07, .83, .15, .07, .03, .02); P(b, BOX, DARK, -.07, .885, .15, .1, .025, .02, 0, 0, .35); P(b, BOX, DARK, .07, .885, .15, .1, .025, .02, 0, 0, -.35);
    P(b, BOX, DARK, 0, .72, .155, .12, .025, .02);
    if (B.horns) for (const sg of [-1, 1]) P(b, CONE, 0xf0e8d0, sg * .15, 1.04, 0, .09, .3, .09, 0, 0, -sg * .35);
    if (B.kabuto) { P(b, BALLH, 0x1a1418, 0, .87, 0, .4, .32, .4); P(b, BOX, B.trim, 0, 1.12, .17, .5, .06, .02); P(b, BOX, B.trim, -.2, 1.2, .17, .05, .22, .02, 0, 0, .5); P(b, BOX, B.trim, .2, 1.2, .17, .05, .22, .02, 0, 0, -.5); }
    if (B.hair) { P(b, BALLH, 0x15151a, 0, .86, -.02, .36, .3, .36); P(b, BOX, 0x15151a, 0, .82, -.2, .12, .4, .08); }
    if (B.hairW) { P(b, BALLH, WHITE, 0, .86, -.02, .38, .34, .38); P(b, BOX, WHITE, 0, .45, -.2, .5, .9, .1); }
    if (B.nose) { P(b, CONE, B.skin, 0, .8, .25, .1, .3, .1, Math.PI / 2); P(b, CYL, 0x1a1418, 0, 1.0, 0, .18, .12, .18); }
    if (B.beard) { P(b, BALL, 0x2a1a14, 0, .68, .1, .26, .2, .16); P(b, BOX, 0x2a1a14, 0, .78, .02, .4, .14, .3); }
    if (B.cape) P(b, BOX, 0x7a1020, 0, .15, -.25, .7, 1.1, .04, .15);
    if (B.hood) { P(b, BALL, B.cloth2, 0, .82, -.02, .35, .37, .35); P(b, BOX, B.skin, 0, .84, .15, .24, .09, .06); P(b, BALL, DARK, -.06, .845, .18, .045, .04, .02); P(b, BALL, DARK, .06, .845, .18, .045, .04, .02); P(b, BOX, B.cloth2, 0, .74, .13, .26, .13, .08); P(b, BOX, B.trim, .12, .62, -.2, .06, .5, .03, .25); }
    const body = new T3.Mesh(merge(b), mat); body.castShadow = true; hips.add(body);
    let suzuM = null; if (B.suzu) { suzuM = new T3.MeshStandardMaterial({ color: 0xe8b830, metalness: .8, roughness: .25, emissive: 0x6a4a00 }); const sz = new T3.Mesh(new T3.SphereGeometry(.13, 12, 9), suzuM); sz.position.set(-.3, .02, .16); hips.add(sz); const cd = new T3.Mesh(new T3.BoxGeometry(.02, .12, .02), new T3.MeshBasicMaterial({ color: 0xc8202a })); cd.position.set(-.3, .14, .16); hips.add(cd); }
    let wing = null; if (B.wings) { const w = []; for (const sg of [-1, 1]) { P(w, BOX, 0x2a2a30, sg * .6, .5, -.25, 1, .7, .03, 0, sg * .3, sg * .2); P(w, BOX, 0x1a1a20, sg * 1.0, .35, -.3, .7, .5, .03, 0, sg * .4, sg * .5); } wing = new T3.Mesh(merge(w), mat); hips.add(wing); }
    const legs = [], arms = [];
    for (const sg of [-1, 1]) { const piv = new T3.Group(); piv.position.set(sg * .15, 0, 0); hips.add(piv); const l = []; P(l, CYLT, B.cloth2, 0, -.27, 0, .27, .54, .3); P(l, CYL, B.armor, 0, -.67, 0, .17, .34, .17); P(l, BOX, DARK, 0, -.88, .05, .17, .08, .3); const m = new T3.Mesh(merge(l), mat); m.castShadow = true; piv.add(m); legs.push(piv); if (B.float) piv.visible = false; }
    if (B.float) { const k = []; P(k, CONE, B.cloth, 0, -.45, 0, .8, 1, .6, Math.PI); const m = new T3.Mesh(merge(k), mat); hips.add(m); }
    for (const sg of [-1, 1]) { const piv = new T3.Group(); piv.position.set(sg * .38, .52, 0); hips.add(piv); const a = [];
      P(a, CYL, B.cloth, 0, -.17, 0, .18, .36, .18); P(a, CYL, B.armor, 0, -.46, 0, .15, .28, .15); P(a, BALL, B.skin, 0, -.63, 0, .15, .15, .15);
      if (sg > 0) {
        if (B.wep === 'kanabo') { P(a, CYL, 0x2a2220, 0, -.66, .7, .16, 1.6, .16, Math.PI / 2); for (let k = 0; k < 6; k++) P(a, BOX, METAL, 0, -.66 + (k % 2 ? .12 : -.12), .4 + k * .2, .05, .05, .05); }
        else if (B.wep === 'nodachi' || B.wep === 'katana2') { P(a, CYL, DARK, 0, -.66, .15, .05, .35, .05, Math.PI / 2); P(a, BOX, METAL, 0, -.66, .95, .03, 1.5, .09, Math.PI / 2); }
        else if (B.wep === 'oodachi') { P(a, CYL, DARK, 0, -.66, .2, .06, .45, .06, Math.PI / 2); P(a, BOX, B.trim, 0, -.66, .44, .16, .03, .16, Math.PI / 2); P(a, BOX, METAL, 0, -.66, 1.45, .035, 2.05, .12, Math.PI / 2); }
        else if (B.wep === 'naginata') { P(a, CYL, WOOD, 0, -.66, .4, .05, 2.4, .05, Math.PI / 2); P(a, BOX, METAL, 0, -.66, 1.75, .03, .6, .12, Math.PI / 2); }
        else if (B.wep === 'fan') { P(a, CYL, 0x3a6a3a, 0, -.66, .45, .5, .04, .7, 0, 0, Math.PI / 2); }
        else if (B.wep === 'tanto') { P(a, CYL, DARK, 0, -.66, .1, .04, .22, .04, Math.PI / 2); P(a, BOX, METAL, 0, -.86, .05, .025, .45, .06, .3); }
        else if (B.wep === 'yari') { P(a, CYL, 0x2a1a14, 0, -.66, .5, .05, 3, .05, Math.PI / 2); P(a, CONE, 0xff6a2a, 0, -.66, 2.15, .1, .5, .06, Math.PI / 2); P(a, BOX, B.trim, 0, -.66, 1.85, .14, .06, .14, Math.PI / 2); }
        else if (B.wep === 'ice') { P(a, CONE, 0xbfe6ff, 0, -.66, .6, .18, .9, .18, Math.PI / 2); }
      }
      const m = new T3.Mesh(merge(a), mat); m.castShadow = true; piv.add(m); arms.push(piv); }
    let ph = 0, t = 0, fallT = -1;
    function update(dt, st) {
      t += dt; const md = st.mode, sp = st.spd || 0, a = 1 - Math.exp(-10 * dt);
      if (fallT >= 0) { fallT += dt; const k = Math.min(1, fallT / 1.2); root.rotation.x = -k * 1.4; return; }
      ph += dt * (2 + sp * .9); const sw = Math.sin(ph), mv = Math.min(1, sp / 3);
      let aR = [-sw * .5 * mv + .3, 0, .15], aL = [sw * .5 * mv, 0, -.15], gL = [-sw * .6 * mv, 0, 0], gR = [sw * .6 * mv, 0, 0], lt = .05, y = .92;
      if (md === 'wind') { aR = [-2.7, 0, .2]; aL = [-2.4, 0, -.2]; lt = -.2; }
      if (md === 'slam' || md === 'strike') { aR = [1.1, 0, 0]; aL = [.9, 0, 0]; lt = .45; gL = [.6, 0, 0]; gR = [-.5, 0, 0]; }
      if (md === 'spin') { aR = [1.5, 0, 1.3]; aL = [1.5, 0, -1.3]; }
      if (md === 'cast') { aR = [-2.9, 0, .4]; aL = [-2.9, 0, -.4]; lt = -.15; }
      if (md === 'stun') { lt = .4 + Math.sin(t * 8) * .1; aR = [.3, 0, .7]; aL = [.3, 0, -.7]; }
      if (md === 'blind') { const w = Math.sin(t * 12) * .3; aR = [-2.3 - w, 0, -.5]; aL = [-2.3 + w, 0, .5]; lt = .35 + Math.sin(t * 2.6) * .1; }
      if (md === 'fly') { gL = [.4, 0, 0]; gR = [.2, 0, 0]; lt = .3; }
      if (B.float) y = .92 + Math.sin(t * 2) * .15;
      for (const [o, k] of [[arms[0].rotation, [-aL[0], aL[1], aL[2]]], [arms[1].rotation, [-aR[0], aR[1], aR[2]]], [legs[0].rotation, gL], [legs[1].rotation, gR]]) { o.x += (k[0] - o.x) * a; o.y += (k[1] - o.y) * a; o.z += (k[2] - o.z) * a; }
      hips.rotation.x += (lt - hips.rotation.x) * a; hips.position.y = y + Math.abs(Math.cos(ph)) * .04 * mv; if (wing) wing.rotation.y = Math.sin(t * (md === 'fly' ? 9 : 2)) * (md === 'fly' ? .5 : .1);
    }
    return { root, update, mats: [mat], suzuM, fall() { fallT = 0; }, dispose() { root.traverse(o => o.isMesh && o.geometry.dispose()); mat.dispose(); }, h: 1.8 * B.scale, scale: B.scale };
  }

  function build0(type, o) {
    if (type === 'tako') return kite();
    if (type === 'shiki') return bird();
    if (type === 'onibi') return wisp();
    if (type === 'boss') return boss(o);
    if (type === 'dog') return dog();
    return humanoid(type, o);
  }
  // 見た目の仕上げ（gfx.js）：アニメ調の陰影と輪郭線
  function build(type, o) {
    const r = build0(type, o), G = window.Gfx;
    if (G) { r.root.traverse(m => { if (m.isMesh) G.toonize(m.material); }); if (type !== 'onibi') G.outline(r.root, { minL: .08 }); }
    return r;
  }
  window.Foes = { build, LOOK, BOSS };
})();

// 閃迅 characters: jointed procedural rigs and procedural animation.
// Each character is built from simple shapes on a joint hierarchy (no model files),
// so it runs offline on the phone. NinjaRig.build(key) returns a rig with update(dt, state) and play(action).
(function () {
  const T = THREE, V = T.Vector3, PI = Math.PI, TAU = PI * 2;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // ---------- characters ----------
  const DEFS = {
    iga: {
      name: '伊賀流', tag: '紅襟。黒紺の頭巾と口布に赤い襟巻き、忍刀を背負う王道の忍び',
      scale: 1, build: 1.05, cloth: 0x1f2a44, cloth2: 0x2d3c5e, accent: 0xe0412f, skin: 0xefc7a8,
      wrap: 0x8a94a6, metal: 0xcfd8e3, glove: 0x15181f, head: 'hood', blade: 'ninjato', chain: 'scarf', male: true,
      looks: [{ look: '紅襟', tag: '紅襟。黒紺の頭巾と口布に赤い襟巻き、忍刀を背負う王道の忍び' },
        { look: '白夜', gacha: true, tag: '白夜（福引き）。白銀の装束に蒼い襟巻き', cloth: 0xd8dde6, cloth2: 0xaab3c2, accent: 0x2f6fd0, wrap: 0x56607a, glove: 0x2a2f3a },
        { look: '紅蓮', gacha: true, tag: '紅蓮（福引き）。焦げ茶の装束に金の襟巻き', cloth: 0x2a1416, cloth2: 0x4a201e, accent: 0xffb02e, wrap: 0x6b3a2a }]
    },
    koga: {
      name: '甲賀流', tag: 'からくり。深い色の頭巾に金の額当てと山吹の鉢巻、革の帯に道具袋。鎖鎌を使う職人',
      scale: 1.04, build: 1.16, cloth: 0x4f5a2e, cloth2: 0x68763d, accent: 0xf0a830, skin: 0xe6b994,
      wrap: 0x9aa58a, metal: 0xb9c0c7, glove: 0x2a2530, head: 'band', blade: 'kama', chain: 'band', male: true,
      looks: [{ look: 'からくり', tag: 'からくり。深い色の頭巾に金の額当てと山吹の鉢巻、革の帯に道具袋。鎖鎌を使う職人' },
        { look: '鋼', gacha: true, tag: '鋼（福引き）。鉄色の作業着に橙の鉢巻', cloth: 0x4a5058, cloth2: 0x626a74, accent: 0xff7a1a, wrap: 0x8a9098 }]
    },
    kuno: {
      name: 'くノ一', tag: '紅。紅の頭巾に薄紅の鉢巻、横で結んだ黒髪、黒い帯。二刀の小太刀',
      scale: 0.95, build: 0.86, cloth: 0x2e2848, cloth2: 0x2b2440, accent: 0xa82a38, skin: 0xf0c8ac,
      wrap: 0x1b1c26, metal: 0xe3e7ec, glove: 0xf6d5c0, head: 'hair', blade: 'kodachi', chain: 'tail', dual: true, hair: 0x3a2219,
      trim: 0xc9a46a, orn: 'none', kwrap: 0x2c201f, pat: 0x6e78b0, pat2: 0xb89458,
      // outfits (呉服屋 で着替え)
      looks: [
        { look: '紅', tag: '紅。紅の頭巾に薄紅の鉢巻、横で結んだ黒髪、黒い帯。二刀の小太刀' },
        { look: '紅椿', tag: '紅椿。黒の上衣に深紅の袴、金の縁取りと椿の髪飾り', cloth: 0x1f1d26, cloth2: 0x8c1d2e, accent: 0xb3202f, trim: 0xd9a63a, wrap: 0x15151b, hair: 0x1a1216, orn: 'camellia' },
        { look: '若竹', tag: '若竹。青竹色の上衣に生成りの袴、橙の帯と組紐', cloth: 0x3f7a6a, cloth2: 0xe9dfc6, accent: 0xe8823a, trim: 0xf4e2b0, wrap: 0x2d3a36, hair: 0x3a2618, orn: 'cord' },
        { look: '白雪', gacha: true, tag: '白雪（福引き）。白の上衣に空色の袴、藍の帯', cloth: 0xf0f2f6, cloth2: 0x8fb8e0, accent: 0x2f5fa8, trim: 0xc8d2e2, wrap: 0x2a3346, hair: 0x2a2a3a, orn: 'bead' }
      ]
    },
    taka: {
      name: '鷹匠', tag: '笠と蓑。山に暮らす忍びで、革の籠手に相棒の鷹を乗せる',
      scale: 1.01, build: 1.05, cloth: 0x36513a, cloth2: 0x4c6f50, accent: 0xc8862e, skin: 0xe6bf9c,
      wrap: 0x9aaa94, metal: 0xc9ced3, glove: 0x2a2530, head: 'kasa', blade: 'nata', chain: 'none', perch: true, male: true,
      looks: [{ look: '笠と蓑', tag: '笠と蓑。山に暮らす忍びで、革の籠手に相棒の鷹を乗せる' },
        { look: '秋霜', gacha: true, tag: '秋霜（福引き）。紅葉色の装束に金の帯', cloth: 0x6a3f22, cloth2: 0x8a5a30, accent: 0xe0c060, wrap: 0xb8a078 }]
    }
  };

  // ---------- geometry helpers ----------
  const std = (c, r = .75, m = 0) => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r, metalness: m });
  function limbGeo(r1, r2, len, seg = 12) { // rounded tapered limb hanging from y=0 to y=-len
    const p = [], n = 6;
    for (let i = 0; i <= n; i++) { const a = -PI / 2 + i / n * PI / 2; p.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * r2), -len + Math.sin(a) * r2)); }
    for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; p.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * r1), Math.sin(a) * r1)); }
    return new T.LatheGeometry(p, seg);
  }
  const prof = (pts, seg = 18) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(1e-4, r), y)), seg);
  function G(p, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }
  function M(geo, mat, p, x = 0, y = 0, z = 0, o = {}) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z);
    if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]); if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
    m.castShadow = o.shadow !== false; p.add(m); return m;
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  function faceGeo() { // 大人びた面長：頬から顎へ細く、顎は少し長く前へ。小さな鼻筋の盛り上がり
    const R = .108, g = new T.SphereGeometry(R, 40, 32), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = Math.max(0, -y / R), f = Math.max(0, z / R);
      x *= (1 - .42 * Math.pow(t, 1.5)) * (y > 0 ? 1 - .03 * y / R : 1); z *= 1 - .16 * t * t; z += .016 * t * t * f; y -= .02 * t * t * (.4 + .6 * f);
      const nb = Math.exp(-(x * x) / (2 * .006 * .006)) * Math.exp(-Math.pow((y + .02) / .016, 2)) * f;   // 鼻
      z += .007 * nb * (1 - Math.max(0, (y + .006) / .02));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  }
  // 髪の房：頭のまわりを通る点の列に沿った、先の尖ったレンズ形の断面の束
  function lockGeo(pts, w0, th, o = {}) {
    const c = new T.CatmullRomCurve3(pts.map(q => new V(q[0], q[1], q[2]))), N = o.n || 14, S = 6, ctr = new V(0, o.cy == null ? .1 : o.cy, 0);
    const pos = [], idx = [], P = new V(), Tg = new V(), Nn = new V(), B = new V();
    for (let i = 0; i <= N; i++) {
      const t = i / N; c.getPointAt(t, P); c.getTangentAt(t, Tg);
      Nn.copy(P).sub(ctr); Nn.addScaledVector(Tg, -Nn.dot(Tg)).normalize(); B.crossVectors(Tg, Nn).normalize();
      const w = w0 * Math.min(1, (1 - t) * (o.tip || 1.5)) * (.8 + .2 * Math.min(1, t * 4)), h = th * Math.max(.25, w / w0);
      for (let j = 0; j < S; j++) { const a = j / S * TAU; pos.push(P.x + B.x * Math.cos(a) * w / 2 + Nn.x * Math.sin(a) * h / 2, P.y + B.y * Math.cos(a) * w / 2 + Nn.y * Math.sin(a) * h / 2, P.z + B.z * Math.cos(a) * w / 2 + Nn.z * Math.sin(a) * h / 2); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c2 = a + S, d = b + S; idx.push(a, c2, b, b, c2, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 顔の上に貼る平らな形（目・眉・口）。法線の向きに合わせて置く
  function shapeGeo(pts) { const sh = new T.Shape(pts.map(q => new T.Vector2(q[0], q[1]))); return new T.ShapeGeometry(sh); }
  const sph = (r, ws = 16, hs = 12, ps = 0, pl = TAU, ts = 0, tl = PI) => new T.SphereGeometry(r, ws, hs, ps, pl, ts, tl);
  const cyl = (rt, rb, h, s = 12, open = false) => new T.CylinderGeometry(rt, rb, h, s, 1, open);

  // ---------- secondary motion chain (scarf, hair, headband tails) ----------
  class Chain {
    constructor(anchor, off, n, len, wid, mat, rest, o = {}) {
      Object.assign(this, { a: anchor, off, n, len, rest: rest.clone().normalize(), stiff: o.stiff || .05, damp: o.damp || .9, grav: o.grav == null ? 1 : o.grav });
      this.p = []; this.q = []; this.meshes = []; this.group = new T.Group(); this.ok = false;
      for (let i = 0; i <= n; i++) { this.p.push(new V()); this.q.push(new V()); }
      for (let i = 0; i < n; i++) {
        const w = wid * (1 - (i / n) * (o.taper || 0)), m = new T.Mesh(o.round ? new T.SphereGeometry(.5, 10, 8).scale(w, (o.thick || .014) * (1 - (i / n) * (o.taper || 0) * .5), len * 2.1) : box(w, o.thick || .014, len * 1.08), mat);
        m.castShadow = true; this.group.add(m); this.meshes.push(m);
      }
    }
    anchorPos() { return this.a.localToWorld(this.off.clone()); }
    restDir() { const q = new T.Quaternion(); this.a.getWorldQuaternion(q); return this.rest.clone().applyQuaternion(q); }
    reset() { const a = this.anchorPos(), d = this.restDir(); for (let i = 0; i <= this.n; i++) { this.p[i].copy(a).addScaledVector(d, i * this.len); this.q[i].copy(this.p[i]); } this.ok = true; }
    update(dt) {
      const a = this.anchorPos(); if (!this.ok || a.distanceTo(this.p[0]) > 2.5) this.reset();
      const d = this.restDir(), g = -9.8 * dt * dt * .7 * this.grav;
      this.p[0].copy(a); this.q[0].copy(a);
      for (let i = 1; i <= this.n; i++) {
        const p = this.p[i], q = this.q[i], vx = (p.x - q.x) * this.damp, vy = (p.y - q.y) * this.damp, vz = (p.z - q.z) * this.damp;
        q.copy(p); p.x += vx; p.y += vy + g; p.z += vz;
        const k = this.stiff * (1 - i / (this.n + 2)); // root follows its rest shape more than the tip
        p.x += (a.x + d.x * i * this.len - p.x) * k; p.y += (a.y + d.y * i * this.len - p.y) * k; p.z += (a.z + d.z * i * this.len - p.z) * k;
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i <= this.n; i++) {
        const A = this.p[i - 1], B = this.p[i], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l = Math.hypot(dx, dy, dz) || 1e-6, f = this.len / l;
        B.set(A.x + dx * f, A.y + dy * f, A.z + dz * f);
      }
      for (let i = 0; i < this.n; i++) { const m = this.meshes[i], A = this.p[i], B = this.p[i + 1]; m.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); m.lookAt(B); }
    }
  }

  // ---------- weapons ----------
  let curPal = null;
  function blade(kind, mm, mdk, acc, sheathed) {
    if (curPal && (kind === 'ninjato' || kind === 'kodachi')) return ArtNinja.blade(kind, curPal, sheathed);
    const g = new T.Group();
    if (kind === 'ninjato' || kind === 'kodachi') {
      const L = kind === 'ninjato' ? .6 : .42;
      M(box(.034, .2, .03), mdk, g, 0, -.1, 0);                                   // grip (hangs below the hand)
      for (let i = 0; i < 4; i++) M(box(.038, .012, .034), std(acc, .6), g, 0, -.03 - i * .045, 0, { r: [0, 0, .5] });
      M(box(.085, .012, .085), mdk, g, 0, .01, 0);                                 // square guard
      if (sheathed) M(box(.044, L, .03), mdk, g, 0, .02 + L / 2, 0);
      else { M(box(.032, L, .006), mm, g, 0, .02 + L / 2, 0); M(new T.ConeGeometry(.0225, .06, 4), mm, g, 0, .05 + L, 0, { r: [0, PI / 4, 0], s: [1, 1, .2] }); }
    } else if (kind === 'kama') {
      M(cyl(.017, .02, .36, 8), std(0x6b4a2c, .8), g, 0, .1, 0);
      M(new T.TorusGeometry(.1, .012, 6, 16, PI * .75), mm, g, -.1, .28, 0, { r: [0, 0, PI * .35], s: [1, 1, .4] });
      M(cyl(.02, .02, .04, 8), mdk, g, 0, .29, 0);
    } else { // nata: broad mountain blade
      M(box(.035, .17, .03), std(0x5a3a22, .8), g, 0, -.085, 0);
      M(box(.07, .012, .04), mdk, g, 0, .01, 0);
      if (sheathed) M(box(.085, .4, .04), std(0x4a3020, .8), g, 0, .22, 0);
      else M(box(.075, .38, .008), mm, g, 0, .21, 0);
    }
    return g;
  }
  function kunaiMesh(mm, mdk) {
    const g = new T.Group();
    M(new T.ConeGeometry(.03, .16, 4), mm, g, 0, .1, 0, { s: [1, 1, .35] });
    M(cyl(.012, .012, .09, 6), mdk, g, 0, -.02, 0); M(new T.TorusGeometry(.022, .007, 6, 12), mm, g, 0, -.08, 0);
    return g;
  }
  // 籠手の上の鷹：art/ninja.js の鷹（翼をたたんだ形）を小さく。足が原点
  function miniHawk() {
    const g = new T.Group(), h = window.ArtNinja.hawk({ fold: true, line: false }); h.scale.setScalar(.19); h.position.set(0, .17, 0); h.rotation.x = -.3; g.add(h); return g;
  }

  // ---------- くノ一の1枚の体（骨で曲げる） ----------
  // 関節の置き場所を体の形（KunoMesh.P）に合わせ、作った時の姿勢（腕は少し開く）で骨を結ぶ。色は原型の絵なので着替えは無く、くノ一の1着目だけ。
  // 骨は関節（Group）そのもの。毎フレームの姿勢は今まで通り関節の回転だけで決まり、体が付いてくる。
  let KM = null;
  const b64 = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const KJ = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];
  const KCH = { shL: 'elL', elL: 'haL', shR: 'elR', elR: 'haR', hipL: 'knL', knL: 'anL', hipR: 'knR', knR: 'anR' };
  function kunoSkin(root, J, d) {
    const K = window.KunoMesh;
    if (!KM) {
      const q = b64(K.pos, Int16Array), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] * K.ps;
      const u = b64(K.uv, Uint16Array), uv = new Float32Array(u.length); for (let i = 0; i < u.length; i++) uv[i] = u[i] / 65535;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(new T.BufferAttribute(b64(K.idx, K.i32 ? Uint32Array : Uint16Array), 1)); g.computeVertexNormals();
      g.setAttribute('skinIndex', new T.BufferAttribute(b64(K.bi, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(b64(K.bw, Uint8Array), 4, true));
      g.boundingSphere = new T.Sphere(new V(0, .9, 0), 1.3);
      const tex = new T.TextureLoader().load(K.tex); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
      const nrm = K.nrm ? new T.TextureLoader().load(K.nrm) : null;
      KM = { g, tex, nrm };
    }
    // 作った時の姿勢に関節を置く（root は原点のまま）
    root.updateMatrixWorld(true);
    for (let i = 0; i < KJ.length; i++) {
      const j = J[KJ[i]]; j.quaternion.identity(); j.parent.updateMatrixWorld(true);
      j.position.copy(j.parent.worldToLocal(new V().fromArray(K.P[i])));
      const c = KCH[KJ[i]];
      if (c) { j.updateMatrixWorld(true); const to = j.worldToLocal(new V().fromArray(K.P[KJ.indexOf(c)])).normalize(); j.quaternion.setFromUnitVectors(new V(0, -1, 0), to); }
      if (KJ[i] === 'head') j.rotation.set(K.pit || 0, K.yaw, 0, 'YXZ');
    }
    root.updateMatrixWorld(true);
    // 色は原型の絵（UV で貼る）
    const mt = new T.MeshStandardMaterial({ map: KM.tex, normalMap: KM.nrm, roughness: .75, metalness: 0, skinning: true });
    // 頭（顔・前髪）は影を弱く：絵の色をそのまま半分光らせる（アニメの顔は影を付けない作り）
    let mats = mt;
    if (K.hs) {
      if (!KM.g.groups.length) { const n = KM.g.index.count; KM.g.addGroup(0, K.hs, 0); KM.g.addGroup(K.hs, n - K.hs, 1); }
      mats = [mt, new T.MeshStandardMaterial({ map: KM.tex, color: 0x8a8a8a, emissive: 0xffffff, emissiveMap: KM.tex, emissiveIntensity: .5, roughness: .9, metalness: 0, skinning: true })];
    }
    const sm = new T.SkinnedMesh(KM.g, mats); sm.frustumCulled = false; sm.castShadow = true; sm.userData.noLine = true; root.add(sm);
    sm.bind(new T.Skeleton(KJ.map(k => J[k])));
    // 姿勢を元に戻す（毎フレームの回転は Rig が入れる）
    for (const k of KJ) J[k].rotation.set(0, 0, 0, 'XYZ');
    return sm;
  }

  // ---------- ゆるキャラ（art/yuru-*.js、作者の Blender のモデル。甲賀・くノ一）----------
  // 形・色・表情はモデルのまま。骨はゲームの物に結び、動きは他のキャラと同じ型を頭の大きい体に合わせて手直しする（yuruTune）
  // s＝大きさ（雲城の猫耳頭巾の伊賀とそろえる）、kak＝隠れ身で手を上げる位置、nuno＝隠れ身の布（幅・長さ・壁からの離れ・後ろの体の形）
  const GM = {}, YC = {
    koga: { s: .86, kak: [.42, 1.52, .42], nuno: { w: 1.1, h: 1.36, d: .42, body: [[0, 1.26, .42, .38], [0, .72, .42, .25], [0, .25, .46, .19]] } },
    kuno: { s: .74, kak: [.48, 1.35, .57], nuno: { w: 1.22, h: 1.2, d: .46, body: [[0, 1.05, .46, .49], [0, .5, .46, .28], [0, .2, .5, .2]] }, dim: .8 } };   // dim：日なたで紅が明るく飛ぶのを抑える
  const env = new T.Color(1, 1, 1);   // 絵を貼ったモデルの明るさ（場所の明かりに合わせて index.html の setLight が決める）
  function yuruGeo(key) {
    if (GM[key]) return GM[key]; const K = window.Yuru[key], n = K.n, f = (A, k, c = 1) => { const q = b64(k, A), o = new Float32Array(q.length); for (let i = 0; i < q.length; i++) o[i] = q[i] * c; return o; };
    const g = new T.BufferGeometry(), col = b64(K.col, Uint8Array), cl2 = new Float32Array(col.length), at = (k, a, m) => g.setAttribute(k, new T.BufferAttribute(a, m)); for (let i = 0; i < col.length; i++) { const v = col[i] / 255; cl2[i] = v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
    at('position', f(Int16Array, K.pos, K.ps), 3); if (K.nor) at('normal', f(Int8Array, K.nor, 1 / 127), 3); if (K.uv) g.setAttribute('uv', new T.BufferAttribute(b64(K.uv, Uint16Array), 2, true)); at('color', cl2, 3); at('skinIndex', b64(K.bi, Uint8Array), 4); g.setAttribute('skinWeight', new T.BufferAttribute(b64(K.bw, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(b64(K.idx, Uint16Array), 1));
    g.morphTargetsRelative = true; g.morphAttributes.position = Object.keys(K.mo).map(k => { const o = new Float32Array(n * 3), ix = b64(K.mo[k].i, Uint16Array), d = b64(K.mo[k].d, Int16Array); for (let i = 0; i < ix.length; i++) for (let c = 0; c < 3; c++) o[ix[i] * 3 + c] = d[i * 3 + c] * K.ps; const a = new T.BufferAttribute(o, 3); a.name = k; return a; });
    g.boundingSphere = new T.Sphere(new V(0, 1, 0), 1.5); return GM[key] = g;
  }
  function yuruTune(out, st, act, rig) {
    const t = rig.t, dt = Math.min(.05, Math.max(0, t - (rig.kt == null ? t : rig.kt))); rig.kt = t;
    // 腕：頭と胴に入らないよう外へ。前へ倒れる走りは浅くして顔を起こす（頭が大きいので）
    for (const [k, s] of [['shL', 1], ['shR', -1]]) { const up = cl(-out[k][0] / 1.4, 0, 1); out[k][2] += s * (.30 * (1 - up) + .12 * up); }
    out.pelvis[0] *= .62; out.spine[0] *= .72; out.chest[0] *= .8; if (/glide|crawl|swim|dive/.test(st.mode)) { out.neck[0] = -.42; out.head[0] = -.62; } else { out.neck[0] *= .55; out.head[0] *= .6; }
    for (const [k, s] of [['hipL', 1], ['hipR', -1]]) out[k][2] += s * .05;
    if ((st.mode === 'ground' || st.mode === 'run') && st.spd < .5 && !act && !st.aim) {   // 待ち姿：腕を下ろして、のんびり左右にゆれる
      const s = Math.sin(t * 1.7), set = (n, x, y, z) => { out[n][0] = x; out[n][1] = y; out[n][2] = z; };
      set('shL', .06 - .04 * s, 0, .42 + .05 * s); set('shR', .06 + .04 * s, 0, -.42 + .05 * s); set('elL', -.32, 0, 0); set('elR', -.32, 0, 0); out.pelvis[2] += .035 * s; out.chest[2] -= .03 * s; out.head[2] += .05 * Math.sin(t * 1.7 - .5); out.head[1] += .16 * Math.sin(t * .6); out.y += .012 * Math.cos(t * 3.4);
      if (rig.key === 'kuno') { set('shR', .30, 0, -.78); set('elR', -1.45, .5, 0); out.pelvis[2] -= .06; out.chest[2] += .05; out.head[2] += .02; out.hipL[0] -= .12; out.knL[0] += .2; }   // くノ一：片手を腰に
    }
    // 表情：戦うときは眉をつり上げ、ときどきまばたき、のんびりしているとにっこり
    const m = rig.face, hot = !!(act && /slash|spin|throw/.test(act.name)) || !!st.aim || !!st.charge || /slam|lunge|pull|cling/.test(st.mode), hurt = act && act.name === 'hurt';
    rig.bk = (rig.bk == null ? 2.2 : rig.bk) - dt; if (rig.bk < 0) rig.bk = 1.8 + Math.random() * 3.2; rig.idle = st.mode === 'ground' && st.spd < .5 && !act && !hot ? (rig.idle || 0) + dt : 0; rig.hotT = hot ? 1.2 : Math.max(0, (rig.hotT || 0) - dt);
    const joy = rig.idle > 5 && rig.idle % 9 > 5.5 && rig.idle % 9 < 8 ? 1 : 0, open = /glide|cling|hang|swim|carry/.test(st.mode) || (act && act.name === 'throw' && act.t > .07) ? 1 : 0;
    const want = [rig.hotT > 0 && !hurt ? 1 : 0, hurt || rig.bk < .12 && !joy ? 1 : 0, joy, open, /glide|cling|hang|swim|carry/.test(st.mode) ? 1 : 0]; if (want[1]) want[0] = 0;
    for (let i = 0; i < 5; i++) m[i] += (want[i] - m[i]) * (1 - Math.exp(-dt * (i === 1 ? 45 : 18)));
    // 鉢巻の結び目の端：頭の動きに遅れてなびく（ばね）
    const J = rig.J, w = rig.tw, hp = J.head.getWorldPosition(w.a); if (!w.ok || hp.distanceTo(w.p) > 3) { w.p.copy(hp); w.s.set(0, 0, 0); w.v.set(0, 0, 0); w.ok = true; }
    if (dt > 0) { w.b.copy(w.p).sub(hp).multiplyScalar(1 / dt); w.p.copy(hp); w.b.multiplyScalar(.085); w.b.y += .10 * Math.sin(t * 2.3); w.b.x += .06 * Math.sin(t * 1.7); if (w.b.length() > 1.6) w.b.setLength(1.6); w.v.addScaledVector(w.b.sub(w.s), 90 * dt).multiplyScalar(Math.exp(-9 * dt)); w.s.addScaledVector(w.v, dt); }
    J.head.getWorldQuaternion(w.q).invert(); w.b.copy(w.s).applyQuaternion(w.q);
    for (const e of w.L) { const k = e.k; w.a.copy(w.b).applyQuaternion(e.pq).multiplyScalar(k).add(e.d).normalize(); e.j.quaternion.setFromUnitVectors(e.d, w.a).multiply(e.q); }
  }
  function yuruBuild(key, d0) {
    const K = window.Yuru[key], Y = YC[key], d = Object.assign({}, d0, { scale: Y.s, hipY: K.P[0][1], legK: K.P[0][1] / .95, step: 1.5 * .43 / K.P[0][1], tune: yuruTune, big: true }), root = new T.Group(), body = new T.Group(), J = { body }; root.add(body);
    const par = { spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'neck', shL: 'chest', elL: 'shL', haL: 'elL', shR: 'chest', elR: 'shR', haR: 'elR', hipL: 'pelvis', knL: 'hipL', anL: 'knL', hipR: 'pelvis', knR: 'hipR', anR: 'knR' }; for (let i = 17; i < K.J.length; i++) par[K.J[i]] = (i - 17) % 3 ? K.J[i - 1] : 'head';   // 揺れる骨：3つずつ
    // 作った時の姿勢（腕は斜め下）に関節を置いて結び、そのあと「腕はまっすぐ下」を 0 とする型へ戻す
    body.position.y = d.hipY; K.J.forEach((n, i) => { const j = J[n] = new T.Group(); (par[n] ? J[par[n]] : body).add(j); j.parent.updateWorldMatrix(true, false); j.position.copy(j.parent.worldToLocal(new V().fromArray(K.P[i]))); const c = KCH[n];
      if (c || n === 'haL' || n === 'haR') { const to = c ? new V().fromArray(K.P[K.J.indexOf(c)]) : new V().fromArray(K.P[i]).multiplyScalar(2).sub(new V().fromArray(K.P[K.J.indexOf(n === 'haL' ? 'elL' : 'elR')])); j.updateWorldMatrix(true, false); j.quaternion.setFromUnitVectors(new V(0, -1, 0), j.worldToLocal(to).normalize()); }
      if (i >= 17) { const e = K.tie[i - 17], q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new V(e[0], e[1], e[2]), new V(e[3], e[4], e[5]), new V(e[6], e[7], e[8]))); j.quaternion.copy(j.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)); } });
    root.updateMatrixWorld(true);
    let mt; if (K.tex) { const g = yuruGeo(key); if (!g.userData.tex) { const t = g.userData.tex = new T.TextureLoader().load(K.tex); t.encoding = T.sRGBEncoding; t.flipY = false; t.anisotropy = 4; } mt = new T.MeshBasicMaterial({ map: g.userData.tex, vertexColors: true, skinning: true, morphTargets: true, toneMapped: false }); mt.color = env; }
    else { mt = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, skinning: true, morphTargets: true }); if (Y.dim) mt.color.setScalar(Y.dim); }
    const sm = new T.SkinnedMesh(yuruGeo(key), mt); sm.frustumCulled = false; sm.castShadow = true; sm.userData.noLine = true; root.add(sm); sm.bind(new T.Skeleton(K.J.map(k => J[k])), new T.Matrix4());
    const L = []; for (const a of [17, 20]) { const pq = new T.Quaternion(); for (let i = 1; i < 4; i++) { const j = J[K.J[a + i - 1]], q = j.quaternion.clone(); L.push({ j, q, d: new V(0, 1, 0).applyQuaternion(q), pq: pq.clone().invert(), k: .35 + i * .15 }); pq.multiply(q); } }
    for (const n of JN) J[n].rotation.set(0, 0, 0); body.scale.setScalar(Y.s);
    const items = {}, mm = std(d.metal, .28, .85), mdk = std(0x111318, .55), hold = n => { const g = G(J[n], 0, -.085, .01); return g; };
    items.back = new T.Group(); items.hand = hold('haR'); items.hand.rotation.set(PI / 2 - .45, 0, 0); items.hand.add(blade(d.blade, mm, mdk, d.accent, false)); items.hand.scale.setScalar(1.28); if (d.dual) { items.handL = hold('haL'); items.handL.rotation.copy(items.hand.rotation); items.handL.add(blade(d.blade, mm, mdk, d.accent, false)); items.handL.scale.setScalar(1.28); items.handL.visible = false; } items.kunai = hold('haR'); items.kunai.rotation.set(PI / 2, 0, 0); items.kunai.add(kunaiMesh(mm, mdk)); items.kunai.scale.setScalar(1.4); items.hand.visible = items.kunai.visible = false;
    root.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); const cg = new T.Group(); if (window.Gfx) { root.traverse(o => { if (o.isMesh) Gfx.toonize(o.material); }); Gfx.outline(root); }
    const rig = new Rig(key, d, root, J, items, [], cg); rig.face = sm.morphTargetInfluences; rig.tw = { L, p: new V(), s: new V(), v: new V(), a: new V(), b: new V(), q: new T.Quaternion(), ok: false }; rig.big = true; rig.kakH = Y.kak; rig.nuno = Y.nuno; rig.mouth = function () { return this.J.head.localToWorld(new V(0, .12, .5)); };
    const tp = rig.teleport; rig.teleport = function () { this.tw.ok = false; tp.call(this); }; const dp = rig.dispose; rig.dispose = function () { dp.call(this); mt.dispose(); if (sm.skeleton.dispose) sm.skeleton.dispose(); }; return rig;
  }

  // ---------- body ----------
  function build(key, look) {
    if (window.Yuru && window.Yuru[key] && !(look | 0)) return yuruBuild(key, Object.assign({}, DEFS[key], DEFS[key].looks && DEFS[key].looks[0]));
    let d = DEFS[key] || DEFS.iga;
    if (d.looks) d = Object.assign({}, d, d.looks[look | 0] || d.looks[0]);
    const S = d.scale, B = d.build;
    const mc = std(d.cloth, .85), mc2 = std(d.cloth2, .82), ma = std(d.accent, .6), ms = std(d.skin, .62), mm = std(d.metal, .28, .85),
      mw = std(d.wrap, .9), mdk = std(0x111318, .55), mg = std(d.glove, .7), mhair = std(d.hair || 0x15110f, .5), meye = std(0x121214, .3), mwhite = std(0xf3efe6, .5);
    const root = new T.Group(), body = G(root, 0, .95 * S, 0); body.scale.setScalar(S);
    const J = { body };
    J.pelvis = G(body); J.spine = G(J.pelvis, 0, .07, 0); J.chest = G(J.spine, 0, .2, 0); J.neck = G(J.chest, 0, .27, 0); J.head = G(J.neck, 0, .075, 0); J.head.scale.setScalar(1.28);
    const sw = .185 * B, hw = .095 * B;
    J.shL = G(J.chest, sw, .2, 0); J.elL = G(J.shL, 0, -.28, 0); J.haL = G(J.elL, 0, -.245, 0);
    J.shR = G(J.chest, -sw, .2, 0); J.elR = G(J.shR, 0, -.28, 0); J.haR = G(J.elR, 0, -.245, 0);
    J.hipL = G(J.pelvis, hw, -.05, 0); J.knL = G(J.hipL, 0, -.43, 0); J.anL = G(J.knL, 0, -.42, 0);
    J.hipR = G(J.pelvis, -hw, -.05, 0); J.knR = G(J.hipR, 0, -.43, 0); J.anR = G(J.knR, 0, -.42, 0);
    const items = {}, chains = [];
    // 新しい体（art/ninja.js）：関節はそのまま、見た目だけ作り込んだ形に着せ替える
    // くノ一は作り込んだ1枚の体（art/kuno-mesh.js）を骨で動かす。無ければ今までの組み立て
    const MESH = key === 'kuno' && !!window.KunoMesh && !(look | 0);
    const AN = !!(window.ArtNinja && window.ArtKit) || MESH;
    if (MESH) { J.head.scale.setScalar(1); curPal = null; kunoSkin(root, J, d); }
    else if (AN) { J.head.scale.setScalar(key === 'kuno' ? 1.05 : 1); curPal = ArtNinja.palFrom(d); ArtNinja.dress(J, key, curPal); } else curPal = null;

    if (!AN) {
    // torso
    M(prof([[0, -.15], [.15 * B, -.135], [.172 * B, -.05], [.158 * B, .05], [0, .075]]), mc2, J.pelvis, 0, 0, 0, { s: [1, 1, .82] });
    M(prof([[0, 0], [.138 * B, .01], [.132 * B, .1], [.15 * B, .2], [0, .215]]), mc, J.spine, 0, 0, 0, { s: [1, 1, .8] });
    M(prof([[0, -.01], [.155 * B, 0], [.178 * B, .1], [.186 * B, .19], [.145 * B, .262], [0, .282]]), mc, J.chest, 0, 0, 0, { s: [1.1, 1, .74] });
    // crossed lapels of the jacket
    M(box(.035, .26, .01), mc2, J.chest, .03, .13, .128 * B, { r: [0, 0, -.42] });
    M(box(.035, .26, .01), mc2, J.chest, -.03, .13, .13 * B, { r: [0, 0, .42] });
    }
    // belt / obi
    if (key === 'kuno') {
      const mt = std(d.trim, .45, .3);
      if (!AN) {
      M(cyl(.15 * B, .148 * B, .12, 20), ma, J.spine, 0, .04, 0, { s: [1, 1, .82] });                              // obi
      M(cyl(.152 * B, .152 * B, .012, 20), mt, J.spine, 0, .04, 0, { s: [1, 1, .84] });                             // obi cord
      M(box(.03, .03, .012), mt, J.spine, .04, .04, .125);
      const bow = G(J.spine, 0, .06, -.12);                                         // obi bow at the back
      for (const sg of [1, -1]) {
        M(sph(.075, 14, 10), ma, bow, sg * .085, .03, -.02, { s: [1.2, .7, .35], r: [0, 0, sg * .35] });
        M(box(.05, .16, .012), ma, bow, sg * .045, -.1, -.03, { r: [0, 0, sg * .22] });
      }
      M(sph(.032, 10, 8), mt, bow, 0, .02, -.035, { s: [1, 1, .7] });
      // short pleated hakama skirt (flat-shaded folds) with a trimmed hem
      const sk = new T.MeshStandardMaterial({ color: new T.Color(d.cloth2).convertSRGBToLinear(), roughness: .85, flatShading: true });
      M(new T.CylinderGeometry(.152 * B, .27, .27, 14, 1, true), sk, J.pelvis, 0, -.15, 0, { s: [1, 1, .86] });
      M(new T.TorusGeometry(.27, .009, 5, 28), mt, J.pelvis, 0, -.285, 0, { r: [PI / 2, 0, 0], s: [1, .86, 1] });
      }
      // hair ornament
      const kz = G(J.head, -.06, .2, -.075); kz.rotation.set(.3, -.6, .35);   // 髪の結び目に挿す
      if (d.orn !== 'none') M(cyl(.003, .003, .13, 5), std(0xd9a520, .35, .7), kz, 0, 0, 0, { r: [0, 0, 1.2] });
      if (d.orn === 'camellia') {
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; M(sph(.019, 8, 6), std(0xc4142a, .55), kz, Math.cos(a) * .017, Math.sin(a) * .017, .02, { s: [1, 1, .5] }); }
        M(sph(.011, 8, 6), std(0xffd34d, .5), kz, 0, 0, .028);
        M(sph(.016, 6, 5), std(0x2f5a2a, .7), kz, .03, -.02, .005, { s: [1.4, .6, .3] });
      } else if (d.orn === 'cord') {
        M(new T.TorusGeometry(.016, .005, 5, 12), ma, kz, 0, 0, .015);
        for (const sg of [1, -1]) M(cyl(.004, .004, .06, 5), ma, kz, sg * .01, -.04, .012);
      } else if (d.orn !== 'none') {
        M(sph(.016, 10, 8), std(0xc8283a, .3), kz, -.05, .02, .01);
        for (let i = 0; i < 2; i++) { M(cyl(.0015, .0015, .04 + i * .015, 4), std(0xd9a520, .35, .7), kz, .045 + i * .012, -.03 - i * .007, 0); M(sph(.006, 6, 5), mt, kz, .045 + i * .012, -.055 - i * .015, 0); }
      }
    } else if (!AN) {
      M(cyl(.148 * B, .145 * B, .06, 20), key === 'taka' ? std(0x5a3a22, .7) : key === 'koga' ? ma : mw, J.spine, 0, .01, 0, { s: [1, 1, .84] });
      if (key === 'iga') M(box(.05, .05, .02), ma, J.spine, .06, .01, .125, { r: [0, 0, .3] });
    }
    // くノ一の顔（参考画：切れ長の目・太い眉・小さな鼻と口）。顔の面を探って貼る
    function kunoFace(face) {
      const rc = new T.Raycaster(), tmp = new T.Group(), fm = new T.Mesh(face.geometry); fm.position.copy(face.position); fm.scale.copy(face.scale); tmp.add(fm); tmp.updateMatrixWorld(true);
      const bm = c => new T.MeshBasicMaterial({ color: new T.Color(c).convertSRGBToLinear(), side: T.DoubleSide });
      const Z = new V(0, 0, 1);
      const put = (x, y, sg = 1) => {   // 顔の (x,y) の面の点に、外向きの面の向きで置く群
        rc.set(new V(x, y, .4), new V(0, 0, -1)); const h = rc.intersectObject(fm)[0], g = G(J.head, x, y, .1);
        if (!h) return g; const n = h.face.normal.clone().transformDirection(fm.matrixWorld);
        g.position.copy(h.point).addScaledVector(n, .0012); g.quaternion.setFromUnitVectors(Z, n); g.scale.x = sg; return g;
      };
      const dec = (pts, c, g, z = 0, o = {}) => { const m = M(shapeGeo(pts), bm(c), g, 0, 0, z, o); m.castShadow = false; m.userData.noLine = true; return m; };
      const circ = (cx, cy, r, n = 16) => { const a = []; for (let i = 0; i < n; i++) a.push([cx + Math.cos(i / n * TAU) * r, cy + Math.sin(i / n * TAU) * r]); return a; };
      for (const sg of [1, -1]) {
        // 目：外の端が上がった切れ長（形は外の端を +x で作り、右目は鏡に）
        const ey = put(sg * .039, .094, sg); ey.scale.multiplyScalar(1.18);
        const up = [[-.016, -.0008], [-.011, .0052], [-.004, .0082], [.004, .0082], [.011, .0068], [.0175, .0042]];
        const lo = [[.0175, .0042], [.013, -.001], [.006, -.0058], [-.002, -.0068], [-.009, -.0055], [-.014, -.0028]];
        dec(up.concat(lo), 0xf1e6de, ey, 0);                                                           // 白目
        dec(circ(.0005, .0006, .0074), 0x5a2c1a, ey, .0002);                                           // 茶の瞳
        dec(circ(.0012, -.0022, .0046), 0x9a5630, ey, .0003);                                          // 瞳の下の明るみ
        dec(circ(.0005, .0012, .0034), 0x1e0d08, ey, .0004);                                           // 瞳孔
        dec(circ(sg * -.0028, .0038, .0019, 10), 0xffffff, ey, .0006);   // 両目とも同じ側                // 光
        // 上まぶたの太い線（外の端で尖って跳ねる）
        const lash = up.concat([[.0215, .0068], [.0235, .0082], [.0165, .0076], [.011, .0098], [.004, .0114], [-.004, .0112], [-.011, .0082], [-.0165, .0015]]);
        dec(lash, 0x1a100c, ey, .0007);
        dec([[.0175, .0042], [.013, -.001], [.007, -.0052], [.0068, -.0062], [.0128, -.0022], [.0176, .0032]], 0x4a2a20, ey, .0005);  // 下まぶた（外の半分）
        dec([[-.009, .0128], [0, .0142], [.01, .0126], [.0095, .0118], [0, .0133], [-.009, .0121]], 0x9a6050, ey, .0002);           // 二重の線
        // 眉：太くまっすぐ、内側へ下がる
        const br = put(sg * .041, .114, sg); br.scale.set(sg * 1.05, 1.25, 1);
        dec([[-.019, -.0055], [-.006, -.0022], [.008, .0008], [.021, .0032], [.0205, .0052], [.008, .0036], [-.006, .0028], [-.0185, -.0002]], 0x2a1812, br, 0, { r: [0, 0, -.06] });
      }
      // 鼻：鼻筋の片側の影と鼻の下
      const ns = put(.006, .078); dec([[-.0012, .01], [.0008, .01], [.0016, -.004], [-.0008, -.004]], 0xd39a82, ns, 0);
      const nt = put(0, .066); dec([[-.006, .0005], [-.003, -.0012], [.003, -.0012], [.006, .0005], [.003, -.0003], [-.003, -.0003]], 0xb87866, nt, 0);
      // 口：小さく結んだ線、口の端は少し下がる。下唇のほのかな色
      const mo = put(0, .049); dec([[-.0095, -.0012], [-.004, .0006], [.004, .0006], [.0095, -.0012], [.009, -.0022], [.004, -.0006], [-.004, -.0006], [-.009, -.0022]], 0x7a3632, mo, 0);
      dec([[-.006, -.003], [0, -.0028], [.006, -.003], [.004, -.0055], [-.004, -.0055]], 0xdc9a88, mo, -.0002);
    }
    // neck and head
    if (!AN) M(cyl(.045, .052, .1, 10), key === 'kuno' ? ms : mc, J.neck, 0, .02, 0);
    if (!MESH && (!AN || !d.male)) {
    const face = M(d.male ? sph(.108, 20, 16) : faceGeo(), ms, J.head, 0, .1, 0, { s: d.male ? [.93, 1.05, 1] : [.9, 1.06, 1] });
    for (const sg of [1, -1]) {
      if (d.male) {
        M(sph(.012, 10, 8), meye, J.head, sg * .037, .098, .101, { s: [1.15, .85, .45] });
        M(sph(.0035, 6, 5), mwhite, J.head, sg * .037 + .004, .101, .106);
        M(box(.04, .012, .012), std(0x1a1418, .6), J.head, sg * .04, .116, .101, { r: [0, 0, sg * .32] });          // heavy angled brow
      } else {
        // 目・眉は下でまとめて貼る
      }
    }
    if (!d.male) kunoFace(face);
    }

    if (!AN && (d.head === 'hood' || d.head === 'kasa')) {
      M(sph(.122, 22, 12, 0, TAU, 0, PI * .44), mc, J.head, 0, .1, 0, { s: [.95, 1.05, 1.02] });             // hood top
      M(sph(.122, 22, 12, PI, PI, PI * .4, PI * .5), mc, J.head, 0, .1, 0, { s: [.95, 1.05, 1.02] });        // back of hood
      M(sph(.116, 22, 10, 0, TAU, PI * .53, PI * .42), d.head === 'hood' ? mc2 : mw, J.head, 0, .1, 0, { s: [.96, 1.05, 1.03] }); // mask
      M(box(.16, .05, .06), mc, J.head, 0, .03, -.09, { r: [.3, 0, 0] });                                      // hood drape at the nape
    }
    if (!AN && d.head === 'band') {
      M(sph(.118, 20, 10, 0, TAU, 0, PI * .43), mhair, J.head, 0, .1, 0, { s: [.95, 1.06, 1.02] });
      for (let i = 0; i < 7; i++) { const a = -1.1 + i * .37; M(new T.ConeGeometry(.03, .09, 5), mhair, J.head, Math.sin(a) * .07, .205, Math.cos(a) * .05 - .02, { r: [-.5 + Math.cos(a) * .3, 0, -Math.sin(a) * .6] }); }
      M(cyl(.118, .118, .03, 22, true), ma, J.head, 0, .135, 0, { s: [.96, 1, 1.03] });                          // headband
      for (const sg of [1, -1]) { M(cyl(.03, .03, .02, 14), std(0x9fe0ff, .15, .3), J.head, sg * .04, .15, .112, { r: [PI / 2, 0, 0] }); M(new T.TorusGeometry(.031, .006, 6, 16), std(0xd8a030, .4, .6), J.head, sg * .04, .15, .121); }
      M(box(.05, .022, .01), mm, J.head, 0, .135, .118);                                                         // metal plate
      M(sph(.115, 22, 10, 0, TAU, PI * .55, PI * .4), mc2, J.head, 0, .1, 0, { s: [.96, 1.05, 1.03] });          // half mask
    }
    if (d.head === 'hair' && !MESH) {   // Meshy の体（kuno-mesh.js）は髪も形に入っている
      M(sph(.122, 24, 14, 0, TAU, 0, PI * .36), mhair, J.head, 0, .098, -.004, { s: [.98, 1.08, 1.05] });       // cap
      M(sph(.122, 24, 14, PI * .95, PI * 1.1, PI * .3, PI * .55), mhair, J.head, 0, .1, -.006, { s: [.98, 1.05, 1.05] });  // back and sides
      // 頭の面の点（θ＝てっぺんからの角、φ＝正面から +x へ）
      const hp = (th, ph, r) => [r * Math.sin(th) * Math.sin(ph) * .97, .1 + r * Math.cos(th) * 1.07, r * Math.sin(th) * Math.cos(ph)];
      const lock = (pts, w, th = .012, o) => M(lockGeo(pts, w, th, o), mhair, J.head, 0, 0, 0);
      // 前髪：少し横で分け、先の尖った房が額にかかる（額は房のあいだから見える）
      const part = -.3;
      for (const [t1, p1, w, s0] of [[.47 * PI, .08, .034, 1], [.43 * PI, .38, .036, 1], [.46 * PI, .72, .034, 1], [.5 * PI, 1.0, .03, 1],
                                     [.42 * PI, -.55, .034, -1], [.46 * PI, -.86, .032, -1], [.5 * PI, -1.12, .03, -1]]) {
        const p0 = part + s0 * .12;
        lock([hp(.06 * PI, p0, .125), hp(.2 * PI, p0 + (p1 - p0) * .35, .131), hp(.34 * PI, p0 + (p1 - p0) * .78, .127), hp(t1, p1, .116)], w, .013);
      }
      // 顔の横に垂れる長い房（顎の下まで）
      for (const sg of [1, -1]) {
        lock([hp(.2 * PI, sg * 1.1, .124), hp(.42 * PI, sg * 1.25, .124), [sg * .092, .07, .05], [sg * .084, .015, .052], [sg * .074, -.035, .058]], .036, .013, { n: 18, tip: 1.3 });
        lock([hp(.25 * PI, sg * 1.55, .124), hp(.48 * PI, sg * 1.6, .124), [sg * .106, .05, .016], [sg * .1, -.01, .02], [sg * .092, -.05, .03]], .034, .013, { n: 18, tip: 1.3 });
      }
      // high ponytail knot, red cord and loose spiky strands at the root
      M(sph(.045, 12, 10), mhair, J.head, 0, .205, -.085);
      M(cyl(.03, .034, .04, 12), ma, J.head, 0, .205, -.118, { r: [1.1, 0, 0] });                  // red cord wound round the tie
      for (const sg of [1, -1]) M(sph(.016, 8, 6), ma, J.head, sg * .022, .215, -.13, { s: [1.3, .8, .7] });
      for (const [sx, sy, sz] of [[.05, .26, -.15], [-.06, .25, -.14], [.02, .28, -.13]])
        lock([[0, .22, -.11], [sx * .6, sy, sz - .01], [sx, sy - .04, sz - .07]], .028, .012, { cy: .1 });
    }
    if (!AN && d.head === 'kasa') {
      const hat = G(J.head, 0, .2, 0); hat.rotation.x = -.08;
      const straw = std(0xc4a466, .9), straw2 = std(0xa98a50, .9);
      M(new T.ConeGeometry(.33, .15, 28, 1, true), straw, hat, 0, 0, 0);
      M(new T.ConeGeometry(.33, .15, 28, 1, true), straw2, hat, 0, -.004, 0, { r: [0, .06, 0] });
      for (let i = 0; i < 10; i++) M(box(.004, .002, .33), straw2, hat, 0, .002, 0, { r: [-.42, i * PI / 5, 0], shadow: false });
      M(cyl(.016, .016, .02, 8), std(0x6b4a2c, .8), hat, 0, .08, 0);
      M(new T.TorusGeometry(.115, .004, 4, 20, PI), mdk, J.head, 0, .07, 0, { r: [0, PI / 2, PI] });               // chin cord
      const fe = G(hat, .12, .03, -.08); fe.rotation.set(-.6, 0, -.5);                                             // feather
      M(box(.03, .16, .004), std(0x8a6a4a, .8), fe, 0, .08, 0); M(box(.006, .16, .006), mwhite, fe, 0, .08, .003);
    }

    if (!AN) {
    // arms
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, sh = J['sh' + s], el = J['el' + s], ha = J['ha' + s];
      M(sph(.064 * B, 14, 10), key === 'koga' ? std(0x5a3c24, .7) : mc, sh, 0, -.01, 0, { s: [1.1, 1, 1] });
      M(limbGeo(.056 * B, .05 * B, .26), mc, sh, 0, -.02, 0);
      M(sph(.05 * B, 12, 8), mc, el);
      M(limbGeo(.05 * B, .04 * B, .22), key === 'kuno' ? ms : mc, el, 0, -.01, 0);
      if (key === 'taka' && s === 'L') {                                                            // falconry gauntlet
        M(prof([[.078, -.24], [.08, -.2], [.07, -.04], [.062, 0]]), mg, el, 0, 0, 0);
        M(cyl(.082, .082, .025, 14), std(0x4a2e1a, .7), el, 0, -.2, 0);
      } else if (key === 'kuno') {
        M(prof([[.044, -.215], [.047, -.12], [.044, -.03]]), mdk, el, 0, 0, 0);                             // fitted arm guard
        M(cyl(.048, .048, .014, 12), std(d.trim, .45, .3), el, 0, -.2, 0);
        const sl = G(el, 0, .01, 0);                                                                         // short flared sleeve
        M(new T.CylinderGeometry(.06, .095, .15, 14, 1, true), new T.MeshStandardMaterial({ color: new T.Color(d.cloth).convertSRGBToLinear(), roughness: .85, side: T.DoubleSide }), sl, 0, -.06, -.012);
        M(new T.TorusGeometry(.095, .007, 5, 18), ma, sl, 0, -.135, -.012, { r: [PI / 2, 0, 0] });
      } else {
        M(prof([[.052 * B, -.22], [.056 * B, -.12], [.05 * B, -.04]]), key === 'iga' ? mm : std(0x5a3c24, .75), el, 0, 0, 0);   // tekko guard
        M(cyl(.058 * B, .058 * B, .02, 14), mdk, el, 0, -.215, 0);
      }
      const hm = (key === 'kuno') ? ms : mg;
      M(box(.062 * B, .07, .03), hm, ha, 0, -.04, .005);                                  // palm
      M(box(.06 * B, .045, .026), hm, ha, 0, -.095, .012, { r: [.35, 0, 0] });            // curled fingers
      M(box(.022, .05, .022), hm, ha, sg * -.035 * B, -.045, .025, { r: [.3, 0, sg * .5] });  // thumb
    }
    // legs
    for (const s of ['L', 'R']) {
      const hp = J['hip' + s], kn = J['kn' + s], an = J['an' + s];
      M(limbGeo(.09 * B, .072 * B, .41), key === 'kuno' ? mc : mc2, hp, 0, -.02, 0);
      M(sph(.064 * B, 12, 8), mc2, kn);
      if (key === 'koga') M(sph(.06, 12, 8, 0, TAU, 0, PI / 2), std(0x5a3c24, .7), kn, 0, 0, .025, { r: [PI / 2, 0, 0], s: [1, 1, .6] });
      M(limbGeo(.062 * B, .045 * B, .4), mc2, kn, 0, -.01, 0);
      M(prof([[.05 * B, -.39], [.062 * B, -.3], [.066 * B, -.16], [.058 * B, -.06]]), mw, kn, 0, 0, 0);              // leg wraps
      for (let i = 0; i < 4; i++) M(cyl(.064 * B, .064 * B, .006, 14), mdk, kn, 0, -.1 - i * .075, 0, { r: [.18, 0, 0] });
      M(box(.085, .06, .2), mdk, an, 0, -.03, .045);
      if (key === 'kuno') { M(box(.09, .015, .22), std(0xc9a46a, .8), an, 0, -.065, .045); M(cyl(.066 * B, .066 * B, .02, 14), std(d.trim, .45, .3), kn, 0, -.06, 0); }                                                               // tabi
      M(box(.03, .045, .04), mdk, an, .022 * (s === 'L' ? 1 : -1), -.035, .15);
    }

    }
    // character pieces
    if (!AN && key === 'koga') {
      M(box(.06, .5, .02), std(0x5a3c24, .7), J.chest, 0, .12, 0, { r: [0, 0, .62] });                          // bandolier
      for (let i = 0; i < 4; i++) M(box(.05, .06, .04), std(0x6b4a2c, .7), J.chest, .1 - i * .065, .03 + i * .06, .14 - Math.abs(1.5 - i) * .01, { r: [0, 0, .62] });
      const pack = G(J.chest, 0, .14, -.15); M(cyl(.06, .06, .38, 12), std(0x3a2a1a, .7), pack, 0, 0, 0, { r: [0, 0, .25] });
      M(cyl(.065, .065, .03, 12), ma, pack, .045, .17, 0, { r: [0, 0, .25] });
      M(new T.TorusGeometry(.07, .018, 6, 18), std(0x9a8256, .9), J.pelvis, -.16, -.02, -.02, { r: [0, PI / 2, 0] });   // rope coil
      for (let i = 0; i < 3; i++) M(box(.06, .07, .05), std(0x6b4a2c, .7), J.spine, -.1 + i * .1, -.03, .13);           // pouches
    }
    if (key === 'taka') {
      if (!AN) {
      const mino = G(J.chest, 0, .28, -.01), straw = std(0xb59a5e, .95), straw2 = std(0x9a804a, .95);
      M(new T.CylinderGeometry(.16, .3, .3, 22, 1, true), straw, mino, 0, -.13, 0, { s: [1.05, 1, .82] });
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; M(box(.03, .14, .006), i % 2 ? straw : straw2, mino, Math.sin(a) * .31, -.33, Math.cos(a) * .255, { r: [Math.cos(a) * .25, a, -Math.sin(a) * .25] }); }
      const pouch = G(J.pelvis, .16, -.02, .03); M(box(.08, .1, .06), std(0x6b4a2c, .7), pouch);
      }
      items.perch = G(J.haL, 0, -.06, .02); items.perch.add(miniHawk()); items.perch.scale.setScalar(1.5); items.perch.rotation.set(1.5, 0, 0);
      // 半弓：左手に持つ（弓を引くときだけ見える）。弓の反りと弦
      { const bw = G(J.haL, 0, -.07, 0), wd = std(0x5a3a22, .6), R = .5, A = 1.9;
        M(new T.TorusGeometry(R, .016, 5, 20, A), wd, bw, -R, 0, 0, { r: [0, 0, -A / 2] });
        M(cyl(.004, .004, 2 * R * Math.sin(A / 2), 4), std(0xe8e0d0, .8), bw, R * Math.cos(A / 2) - R, 0, 0);
        bw.rotation.set(PI / 2, 0, 0); bw.visible = false; items.bow = bw; }
    }

    // weapons: one on the body (sheathed) and one shown in the hand while attacking
    const backMount = key === 'iga' ? G(J.chest, -.1, .3, -.16) : key === 'kuno' ? G(J.spine, 0, .02, -.14) : G(J.pelvis, -.17, 0, .02);
    if (key === 'iga') backMount.rotation.set(-.05, 0, -2.6);
    else if (key === 'kuno') backMount.rotation.set(0, 0, 0);
    else backMount.rotation.set(PI, 0, .15);
    if (MESH) { }
    else if (key === 'kuno') { for (const sg of [1, -1]) { const b2 = blade(d.blade, mm, mdk, d.accent, true); b2.rotation.set(0, 0, -sg * (PI / 2 - .28)); b2.position.set(-sg * .19, -.02, -.01 * sg); backMount.add(b2); } }
    else backMount.add(blade(d.blade, mm, mdk, d.accent, true));
    items.back = backMount;
    items.hand = G(J.haR, 0, -.075, .03); items.hand.rotation.set(PI / 2 - .45, 0, 0); items.hand.add(blade(d.blade, mm, mdk, d.accent, false));
    if (d.dual) { items.handL = G(J.haL, 0, -.075, .03); items.handL.rotation.set(PI / 2 - .45, 0, 0); items.handL.add(blade(d.blade, mm, mdk, d.accent, false)); }
    items.kunai = G(J.haR, 0, -.09, .03); items.kunai.rotation.set(PI / 2, 0, 0); items.kunai.add(kunaiMesh(mm, mdk));

    // secondary motion
    if (MESH) { }
    else if (d.chain === 'scarf') {
      const sc = std(d.accent, .65);
      if (!AN) M(new T.TorusGeometry(.09, .04, 8, 18), sc, J.chest, 0, .25, 0, { r: [PI / 2 + .15, 0, 0], s: [1.1, 1, 1] });
      chains.push(new Chain(J.chest, new V(.045, .25, -.1), 9, .12, .085, sc, new V(.15, -.25, -1), { stiff: .045, taper: .25 }));
      chains.push(new Chain(J.chest, new V(-.03, .24, -.1), 7, .12, .07, sc, new V(-.2, -.35, -1), { stiff: .05, taper: .3 }));
    } else if (d.chain === 'band') {
      chains.push(new Chain(J.head, new V(.03, .135, -.11), 4, .08, .035, ma, new V(.3, -.3, -1), { stiff: .06 }));
      chains.push(new Chain(J.head, new V(-.03, .135, -.11), 4, .08, .035, ma, new V(-.3, -.35, -1), { stiff: .06 }));
    } else if (d.chain === 'tail') {
      chains.push(new Chain(J.head, new V(0, .21, -.12), 8, .07, .08, mhair, new V(0, -.35, -1), { stiff: .055, taper: .7, thick: .065, round: true }));
      if (AN) { const sc = std(d.accent, .65); chains.push(new Chain(J.chest, new V(-.04, .27, -.1), 7, .1, .08, sc, new V(-.15, -.35, -1), { stiff: .05, taper: .3 })); }
      chains.push(new Chain(J.head, new V(.025, .2, -.125), 3, .06, .028, ma, new V(.35, -.8, -.6), { stiff: .06 }));
      chains.push(new Chain(J.head, new V(-.025, .2, -.125), 3, .06, .028, ma, new V(-.35, -.8, -.6), { stiff: .06 }));
    }
    const chainGroup = new T.Group(); for (const c of chains) chainGroup.add(c.group);
    root.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
    // 見た目の仕上げ（gfx.js）：アニメ調の陰影と輪郭線
    if (window.Gfx) { for (const r of [root, chainGroup]) r.traverse(o => { if (o.isMesh) Gfx.toonize(o.material); }); Gfx.outline(root); if (MESH && Gfx.outlineSkinned) { const sk = []; root.traverse(o => { if (o.isSkinnedMesh && !o.userData.hull) sk.push(o); }); sk.forEach(Gfx.outlineSkinned); } } // 揺れもの（襟巻き・髪）は節ごとに線が出るので付けない

    return new Rig(key, d, root, J, items, chains, chainGroup);
  }

  // ---------- animation ----------
  const JN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];
  const pose = () => { const p = { y: 0 }; for (const n of JN) p[n] = [0, 0, 0]; return p; };
  // 弓を引く形：左手で弓を前へ、右手で弦を頬まで引く（r＝放したあと右手が後ろへ抜ける 0〜1）
  const bowPose = (pt, r) => ({ chest: [0, -.35, 0], spine: [-pt * .3, -.1, 0], pelvis: [0, -.1, 0], neck: [0, .25, 0], head: [0, .15, 0],
    shL: [-(1.57 + pt), 0, -.25], elL: [0, 0, 0], haL: [0, 0, 0],
    shR: [-(1.45 + pt) + .4 * r, 0, .35 - .2 * r], elR: [-2.3 + 1.2 * r, 0, 0], haR: [0, 0, 0] });
  const REST_UP = { chest: [.05, .1, 0], spine: [.08, 0, 0], shR: [-.25, 0, -.15], elR: [-.5, 0, 0], haR: [0, 0, 0], shL: [.05, 0, .18], elL: [-.4, 0, 0], haL: [0, 0, 0], pelvis: [0, 0, 0] };
  const K = (t, p) => ({ t, p });
  const ACT = {
    loose: { dur: .32, keys: [K(0, {}), K(.32, {})] },
    throw: { dur: .36, keys: [
      K(0, { chest: [.05, -.65, 0], spine: [-.05, -.2, 0], shR: [-2.35, 0, -.45], elR: [-1.75, 0, 0], haR: [-.3, 0, 0], shL: [-1.45, 0, .15], elL: [-.15, 0, 0], haL: [0, 0, 0], pelvis: [0, -.15, 0] }),
      K(.07, { chest: [.15, .38, 0], spine: [.2, .15, 0], shR: [-1.55, 0, -.1], elR: [-.12, 0, 0], haR: [.5, 0, 0], shL: [-.3, 0, .35], elL: [-.6, 0, 0], haL: [0, 0, 0], pelvis: [0, .15, 0] }),
      K(.17, { chest: [.25, .55, 0], spine: [.3, .25, 0], shR: [-.5, 0, .35], elR: [-.45, 0, 0], haR: [.2, 0, 0], shL: [.35, 0, .35], elL: [-.7, 0, 0], haL: [0, 0, 0], pelvis: [0, .2, 0] }),
      K(.36, REST_UP)] },
    slash0: { dur: .3, keys: [
      K(0, { chest: [.05, -.8, 0], spine: [.1, -.25, 0], shR: [-1.35, 0, -1.15], elR: [-.75, 0, 0], haR: [0, -1.45, .2], shL: [-.6, 0, .5], elL: [-.8, 0, 0], haL: [0, 0, 0], pelvis: [0, -.2, 0] }),
      K(.09, { chest: [.15, .78, 0], spine: [.2, .3, 0], shR: [-1.55, 0, .55], elR: [-.08, 0, 0], haR: [0, -1.45, -.35], shL: [.25, 0, .6], elL: [-.5, 0, 0], haL: [0, 0, 0], pelvis: [0, .25, 0] }),
      K(.2, { chest: [.15, .95, 0], spine: [.2, .35, 0], shR: [-1.2, 0, .95], elR: [-.3, 0, 0], haR: [0, -1.4, -.45], shL: [.35, 0, .5], elL: [-.5, 0, 0], haL: [0, 0, 0], pelvis: [0, .3, 0] }),
      K(.3, REST_UP)] },
    slash1: { dur: .3, keys: [
      K(0, { chest: [.25, .65, 0], spine: [.3, .2, 0], shR: [.35, 0, .55], elR: [-.3, 0, 0], haR: [0, -.8, 0], shL: [-.8, 0, .3], elL: [-.9, 0, 0], haL: [0, 0, 0], pelvis: [0, .2, 0] }),
      K(.09, { chest: [-.15, -.62, 0], spine: [-.1, -.25, 0], shR: [-2.6, 0, -.72], elR: [-.12, 0, 0], haR: [-.3, -.8, 0], shL: [.3, 0, .5], elL: [-.4, 0, 0], haL: [0, 0, 0], pelvis: [0, -.2, 0] }),
      K(.2, { chest: [-.1, -.78, 0], spine: [-.1, -.3, 0], shR: [-2.8, 0, -.92], elR: [-.3, 0, 0], haR: [-.4, -.8, 0], shL: [.4, 0, .5], elL: [-.4, 0, 0], haL: [0, 0, 0], pelvis: [0, -.25, 0] }),
      K(.3, REST_UP)] },
    slash2: { dur: .36, keys: [
      K(0, { y: 0, chest: [-.32, 0, 0], spine: [-.28, 0, 0], shR: [-2.95, 0, -.15], elR: [-.55, 0, 0], haR: [-.4, 0, 0], shL: [-2.95, 0, .15], elL: [-.55, 0, 0], haL: [-.4, 0, 0], pelvis: [0, 0, 0] }),
      K(.1, { y: -.14, chest: [.48, 0, 0], spine: [.5, 0, 0], shR: [-.78, 0, .06], elR: [-.05, 0, 0], haR: [.3, 0, 0], shL: [-.78, 0, -.06], elL: [-.05, 0, 0], haL: [.3, 0, 0], pelvis: [0, 0, 0] }),
      K(.22, { y: -.12, chest: [.45, 0, 0], spine: [.5, 0, 0], shR: [-.55, 0, .06], elR: [-.1, 0, 0], haR: [.3, 0, 0], shL: [-.55, 0, -.06], elL: [-.1, 0, 0], haL: [.3, 0, 0], pelvis: [0, 0, 0] }),
      K(.36, Object.assign({ y: 0 }, REST_UP, { haL: [0, 0, 0] }))] },
    xslash: { dur: .36, keys: [                                   // twin blades crossing (kunoichi finisher)
      K(0, { y: 0, chest: [-.25, 0, 0], spine: [-.2, 0, 0], shR: [-2.45, 0, -1.0], elR: [-.6, 0, 0], haR: [0, 0, 0], shL: [-2.45, 0, 1.0], elL: [-.6, 0, 0], haL: [0, 0, 0], pelvis: [0, 0, 0] }),
      K(.1, { y: -.12, chest: [.42, 0, 0], spine: [.42, 0, 0], shR: [-.9, 0, .85], elR: [-.1, 0, 0], haR: [0, 0, 0], shL: [-.9, 0, -.85], elL: [-.1, 0, 0], haL: [0, 0, 0], pelvis: [0, 0, 0] }),
      K(.22, { y: -.1, chest: [.4, 0, 0], spine: [.42, 0, 0], shR: [-.7, 0, 1.05], elR: [-.2, 0, 0], haR: [0, 0, 0], shL: [-.7, 0, -1.05], elL: [-.2, 0, 0], haL: [0, 0, 0], pelvis: [0, 0, 0] }),
      K(.36, Object.assign({ y: 0 }, REST_UP))] },
    spin: { dur: .42, keys: [
      K(0, { chest: [.1, 0, 0], shR: [-1.45, 0, -1.35], elR: [-.1, 0, 0], haR: [0, 0, 0], shL: [-.4, 0, 1.3], elL: [-.2, 0, 0], haL: [0, 0, 0], hipL: [-.45, 0, .3], knL: [.8, 0, 0], hipR: [-.3, 0, -.3], knR: [.7, 0, 0] }),
      K(.32, { chest: [.1, 0, 0], shR: [-1.45, 0, -1.35], elR: [-.1, 0, 0], haR: [0, 0, 0], shL: [-.4, 0, 1.3], elL: [-.2, 0, 0], haL: [0, 0, 0], hipL: [-.45, 0, .3], knL: [.8, 0, 0], hipR: [-.3, 0, -.3], knR: [.7, 0, 0] }),
      K(.42, { chest: [.05, 0, 0], shR: [-.25, 0, -.15], elR: [-.5, 0, 0], haR: [0, 0, 0], shL: [.05, 0, .18], elL: [-.4, 0, 0], haL: [0, 0, 0], hipL: [-.1, 0, 0], knL: [.2, 0, 0], hipR: [-.1, 0, 0], knR: [.2, 0, 0] })] },
    flip: { dur: .44, keys: [
      K(0, { spine: [.3, 0, 0], shL: [-1.0, 0, .25], elL: [-1.6, 0, 0], shR: [-1.0, 0, -.25], elR: [-1.6, 0, 0], hipL: [-1.6, 0, .1], knL: [2.2, 0, 0], hipR: [-1.5, 0, -.1], knR: [2.1, 0, 0], anL: [.4, 0, 0], anR: [.4, 0, 0] }),
      K(.34, { spine: [.3, 0, 0], shL: [-1.0, 0, .25], elL: [-1.6, 0, 0], shR: [-1.0, 0, -.25], elR: [-1.6, 0, 0], hipL: [-1.6, 0, .1], knL: [2.2, 0, 0], hipR: [-1.5, 0, -.1], knR: [2.1, 0, 0], anL: [.4, 0, 0], anR: [.4, 0, 0] }),
      K(.44, { spine: [.1, 0, 0], shL: [-.2, 0, .9], elL: [-.3, 0, 0], shR: [-.2, 0, -.9], elR: [-.3, 0, 0], hipL: [-.4, 0, .1], knL: [.5, 0, 0], hipR: [-.2, 0, -.1], knR: [.3, 0, 0], anL: [0, 0, 0], anR: [0, 0, 0] })] },
    hurt: { dur: .3, keys: [
      K(0, { chest: [-.35, 0, .12], spine: [-.25, 0, 0], neck: [-.35, 0, 0], shL: [-.5, 0, .9], shR: [-.5, 0, -.9], elL: [-.3, 0, 0], elR: [-.3, 0, 0] }),
      K(.3, { chest: [.05, 0, 0], spine: [.08, 0, 0], neck: [0, 0, 0], shL: [.05, 0, .18], shR: [-.25, 0, -.15], elL: [-.4, 0, 0], elR: [-.5, 0, 0] })] }
  };
  // mirror a right-handed pose to the left hand (for the twin-blade kunoichi)
  function mirror(p) {
    const o = {}; for (const k in p) { const v = p[k]; if (!Array.isArray(v)) { o[k] = v; continue; }
      const m = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k;
      o[m] = [v[0], -v[1], -v[2]]; }
    return o;
  }
  ACT.slash1m = { dur: .3, keys: ACT.slash0.keys.map(k => K(k.t, mirror(k.p))) };

  function sample(act, t) {
    const ks = act.keys; if (t <= ks[0].t) return ks[0].p;
    for (let i = 1; i < ks.length; i++) if (t <= ks[i].t) {
      const a = ks[i - 1], b = ks[i], u = sm((t - a.t) / (b.t - a.t)), o = {};
      for (const k in b.p) { const A = a.p[k], Bv = b.p[k]; if (A == null) { o[k] = Bv; continue; }
        o[k] = Array.isArray(Bv) ? [mix(A[0], Bv[0], u), mix(A[1], Bv[1], u), mix(A[2], Bv[2], u)] : mix(A, Bv, u); }
      return o;
    }
    return ks[ks.length - 1].p;
  }

  class Rig {
    constructor(key, def, root, J, items, chains, chainGroup) {
      Object.assign(this, { key, def, root, J, items, chains, chainGroup });
      this.cur = pose(); this.ph = 0; this.t = 0; this.act = null; this.pitch = 0; this.flip = 0; this.spin = 0;
      this.land = 0; this.landAmt = 0; this.prevMode = 'ground'; this.prevVy = 0;
    }
    play(name, from = 0) {
      if (name === 'slash' || name === 'slash0' || name === 'slash1' || name === 'slash2') {
        let n = name === 'slash' ? 'slash0' : name;
        if (this.def.dual) n = n === 'slash1' ? 'slash1m' : n === 'slash2' ? 'xslash' : 'slash0';
        name = n;
      }
      if (!ACT[name]) return;
      this.act = { name, t: from, dur: ACT[name].dur };
      if (name === 'spin') this.spin = 0;
      if (name === 'flip') this.flip = 0;
    }
    teleport() { for (const c of this.chains) c.ok = false; }
    base(st) {
      const p = pose(), t = this.t, d = this.def;
      const set = (n, x, y, z) => { p[n][0] = x; p[n][1] = y; p[n][2] = z; };
      const m = st.mode;
      if (m === 'ground' || m === 'run') {
        const k = sm(cl(st.spd / 12, 0, 1)), s = Math.sin(this.ph), c = Math.cos(this.ph), id = 1 - k;
        // run cycle
        set('hipL', -1.05 * k * s - .08 * id, 0, .04 * id); set('hipR', 1.05 * k * s - .08 * id, 0, -.04 * id);
        set('knL', .16 * id + k * (.25 + 1.45 * Math.max(0, c)), 0, 0); set('knR', .16 * id + k * (.25 + 1.45 * Math.max(0, -c)), 0, 0);
        set('anL', -.08 * id + k * (.35 * Math.max(0, -c) - .2 * Math.max(0, c)), 0, 0); set('anR', -.08 * id + k * (.35 * Math.max(0, c) - .2 * Math.max(0, -c)), 0, 0);
        set('shL', .95 * k * s + .02 * id, 0, .14 * id + .1 * k); set('shR', -.95 * k * s + .02 * id, 0, -.14 * id - .1 * k);
        set('elL', -(.28 * id + k * (.75 + .5 * Math.max(0, -s))), 0, 0); set('elR', -(.28 * id + k * (.75 + .5 * Math.max(0, s))), 0, 0);
        set('pelvis', 0, .2 * k * s, 0); set('spine', .06 + .32 * k, 0, 0); set('chest', .02 * Math.sin(t * 2.1) * id + .06 * k, -.28 * k * s, 0);
        set('neck', -.12 * k, 0, 0); set('head', -.12 * k, .12 * Math.sin(t * .45) * id, 0);
        p.y = .045 * k * Math.cos(2 * this.ph) - .03 * k;
        // ninja run: at full speed the body leans far forward and both arms trail straight back
        const nr = sm(cl((st.spd - 6) / 5, 0, 1));
        if (nr > 0) {
          // straight back: the whole body tilts from the hips (pelvis), not a hunched spine; head up, arms straight back
          const L = .78;
          const N = { pelvis: [L, .1 * s, 0], spine: [.02, 0, 0], chest: [.04, -.06 * s, 0], neck: [-.38, 0, 0], head: [-.36, 0, 0],
            shL: [1.12 + .04 * s, 0, .12], elL: [0, 0, 0], haL: [.25, 0, 0], shR: [1.12 - .04 * s, 0, -.12], elR: [0, 0, 0], haR: [.25, 0, 0],
            hipL: [-1.15 * s - L - .2, 0, .04], hipR: [1.15 * s - L - .2, 0, -.04] };
          for (const n in N) for (let i = 0; i < 3; i++) p[n][i] = mix(p[n][i], N[n][i], nr);
          p.y -= .14 * nr;
        }
        // character idle personality
        if (id > .01) {
          const I = {};
          if (this.key === 'iga') Object.assign(I, { shR: [-.2, 0, -.2], elR: [-1.05, 0, 0], hipL: [-.15, 0, .1], hipR: [-.05, 0, -.1], knL: [.3, 0, 0] });
          if (this.key === 'koga') Object.assign(I, { shL: [-.5, -.75, 0], elL: [-2.0, 0, 0], shR: [-.56, .75, 0], elR: [-1.92, 0, 0], hipL: [-.05, 0, .12], hipR: [-.05, 0, -.12] });
          if (this.key === 'kuno') Object.assign(I, { pelvis: [0, .15, -.07], chest: [.02, -.15, .05], hipL: [-.25, 0, .05], knL: [.4, 0, 0], hipR: [.02, 0, -.06], shR: [-.35, 0, -.25], elR: [-.6, 0, 0], head: [.05, .25, .08] });
          if (this.key === 'taka') Object.assign(I, { shL: [-.75, 0, .2], elL: [-1.45, 0, 0], haL: [.15, 0, 0], head: [.12, .45, 0], hipL: [-.12, 0, .06] });
          for (const n in I) for (let i = 0; i < 3; i++) p[n][i] = mix(p[n][i], I[n][i], id);
        }
        // walk: an ordinary upright stride at low speed (the run cycle above is only for running)
        const ww = sm(cl(st.spd / 1.2, 0, 1)) * (1 - sm(cl((st.spd - 4) / 3, 0, 1)));
        if (ww > 0) {
          const W = { spine: [.05, 0, 0], chest: [0, -.1 * s, 0], neck: [0, 0, 0], head: [-.02, .05 * s, 0], pelvis: [0, .1 * s, 0],
            hipL: [-.48 * s - .05, 0, .03], hipR: [.48 * s - .05, 0, -.03],
            knL: [.08 + .7 * Math.max(0, c), 0, 0], knR: [.08 + .7 * Math.max(0, -c), 0, 0],
            anL: [-.05 + .15 * Math.max(0, -c), 0, 0], anR: [-.05 + .15 * Math.max(0, c), 0, 0],
            shL: [.38 * s, 0, .1], shR: [-.38 * s, 0, -.1], elL: [-.18 - .15 * Math.max(0, -s), 0, 0], elR: [-.18 - .15 * Math.max(0, s), 0, 0],
            haL: [0, 0, 0], haR: [0, 0, 0] };
          for (const n in W) for (let i = 0; i < 3; i++) p[n][i] = mix(p[n][i], W[n][i], ww);
          p.y = mix(p.y, .022 * Math.cos(2 * this.ph) - .01, ww);
        }
      } else if (m === 'air') {
        const f = cl((2 - st.vy) / 12, 0, 1);
        set('hipL', mix(-1.05, -.3, f), 0, .08); set('knL', mix(1.55, .35, f), 0, 0); set('anL', mix(.35, -.1, f), 0, 0);
        set('hipR', mix(-.35, -.05, f), 0, -.08); set('knR', mix(.85, .2, f), 0, 0); set('anR', mix(.2, -.1, f), 0, 0);
        set('shL', mix(.45, -.25, f), 0, mix(.55, 1.15, f)); set('elL', mix(-.7, -.35, f), 0, 0);
        set('shR', mix(.45, -.25, f), 0, -mix(.55, 1.15, f)); set('elR', mix(-.7, -.35, f), 0, 0);
        set('spine', mix(.18, .05, f), 0, 0); set('head', mix(.1, -.15, f), 0, 0);
      } else if (m === 'glide') {                                       // flying squirrel: body flat under the kite, hands and feet on its corners
        const sw = Math.sin(t * 2.2);
        set('shL', .55, 0, 1.3); set('elL', -.1, 0, 0); set('haL', .4, 0, .2); set('shR', .55, 0, -1.3); set('elR', -.1, 0, 0); set('haR', .4, 0, -.2);
        set('hipL', .45 + .05 * sw, 0, .45); set('knL', .15, 0, 0); set('anL', .7, 0, 0); set('hipR', .45 - .05 * sw, 0, -.45); set('knR', .15, 0, 0); set('anR', .7, 0, 0);
        set('spine', .05, 0, 0); set('chest', 0, 0, .04 * sw); set('neck', -.25, 0, 0); set('head', -.1, 0, 0); set('pelvis', 0, 0, -.04 * sw);
      } else if (m === 'kakure') {                                      // 隠れ身：両手を頭の上へ上げて布の端を持つ（布は顔の上から垂れる）
        const b = Math.sin(t * 1.7) * .02;   // 腕の向きは kakArm が手の置き場所から決める
        set('hipL', -.3, 0, .1); set('knL', .55, 0, 0); set('anL', -.25, 0, 0); set('hipR', -.3, 0, -.1); set('knR', .55, 0, 0); set('anR', -.25, 0, 0);
        set('shL', -2.4 + b, 0, .4); set('shR', -2.4 + b, 0, -.4); set('spine', .03, 0, 0); set('neck', .06, 0, 0); set('head', .08, Math.sin(t * .8) * .12, 0); p.y = -.05;
      } else if (m === 'cling') {
        set('hipL', -1.25, 0, .3); set('knL', 2.0, 0, 0); set('anL', .55, 0, 0); set('hipR', -1.0, 0, -.18); set('knR', 1.7, 0, 0); set('anR', .4, 0, 0);
        set('spine', .35, 0, 0); set('chest', .12, 0, 0); set('shR', -2.35, 0, -.35); set('elR', -.55, 0, 0); set('shL', -1.25, 0, .5); set('elL', -1.15, 0, 0); set('head', -.4, .25, 0);
        p.y = -.25;
      } else if (m === 'hang') {
        set('hipL', -1.45, 0, .25); set('knL', 2.15, 0, 0); set('anL', .6, 0, 0); set('hipR', -.6, 0, -.25); set('knR', 1.6, 0, 0); set('anR', .35, 0, 0);
        set('spine', .55, 0, 0); set('chest', .2, .2, 0); set('neck', -.35, 0, 0); set('head', -.15, 0, 0);
        set('shR', -1.15, 0, -.35); set('elR', -.95, 0, 0); set('haR', .3, 0, 0); set('shL', .35, 0, .45); set('elL', -.45, 0, 0); p.y = -.32;
      } else if (m === 'swim' || m === 'dive') {
        const s = Math.sin(t * 3.4), kk = Math.sin(t * 9);
        set('shL', -1.55 - 1.35 * s, 0, .3); set('elL', -.25 - .55 * Math.max(0, s), 0, 0); set('shR', -1.55 + 1.35 * s, 0, -.3); set('elR', -.25 - .55 * Math.max(0, -s), 0, 0);
        set('hipL', .28 * kk, 0, .05); set('knL', .22 + .22 * Math.max(0, kk), 0, 0); set('hipR', -.28 * kk, 0, -.05); set('knR', .22 + .22 * Math.max(0, -kk), 0, 0);
        set('anL', .55, 0, 0); set('anR', .55, 0, 0); set('neck', -.55, 0, 0); set('head', -.25, 0, 0);
      } else if (m === 'crawl') {                                       // lying flat (the body is pitched face down by st.pitch); commando crawl while moving
        const mv = cl((st.spd || 0) / 1.2, 0, 1), s = Math.sin(this.ph * .9) * mv, sL = Math.max(0, s), sR = Math.max(0, -s);
        set('shL', -2.35 - .45 * s, 0, .55); set('elL', -1.15 + .5 * s, 0, 0); set('haL', .2, 0, 0); set('shR', -2.35 + .45 * s, 0, -.55); set('elR', -1.15 - .5 * s, 0, 0); set('haR', .2, 0, 0);
        set('hipL', -.85 * sL + .05, 0, .12 + .55 * sL); set('knL', .15 + 1.5 * sL, 0, 0); set('anL', .5, 0, 0); set('hipR', -.85 * sR + .05, 0, -.12 - .55 * sR); set('knR', .15 + 1.5 * sR, 0, 0); set('anR', .5, 0, 0);
        set('spine', -.05, .08 * s, 0); set('chest', -.05, 0, 0); set('neck', -.95, 0, 0); set('head', -.3, 0, 0); set('pelvis', 0, -.1 * s, 0); p.y = -.74;
      } else if (m === 'dash') {
        set('shL', -3.0, 0, .12); set('elL', 0, 0, 0); set('shR', -3.0, 0, -.12); set('elR', 0, 0, 0);
        set('hipL', .06, 0, .03); set('hipR', .06, 0, -.03); set('knL', .1, 0, 0); set('knR', .1, 0, 0); set('anL', .7, 0, 0); set('anR', .7, 0, 0); set('neck', -.5, 0, 0);
      } else if (m === 'snork') {                                       // floating on the back, head first; flutter kick while moving
        const s = Math.sin(t * 2.4), mv = cl((st.swim || 0) / 4, 0, 1), kk = Math.sin(t * (4 + 8 * mv)) * (.12 + .32 * mv);
        set('shL', .1, 0, .38 + .14 * s); set('elL', -.35, 0, 0); set('shR', -1.9, 0, .28); set('elR', -1.95, 0, 0);
        set('hipL', kk, 0, .05); set('knL', .15 + .2 * Math.max(0, kk), 0, 0); set('hipR', -kk, 0, -.05); set('knR', .15 + .2 * Math.max(0, -kk), 0, 0);
        set('anL', .6, 0, 0); set('anR', .6, 0, 0); set('neck', -.35, 0, 0); set('head', -.2, 0, 0);
      } else if (m === 'carry') {
        const s = Math.sin(t * 2.2);
        // 鷹が両肩を足で掴んでいる：手は空いている（腕は少し後ろへ流れる）
        set('shL', .35 + .08 * s, 0, .3); set('elL', -.35, 0, 0); set('shR', .35 - .08 * s, 0, -.3); set('elR', -.35, 0, 0); set('haL', 0, 0, 0); set('haR', 0, 0, 0);
        set('hipL', .15 + .22 * s, 0, .06); set('knL', .3 + .15 * Math.max(0, s), 0, 0); set('hipR', -.1 - .22 * s, 0, -.06); set('knR', .4 + .15 * Math.max(0, -s), 0, 0);
        set('anL', .45, 0, 0); set('anR', .45, 0, 0); set('spine', -.06, 0, 0); set('head', .15, 0, 0);
      } else if (m === 'pull') {
        set('shR', -1.6, 0, -.05); set('elR', 0, 0, 0); set('haR', 0, 0, 0); set('shL', .65, 0, .45); set('elL', -.5, 0, 0);
        set('hipL', .35, 0, .08); set('knL', .7, 0, 0); set('hipR', .12, 0, -.08); set('knR', .25, 0, 0); set('anL', .5, 0, 0); set('anR', .4, 0, 0); set('spine', .4, 0, 0); set('head', -.35, 0, 0);
      } else if (m === 'slam') {
        set('shR', -2.9, 0, -.12); set('elR', -.12, 0, 0); set('shL', -2.9, 0, .12); set('elL', -.12, 0, 0);
        set('hipL', -1.35, 0, .15); set('knL', 2.05, 0, 0); set('hipR', -1.2, 0, -.15); set('knR', 1.95, 0, 0); set('spine', .4, 0, 0); set('neck', .2, 0, 0);
      } else if (m === 'dodge') {
        set('spine', .7, 0, 0); set('chest', .15, 0, 0); set('neck', -.45, 0, 0); set('shL', 1.15, 0, .3); set('elL', -.25, 0, 0); set('shR', 1.15, 0, -.3); set('elR', -.25, 0, 0);
        set('hipL', -1.1, 0, .06); set('knL', 1.2, 0, 0); set('anL', .3, 0, 0); set('hipR', .5, 0, -.06); set('knR', .9, 0, 0); set('anR', .45, 0, 0); p.y = -.22;
      } else if (m === 'lunge') {
        set('spine', .55, 0, 0); set('chest', .2, -.3, 0); set('shR', .95, 0, -.35); set('elR', -.4, 0, 0); set('shL', -1.25, 0, .35); set('elL', -.5, 0, 0);
        set('hipL', -1.05, 0, .05); set('knL', .45, 0, 0); set('hipR', .75, 0, -.05); set('knR', 1.05, 0, 0); set('anR', .4, 0, 0); p.y = -.15;
      }
      return p;
    }
    update(dt, st) {
      this.t += dt; const J = this.J, d = this.def;
      // stride phase from distance travelled
      this.ph += st.spd / (2.2 + st.spd * .3) * TAU * dt * (d.step || 1);
      // landing impact
      if (st.mode === 'ground' && this.prevMode === 'air' && this.prevVy < -6) { this.landAmt = cl(-this.prevVy / 24, .25, 1); this.land = .24; }
      this.prevMode = st.mode; this.prevVy = st.vy;
      const b = this.base(st);
      if (this.land > 0) {
        this.land -= dt; const e = this.landAmt * sm(this.land / .24);
        b.hipL[0] -= .75 * e; b.hipR[0] -= .75 * e; b.knL[0] += 1.35 * e; b.knR[0] += 1.35 * e; b.anL[0] -= .5 * e; b.anR[0] -= .5 * e;
        b.spine[0] += .35 * e; b.shL[2] += .4 * e; b.shR[2] -= .4 * e; b.y -= .3 * e;
      }
      // smooth the base pose
      const a = 1 - Math.exp(-dt * 16), cur = this.cur;
      for (const n of JN) for (let i = 0; i < 3; i++) cur[n][i] += (b[n][i] - cur[n][i]) * a;
      cur.y += (b.y - cur.y) * a;
      // action layer on top (sharp, not smoothed)
      const out = pose(); for (const n of JN) for (let i = 0; i < 3; i++) out[n][i] = cur[n][i]; out.y = cur.y;
      let act = this.act, ap = null, w = 0;
      if (st.aim && st.bow) { ap = bowPose(st.aimPitch, 0); w = 1; }
      else if (st.aim) { ap = Object.assign({}, ACT.throw.keys[0].p); ap.shL = [-(1.57 + st.aimPitch), 0, .08]; ap.spine = [-st.aimPitch * .3, -.2, 0]; w = 1; }
      else if (act && act.name === 'loose') { act.t += dt; if (act.t >= act.dur) this.act = act = null; else { const k = act.t / act.dur; ap = bowPose(st.aimPitch || 0, Math.min(1, k * 4)); w = Math.min(1, (act.dur - act.t) / .1); } }
      else if (act) {
        act.t += dt; if (act.t >= act.dur) this.act = act = null;
        else { ap = sample(ACT[act.name], act.t); w = Math.min(1, act.t / .03 + (act.t < .001 ? 1 : 0), (act.dur - act.t) / .08); }
      }
      else if (st.charge) {                                         // 溜め：刃を後ろへ引いて低く構える（溜まるほど深く、少し揺れる）
        const c = st.charge, q = Math.sin(this.t * 40) * .025 * c;
        ap = { spine: [.3 + .1 * c, -.35, 0], chest: [.05, -.45 - .2 * c, 0], pelvis: [0, -.35, 0], neck: [-.2, .35, 0], head: [-.1, .3, 0],
          shR: [-2.75 - .15 * c + q, 0, -.55], elR: [-1.05, 0, 0], haR: [-.3, -1.3, .2], shL: [-2.45 - .15 * c + q, 0, .55], elL: [-1.3, 0, 0], haL: [0, 0, 0],
          hipL: [-.95, 0, .22], knL: [1.25, 0, 0], anL: [-.3, 0, 0], hipR: [.35, 0, -.28], knR: [1.05, 0, 0], anR: [-.1, 0, 0], y: -.3 - .1 * c };
        w = 1;
      }
      if (ap && w > 0) for (const k in ap) { const v = ap[k]; if (k === 'y') { out.y = mix(out.y, v, w); continue; } if (!out[k]) continue; for (let i = 0; i < 3; i++) out[k][i] = mix(out[k][i], v[i], w); }
      if (d.tune) d.tune(out, st, act, this);   // 体つきの違うキャラ（kumo.js の主人公）の手直し
      // apply to joints
      for (const n of JN) J[n].rotation.set(out[n][0], out[n][1], out[n][2]);
      this.kakArm(dt, st);
      // whole-body motion: posture pitch (swimming), flips, spins
      const big = d.big || this.kumo, low = st.mode === 'crawl' && big;   // 頭の大きいキャラの「伏」：べったり寝ると頭が床に埋まるので、はいはいの形
      if (low) { const y = (.22 / d.scale - (d.hipY || .95)) / (d.legK || 1); this.lowY = (this.lowY == null ? out.y : this.lowY) + (y - (this.lowY == null ? out.y : this.lowY)) * (1 - Math.exp(-dt * 14)); out.y = this.lowY; } else this.lowY = null;
      this.pitch += ((low ? 1.08 : st.pitch || 0) - this.pitch) * (1 - Math.exp(-dt * 10));
      let fl = 0, sp = 0;
      if (act && act.name === 'flip') fl = TAU * sm(act.t / .4);
      if (act && act.name === 'spin') sp = TAU * sm(act.t / .34);
      J.body.rotation.set(this.pitch + fl, sp, 0, 'YXZ');
      J.body.position.y = ((d.hipY || .95) + out.y * (d.legK || 1)) * d.scale;
      // props
      const armed = (act && /slash|spin/.test(act.name)) || st.mode === 'slam' || st.mode === 'lunge' || !!st.charge;
      this.items.hand.visible = !!armed && st.mode !== 'kakure'; if (this.items.handL) this.items.handL.visible = !!armed && st.mode !== 'kakure';
      this.items.back.visible = !armed;
      const bowOn = !!st.bow && (!!st.aim || !!(act && act.name === 'loose'));
      this.items.kunai.visible = !bowOn && (!!st.aim || !!(act && act.name === 'throw' && act.t < .07));
      if (this.items.bow) this.items.bow.visible = bowOn && st.mode !== 'kakure';
      if (this.items.perch) this.items.perch.visible = st.perch !== false && !armed && st.mode !== 'carry' && st.mode !== 'kakure';
      // secondary motion
      let top = this.root; for (let i = 0; i < 6 && top.parent && !top.parent.isScene; i++) top = top.parent; top.updateMatrixWorld(true);
      for (const c of this.chains) c.update(Math.min(dt, .033));
    }
    // 隠れ身：両手を頭の上の決まった所へ。頭の大きいキャラは腕が短いので、布の後ろで少し伸ばす
    kakArm(dt, st) {
      const on = st.mode === 'kakure'; this.kk = (this.kk || 0) + ((on ? 1 : 0) - (this.kk || 0)) * (1 - Math.exp(-dt * 14)); if (this.kk < .004 && !on) { if (this.ks) { for (const s of 'LR') this.J['sh' + s].scale.y = this.J['ha' + s].scale.y = 1; this.ks = false; } return; }
      const J = this.J, d = this.def, H = this.kakH || (this.kumo ? [.44, 1.42, .48] : [.42 * d.scale, 1.80 * d.scale, .28 * d.scale]), k = this.kk;
      this.ks = true;
      this.root.updateMatrixWorld(true); const q = this.kq || (this.kq = new T.Quaternion()), v = this.kv || (this.kv = new V()), eu = this.ke || (this.ke = new T.Euler());
      for (const [s, g] of [['L', 1], ['R', -1]]) { const sh = J['sh' + s]; v.set(H[0] * g, H[1] + Math.sin(this.t * 1.7) * .012, H[2]); this.root.localToWorld(v); sh.parent.worldToLocal(v).sub(sh.position); const l = v.length(), L = -J['el' + s].position.y - J['ha' + s].position.y, x = Math.max(1, l / L); v.multiplyScalar(1 / l);
        eu.set(Math.atan2(-v.z, -v.y), 0, Math.asin(cl(v.x, -1, 1))); q.setFromEuler(eu); sh.quaternion.slerp(q, k); q.identity(); J['el' + s].quaternion.slerp(q, k); sh.scale.y = 1 + (x - 1) * k; J['ha' + s].scale.y = 1 / sh.scale.y; }   // 腕だけ縦に伸ばし、手は元の形に戻す
    }
    mouth() { return this.J.head.localToWorld(new V(0, .07, .12)); }
    dispose(scene) { if (this.root.parent) this.root.parent.remove(this.root); if (this.chainGroup.parent) this.chainGroup.parent.remove(this.chainGroup); }
  }

  window.NinjaRig = { env, DEFS, KEYS: Object.keys(DEFS), build, Rig, pose, JN };
})();

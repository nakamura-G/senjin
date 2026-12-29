// 閃迅 — 「雲城の谷」（Ver 1.22〜）。猫耳頭巾の主人公・笠の敵・谷のステージの見た目と読み込み。
// 形は tools/kumo/（Python）で作って art/kumo-chars.bin・art/kumo-stage.bin に入れてある。色はここの専用シェーダーで塗る（画面の色をそのまま出す。他のステージの光・材質には触らない）。
//   Kumo.load() → Promise（最初の1回だけ読む）   Kumo.hero() → NinjaRig と同じ使い方の体   Kumo.foe(type) → Foes.build と同じ使い方の体
//   Kumo.stage(scene) → { boxes, info, tick(dt,cam,pos), dispose() }
(function () {
  const T = THREE, V = T.Vector3, PI = Math.PI, TAU = PI * 2;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
  const C = h => new T.Color(h);   // 画面の色のまま（変換しない）
  let CH = null, ST = null, loading = null;
  const base = (document.currentScript && document.currentScript.src || '').replace(/kumo\.js.*$/, '');
  const VQ = ((document.currentScript && document.currentScript.src.match(/\?v=\d+/)) || [''])[0];   // 部品は画面と同じ版の番号で取る（sw.js）
  async function getBin(u) {   // 中身は gzip で縮めてある（iOS 16.4〜の標準の展開を使う）
    const r = await fetch(base + u + VQ); if (!r.ok) throw new Error(u + ' ' + r.status); let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2);
    if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return parse(b); }
  function parse(b) { const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return { H, b, o: 4 + n, arr(A, d) { return new A(b, 4 + n + d[0], d[1]); } }; }
  function load() { return loading || (loading = Promise.all([getBin('art/kumo-chars.bin'), getBin('art/kumo-stage.bin')]).then(r => { CH = r[0]; ST = r[1]; }).catch(e => { loading = null; throw e; })); }

  // ---- 光：どの材質もこの値を共有する
  const U = {
    sun: { value: new V(.55, .62, .38).normalize() }, sunC: { value: C(0xfff0d8) }, shC: { value: C(0x8f86d6) },
    fogA: { value: C(0xa9c4f0) }, fogB: { value: C(0xc9d6fb) }, fogN: { value: 60 }, fogF: { value: 420 }, t: { value: 0 }, pp: { value: new V() }, ct: { value: C(0xffffff) }, wb: { value: 0 }
  };
  const FOG = `uniform vec3 fogA; uniform vec3 fogB; uniform float fogN; uniform float fogF;
    vec3 haze(vec3 c, vec3 wp, float d){ float f = 1. - exp(-pow(max(0., d - fogN) / fogF, 1.15) * 1.7); float lo = smoothstep(34., -6., wp.y) * smoothstep(18., 90., d) * .55; f = clamp(f + lo * (1. - f), 0., .94); return mix(c, mix(fogB, fogA, clamp(wp.y / 90., 0., 1.)), f); }`;

  // ---- キャラの材質：2段の陰影＋縁の光（骨で曲がる物・曲がらない物）
  const VSC = `#include <common>
    #include <skinning_pars_vertex>
    attribute vec4 col; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying float vM; uniform float ow;
    void main(){
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vN = normalize(mat3(modelMatrix) * objectNormal); vec4 wp = modelMatrix * vec4(transformed, 1.); vW = wp.xyz; vC = col; vM = metal;
      vec4 mv = viewMatrix * wp;
      #ifdef HULL
        vec3 n = normalize(mat3(viewMatrix) * vN); mv.xyz += n * clamp(-mv.z, 1.2, 26.) * ow;
      #endif
      gl_Position = projectionMatrix * mv;
    }`.replace('attribute vec4 col;', 'attribute vec4 col; attribute float metal;');
  const FSC = `uniform vec3 sun; uniform vec3 ct; uniform vec3 emissive; uniform float lit; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying float vM; ${FOG}
    void main(){
      #ifdef HULL
        vec3 h = vC.rgb * .16 + vec3(.035, .025, .075); gl_FragColor = vec4(haze(h + emissive * .5, vW, distance(vW, cameraPosition)), 1.); return;
      #endif
      vec3 N = normalize(vN), E = normalize(cameraPosition - vW); float ao = vC.a, nl = dot(N, sun);
      float k = smoothstep(-.02, .10, nl - (1. - ao) * .55) * lit;
      vec3 c = vC.rgb; vec3 shade = c * vec3(.66, .60, .84) + vec3(.012, .008, .035);
      vec3 col = mix(shade, c * vec3(1.13, 1.07, 1.03) + vec3(.02), k);
      col *= mix(vec3(.60, .52, .74), vec3(1.), smoothstep(.15, .95, ao));
      col = mix(col, col * vec3(.90, .86, 1.02), smoothstep(.4, -.8, N.y) * .8);          // 下を向いた面は少し沈む
      float fr = 1. - max(0., dot(N, E)); float rim = smoothstep(.62, .80, fr) * smoothstep(-.35, .55, N.y + nl * .6) * smoothstep(.3, .8, ao);
      col += (c * .55 + vec3(.20, .17, .34)) * rim * .62;
      if (vM > .5) { vec3 hv = normalize(sun + E); float s = pow(max(0., dot(N, hv)), 18.); col += vec3(1., .95, .85) * smoothstep(.25, .55, s) * .55; col += c * smoothstep(.2, .9, N.y) * .25; }
      gl_FragColor = vec4(haze(col * ct, vW, distance(vW, cameraPosition)) + emissive * vec3(.9, .8, .8), 1.);
    }`;
  function charMat(skin, hull, w = .0030) {
    const m = new T.ShaderMaterial({ vertexShader: VSC, fragmentShader: FSC, defines: hull ? { HULL: '' } : {}, skinning: skin, side: hull ? T.BackSide : T.FrontSide,
      uniforms: { sun: U.sun, ct: U.ct, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF, emissive: { value: new T.Color(0, 0, 0) }, lit: { value: 1 }, ow: { value: w } } });
    m.emissive = m.uniforms.emissive.value; m.toneMapped = false; return m;
  }
  const geoC = {};
  function charGeo(k) {
    if (geoC[k]) return geoC[k]; const D = CH.H[k], g = new T.BufferGeometry(), q = CH.arr(Int16Array, D.p), n = D.nv, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = q[i * 4 + a] * D.s;
    const nn = CH.arr(Int8Array, D.n), nor = new Float32Array(n * 3), met = new Float32Array(n); for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) nor[i * 3 + a] = nn[i * 4 + a] / 127; met[i] = nn[i * 4 + 3] > 0 ? 1 : 0; }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('metal', new T.BufferAttribute(met, 1));
    g.setAttribute('col', new T.BufferAttribute(CH.arr(Uint8Array, D.c), 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(CH.arr(Uint8Array, D.bi), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(CH.arr(Uint8Array, D.bw), 4, true));
    g.setIndex(new T.BufferAttribute(CH.arr(Uint16Array, D.t), 1)); g.boundingSphere = new T.Sphere(new V(0, .8, 0), 1.4); g.userData.keep = true; return geoC[k] = g;
  }
  const JN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];
  function body(k) {
    const root = new T.Group(), b = new T.Group(); root.add(b); const J = { body: b }, HJ = CH.H.J; b.position.y = CH.H.pelvis;
    for (const n of JN) { const j = J[n] = new T.Group(); j.position.fromArray(HJ[n].pos); (HJ[n].par ? J[HJ[n].par] : b).add(j); j.rotation.z = HJ[n].rz; }
    root.updateMatrixWorld(true); const sk = new T.Skeleton(JN.map(n => J[n])), g = charGeo(k), m = charMat(true, false), h = charMat(true, true);
    const me = new T.SkinnedMesh(g, m), hu = new T.SkinnedMesh(g, h); for (const x of [me, hu]) { x.frustumCulled = false; root.add(x); x.bind(sk, new T.Matrix4()); x.userData.noLine = true; } me.castShadow = true; hu.raycast = () => { };
    me.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true });
    for (const n of JN) J[n].rotation.set(0, 0, 0); root.userData.sk = sk; return { root, J, mats: [m, h], me, hu };
  }
  // 骨の無い小物：ArtKit で組んだ形を同じ塗りで
  const propC = {};   // 形は1度だけ作って使い回す（id ごと）
  function prop(id, fn, mats) {
    const wrap = g => { const grp = new T.Group(), a = charMat(false, false), h = charMat(false, true, .0024), m = new T.Mesh(g, a); m.castShadow = true; grp.add(m, new T.Mesh(g, h)); if (mats) mats.push(a, h); return grp; }; if (propC[id]) return wrap(propC[id]);
    const B = ArtKit.builder(); fn(B); const parts = B.geos(), g = ArtKit.merge([].concat(...Object.values(parts))), n = g.attributes.position.count, c = new Float32Array(n * 4), me = new Float32Array(n), mk = parts.metal ? parts.metal.reduce((s, x) => s + x.attributes.position.count, 0) : 0;
    let o = 0; for (const k in parts) for (const q of parts[k]) { const N = q.attributes.position.count; if (k === 'metal') me.fill(1, o, o + N); o += N; }
    for (let i = 0; i < n; i++) { c[i * 4] = g.attributes.color.getX(i); c[i * 4 + 1] = g.attributes.color.getY(i); c[i * 4 + 2] = g.attributes.color.getZ(i); c[i * 4 + 3] = 1; }
    g.setAttribute('col', new T.BufferAttribute(c, 4)); g.setAttribute('metal', new T.BufferAttribute(me, 1)); g.deleteAttribute('color');
    g.userData.keep = true; return wrap(propC[id] = g);
  }
  const K = () => window.ArtKit;
  // 太いひし形のクナイ（柄に布、尻に輪）。+y が切っ先
  function kunaiProp(s = 1) {
    return (() => { const g = prop('kunai', B => { const st = C(0x5c5a78), st2 = C(0x8f8fb4);
      const P = []; const ring = [[.0, .062, 0], [.0, 0, .020], [.0, -.062, 0], [.0, 0, -.020]], tip = [0, .30, 0], tail = [0, -.02, 0], mid = .085;
      const pt = [[.066, mid, 0], [0, mid, .023], [-.066, mid, 0], [0, mid, -.023]]; for (let i = 0; i < 4; i++) { const a = pt[i], b = pt[(i + 1) % 4]; P.push(...a, ...tip, ...b, ...a, ...b, ...tail); }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.computeVertexNormals(); B.add(ge, st, { m: 'metal', ao: 0, paint: (c, x, y, z, nx) => { c.lerp(st2, nx > 0 ? .75 : .1); } });
      B.add(K().lathe([[.001, -.15], [.016, -.15], [.018, -.09], [.015, -.02], [.001, -.015]], 8), C(0x3a3550), { paint: (c, x, y) => { if ((y * 60 % 1 + 1) % 1 < .35) c.multiplyScalar(1.6); } }); B.add(new T.TorusGeometry(.030, .009, 6, 14), st, { m: 'metal', p: [0, -.178, 0] }); }); g.scale.setScalar(s); return g; })();
  }
  function bladeProp() { return prop('blade', B => { const k = K();
    B.add(k.rbox(.036, .19, .030, .010, 2), C(0x7a42c0), { p: [0, -.09, 0], paint: (c, x, y) => { const u = (y * 22 % 1 + 1) % 1, v = Math.abs(((u + x * 14) % 1 + 1) % 1 - .5); if (v < .14) c.setHex(0x2c2440); } });
    B.add(k.rbox(.10, .016, .10, .006, 1), C(0xd9a24e), { m: 'metal', p: [0, .012, 0] }); B.add(k.rbox(.040, .028, .036, .006, 1), C(0xd9a24e), { m: 'metal', p: [0, -.19, 0] });
    const P = [], L = .66, W = .022; const row = (y, w) => [[w, y, 0], [-.004, y, .006], [-w, y, 0], [-.004, y, -.006]]; const a = row(.02, W), b = row(L, W * .95), t = [W * .6, L + .09, 0];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j], ...b[i], ...t, ...b[j]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); B.add(g, C(0xdfe4ff), { m: 'metal', ao: 0, paint: (c, x) => { if (x < -.002) c.setHex(0xa8a6d8); } }); }); }

  // ---- 目（顔の面に貼る）。瞬きは縦に縮める
  const eyeC = {}, eyeM = {};
  function eyes(J, k, big) {
    const E = CH.H.eye[k], out = []; const shp = p => { const id = JSON.stringify(p); return eyeC[id] || (eyeC[id] = Object.assign(shp0(p), { userData: { keep: true } })); }, shp0 = p => new T.ShapeGeometry(new T.Shape(p.map(q => new T.Vector2(q[0], q[1]))), 1);
    const add = (g, pts, c, z) => { const m = new T.Mesh(shp(pts), eyeM[c] || (eyeM[c] = new T.ShaderMaterial({ vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform vec3 c;varying vec3 vW;${FOG} void main(){gl_FragColor=vec4(haze(c,vW,distance(vW,cameraPosition)),1.);}`, side: T.DoubleSide, uniforms: { c: { value: C(c) }, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF } }))); m.position.z = z; g.add(m); return m; };
    const ov = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 22) => { const a = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; a.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return a; };
    for (const sg of [1, -1]) {
      const g = new T.Group(); g.position.set(E.p[0] * sg, E.p[1], E.p[2]); const n = new V(E.n[0] * sg, E.n[1] * .4, E.n[2]).normalize(); g.position.addScaledVector(n, .004); g.quaternion.setFromUnitVectors(new V(0, 0, 1), n); J.head.add(g);
      const lid = new T.Group(); g.add(lid);
      if (big) {
        const f = p => p.map(q => [q[0] * sg, q[1]]);   // 外の端が +x の向きで描き、右目は鏡に
        add(lid, f([[-.044, .030], [-.040, -.018], [-.026, -.036], [0, -.042], [.028, -.036], [.047, -.014], [.053, .014], [.046, .034], [0, .042]]), 0xfdf8f4, 0);
        const ix = -.004 * sg; add(lid, ov(ix, -.001, .0315, .040), 0x231c33, .0008); add(lid, ov(ix, -.006, .0255, .031, PI * 1.08, PI * 1.92), 0x5d4a8c, .0014); add(lid, ov(ix, .004, .015, .021), 0x120e1e, .0020);
        add(lid, ov(ix + .0125, .017, .0085, .0105), 0xffffff, .0027); add(lid, ov(ix - .012, -.020, .0042, .0050), 0xd9ccff, .0027);
        add(lid, f([[-.050, .026], [-.020, .040], [.022, .042], [.054, .029], [.066, .034], [.052, .052], [.015, .060], [-.030, .055], [-.054, .038]]), 0x1a1428, .0032);          // 上まぶたの太い線
        add(g, f([[-.052, .050], [-.010, .064], [.030, .074], [.064, .072], [.062, .088], [.020, .094], [-.022, .084], [-.056, .068]]), 0x241c3c, .0060);                     // 太い眉（内へ少し下がる）
      } else { add(lid, ov(0, 0, .020, .023), 0xfff2e0, 0); add(lid, ov(0, -.001, .0135, .019), 0x1c1830, .001); add(lid, ov(.005, .007, .004, .005), 0xffffff, .002); add(g, [[-.030 * sg, .012], [.034 * sg, .026], [.034 * sg, .040], [-.030 * sg, .028]], 0x1e1a34, .003); }
      out.push(lid);
    }
    return out;
  }

  // ---- 襟巻きの垂れ：点の列（Verlet）をなめらかな一枚の布に。先は燕の尾
  class Tail {
    constructor(anchor, off, o) {
      Object.assign(this, { a: anchor, off, n: 9, len: o.L / 9, w: o.w, ph: o.ph || 0, rest: o.rest.clone().normalize(), sc: o.sc || 1 }); this.p = []; this.q = []; for (let i = 0; i <= this.n; i++) { this.p.push(new V()); this.q.push(new V()); } this.ok = false; this.t = 0;
      const M = this.M = 22, W = this.W = 4, nv = (M + 1) * (W + 1); this.pos = new Float32Array(nv * 3); this.col = new Float32Array(nv * 4); const idx = [];
      const A = C(o.c || 0x7a42c0), D = C(o.c2 || 0x55289a), tmp = new T.Color();
      for (let i = 0; i <= M; i++) for (let j = 0; j <= W; j++) { const u = i / M, v = j / W, e = Math.min(v, 1 - v); tmp.copy(A).lerp(D, .55 * (1 - sm(u * 2.2)) + .25 * (v < .3 ? 1 : 0)); if (o.stripe && u > .80 && u < .86) tmp.setHex(0xb48cf0); const k = (i * (W + 1) + j) * 4; this.col.set([tmp.r, tmp.g, tmp.b, .98], k); if (i < M && j < W) { const a = i * (W + 1) + j, b = a + W + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
      const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); this.nor = new Float32Array(nv * 3); g.setAttribute('normal', new T.BufferAttribute(this.nor, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('col', new T.BufferAttribute(this.col, 4)); g.setAttribute('metal', new T.BufferAttribute(new Float32Array(nv), 1)); g.setIndex(idx);
      const ed = this.ed = new Float32Array(nv * 3); const eg = this.eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ed, 3).setUsage(T.DynamicDrawUsage)); eg.setAttribute('normal', g.attributes.normal); eg.setAttribute('col', g.attributes.col); eg.setAttribute('metal', g.attributes.metal); eg.setIndex(idx);
      const m = charMat(false, false); m.side = T.DoubleSide; m.fragmentShader = m.fragmentShader.replace('vec3 N = normalize(vN)', 'vec3 N = normalize(gl_FrontFacing ? vN : -vN)');
      const e = charMat(false, true, 0); e.side = T.DoubleSide; e.polygonOffset = true; e.polygonOffsetFactor = 3; e.polygonOffsetUnits = 8;
      this.group = new T.Group(); const a1 = new T.Mesh(g, m), a2 = new T.Mesh(eg, e); a1.castShadow = true; a1.frustumCulled = a2.frustumCulled = false; this.group.add(a1, a2); this.mats = [m, e]; this.c = []; for (let i = 0; i <= M; i++) this.c.push(new V());
    }
    reset() { const a = this.a.localToWorld(this.off.clone()), q = new T.Quaternion(); this.a.getWorldQuaternion(q); const d = this.rest.clone().applyQuaternion(q); for (let i = 0; i <= this.n; i++) { this.p[i].copy(a).addScaledVector(d, i * this.len); this.q[i].copy(this.p[i]); } this.ok = true; }
    update(dt) {
      const a = this.a.localToWorld(this.off.clone()); if (!this.ok || a.distanceTo(this.p[0]) > 2.5) this.reset(); this.t += dt; const q = new T.Quaternion(); this.a.getWorldQuaternion(q); const d = this.rest.clone().applyQuaternion(q), side = new V(1, 0, 0).applyQuaternion(q), n = this.n;
      const v0 = Math.min(1, a.distanceTo(this.p[0]) / Math.max(dt, .001) / 8), sp = this.sp = (this.sp || 0) + (v0 - (this.sp || 0)) * (1 - Math.exp(-dt * 7)), wv = .28 + sp * .62; d.set(d.x, mix(-.95, -.05, sp), d.z * mix(.75, 1, sp)); if (d.y < -.5) d.y = Math.max(d.y, -.95); d.normalize(); this.p[0].copy(a); this.q[0].copy(a);
      for (let i = 1; i <= n; i++) {
        const p = this.p[i], o = this.q[i], u = i / n, vx = (p.x - o.x) * .90, vy = (p.y - o.y) * .90, vz = (p.z - o.z) * .90; o.copy(p); p.x += vx; p.y += vy - 3.6 * dt * dt; p.z += vz;
        const w = Math.sin(this.t * (6 + sp * 9) - i * 1.05 + this.ph) * wv * u * dt * .75; p.y += w; p.addScaledVector(side, Math.cos(this.t * (4.5 + sp * 5) - i * .8 + this.ph) * wv * u * dt * .38);
        const k = .11 * (1 - u * .82); p.x += (a.x + d.x * i * this.len - p.x) * k; p.y += (a.y + d.y * i * this.len - p.y) * k; p.z += (a.z + d.z * i * this.len - p.z) * k;
      }
      for (let it = 0; it < 4; it++) for (let i = 1; i <= n; i++) { const A = this.p[i - 1], B = this.p[i], x = B.x - A.x, y = B.y - A.y, z = B.z - A.z, l = Math.hypot(x, y, z) || 1e-6, f = this.len / l; B.set(A.x + x * f, A.y + y * f, A.z + z * f); }
      // なめらかな中心線 → 幅のある布（幅の向きは横＋少しねじれ）
      const M = this.M, W = this.W, tg = new V(), sd = new V(), up = new V(), P = this.p; for (let i = 0; i <= M; i++) { const f = i / M * n, k = Math.min(n - 1, f | 0), t = f - k, a0 = P[Math.max(0, k - 1)], a1 = P[k], a2 = P[k + 1], a3 = P[Math.min(n, k + 2)], t2 = t * t, t3 = t2 * t; for (const x of ['x', 'y', 'z']) this.c[i][x] = .5 * (2 * a1[x] + (a2[x] - a0[x]) * t + (2 * a0[x] - 5 * a1[x] + 4 * a2[x] - a3[x]) * t2 + (3 * a1[x] - a0[x] - 3 * a2[x] + a3[x]) * t3); }
      const vup = new V(0, 1, 0);
      for (let i = 0; i <= M; i++) {
        const u = i / M; tg.subVectors(this.c[Math.min(M, i + 1)], this.c[Math.max(0, i - 1)]).normalize(); 
        // 帯は風に立つ：縦の幅が主で、少し横へ倒れる
        sd.copy(vup).addScaledVector(tg, -tg.dot(vup)); if (sd.lengthSq() < .04) sd.copy(side); sd.normalize(); up.crossVectors(tg, sd); const tw = .55 + .45 * Math.sin(this.t * 2.3 - u * 3.4 + this.ph) + (1 - u) * .5; sd.applyAxisAngle(tg, tw * .8); up.crossVectors(sd, tg).normalize();
        const w = this.w * this.sc * (.42 + .58 * sm(u * 2.4)) * (1 - .10 * sm((u - .75) * 4)), ew = .011 * this.sc;
        for (let j = 0; j <= W; j++) {
          const v = j / W * 2 - 1, cup = (1 - v * v) * w * .16 * Math.sin(this.t * 3 - u * 5 + this.ph), o = (i * (W + 1) + j) * 3; let ex = 0; if (u > .78) ex = (Math.abs(v) - .5) * .20 * this.sc * sm((u - .78) / .22);   // 燕尾
          const x = this.c[i].x + sd.x * v * w / 2 + up.x * cup + tg.x * ex, y = this.c[i].y + sd.y * v * w / 2 + up.y * cup + tg.y * ex, z = this.c[i].z + sd.z * v * w / 2 + up.z * cup + tg.z * ex; this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
          const sv = Math.sign(v) * (Math.abs(v) > .9 ? 1 : 0) * ew, st = i === M ? ew * 1.4 : 0; this.ed[o] = x + sd.x * sv + tg.x * st; this.ed[o + 1] = y + sd.y * sv + tg.y * st; this.ed[o + 2] = z + sd.z * sv + tg.z * st; this.nor[o] = up.x + sd.x * v * .35; this.nor[o + 1] = up.y + sd.y * v * .35; this.nor[o + 2] = up.z + sd.z * v * .35;
        }
      }
      this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = this.eg.attributes.position.needsUpdate = true;
    }
  }

  // ---- 主人公
  const HS = 1.12;   // 大きさ
  function heroTune(out, st, act, rig) {
    // 頭が大きく腰まわりが太いので、腕を少し外へ。前へ倒れる走りは頭を起こして前を見る
    for (const [k, s] of [['shL', 1], ['shR', -1]]) { const up = cl(-out[k][0] / 1.4, 0, 1), back = cl(out[k][0] / 1.0, 0, 1); out[k][2] += s * (.42 * (1 - up) + .10 * up + .10 * back); }
    out.pelvis[0] *= .74; out.spine[0] *= .8; out.head[0] *= .72; out.neck[0] *= .72;
    for (const k of ['hipL', 'hipR']) out[k][2] += (k === 'hipL' ? 1 : -1) * .07;
    if (st.mode === 'ground' && st.spd < .5 && !act) { const t = rig.t; out.chest[0] += Math.sin(t * 2.1) * .025; out.head[2] += Math.sin(t * .9) * .03; }
    // 狙い：クナイを前へまっすぐ突き出し、反対の腕は後ろへ（画像の構え）
    const it = rig.items && rig.items.kunai; if (it) { const am = !!st.aim; it.rotation.x = am ? PI : PI / 2; it.position.set(0, am ? -.075 : -.06, am ? .01 : .02);
      if (am) { const p = st.aimPitch || 0, set = (n, x, y, z) => { out[n][0] = x; out[n][1] = y; out[n][2] = z; }; set('chest', .06, .20, 0); set('spine', .12 - p * .3, .06, 0); set('pelvis', .08, .05, 0); set('neck', -.06, -.14, 0); set('head', -.10 - p * .4, -.14, 0); set('shR', -(1.60 + p), 0, -.40); set('elR', -.06, 0, 0); set('haR', 0, 0, 0); set('shL', .75, 0, .62); set('elL', -.55, 0, 0); } }
    // 瞬き
    const e = rig.eyes; if (e) { rig.bk = (rig.bk == null ? 2 : rig.bk) - (rig.t - (rig.bt || rig.t)); rig.bt = rig.t; if (rig.bk < 0) rig.bk = 1.8 + Math.random() * 3.2; const c = rig.bk < .13 ? .08 : act && act.name === 'hurt' ? .3 : st.mode === 'kakure' && st.peek > .6 ? .08 : 1; for (const g of e) g.scale.y = c; }
  }
  function hero() {
    const b = body('hero'), J = b.J, d = Object.assign({}, NinjaRig.DEFS.iga, { scale: HS, hipY: CH.H.pelvis, legK: .40, step: 1.45, tune: heroTune }); J.body.scale.setScalar(HS);
    const items = {}, G = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }, mats = b.mats;
    items.hand = G(J.haR, 0, -.055, .02); items.hand.rotation.set(PI / 2 - .45, 0, 0); items.hand.add(bladeProp());
    items.back = G(J.pelvis, .02, .045, -.205); items.back.rotation.z = 1.86;    // 腰の後ろの柄（抜いている間は消える）
    items.back.add(prop('hilt', B => { const k = K(); B.add(k.rbox(.044, .20, .036, .012, 2), C(0x7a42c0), { p: [0, -.165, 0], paint: (c, x, y) => { const u = ((y * 24 + x * 12) % 1 + 1) % 1, w = ((y * 24 - x * 12) % 1 + 1) % 1; if (u < .22 || w < .22) c.setHex(0x33265e); } }); B.add(k.rbox(.092, .015, .070, .006, 1), C(0xd9a24e), { m: 'metal', p: [0, -.058, 0] }); B.add(k.rbox(.050, .034, .042, .010, 1), C(0xd9a24e), { m: 'metal', p: [0, -.27, 0] }); }));
    items.kunai = G(J.haR, 0, -.06, .02); items.kunai.rotation.set(PI / 2, 0, 0); { const k = kunaiProp(1.25); k.position.y = .16; items.kunai.add(k); }
    const chains = [new Tail(J.chest, new V(.09, .175, -.185), { L: 1.18, w: .235, rest: new V(.10, -.10, -1), sc: HS }), new Tail(J.chest, new V(.12, .145, -.19), { L: .92, w: .150, rest: new V(.42, -.45, -1), ph: 1.9, sc: HS, c: 0x6535aa, c2: 0x44207e })];
    const cg = new T.Group(); for (const c of chains) cg.add(c.group); const rig = new NinjaRig.Rig('iga', d, b.root, J, items, chains, cg); rig.eyes = eyes(J, 'hero', true); rig.kumo = true; rig.mats = mats; const dp = rig.dispose; rig.dispose = function () { dp.call(this); for (const c of chains) { c.g.dispose(); c.eg.dispose(); c.mats.forEach(m => m.dispose()); } mats.forEach(m => m.dispose()); if (b.root.userData.sk.dispose) b.root.userData.sk.dispose(); }; return rig;
  }

  // ---- 笠の敵。mode は foes.js と同じ名前
  function foe(type) {
    const cap = type === 'kasaO', k = cap ? 'oyabun' : 'foe', b = body(k), J = b.J, s = cap ? 1.42 : .98; J.body.scale.setScalar(s); const ey = eyes(J, 'foe', false).map(l => l.parent), extra = []; b.me.frustumCulled = b.hu.frustumCulled = true;
    const P = NinjaRig.pose, G = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }, mats = b.mats, bow = type === 'kasaY'; let hand = null, hl = null, ph = Math.random() * 6, t = Math.random() * 9, fall = -1, base = CH.H.pelvis;
    const cur = P(), fake = Object.create(NinjaRig.Rig.prototype); Object.assign(fake, { key: 'x', def: {}, ph: 0, t: 0 });
    if (bow) { hl = G(J.haL, 0, -.05, .02); hl.add(prop('bow', B => { const kk = K(); B.add(kk.tube([[0, .52, -.13], [0, .30, .01], [0, 0, .03], [0, -.30, .01], [0, -.52, -.13]], [.018, .014], 6, 16), C(0x8a4a36)); B.add(kk.tube([[0, .50, -.13], [0, -.50, -.13]], [.004, .004], 4, 2), C(0xf0e6d8)); }, mats)); hl.rotation.x = PI / 2; }
    else { hand = G(J.haR, 0, -.055, .02); hand.add(prop(cap ? 'yari' : 'katana', B => { const kk = K(), L = cap ? .95 : .52; if (cap) { B.add(kk.lathe([[.001, -.55], [.020, -.55], [.018, .95], [.001, .95]], 8), C(0x7a4634)); B.add(kk.lathe([[.030, .90], [.040, .94], [.030, .99]], 8), C(0xd9a24e), { m: 'metal' }); B.add(kk.lathe([[.001, 1.42], [.050, 1.10], [.026, .98], [.001, .97]], 8), C(0xd5daf5), { m: 'metal', s: [1, 1, .5] }); B.add(kk.blob(.07, { seed: 3, amp: .3, det: 1 }), C(0x7a42c0), { p: [0, .86, 0], s: [1, 1.2, 1] }); }
      else { B.add(kk.rbox(.036, .17, .030, .010, 1), C(0x33306a), { p: [0, -.06, 0] }); B.add(kk.rbox(.085, .014, .085, .005, 1), C(0xc08a4a), { m: 'metal', p: [0, .03, 0] }); B.add(kk.rbox(.034, L, .010, .003, 1), C(0xd5daf5), { m: 'metal', p: [0, .04 + L / 2, 0] }); } }, mats)); }
    for (const h of [hand, hl]) if (h) extra.push(h.children[0].children[1]);
    const A = (o, n, x, y, z) => { o[n][0] = x; o[n][1] = y; o[n][2] = z; };
    function update(dt, st) {
      const dd = b.root.position.distanceTo(U.pp.value), nr = dd < 34; b.hu.visible = nr; b.me.castShadow = nr; for (const e of ey) e.visible = dd < 24; for (const e of extra) e.visible = nr;   // 遠い敵は輪郭線・目・影を省く
      t += dt; const md = st.mode, sp = st.spd || 0; if (fall >= 0) { fall += dt; const q = Math.min(1, fall / .45); b.root.rotation.x = -1.5 * sm(q); J.body.position.y = (base - .18 * q) * s; return; }
      ph += sp / (2.2 + sp * .3) * TAU * dt * 1.5; fake.ph = ph; fake.t = t; const o = fake.base({ mode: 'ground', spd: Math.min(sp, 7), vy: 0 }); for (const [q, g] of [['shL', 1], ['shR', -1]]) o[q][2] += g * .45; o.pelvis[0] *= .6;
      if (sp > 4) { A(o, 'shR', .7, 0, -.6); A(o, 'shL', .7, 0, .6); }
      if (md === 'idle') { o.head[1] += Math.sin(t * .6) * .35; o.y += Math.sin(t * 2) * .012; } if (cap && md !== 'wind' && md !== 'strike' && sp < 4) { A(o, 'shR', -.35, 0, -1.05); A(o, 'elR', -.95, 0, 0); }
      if (md === 'wind') { A(o, 'spine', -.18, -.25, 0); A(o, 'shR', cap ? .5 : -2.7, 0, -.35); A(o, 'elR', cap ? -1.2 : -.6, 0, 0); A(o, 'shL', -1.1, 0, .3); }
      if (md === 'strike') { A(o, 'spine', .45, .3, 0); A(o, 'shR', cap ? -1.45 : -.95, 0, .05); A(o, 'elR', 0, 0, 0); A(o, 'shL', .6, 0, .7); A(o, 'hipL', -.6, 0, .1); A(o, 'hipR', .5, 0, -.1); }
      if (md === 'aim' || md === 'shoot') { A(o, 'chest', 0, -.35, 0); A(o, 'shL', -1.5, 0, -.15); A(o, 'elL', 0, 0, 0); A(o, 'shR', -1.4, 0, .1); A(o, 'elR', md === 'aim' ? -2.1 : -1.1, 0, 0); A(o, 'neck', 0, .3, 0); }
      if (md === 'guard') { A(o, 'shR', -1.3, 0, .45); A(o, 'elR', -.8, 0, 0); A(o, 'shL', -1.2, 0, -.3); }
      if (md === 'horn') { A(o, 'shR', -2.5, 0, -.5); A(o, 'shL', -.5, 0, .5); A(o, 'neck', -.3, 0, 0); }
      if (md === 'throw') { A(o, 'shR', -2.6, 0, -.4); A(o, 'elR', -1, 0, 0); }
      if (md === 'look') { o.head[1] = Math.sin(t * 1.5) * .9; o.chest[1] = Math.sin(t * 1.5) * .25; A(o, 'shR', -2.3, 0, .25); A(o, 'elR', -1.5, 0, 0); }
      if (md === 'stun' || md === 'blind') { const w = Math.sin(t * 9) * .18; A(o, 'spine', .25, 0, w); A(o, 'neck', .2, 0, -w * 1.4); A(o, 'shL', -.3, 0, 1.1 + w); A(o, 'shR', -.3, 0, -1.1 + w); }
      if (md === 'sleep') { A(o, 'hipL', -1.5, 0, .3); A(o, 'hipR', -1.5, 0, -.3); A(o, 'spine', .4, 0, 0); A(o, 'neck', .5, 0, 0); o.y = -.62; }
      const a = 1 - Math.exp(-dt * (md === 'strike' ? 30 : 13)); for (const n of JN) { for (let i = 0; i < 3; i++) cur[n][i] += (o[n][i] - cur[n][i]) * a; J[n].rotation.set(cur[n][0], cur[n][1], cur[n][2]); } cur.y += (o.y - cur.y) * a; J.body.position.y = (base + cur.y * .4) * s;
      if (hand) { const tg = md === 'wind' ? (cap ? 1.5 : -.3) : md === 'strike' ? 1.6 : md === 'guard' ? .3 : cap ? .12 : sp > 3 ? 2.6 : 2.3, now = cur.shR[0] + cur.elR[0] + cur.spine[0]; hand.rotation.x += (tg - now - hand.rotation.x) * a; if (cap) hand.rotation.z += ((md === 'strike' || md === 'wind' ? 0 : .85) - hand.rotation.z) * a; }
    }
    return { root: b.root, update, mats, fall() { fall = 0; }, dispose() { for (const m of mats) m.dispose(); if (b.root.userData.sk.dispose) b.root.userData.sk.dispose(); }, h: 1.6 * s };
  }
  // ================= ステージ =================
  // 種類（法線の4つ目）：0岩 1草 2木目x 3瓦 4無地 5灯り 6石垣 7布 8木目y 9木目z
  const VSS = `#include <common>
    #include <shadowmap_pars_vertex>
    attribute vec4 col; attribute float kind; attribute float sv; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying float vK; varying float vS;
    void main(){ vec3 transformed = position; vec3 transformedNormal = normalize(normalMatrix * normal); vec4 worldPosition = modelMatrix * vec4(position, 1.); vN = normal; vW = worldPosition.xyz; vC = col; vK = kind; vS = sv;
      #include <shadowmap_vertex>
      gl_Position = projectionMatrix * viewMatrix * worldPosition; }`;
  const SHP = `
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec3 sun; uniform vec3 pp; uniform float t; ${FOG}
    float sunAt(float baked){ float d = length((vW - pp).xz); float k = smoothstep(26., 40., d); return k > .99 ? baked : mix(getShadowMask(), baked, k); }`;
  const FSS = `varying vec4 vC; varying vec3 vN; varying vec3 vW; varying float vK; varying float vS; uniform sampler2D det; ${SHP}
    float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec3 N = normalize(vN), W = vW, c = vC.rgb; float ao = vC.a, d = distance(vW, cameraPosition), K = floor(vK + .5); vec3 a = abs(N); float nearF = 1. - smoothstep(40., 130., d);
      if (K == 5.) { float f = .92 + .08 * sin(t * 7. + W.x * 3. + W.z * 5.); vec3 g = mix(c, vec3(1., .93, .72), .35) * (1.05 * f); gl_FragColor = vec4(haze(g, vW, d * .55), 1.); return; }
      vec2 side = a.x > a.z ? W.zy : W.xy; float hl = 0.;
      if (K == 0.) { vec2 q = a.y > .7 ? W.xz : side; float s1 = texture2D(det, q * .045).r, s2 = texture2D(det, q * .17 + .3).r; float s = (s1 - .5) * .55 + (s2 - .5) * .42 * (.35 + .65 * nearF); c *= 1. + s; c = mix(c, c * vec3(.93, .92, 1.10), clamp(-s * 2., 0., 1.)); }
      else if (K == 1.) { float s1 = texture2D(det, W.xz * .06).b, s2 = texture2D(det, W.xz * .21 + .4).b; float s = (s1 - .5) * .42 + (s2 - .5) * .34 * nearF; c *= 1. + s; c = mix(c, c * vec3(1.08, 1.04, .80), clamp(s * 1.6, 0., 1.)); }
      else if (K == 2. || K == 8. || K == 9.) { vec2 q = K == 2. ? (a.y > .6 ? W.xz : a.z > .6 ? W.xy : W.zy) : K == 9. ? (a.y > .6 ? W.zx : a.x > .6 ? W.zy : W.xy) : (a.x > .6 ? W.yz : W.yx); float s = texture2D(det, q * vec2(.11, .30)).g - .5; c *= 1. + s * .60 * (.4 + .6 * nearF); c = mix(c, c * vec3(.90, .86, 1.04), clamp(-s * 1.8, 0., 1.)); }
      else if (K == 3.) { float u = (a.x > a.z ? W.z : W.x) * 1.9, r = W.y * 2.2; float w = abs(fract(u) - .5) * 2.; float f = 1. - smoothstep(35., 170., d); c *= mix(1., .70 + .52 * smoothstep(.15, .75, w), f * .95 + .05); c *= 1. - .18 * f * step(.82, fract(r)); hl = f * smoothstep(.72, .95, w) * .22; }
      else if (K == 6.) { float row = floor(W.y / 1.15), o = h1(vec2(row, 3.)); float u = (a.x > a.z ? W.z : W.x) / 1.7 + o * 3.; vec2 id = vec2(floor(u), row); vec2 f = vec2(fract(u), fract(W.y / 1.15)); float e = min(min(f.x, 1. - f.x) * 1.7, min(f.y, 1. - f.y) * 1.15); float n = 1. - smoothstep(60., 200., d); c *= mix(1., (.84 + .32 * h1(id)) * (.62 + .38 * smoothstep(.02, .10, e)), .35 + .65 * n); c *= 1. + (texture2D(det, side * .11).r - .5) * .4 * nearF; }
      else if (K == 7.) { c *= 1. + (texture2D(det, side * vec2(.3, .12)).g - .5) * .18; }
      else c *= 1. + (texture2D(det, side * .09).r - .5) * .16 * nearF;
      float nl = dot(N, sun), s = sunAt(vS), k = smoothstep(-.02, .34, nl) * s;
      float sky = N.y * .5 + .5; vec3 amb = mix(vec3(.52, .46, .66), vec3(.76, .75, .97), sky);
      vec3 col = c * (amb * mix(.62, 1.02, smoothstep(.05, .95, ao)) + vec3(.62, .54, .30) * k);
      col = mix(col, col * vec3(.80, .74, .98), (1. - smoothstep(.10, .70, ao)) * .8); col += c * hl * k;
      // 灯籠のあかり
      col += c * vec3(1.0, .55, .20) * lampAt(vW, N);
      gl_FragColor = vec4(haze(col, vW, d), 1.);
    }`.replace('void main(){', `uniform vec4 lamp[6]; float lampAt(vec3 p, vec3 n){ float s = 0.; for (int i = 0; i < 6; i++) { vec3 v = lamp[i].xyz - p; float d = length(v), r = lamp[i].w; s += pow(max(0., 1. - d / (r * 1.7)), 2.) * (.35 + .65 * max(0., dot(n, v / max(d, .01)))); } return s * 1.15; }
    void main(){`);
  const VSL = `#include <common>
    #include <shadowmap_pars_vertex>
    attribute vec4 col; attribute float kind; uniform float t; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vU;
    void main(){ vec4 w0 = modelMatrix * vec4(position, 1.); float hgt = kind > .5 && kind < 1.5 ? fract(uv.y * 2.) : kind > 1.5 ? 1. - fract(uv.y * 2.) : .5; vec3 off = vec3(sin(t * 1.6 + w0.x * .35 + w0.z * .22), sin(t * 2.3 + w0.x * .8) * .3, cos(t * 1.3 + w0.z * .4)) * (.02 + .11 * hgt); vec3 transformed = position + off; vec3 transformedNormal = normalize(normalMatrix * normal); vec4 worldPosition = modelMatrix * vec4(transformed, 1.); vN = normal; vW = worldPosition.xyz; vC = col; vU = uv;
      #include <shadowmap_vertex>
      gl_Position = projectionMatrix * viewMatrix * worldPosition; }`;
  const FSL = `varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vU; uniform sampler2D leaf; ${SHP}
    void main(){ vec4 x = texture2D(leaf, vU); if (x.a < .5) discard; float d = distance(vW, cameraPosition); vec3 N = normalize(vN); float nl = dot(N, sun), s = sunAt(1.); float k = smoothstep(-.25, .55, nl) * mix(.35, 1., s);
      float v = x.r * 1.12; vec3 c = vC.rgb * mix(.62, 1.22, v); vec3 sh = c * vec3(.62, .62, .88); vec3 li = c * vec3(1.14, 1.12, .92) + vec3(.03, .03, 0.); vec3 col = mix(sh, li, k); col = mix(col, li * 1.12, smoothstep(.72, .95, v) * k * .5);
      gl_FragColor = vec4(haze(col, vW, d), 1.); }`;
  const VSF = `attribute float side; varying vec2 vU; varying vec3 vW; varying float vS; void main(){ vU = uv; vS = side; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FSF = `uniform float t; uniform float len; varying vec2 vU; varying vec3 vW; ${FOG}
    float h(float n){ return fract(sin(n) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float n = i.x + i.y * 57.; return mix(mix(h(n), h(n + 1.), f.x), mix(h(n + 57.), h(n + 58.), f.x), f.y); }
    void main(){ float y = vU.y * len, x = vU.x; float sp = t * 13.; float a = ns(vec2(x * 13., (y - sp) * .10)), b = ns(vec2(x * 30. + 7., (y - sp * 1.25) * .16)), e = min(x, 1. - x);
      float v = a * .6 + b * .4; vec3 c = mix(vec3(.50, .66, .95), vec3(.72, .85, 1.), smoothstep(.34, .42, v)); c = mix(c, vec3(.97, .99, 1.), smoothstep(.54, .60, v)); c = mix(c, vec3(1.), smoothstep(.16, .04, e + (a - .5) * .12) * .8); c = mix(vec3(1.), c, smoothstep(0., 2.2, y));
      float al = smoothstep(.0, .05, e + (b - .5) * .07) * mix(.96, .80, smoothstep(.4, .7, v)); al *= 1. - smoothstep(.80, 1., vU.y); gl_FragColor = vec4(haze(c, vW, distance(vW, cameraPosition)), al); }`;

  function img(d, mime = 'image/webp') { return new Promise((ok, ng) => { const u = URL.createObjectURL(new Blob([ST.arr(Uint8Array, d)], { type: mime })), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => ng(new Error('絵を開けない')); i.src = u; }); }
  let TX = null;
  async function textures() {
    if (TX) return TX; const H = ST.H, [d, l, p, s] = await Promise.all([img(H.detail), img(H.leafT), img(H.puff), img(H.sky)]);
    const tx = (i, rep, o = {}) => { const t = new T.Texture(i); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; Object.assign(t, o); t.needsUpdate = true; return t; };
    return TX = { det: tx(d, true), leaf: tx(l, false, { minFilter: T.LinearMipmapLinearFilter }), puff: tx(p), sky: tx(s, false, { wrapS: T.RepeatWrapping, generateMipmaps: false, minFilter: T.LinearFilter }) };
  }
  let MT = null;
  function mats() {
    if (MT) return MT; const L = () => T.UniformsUtils.merge([T.UniformsLib.lights]), sh = { sun: U.sun, pp: U.pp, t: U.t, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF }; U.lamp = { value: Array.from({ length: 6 }, () => new T.Vector4(0, -999, 0, 1)) };
    const solid = new T.ShaderMaterial({ vertexShader: VSS, fragmentShader: FSS, lights: true, uniforms: Object.assign(L(), sh, { det: { value: TX.det }, lamp: U.lamp }) });
    const leaf = new T.ShaderMaterial({ vertexShader: VSL, fragmentShader: FSL, lights: true, side: T.DoubleSide, uniforms: Object.assign(L(), sh, { leaf: { value: TX.leaf } }) });
    const leafD = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: TX.leaf, alphaTest: .5, side: T.DoubleSide }); leafD.map = null; leafD.alphaMap = null; leafD.onBeforeCompile = s => { s.uniforms.leaf = { value: TX.leaf }; s.vertexShader = 'varying vec2 vLU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLU = uv;'); s.fragmentShader = 'varying vec2 vLU; uniform sampler2D leaf;\n' + s.fragmentShader.replace('void main() {', 'void main() { if (texture2D(leaf, vLU).a < .5) discard;'); }; leafD.alphaTest = 0;
    return MT = { solid, leaf, leafD };
  }
  function geoOf(c, leaf) {
    const g = new T.BufferGeometry(), q = ST.arr(Int16Array, c.p), n = q.length / 4, pos = new Float32Array(n * 3), k = new Float32Array(n), nn = ST.arr(Int8Array, c.n), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] = q[i * 4 + a] / 200; nor[i * 3 + a] = nn[i * 4 + a] / 127; } k[i] = nn[i * 4 + 3]; }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('kind', new T.BufferAttribute(k, 1)); g.setAttribute('col', new T.BufferAttribute(ST.arr(Uint8Array, c.c), 4, true)); if (leaf) g.setAttribute('uv', new T.BufferAttribute(ST.arr(Uint16Array, c.u), 2, true)); else g.setAttribute('sv', new T.BufferAttribute(ST.arr(Uint8Array, c.s), 1, true));
    g.setIndex(new T.BufferAttribute(ST.arr(Uint16Array, c.t), 1)); g.computeBoundingSphere(); return g;
  }
  // シーンに置く。add(o) は後で片付く物として足す関数
  function stage(add) {
    const H = ST.H, m = mats(), root = new T.Group(); U.sun.value.fromArray(H.sun); U.ct.value.setHex(0xffffff); U.fogN.value = 45; U.fogF.value = 400; const near = [];
    for (const c of H.solid) { const o = new T.Mesh(geoOf(c, false), m.solid); o.position.fromArray(c.o); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); near.push(o); root.add(o); }
    for (const c of H.leaf) { const o = new T.Mesh(geoOf(c, true), m.leaf); o.position.fromArray(c.o); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = m.leafD; o.matrixAutoUpdate = false; o.updateMatrix(); near.push(o); root.add(o); }
    // 空：ぐるり一周の絵
    const sky = new T.Mesh(new T.SphereGeometry(600, 40, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { s: { value: TX.sky } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D s;varying vec3 d;void main(){vec3 n=normalize(d);float el=degrees(asin(clamp(n.y,-1.,1.)));float u=atan(n.x,-n.z)/6.2831853+.5;gl_FragColor=vec4(texture2D(s,vec2(u,clamp((el+10.)/90.,.004,.996))).rgb,1.);}' })); sky.renderOrder = -5; sky.frustumCulled = false; root.add(sky);
    // 雲の海の底（遠くで空へ溶ける）
    const sea = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({ depthWrite: true, uniforms: { a: U.fogB, t: U.t, det: { value: TX.det } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'uniform vec3 a;uniform float t;uniform sampler2D det;varying vec3 w;void main(){float n=texture2D(det,w.xz*.0016+t*.0006).b*.5+texture2D(det,w.xz*.0043-t*.0009).b*.5;vec3 c=mix(vec3(.74,.75,.96),vec3(.99,.985,1.),smoothstep(.40,.60,n));gl_FragColor=vec4(mix(c,vec3(.768,.87,.984),smoothstep(160.,520.,distance(w,cameraPosition))),1.);}' })); sea.rotation.x = -PI / 2; sea.position.y = 1.5; root.add(sea);
    // 雲のかたまり（カメラを向く板。奥から順に描く）
    const pv = 'uniform vec3 ct;uniform vec2 sz;varying vec2 u;varying vec3 vW;void main(){u=uv;vec4 m=viewMatrix*vec4(ct,1.);m.xy+=position.xy*sz;vW=ct;vW.y+=position.y*sz.y;gl_Position=projectionMatrix*m;}', pf = `uniform sampler2D p;uniform float k;uniform float o;varying vec2 u;varying vec3 vW;${FOG} void main(){vec4 c=texture2D(p,vec2((u.x+k)/3.,u.y));float d=distance(vW,cameraPosition);float a=c.a*o*smoothstep(7.,24.,d);if(a<.01)discard;gl_FragColor=vec4(haze(c.rgb*vec3(.985,.98,1.),vW+vec3(0.,40.,0.),d*.6),a);}`;
    const pg = new T.PlaneGeometry(1, 1), cl2 = []; for (const [x, y, z, s, k, o] of H.clouds) { const mt = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: pv, fragmentShader: pf, uniforms: { ct: { value: new V(x, y, z) }, sz: { value: new T.Vector2(s, s) }, p: { value: TX.puff }, k: { value: k }, o: { value: o }, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF } }), me = new T.Mesh(pg, mt); me.position.set(x, y, z); me.frustumCulled = false; root.add(me); cl2.push({ m: mt, x, y, z, o: me, v: .25 + (k + 1) * .13, big: o > .9 }); }
    // 滝
    const fm = []; for (const [x, y, z, w, y1, dx, dz] of H.falls) { const h = y - y1, n = 18, P = [], UV = [], S = [], I = [], tx = -dz, tz = dx, l = Math.hypot(dx, dz); for (let i = 0; i <= n; i++) { const v = i / n, d = h * v, out = Math.min(2.6, Math.sqrt(d) * .55), ww = w * (1 + v * .35) / 2; for (let j = 0; j <= 4; j++) { const q = j / 4 * 2 - 1; P.push(x + tx / l * q * ww + dx / l * (out + (1 - q * q) * .5), y - d, z + tz / l * q * ww + dz / l * (out + (1 - q * q) * .5)); UV.push(j / 4, v); if (i < n && j < 4) { const a = i * 5 + j; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); const mt = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: VSF.replace('attribute float side; ', '').replace('varying float vS; ', '').replace('vS = side; ', ''), fragmentShader: FSF, uniforms: { t: U.t, len: { value: h }, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF } }); const me = new T.Mesh(g, mt); root.add(me); fm.push(me); }
    // 灯りのにじみ
    const gt = TX.glow || (TX.glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,.85)'); r.addColorStop(.3, 'rgba(255,176,90,.34)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })());
    const gl = H.glow.map(([x, y, z, s]) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: gt, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false })); sp.position.set(x, y, z); sp.scale.setScalar(s); root.add(sp); return { sp, p: new V(x, y, z), s }; });
    add(root); const B = ST.arr(Int16Array, H.boxes), boxes = []; for (let i = 0; i < B.length; i += 6) boxes.push([B[i] / 50, B[i + 1] / 50, B[i + 2] / 50, B[i + 3] / 50, B[i + 4] / 50, B[i + 5] / 50]);
    let lt = 0; const v = new V();
    return { boxes, root, info: { spawn: H.spawn, goal: H.goal, foes: H.foes, sun: H.sun },
      tick(dt, cam, p) {
        U.t.value = (U.t.value + dt) % 3600; U.pp.value.copy(p); sky.position.copy(cam.position); sea.position.x = cam.position.x; sea.position.z = cam.position.z;
        for (const c of cl2) { c.x += c.v * dt; if (c.x > 130) c.x -= 260; c.m.uniforms.ct.value.set(c.x, c.y + Math.sin(U.t.value * .12 + c.z) * .8, c.z); c.o.position.copy(c.m.uniforms.ct.value); }
        for (const g of gl) g.sp.scale.setScalar(g.s * (1 + Math.sin(U.t.value * 6 + g.p.x) * .05));
        lt -= dt; if (lt <= 0) { lt = .3; const L = gl.slice().sort((a, b) => a.p.distanceToSquared(p) - b.p.distanceToSquared(p)); for (let i = 0; i < 6; i++) U.lamp.value[i].set(L[i].p.x, L[i].p.y, L[i].p.z, L[i].s);
          for (const o of near) { const s = o.geometry.boundingSphere; v.copy(s.center).add(o.position); o.castShadow = v.distanceTo(p) < s.radius + 62; } }
      } };
  }
  // ================= 城内（art/kumo-jonai.bin、tools/kumo/jonai.py）=================
  // 灯りは作る時に壁や箱の影まで計算して点に焼き込んである。lon[番号] を 0 にするとその灯りの明るさだけ消える
  let JO = null, joL = null, MJ = null; const NL = 48;
  const loadJo = () => joL || (joL = getBin('art/kumo-jonai.bin').then(r => { JO = r; }).catch(e => { joL = null; throw e; }));
  function matJo() {
    if (MJ) return MJ; const V0 = VSS.replace('attribute float sv;', `attribute vec4 lm; attribute vec4 li; uniform float lon[${NL}]; varying vec2 vL;`).replace('varying float vS;', '').replace('vS = sv;', 'vL = vec2(lm.y * lon[int(li.x + .5)] + lm.z * lon[int(li.y + .5)] + lm.w * lon[int(li.z + .5)], lm.x);');
    let F0 = FSS.replace('varying float vS;', 'varying vec2 vL; uniform float wb;'); const a = F0.indexOf('if (K == 5.)'), b = F0.indexOf('vec2 side ='), c = F0.indexOf('float nl = dot(N, sun), s = sunAt(vS)');
    if (a < 0 || b < 0 || c < 0) throw new Error('城内の材質');
    F0 = F0.slice(0, a) + `if (K == 5.) { float f = .94 + .06 * sin(t * 7. + W.x * 3. + W.z * 5.), on = clamp(max(vL.x, vL.y), 0., 1.); gl_FragColor = vec4(mix(c * vec3(.30, .27, .36), mix(c, vec3(1., .95, .80), .35) * 1.04 * f, on), 1.); return; }
      if (wb > .5) { float g = K == 0. || K == 4. || K == 7. ? .86 : .70; c = vec3(g); K = 4.; }
      ` + F0.slice(b, c) + `float sh = 1.; if (N.y > .5 && vW.y > pp.y - 1.2 && vW.y < pp.y + 1.2) sh = mix(.52, 1., getShadowMask());
      float sky = N.y * .5 + .5, o = smoothstep(.02, .92, ao); vec3 amb = mix(vec3(.30, .25, .40), vec3(.40, .36, .52), sky) * mix(.42, 1.08, o);
      vec3 col = c * (amb + vec3(1.00, .70, .40) * min(vL.x, 1.25) + vec3(.46, .56, .82) * vL.y) * sh; col = mix(col, col * vec3(.86, .80, 1.0), (1. - o) * .6);
      gl_FragColor = vec4(col, 1.);
    }`;
    U.lon = { value: new Float32Array(NL).fill(1) };
    return MJ = new T.ShaderMaterial({ vertexShader: V0, fragmentShader: F0, lights: true, uniforms: Object.assign(T.UniformsUtils.merge([T.UniformsLib.lights]), { sun: U.sun, pp: U.pp, t: U.t, wb: U.wb, fogA: U.fogA, fogB: U.fogB, fogN: U.fogN, fogF: U.fogF, det: { value: TX.det }, lamp: U.lamp || { value: Array.from({ length: 6 }, () => new T.Vector4(0, -999, 0, 1)) }, lon: U.lon }) });
  }
  function geoJo(c) {
    const g = new T.BufferGeometry(), q = JO.arr(Int16Array, c.p), n = q.length / 4, pos = new Float32Array(n * 3), k = new Float32Array(n), nn = JO.arr(Int8Array, c.n), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] = q[i * 4 + a] / 1000; nor[i * 3 + a] = nn[i * 4 + a] / 127; } k[i] = nn[i * 4 + 3]; }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('kind', new T.BufferAttribute(k, 1)); g.setAttribute('col', new T.BufferAttribute(JO.arr(Uint8Array, c.c), 4, true)); g.setAttribute('lm', new T.BufferAttribute(JO.arr(Uint8Array, c.lm), 4, true)); g.setAttribute('li', new T.BufferAttribute(JO.arr(Uint8Array, c.li), 4)); g.setIndex(new T.BufferAttribute(JO.arr(Uint16Array, c.t), 1)); g.computeBoundingSphere(); return g;
  }
  function jonai(add) {
    const H = JO.H, m = matJo(), root = new T.Group(), ch = []; U.lon.value.fill(1); U.sun.value.set(.22, .92, .32).normalize(); U.ct.value.setRGB(.88, .80, .90); U.fogN.value = 900;
    const mk = c => { const o = new T.Mesh(geoJo(c), m); o.position.fromArray(c.o); o.receiveShadow = true; return o; };
    for (const c of H.solid) { const o = mk(c); o.matrixAutoUpdate = false; o.updateMatrix(); root.add(o); ch.push({ o, fl: c.fl }); } add(root);
    return { root, geo: H.geo, sc: H.sc, y0: H.y0, lamps: H.lamps, sun: U.sun.value.clone(), hid: H.hid.map(mk), out(i) { U.lon.value[i] = 0; },
      tick(dt, p, fl) { U.t.value = (U.t.value + dt) % 3600; U.pp.value.copy(p); for (const c of ch) c.o.visible = Math.abs(c.fl - fl) < 2; } };
  }
  // 紫の閃光（ワープの軌跡）：太い芯＋外の光＋火花の筋
  function streak(scene, a, b, addFx) {
    const d = b.clone().sub(a), l = d.length(); if (l < .5) return; const mk = (w, c, o) => { const g = new T.BufferGeometry(), n = 16, P = [], I = [], C2 = []; for (let i = 0; i <= n; i++) { const u = i / n, k = Math.pow(Math.sin(PI * Math.min(1, .06 + u * .97)), .6) * (.18 + .82 * u); P.push(u, k * w, 0, u, -k * w, 0, u, 0, k * w, u, 0, -k * w); if (i < n) { const q = i * 4; I.push(q, q + 4, q + 1, q + 1, q + 4, q + 5, q + 2, q + 6, q + 3, q + 3, q + 6, q + 7); } } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); return new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false })); };
    const grp = new T.Group(), A = mk(.34, 0x6a2cff, .55), M = mk(.17, 0xb48cff, .85), W = mk(.07, 0xffffff, 1); grp.add(A, M, W); grp.position.copy(a); grp.quaternion.setFromUnitVectors(new V(1, 0, 0), d.clone().normalize()); grp.scale.set(l, 1, 1);
    addFx(grp, .38, (o, k) => { const s = 1 - k; o.scale.set(l, .3 + s * .9, .3 + s * .9); A.material.opacity = .55 * s; M.material.opacity = .85 * s; W.material.opacity = s * s; if (k >= 1) for (const m of [A, M, W]) m.geometry.dispose(); });
  }
  window.Kumo = { load, loadJo, jonai, get JO() { return JO; }, hero, foe, stage, textures, streak, U, FOG, C, parse, get CH() { return CH; }, get ST() { return ST; }, set CH(v) { CH = v; }, set ST(v) { ST = v; }, getBin, kunaiProp, charMat };
})();

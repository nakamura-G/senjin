// 閃迅 — 見た目の仕上げ（アニメ調の陰影・輪郭線・後処理・画質設定）。ゲームの中身には触らない。
// 読み込み順：three.min.js の直後（chars.js / foes.js が Gfx.toonize / Gfx.outline を使う）。
//   Gfx.q              … 画質 'hi' | 'mid' | 'lo'（localStorage 'senjin-gfx'）
//   Gfx.toonize(mat)   … キャラ・敵の材質をアニメ調（くっきり2段の陰影＋縁の光）に
//   Gfx.outline(root)  … root 以下のメッシュに輪郭線（裏返しの殻）を付ける
//   Gfx.init(renderer) / Gfx.render(renderer, scene, camera) / Gfx.setQ(q) / Gfx.perf(dt)
(function () {
  const T = THREE;
  const KEY = 'senjin-gfx';
  let q = 'mid'; try { const s = localStorage.getItem(KEY); if (s === 'hi' || s === 'mid' || s === 'lo') q = s; } catch (e) { }
  const Q = {
    hi: { pr: 1.75, post: true, msaa: true, shadow: 2048, line: true },
    mid: { pr: 1.4, post: true, msaa: true, shadow: 1024, line: true },
    lo: { pr: 1.25, post: false, msaa: false, shadow: 1024, line: false }
  };

  // 作者「グラフィックの件は一旦全部なくして」（Ver 1.00）：アニメ調の陰影・縁の光・輪郭線・光のにじみ・色の調整・周辺減光を止める。
  // 戻すときは PLAIN を false に（中身は残してある）。止めている間も、ぎざぎざを消す（MSAA）だけは続ける。
  const PLAIN = true;
  // ---- 1. 陰影：太陽・点光源の当たり方を、背景はやわらかく回り込ませ、キャラ（SENJIN_TOON）はくっきり2段に
  if (!PLAIN) T.ShaderChunk.lights_physical_pars_fragment = T.ShaderChunk.lights_physical_pars_fragment.replace(
    'float dotNL = saturate( dot( geometry.normal, directLight.direction ) );',
    `float dNL = dot( geometry.normal, directLight.direction );
	#ifdef SENJIN_TOON
		float dotNL = smoothstep( 0.0, 0.07, dNL ) * 0.88 + saturate( dNL ) * 0.12;
	#else
		float dotNL = saturate( dNL * 0.78 + 0.22 ) * smoothstep( -0.22, 0.12, dNL );
	#endif`);

  // ---- 2. キャラ・敵の材質：2段の陰影＋縁の光（リムライト）＋つやを抑える
  const RIM = 'float rimF = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );\n' +
    'outgoingLight += vec3( 1.0, 0.93, 0.82 ) * smoothstep( 0.55, 0.85, rimF ) * 0.22;\n' +
    'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';
  function rimCompile(sh) { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', RIM); }
  function toonize(m) {
    if (PLAIN || !m || !m.isMeshStandardMaterial || m.userData.toon) return m;
    m.userData.toon = true; m.defines = Object.assign({}, m.defines, { SENJIN_TOON: '' });
    m.roughness = Math.max(m.roughness, .72); m.metalness = Math.min(m.metalness, .35);
    m.onBeforeCompile = rimCompile; return m;
  }

  // ---- 3. 輪郭線：同じ形を裏面だけ暗い色で、法線の方向へ少し太らせて描く（画面上でほぼ一定の太さ）
  const outM = new T.MeshBasicMaterial({ color: new T.Color(0x16121c).convertSRGBToLinear(), side: T.BackSide });
  outM.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
      'vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );\n' +
      'vec3 oN = normalize( normalMatrix * normal );\n' +
      'mvPosition.xyz += oN * clamp( -mvPosition.z, 1.5, 30.0 ) * 0.0042;\n' +
      'gl_Position = projectionMatrix * mvPosition;');
  };
  const hullCache = new WeakMap(), _bb = new T.Box3(), _sz = new T.Vector3();
  // 頂点の位置が同じ所の法線を平均する（箱の角で線が切れないように）。データは複製（共有すると、片方を捨てた時にもう片方も消える）。
  function hullGeo(g) {
    let h = hullCache.get(g); if (h) return h;
    const p = g.attributes.position, n = g.attributes.normal, N = p.count, out = new Float32Array(N * 3), map = new Map();
    for (let i = 0; i < N; i++) {
      const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000);
      let a = map.get(k); if (!a) map.set(k, a = [0, 0, 0, []]); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); a[3].push(i);
    }
    for (const a of map.values()) { const l = Math.hypot(a[0], a[1], a[2]) || 1; for (const i of a[3]) { out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; } }
    h = new T.BufferGeometry(); h.setAttribute('position', p.clone()); h.setAttribute('normal', new T.BufferAttribute(out, 3)); if (g.index) h.setIndex(g.index.clone());
    h.boundingSphere = g.boundingSphere; hullCache.set(g, h); return h;
  }
  const lines = new Set();
  function outline(root, o = {}) {
    if (PLAIN) return root;
    const list = [];
    root.traverse(m => {
      if (!m.isMesh || m.userData.hull || m.userData.noLine || !m.geometry || !m.geometry.attributes.normal) return;
      const mt = m.material; if (!mt || Array.isArray(mt) || mt.transparent || mt.isMeshBasicMaterial || mt.blending !== T.NormalBlending) return;
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); _bb.copy(g.boundingBox).getSize(_sz);
      _sz.x *= Math.abs(m.scale.x); _sz.y *= Math.abs(m.scale.y); _sz.z *= Math.abs(m.scale.z);
      if (Math.min(_sz.x, _sz.y, _sz.z) < (o.minT || .012) || Math.max(_sz.x, _sz.y, _sz.z) < (o.minL || .05)) return; // 目・口・刃などの細い物には付けない
      list.push(m);
    });
    for (const m of list) {
      const h = new T.Mesh(hullGeo(m.geometry), outM); h.userData.hull = true; h.castShadow = false; h.receiveShadow = false; h.raycast = () => { };
      h.visible = Q[q].line; m.add(h); lines.add(h);
    }
    return root;
  }
  // 骨で曲がる体（SkinnedMesh）の輪郭線：同じ骨で曲がる殻を隣に置く
  const outMS = new T.MeshBasicMaterial({ color: outM.color, side: T.BackSide, skinning: true });
  outMS.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
      'vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );\n' +
      'mat4 sM = bindMatrixInverse * ( skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW ) * bindMatrix;\n' +
      'vec3 oN = normalize( normalMatrix * ( sM * vec4( normal, 0.0 ) ).xyz );\n' +
      'mvPosition.xyz += oN * clamp( -mvPosition.z, 1.5, 30.0 ) * 0.0042;\n' +
      'gl_Position = projectionMatrix * mvPosition;');
  };
  function outlineSkinned(m) {
    if (PLAIN) return null;
    const g = hullGeo(m.geometry); g.setAttribute('skinIndex', m.geometry.attributes.skinIndex); g.setAttribute('skinWeight', m.geometry.attributes.skinWeight);
    const h = new T.SkinnedMesh(g, outMS); h.bind(m.skeleton, m.bindMatrix); h.frustumCulled = false; h.userData.hull = true; h.castShadow = false; h.raycast = () => { };
    h.visible = Q[q].line; m.parent.add(h); lines.add(h); return h;
  }
  // 片付けた物は線の一覧から外す（親がシーンから外れたら次の切り替えで消える）
  function setLines(on) { for (const h of lines) { let top = h; while (top.parent) top = top.parent; if (!top.isScene) { lines.delete(h); continue; } h.visible = on; } }

  // ---- 4. 後処理：シーン → 明るい所を縮小してぼかす（2段）→ 合成（光のにじみ・色の調整・周辺減光）
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const brightM = mk('uniform sampler2D t;uniform vec2 px;uniform float th;varying vec2 vUv;' +
    'vec3 f(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;float l=max(c.r,max(c.g,c.b));return c*smoothstep(th,th+.22,l);}' +
    'void main(){gl_FragColor=vec4((f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))*.25,1.);}',
    { t: { value: null }, px: { value: new T.Vector2() }, th: { value: .86 } });
  const blurM = mk('uniform sampler2D t;uniform vec2 d;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227;' +
    'c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316;c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}',
    { t: { value: null }, d: { value: new T.Vector2() } });
  const finM = mk('uniform sampler2D t;uniform sampler2D b1;uniform sampler2D b2;uniform float bs;uniform float sat;uniform float vig;uniform vec3 lift;uniform vec3 gain;varying vec2 vUv;' +
    'void main(){vec3 c=texture2D(t,vUv).rgb;vec3 b=texture2D(b1,vUv).rgb*.9+texture2D(b2,vUv).rgb*1.1;' +
    'c+=b*bs;c=1.-(1.-c)*(1.-b*bs*.25);' +                       // 光のにじみ（加算＋スクリーンで飛びすぎない）
    'float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);' + // 彩度
    'c=c*gain+lift*(1.-c);' +                                     // 暗い所を青紫に、明るい所を暖かく
    'c=mix(c,c*c*(3.-2.*c),.18);' +                               // ほんの少しコントラスト
    'vec2 v=vUv-.5;c*=1.-vig*smoothstep(.25,.75,dot(v,v)*1.6);' +  // 周辺減光
    'gl_FragColor=vec4(clamp(c,0.,1.),1.);}',
    { t: { value: null }, b1: { value: null }, b2: { value: null }, bs: { value: .42 }, sat: { value: 1.18 }, vig: { value: .32 },
      lift: { value: new T.Vector3(.012, .016, .045) }, gain: { value: new T.Vector3(1.03, 1.0, .97) } });
  const copyM = mk('uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}', { t: { value: null } });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), finM); quad.frustumCulled = false;
  const qScene = new T.Scene(); qScene.add(quad); const qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let rt = null, A = null, B = null, C = null, D = null, W = 0, H = 0, msaaNow = null;
  const _v2 = new T.Vector2();
  const pars = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false, stencilBuffer: false };
  function targets(r) {
    r.getDrawingBufferSize(_v2); const w = _v2.x | 0, h = _v2.y | 0, ms = Q[q].msaa && r.capabilities.isWebGL2;
    if (rt && w === W && h === H && ms === msaaNow) return;
    W = w; H = h; for (const x of [rt, A, B, C, D]) if (x) x.dispose();
    rt = ms ? new T.WebGLMultisampleRenderTarget(w, h, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat })
      : new T.WebGLRenderTarget(w, h, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat });
    if (ms) rt.samples = 4; rt.texture.encoding = T.sRGBEncoding; msaaNow = ms;
    const w4 = Math.max(1, w >> 2), h4 = Math.max(1, h >> 2), w8 = Math.max(1, w >> 3), h8 = Math.max(1, h >> 3);
    A = new T.WebGLRenderTarget(w4, h4, pars); B = new T.WebGLRenderTarget(w4, h4, pars); C = new T.WebGLRenderTarget(w8, h8, pars); D = new T.WebGLRenderTarget(w8, h8, pars);
  }
  function pass(r, m, to) { quad.material = m; r.setRenderTarget(to); r.render(qScene, qCam); }
  function render(r, scene, cam) {
    if (!Q[q].post) { r.setRenderTarget(null); r.render(scene, cam); G.calls = r.info.render.calls; return; }
    targets(r);
    r.setRenderTarget(rt); r.render(scene, cam); G.calls = r.info.render.calls;
    if (PLAIN) { copyM.uniforms.t.value = rt.texture; pass(r, copyM, null); return; }
    brightM.uniforms.t.value = rt.texture; brightM.uniforms.px.value.set(1 / W, 1 / H); pass(r, brightM, A);
    blurM.uniforms.t.value = A.texture; blurM.uniforms.d.value.set(1 / A.width, 0); pass(r, blurM, B);
    blurM.uniforms.t.value = B.texture; blurM.uniforms.d.value.set(0, 1 / A.height); pass(r, blurM, A);
    blurM.uniforms.t.value = A.texture; blurM.uniforms.d.value.set(1 / C.width, 0); pass(r, blurM, D);
    blurM.uniforms.t.value = D.texture; blurM.uniforms.d.value.set(0, 1 / C.height); pass(r, blurM, C);
    blurM.uniforms.t.value = C.texture; blurM.uniforms.d.value.set(1.6 / C.width, 0); pass(r, blurM, D);
    blurM.uniforms.t.value = D.texture; blurM.uniforms.d.value.set(0, 1.6 / C.height); pass(r, blurM, C);
    finM.uniforms.t.value = rt.texture; finM.uniforms.b1.value = A.texture; finM.uniforms.b2.value = C.texture; pass(r, finM, null);
  }

  // ---- 5. 画質の切り替え・自動で下げる
  let R = null, sunL = null;
  function apply() {
    const c = Q[q]; if (!R) return;
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, c.pr));
    if (sunL && sunL.shadow.mapSize.x !== c.shadow) { sunL.shadow.mapSize.set(c.shadow, c.shadow); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } }
    setLines(c.line);
  }
  function setQ(v) { if (!Q[v]) return; q = v; G.q = v; try { localStorage.setItem(KEY, v); } catch (e) { } apply(); }
  function init(r, sun) { R = r; sunL = sun; apply(); }
  // 遊んでいる間の平均fps。8秒続けて低いと1段下げる（1回の起動で1回だけ）。試験用ブラウザ（遅い）では何もしない。
  let acc = 0, n = 0, low = 0, done = false, fps = 60, fpsMin = 60, mAcc = 0, mN = 0, mMax = 0;
  function perf(dt) {
    if (dt <= 0) return null; mAcc += dt; mN++; mMax = Math.max(mMax, dt);
    if (mAcc >= 1) { fps = mN / mAcc; fpsMin = 1 / mMax; mAcc = 0; mN = 0; mMax = 0; }
    if (done || navigator.webdriver || q === 'lo' || G.capped) return null;
    acc += dt; n++; if (acc < 2) return null;
    const f = n / acc; acc = 0; n = 0; low = f < 40 ? low + 1 : 0;
    if (low >= 4) { done = true; setQ(q === 'hi' ? 'mid' : 'lo'); return G.q; }
    return null;
  }
  const G = window.Gfx = { PLAIN, q, Q, toonize, outline, outlineSkinned, init, render, setQ, perf, get fps() { return fps; }, get fpsMin() { return fpsMin; }, finM };
})();

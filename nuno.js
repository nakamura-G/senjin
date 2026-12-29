// 閃迅 — 隠れ身の術の布（Ver 1.25〜、1.26 で「両手で端を持って前に垂らす」形に）。重力で垂れて揺れる（点と糸の計算＝布の物理）。
// 座標は壁ぎわの足もとを原点に、x＝壁に沿う横、y＝上、z＝壁から離れる向き。
//   Nuno.make({tex, w:布の幅, h:布の長さ, hold:(a)=>{両手の位置 左x,y,z・右x,y,z を a に入れる}, body:[[x,y,z,半径],…]}) → {mesh, tick(dt), drop(), dead}
(function () {
  'use strict';
  const T = THREE, NX = 25, NY = 35, G = -16;
  const VS = `varying vec2 vU; varying vec3 vN; varying float vA; varying vec2 vR; attribute float ao; attribute vec2 r; void main(){ vU = uv; vR = r; vA = ao; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  // 色は撮った壁そのまま。しわの向きと谷の暗さだけを足す（灯りは壁の写真に入っている）
  const FS = `uniform sampler2D map; uniform float fade; uniform vec2 sz; varying vec2 vU; varying vec3 vN; varying float vA; varying vec2 vR; void main(){
    vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec3 c = texture2D(map, vU).rgb; float l = dot(N, normalize(vec3(.42, .55, .72)));
    float s = 1. + (l - .72) * .85; s *= 1. - clamp(vA, 0., 1.) * .45; s += clamp(-vA, 0., 1.) * .16;
    vec2 e = min(vR, sz - vR); float d = min(e.x, e.y); s *= mix(.74, 1., smoothstep(.0, .012, d)) * (1. - .16 * (smoothstep(.034, .038, d) - smoothstep(.042, .046, d)));   // 縁の折り返しと縫い目
    s *= .985 + .03 * sin(vR.x * 420.) * sin(vR.y * 420.); if (!gl_FrontFacing) s *= .5;
    gl_FragColor = vec4(c * clamp(s, .28, 1.35), fade); }`;
  function make(o) {
    const W = o.w, H = o.h, n = NX * NY, IL = 2, IR = NX - 3, hd = new Float32Array(6), sag = o.sag || .07, p = new Float32Array(n * 3), q = new Float32Array(n * 3), dx = W / (NX - 1), dy = H / (NY - 1), id = (i, j) => j * NX + i;
    const uv = new Float32Array(n * 2), r = new Float32Array(n * 2), ao = new Float32Array(n), pin = new Uint8Array(n); o.hold(hd); const xm = (hd[0] + hd[3]) / 2, zm = (hd[2] + hd[5]) / 2, top = (hd[1] + hd[4]) / 2;
    for (let i = 0; i < NX; i++) { const u = i / (NX - 1); for (let j = 0; j < NY; j++) { const k = id(i, j), v = j / (NY - 1); r[k * 2] = u * W; r[k * 2 + 1] = v * H; uv[k * 2] = u; uv[k * 2 + 1] = 1 - v;
      const s = j * dy, wob = Math.sin(u * 19 + 1.3) * .05 + Math.sin(u * 43 + v * 3) * .018;   // 始まり：手で前へ広げた形 → 落ちてかぶさる
      p[k * 3] = xm + (u - .5) * W * (.8 + .3 * v); p[k * 3 + 1] = top + Math.sin(Math.min(1, s / .8) * 1.9) * .22 + wob * v; p[k * 3 + 2] = zm + .03 + s * .72 + wob * (1 - v) * .4; } }
    // つまむ所：左右の端から少し内側の3点ずつ（外側の角は手の横にたれる）
    const grip = []; for (const [c, h] of [[IL, 0], [IR, 3]]) for (const d of [-1, 0, 1]) grip.push([c + d, h, d * .022, d ? -.012 : 0], [NX + c + d, h, d * .03, -.05]); for (const g of grip) pin[g[0]] = 1;
    const put = () => { o.hold(hd); for (const [k, h, x, y] of grip) { p[k * 3] = q[k * 3] = hd[h] + x; p[k * 3 + 1] = q[k * 3 + 1] = hd[h + 1] + y; p[k * 3 + 2] = q[k * 3 + 2] = hd[h + 2] + .035; } }; put();
    q.set(p);
    const C = [], L = []; const add = (a, b, l, k) => { C.push(a, b); L.push(l, k); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (j) add(id(i, j - 1), id(i, j), dy, 1); const wd = dx * (1 + .3 * j / (NY - 1)); if (i) add(id(i - 1, j), id(i, j), wd, 1); const g = Math.hypot(wd, dy); if (i && j) { add(id(i - 1, j - 1), id(i, j), g, .35); add(id(i, j - 1), id(i - 1, j), g, .35); } if (i > 1) add(id(i - 2, j), id(i, j), wd * 2, .05); if (j > 1) add(id(i, j - 2), id(i, j), dy * 2, .10); }
    const ca = new Uint16Array(C), la = new Float32Array(L), m = la.length / 2, body = o.body;
    const ix = []; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(), pa = new T.BufferAttribute(p, 3), aa = new T.BufferAttribute(ao, 1); pa.setUsage(T.DynamicDrawUsage); aa.setUsage(T.DynamicDrawUsage); geo.setAttribute('position', pa); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('r', new T.BufferAttribute(r, 2)); geo.setAttribute('ao', aa); geo.setIndex(ix);
    const mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: o.tex }, fade: { value: 1 }, sz: { value: new T.Vector2(W, H) } }, side: T.DoubleSide }), mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = true;
    let t = 0, acc = 0, off = 0, dead = false;
    function sub(it) {
      const h = 1 / 60; t += h; if (!off) put(); const damp = off ? .985 : t < .5 ? .985 : .93, wind = off ? 0 : .5 + .5 * Math.sin(t * .7);
      for (let k = 0; k < n; k++) { if (pin[k] && !off) continue; const a = k * 3, x = p[a], y = p[a + 1], z = p[a + 2], v = r[k * 2 + 1] / H, b = wind * v * .9; const vx = (x - q[a]) * damp, vy = (y - q[a + 1]) * damp, vz = (z - q[a + 2]) * damp; q[a] = x; q[a + 1] = y; q[a + 2] = z;
        p[a] = x + vx + Math.sin(t * 1.9 + y * 2.3) * b * .5 * h * h; p[a + 1] = y + vy + G * h * h; p[a + 2] = z + vz + (Math.sin(t * 2.3 + x * 4. + y * 1.7) * b + (off ? 0 : -.6)) * h * h; }
      for (let s = 0; s < it; s++) {
        for (let c = 0; c < m; c++) { const i = ca[c * 2], j = ca[c * 2 + 1], a = i * 3, b = j * 3, fx = p[b] - p[a], fy = p[b + 1] - p[a + 1], fz = p[b + 2] - p[a + 2], d = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1e-6, wa = pin[i] && !off ? 0 : 1, wb = pin[j] && !off ? 0 : 1; if (!(wa + wb)) continue; let f = (d - la[c * 2]) / d * la[c * 2 + 1] / (wa + wb); if (la[c * 2 + 1] < 1 && d > la[c * 2]) f *= .5; p[a] += fx * f * wa; p[a + 1] += fy * f * wa; p[a + 2] += fz * f * wa; p[b] -= fx * f * wb; p[b + 1] -= fy * f * wb; p[b + 2] -= fz * f * wb; }
        if (!off) for (let i = IL + 1; i < IR; i++) { const u = (i - IL) / (IR - IL), l = hd[1] + (hd[4] - hd[1]) * u - sag * 4 * u * (1 - u), a = i * 3; if (p[a + 1] < l) p[a + 1] = l; }   // 上の縁は張って持つ（目がのぞくくらいのたるみ）
        for (let k = 0; k < n; k++) { const a = k * 3; if (!off) for (const e of body) { const x = p[a] - e[0], y = p[a + 1] - e[1], z = p[a + 2] - e[2], d2 = x * x + y * y + z * z; if (d2 < e[3] * e[3]) { const d = Math.sqrt(d2) || 1e-6, g = e[3] / d; p[a] = e[0] + x * g; p[a + 1] = e[1] + y * g; p[a + 2] = e[2] + z * g; q[a] += (p[a] - q[a]) * .25; q[a + 1] += (p[a + 1] - q[a + 1]) * .25; q[a + 2] += (p[a + 2] - q[a + 2]) * .25; } }
          if (p[a + 2] < .015) p[a + 2] = .015; if (p[a + 1] < .015) { p[a + 1] = .015; q[a] += (p[a] - q[a]) * .5; q[a + 2] += (p[a + 2] - q[a + 2]) * .5; } }
      }
    }
    function shade() {   // 谷（しわの奥）を暗く、山を少し明るく
      geo.computeVertexNormals(); const N = geo.attributes.normal.array;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = id(i, j), a = k * 3; let s = 0; for (const e of [1, 2]) { const l = id(Math.max(0, i - e), j) * 3, g = id(Math.min(NX - 1, i + e), j) * 3, u = id(i, Math.max(0, j - e)) * 3, d = id(i, Math.min(NY - 1, j + e)) * 3; for (let c = 0; c < 3; c++) s += ((p[l + c] + p[g + c] + p[u + c] + p[d + c]) / 4 - p[a + c]) * N[a + c] / e; } ao[k] += (Math.max(-1, Math.min(1, s * 26)) - ao[k]) * .5; }
      pa.needsUpdate = aa.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
    }
    shade();
    return { mesh, get dead() { return dead; }, tick(dt) { if (dead) return; acc = Math.min(.05, acc + dt); let k = 0; while (acc >= 1 / 60 && k++ < 3) { acc -= 1 / 60; sub(t < 1.6 ? 9 : 5); } if (k) shade(); if (off) { off += dt; mat.uniforms.fade.value = Math.max(0, 1 - Math.max(0, off - .18) / .42); if (off > .6) { dead = true; } } },
      drop(vx, vz) { if (off) return; off = 1e-4; mat.transparent = true; mat.needsUpdate = true; for (let k = 0; k < n; k++) { const v = 1 - r[k * 2 + 1] / H; q[k * 3] -= (vx || 0) * (.4 + v) / 60; q[k * 3 + 1] -= (1.2 + v * 1.6) / 60; q[k * 3 + 2] -= ((vz || 0) + 2.2 * v) / 60; } },
      dispose() { geo.dispose(); mat.dispose(); o.tex.dispose(); } };
  }
  window.Nuno = { make };
})();

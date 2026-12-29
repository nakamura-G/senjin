// 閃迅 — 「雲城の城内」（Ver 1.23〜）の当たり・部屋・敵の道。寸法は作者の設計図（tools/kumo/castle_geometry.json、art/kumo-jonai.bin の中の geo）だけを元にする。
// Jonai.build(geo, sc, y0, lamps) → 屋敷（yashiki.js）と同じ形の info ＋ boxes（{b:[x0,x1,y0,y1,z0,z1], rail}）。見た目は kumo.js の Kumo.jonai。
(function () {
  'use strict';
  const PI = Math.PI;
  // 部屋の名前と範囲（設計図の labels を部屋の四角にした物）。[階, 名前, x0, x1, z0, z1]。小さい方を優先
  const ROOMS = [
    [1, '物置', 0, 10, 0, 6], [1, '控え室', 10, 20, 0, 6], [1, '居室', 20, 30, 0, 6], [1, '西小部屋', 0, 8, 6, 14], [1, '階段の間', 0, 8, 14, 24], [1, '広間', 8, 22, 6, 18], [1, '東小部屋', 22, 30, 6, 14], [1, '東の間', 22, 30, 14, 24], [1, '南回廊', 8, 22, 18, 24],
    [2, '物置', 0, 10, 0, 6], [2, '居室', 10, 20, 0, 6], [2, '階段の間', 20, 30, 0, 6], [2, '西小部屋', 0, 8, 6, 14], [2, '西の踊り場', 0, 8, 14, 24], [2, '北側床', 8, 22, 6, 14], [2, '南側広間', 8, 22, 14, 18], [2, '東踊り場', 22, 30, 6, 15], [2, '東小部屋', 22, 30, 15, 20], [2, '隠し部屋', 22, 30, 20, 24], [2, '南回廊', 8, 22, 18, 24],
    [3, '物置', 0, 10, 0, 6], [3, '控え室', 10, 20, 0, 6], [3, '階段の間', 20, 30, 0, 10], [3, '大広間', 8, 20, 6, 20], [3, '西小部屋', 0, 8, 6, 24], [3, '東踊り場', 20, 30, 10, 14], [3, '吹き抜けの際', 20, 24, 14, 20], [3, '東側床', 24, 30, 14, 20], [3, '奥の間', 8, 18, 20, 24], [3, '南東の間', 18, 30, 20, 24]];
  // 見張り：[種類, 階, 道の点（1点なら持ち場）, 向き]。設計図は「配置はAIに合わせて調整」なので、ここだけは作り手が決めた物
  const GUARDS = [
    ['kasa', 1, [[9.4, 7.2], [16.6, 7.2], [20.6, 11.6], [16.2, 16.4], [9.2, 17]]], ['kasa', 1, [[21, 21.5], [17.2, 22.6], [13.4, 19.3], [9, 19.4]]], ['kasa', 1, [[3, 4.6], [13.8, 4.4], [22, 4.4], [28.6, 1.2]]], ['kasa', 1, [[2, 7.2], [6.4, 13.2], [7, 20]]], ['kasaY', 1, [[27.6, 8.2]], -PI / 2], ['kasa', 1, [[23.4, 15.4], [28.6, 17.4], [24, 21.6]]],
    ['kasa', 2, [[7.2, 19.4], [14.8, 19.4], [17.2, 22.4], [21, 19.4]]], ['kasa', 2, [[11, 15], [18.6, 14.8], [19, 8.6], [11.2, 8.8]]], ['kasa', 2, [[5, 4.6], [14.6, 4.6], [22, 4.6]]], ['kasaY', 2, [[15, 7]], 0], ['kasa', 2, [[23, 12], [28.8, 12], [28.8, 18.8]]], ['kasa', 2, [[3, 7.2], [7, 13]]],
    ['kasa', 3, [[29, 12.4], [22, 12.2], [21.4, 8]]], ['kasa', 3, [[9.6, 7.4], [18.8, 7.4], [18.6, 18.6], [9.4, 19.4]]], ['kasaY', 3, [[13.4, 11.6]], PI / 2], ['kasa', 3, [[2, 7.6], [6.8, 12], [2.2, 16.6], [6.6, 22]]], ['kasa', 3, [[19.6, 22.6], [24.6, 22.8], [28.8, 18.4]]], ['kasa', 3, [[13, 18.6]], PI]];
  const LORD = [15.8, 22.2, -PI / 2];
  function build(geo, sc, y0, lampP) {
    const fp = geo.footprint, cx = (fp.x0 + fp.x1) / 2, cz = (fp.z0 + fp.z1) / 2, FS = geo.floor_spacing, SL = geo.slab_thickness, t = geo.wall_thickness / 2, X = x => (x - cx) * sc, Z = z => (z - cz) * sc, Y = y => y0 + y * sc, ux = x => x / sc + cx, uz = z => z / sc + cz;
    const boxes = [], B = (x0, x1, ya, yb, z0, z1, rail) => boxes.push({ b: [X(x0), X(x1), Y(ya), Y(yb), Z(z0), Z(z1)], rail: !!rail });
    const sub = (rs, h) => rs.flatMap(q => { const a = Math.max(q[0], h.x0), b = Math.min(q[1], h.x1), c = Math.max(q[2], h.z0), d = Math.min(q[3], h.z1); return a >= b || c >= d ? [q] : [[q[0], a, q[2], q[3]], [b, q[1], q[2], q[3]], [a, b, q[2], c], [a, b, d, q[3]]].filter(r => r[1] - r[0] > 1e-6 && r[3] - r[2] > 1e-6); });
    for (const f of geo.floors) {
      const y = f.y; let rs = [[fp.x0, fp.x1, fp.z0, fp.z1]]; for (const h of f.holes) rs = sub(rs, h); for (const q of rs) B(q[0], q[1], y - (y ? SL : 1), y, q[2], q[3]);   // 床＝30×24 から穴を引いた形
      const oh = geo.outer_wall_height, w = 1; B(fp.x0 - w, fp.x0, y, y + oh, fp.z0 - w, fp.z1 + w); B(fp.x1, fp.x1 + w, y, y + oh, fp.z0 - w, fp.z1 + w); B(fp.x0, fp.x1, y, y + oh, fp.z0 - w, fp.z0); B(fp.x0, fp.x1, y, y + oh, fp.z1, fp.z1 + w);
      for (const [a, b, c, d] of f.walls) { const v = a === c; B(Math.min(a, c) - (v ? t : 0), Math.max(a, c) + (v ? t : 0), y, y + geo.partition_height, Math.min(b, d) - (v ? 0 : t), Math.max(b, d) + (v ? 0 : t)); }
      for (const p of f.props) B(p.x - p.w / 2, p.x + p.w / 2, y, y + p.h, p.z - p.d / 2, p.z + p.d / 2);
      const g = geo.rules.local_void_guardrail_height, e = .06; for (const h of f.holes) { B(h.x0 - e, h.x0 + e, y, y + g, h.z0, h.z1, 1); B(h.x1 - e, h.x1 + e, y, y + g, h.z0, h.z1, 1); B(h.x0, h.x1, y, y + g, h.z0 - e, h.z0 + e, 1); if (h.type !== 'stair') B(h.x0, h.x1, y, y + g, h.z1 - e, h.z1 + e, 1); }
    }
    B(fp.x0 - 1, fp.x1 + 1, geo.roof.y - SL, geo.roof.y + 1, fp.z0 - 1, fp.z1 + 1);
    for (const s of geo.stairs) { const n = s.steps, d = (s.z1 - s.z0) / n, y = (s.from_floor - 1) * FS; for (let i = 0; i < n; i++) B(s.x0, s.x1, y, y + s.rise * (i + 1) / n, s.z0 + d * i, s.z0 + d * (i + 1)); }

    // ---- 敵の道：0.25m の格子（設計図の検証と同じ目）。壁・箱・穴・階段・閉じた隠し扉から体の幅だけ離れた所だけ歩く
    const N = 4, W = (fp.x1 - fp.x0) * N, D = (fp.z1 - fp.z0) * N, r = .33, grid = geo.floors.map(f => {
      const g = new Uint8Array(W * D), no = (x0, x1, z0, z1, m = r) => { for (let i = 0; i < W; i++) { const x = (i + .5) / N; if (x <= x0 - m || x >= x1 + m) continue; for (let k = 0; k < D; k++) { const z = (k + .5) / N, dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); if (dx * dx + dz * dz < m * m) g[i * D + k] = 1; } } };
      no(-1, 0, 0, 24); no(30, 31, 0, 24); no(0, 30, -1, 0); no(0, 30, 24, 25); for (const [a, b, c, d] of f.walls) no(Math.min(a, c) - (a === c ? t : 0), Math.max(a, c) + (a === c ? t : 0), Math.min(b, d) - (b === d ? t : 0), Math.max(b, d) + (b === d ? t : 0));
      for (const p of f.props) no(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2); for (const h of f.holes) no(h.x0, h.x1, h.z0, h.z1); for (const s of geo.stairs) if (s.from_floor === f.floor) no(s.x0, s.x1, s.z0, s.z1); for (const h of geo.hidden_doors) if (h.floor === f.floor) no(h.wall_gap[0], h.wall_gap[2], h.wall_gap[1] - t, h.wall_gap[3] + t); return g; });
    const free = (g, x, z) => { let i = Math.floor(x * N), k = Math.floor(z * N); i = Math.max(0, Math.min(W - 1, i)); k = Math.max(0, Math.min(D - 1, k)); if (!g[i * D + k]) return i * D + k; for (let q = 1; q < 14; q++) { let b = -1, bd = 1e9; for (let a = -q; a <= q; a++) for (let c = -q; c <= q; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== q) continue; const I = i + a, K = k + c; if (I < 0 || K < 0 || I >= W || K >= D || g[I * D + K]) continue; const d = a * a + c * c; if (d < bd) { bd = d; b = I * D + K; } } if (b >= 0) return b; } return -1; };
    const P = c => [(Math.floor(c / D) + .5) / N, (c % D + .5) / N], sees = (g, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l * N * 2); for (let i = 1; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (g[Math.floor(x * N) * D + Math.floor(z * N)]) return false; } return true; };
    const G = new Float32Array(W * D), from = new Int32Array(W * D), st = new Int32Array(W * D); let mark = 0; const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    function path(f, a, b) {   // 近い道（A*）→ 見通せる所は1本にまとめる
      const g = grid[f - 1], s = free(g, a[0], a[1]), e = free(g, b[0], b[1]); if (s < 0 || e < 0) return null; if (s === e) return [P(e)]; mark++; const ex = Math.floor(e / D), ez = e % D, H = c => Math.hypot(Math.floor(c / D) - ex, c % D - ez), hp = [], push = (c, p) => { let i = hp.length; hp.push([p, c]); while (i) { const q = i - 1 >> 1; if (hp[q][0] <= hp[i][0]) break; [hp[q], hp[i]] = [hp[i], hp[q]]; i = q; } }, pop = () => { const o = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (; ;) { let q = i * 2 + 1; if (q >= hp.length) break; if (q + 1 < hp.length && hp[q + 1][0] < hp[q][0]) q++; if (hp[i][0] <= hp[q][0]) break; [hp[q], hp[i]] = [hp[i], hp[q]]; i = q; } } return o; };
      G[s] = 0; st[s] = mark; from[s] = -1; push(s, H(s)); let ok = false; while (hp.length) { const [p, c] = pop(); if (c === e) { ok = true; break; } if (p > G[c] + H(c) + .01) continue; const i = Math.floor(c / D), k = c % D; for (const [a, b, w] of NB) { const I = i + a, K = k + b, q = I * D + K; if (I < 0 || K < 0 || I >= W || K >= D || g[q] || (a && b && (g[I * D + k] || g[i * D + K]))) continue; const v = G[c] + w; if (st[q] !== mark || v < G[q] - 1e-4) { st[q] = mark; G[q] = v; from[q] = c; push(q, v + H(q)); } } }
      if (!ok) return null; const raw = []; for (let c = e; c >= 0; c = from[c]) raw.push(P(c)); raw.reverse(); const o = g[Math.floor(a[0] * N) * D + Math.floor(a[1] * N)] ? [raw[0]] : []; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 60); while (j > i + 1 && !sees(g, raw[i], raw[j])) j--; o.push(raw[j]); i = j; } return o;
    }
    const T = [y0 - 30, Y(FS) - .6, Y(2 * FS) - .6], floorOf = y => { let f = 0; for (const q of T) if (y >= q) f++; return f; };
    const stairs = geo.stairs.map(s => ({ s, lo: s.from_floor, hi: s.to_floor, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, f: s.lower_landing, t: s.upper_landing, foot: [X(s.lower_landing[0]), Y((s.from_floor - 1) * FS), Z(s.lower_landing[1])], top: [X(s.upper_landing[0]), Y((s.to_floor - 1) * FS), Z(s.upper_landing[1])] }));
    const fy = f => Y((f - 1) * FS), pt = (p, f) => [X(p[0]), fy(f), Z(p[1])];
    function step(e, x, y, z, gx, gy, gz) {
      const a = [ux(x), uz(z)], b = [ux(gx), uz(gz)], gf = Math.max(1, floorOf(gy + .5)); let f = Math.max(1, floorOf(y + .5)); const dz = .05;
      for (const s of stairs) if (a[0] > s.x0 - .1 && a[0] < s.x1 + .1 && a[1] > s.z0 - dz && a[1] < s.z1 + dz && y > fy(s.lo) + .1 && y < fy(s.hi) - .02) return gf >= s.hi ? s.top : s.foot;   // 段の途中は上り切る／下り切る
      // 段の上にいる相手：同じ階なら上り口・下り口から
      let to = b; if (gf !== f) { const s = stairs.find(q => gf > f ? q.lo === f : q.hi === f); if (!s) return null; const c = gf > f ? s.f : s.t; if (Math.hypot(a[0] - c[0], a[1] - c[1]) < .55 || (a[0] > s.x0 + .2 && a[0] < s.x1 - .2 && (gf > f ? a[1] > c[1] - .3 && a[1] < s.z0 + .1 : a[1] < c[1] + .3 && a[1] > s.z1 - .1))) return gf > f ? s.top : s.foot; to = c; }
      const n = e._n; const now = performance.now(); if (!n || n.f !== f || Math.hypot(n.to[0] - to[0], n.to[1] - to[1]) > .8 || now > n.until) { const p = path(f, a, to); e._n = { f, to: to.slice(), p, i: 0, until: now + 1200 + Math.random() * 500 }; }
      const q = e._n; if (!q.p) return [x, y, z]; while (q.i < q.p.length - 1 && Math.hypot(a[0] - q.p[q.i][0], a[1] - q.p[q.i][1]) < .28) q.i++; const c = q.i >= q.p.length - 1 && !grid[f - 1][Math.floor(to[0] * N) * D + Math.floor(to[1] * N)] ? to : q.p[q.i]; return pt(c, f);
    }
    const rooms = ROOMS.map(([f, name, x0, x1, z0, z1], i) => ({ id: 'j' + i, name, lv: f, x0: X(x0), x1: X(x1), z0: Z(z0), z1: Z(z1), y: fy(f), h: geo.outer_wall_height * sc, a: (x1 - x0) * (z1 - z0) }));
    const roomAt = (x, y, z) => { const f = Math.max(1, floorOf(y)); let b = null; for (const q of rooms) if (q.lv === f && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && (!b || q.a < b.a)) b = q; return b; };
    const en = geo.outer_entry, ex = (en.x0 + en.x1) / 2;
    return { boxes, hides: [], dons: [], fusuma: [], coins: [], uguisu: [], zones: [], rooms, floorOf, floors: [1, 2, 3], FL: ['下', '一階', '二階', '三階'], bounds: { x0: X(0), x1: X(30), z0: Z(0), z1: Z(24) }, kind: 'jo', shiro: false,
      lamps: lampP.map((p, i) => ({ p, i })), spawn: [X(ex), fy(1) + .05, Z(fp.z1 - 2.2)], spawnYaw: PI, exit: [X(ex), fy(1), Z(fp.z1)],
      stairsMap: stairs.map(s => ({ lv: s.lo, x0: X(s.x0), x1: X(s.x1), z0: Z(s.z0), z1: Z(s.z1) })),
      guards: GUARDS.map(([type, f, p, yaw]) => ({ type, x: X(p[0][0]), y: fy(f), z: Z(p[0][1]), yaw: yaw != null ? yaw : Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]), post: p.length < 2, path: p.length > 1 ? p.map(q => pt(q, f)) : undefined })), lord: [X(LORD[0]), fy(3), Z(LORD[1]), LORD[2]],
      hid: geo.hidden_doors.map(h => ({ ax: 'z', p: [X((h.wall_gap[0] + h.wall_gap[2]) / 2), fy(h.floor), Z(h.wall_gap[1])], w: (h.wall_gap[2] - h.wall_gap[0]) * sc, h: geo.partition_height * sc, t: geo.wall_thickness * sc })),
      nav: { roomAt, step, stairs, path, grid, free }, u: { X, Y, Z, ux, uz, fy } };
  }
  window.Jonai = { build };
})();

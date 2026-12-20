// 閃迅 — 国（くに）: the semi-open lands you set out to from the village.
// Each 国 is one continuous piece of land about 760m across (the village is about 340m): a heightfield (4m grid)
// with mountains at the edge, a river, roads, forests, enemy bases (拠点) and a castle (本城) with its lord (the boss).
// The land is fixed per 国 (made from its seed); the enemies and goals are set up again on every sortie.
// build(c, key): c = { B(x0,x1,y0,y1,z0,z1,mat,opt) solid box, D(geo,mat,x,y,z,ry,sx,sy,sz,sh) scenery, G geometries, M materials,
//                      setTerrain({S,N,X0,h,col}), TH(x,z) height (valid after setTerrain) }.
(function () {
  const TAU = Math.PI * 2;
  const HW = 380, PLAY = 356, S = 4, N = HW * 2 / S + 1, WY = -1;
  const lin = c => { const k = new THREE.Color(c).convertSRGBToLinear(); return [k.r, k.g, k.b]; };

  // ---- the lands. sites: the kinds of base in this land (5); boss: the castle lord.
  const DEFS = {
    yama: { name: '山の国', sub: '山の砦', seed: 1101, base: 8, relief: 1, ridge: 1, river: 1, lake: 0, time: 'day',
      fog: 0xbfcdd6, hi: 0x4a7fb8, exp: .9, far: 320, gc: 0x6f9446, grass: 1,
      pal: { g1: 0x4f8a30, g2: 0x8cb440, rock: 0x8a8478, dirt: 0x9c7a4c, sand: 0xb7a582, bed: 0x4a4a3c },
      trees: { pine: .65, broad: .35 }, treeN: 1500, sites: ['toride', 'sekisho', 'mura', 'yaei', 'yagura'],
      names: ['鷲尾', '岩切', '黒沢', '狐塚', '大杉', '風見', '白滝'], boss: 'oni', bossName: '鬼武者・岩鉄' },
    take: { name: '竹の国', sub: '竹林の館', seed: 2203, base: 6, relief: .7, ridge: .6, river: 1, lake: 0, time: 'dusk',
      fog: 0xc9c9a6, hi: 0x6a7f6a, exp: .86, far: 280, gc: 0x7f9a52, grass: 1.1,
      pal: { g1: 0x6a9a3a, g2: 0xa8b84c, rock: 0x8a8670, dirt: 0xa07c4e, sand: 0xbcae84, bed: 0x4f4c3a },
      trees: { bamboo: .6, pine: .15, broad: .25 }, treeN: 1100, sites: ['sekisho', 'mura', 'tera', 'yaei', 'toride'],
      names: ['青葉', '笹原', '竹谷', '月見', '鈴鳴', '風早', '夕凪'], boss: 'ken', bossName: '竹林の剣豪・刃風' },
    mizu: { name: '湖の国', sub: '水城', seed: 3307, base: 5, relief: .6, ridge: .5, river: 0, lake: 1, time: 'rain',
      fog: 0x9aabb8, hi: 0x3e5670, exp: .8, far: 240, gc: 0x6f9a5a, grass: .9,
      pal: { g1: 0x3f8a4c, g2: 0x72ae54, rock: 0x707680, dirt: 0x86704e, sand: 0xa89c80, bed: 0x3a4a48 },
      trees: { broad: .55, pine: .45 }, treeN: 1100, sites: ['mura', 'yagura', 'sekisho', 'yaei', 'toride'],
      names: ['葦辺', '水無瀬', '鷺沼', '霞浦', '舟木', '浮御堂', '波切'], boss: 'sui', bossName: '水軍の将・渦丸' },
    kiri: { name: '霧の国', sub: '霧隠れの寺', seed: 4409, base: 10, relief: 1.2, ridge: 1.3, river: 1, lake: 0, time: 'mist',
      fog: 0xc4c8d0, hi: 0x6c7690, exp: .9, far: 170, gc: 0x8a8a50, grass: .8,
      pal: { g1: 0x7a9040, g2: 0xb89442, rock: 0x7a7670, dirt: 0x8c7050, sand: 0xa89a80, bed: 0x45443c },
      trees: { maple: .55, pine: .45 }, treeN: 1300, sites: ['tera', 'yagura', 'toride', 'mura', 'yaei'],
      names: ['朧', '天狗岳', '霧ヶ峰', '狐火', '鞍馬', '紅葉谷', '幽谷'], boss: 'tengu', bossName: '大天狗・颪' },
    yuki: { name: '雪の国', sub: '氷の城', seed: 5501, base: 9, relief: 1.1, ridge: 1.1, river: 1, lake: 0, time: 'night', snow: 1,
      fog: 0x2a3550, hi: 0x0d1530, exp: .95, far: 230, gc: 0xd8e0e8, grass: .25,
      pal: { g1: 0xe6edf3, g2: 0xd4dde8, rock: 0x5a5e68, dirt: 0xb0b4bc, sand: 0xc8ccd2, bed: 0x2c3440 },
      trees: { snowpine: 1 }, treeN: 1200, sites: ['toride', 'yagura', 'sekisho', 'mura', 'tera'],
      names: ['白峰', '氷室', '雪見', '凍月', '樹氷', '銀嶺', '吹雪'], boss: 'yuki', bossName: '雪女・氷雨' },
    miyako: { name: '都', sub: '天守閣', seed: 6607, base: 5, relief: .45, ridge: .4, river: 1, lake: 0, time: 'nightcity',
      fog: 0x2c2238, hi: 0x140c24, exp: 1, far: 260, gc: 0x7a8a52, grass: .5,
      pal: { g1: 0x4c7036, g2: 0x6c8c44, rock: 0x6c6460, dirt: 0x8a7458, sand: 0xa89880, bed: 0x34302c },
      trees: { sakura: .4, pine: .6 }, treeN: 800, sites: ['mura', 'sekisho', 'toride', 'tera', 'yagura'], town: 1,
      names: ['朱雀', '一条', '五条', '鴨川', '羅生', '東山', '西陣'], boss: 'maou', bossName: '魔王・天下人' },
    // メインの最初の領地「霞野」：地形は固定（fixed の配置で上書き）。中身（敵・宝）は遠征ごとに変わる
    kasumi: { name: '鬼灯の城下', sub: '鬼灯城', seed: 7707, base: 7, relief: .75, ridge: .7, river: 1, lake: 0, time: 'day', core: 1,
      fog: 0xc6d0d8, hi: 0x5a86b8, exp: .9, far: 300, gc: 0x6f9446, grass: 1,
      pal: { g1: 0x548c34, g2: 0x92b046, rock: 0x857f74, dirt: 0x9c7a4c, sand: 0xb7a582, bed: 0x4a4a3c },
      trees: { pine: .5, broad: .35, maple: .15 }, treeN: 1300, sites: [], names: [], boss: 'oni', bossName: '城主・鬼灯玄蕃',
      fixed: {
        spawn: [30, -292], castle: [70, 250],
        river: [[-60, 440], [-80, 260], [-40, 130], [-90, 20], [-60, -100], [-40, -200], [-70, -320], [-90, -450]],
        sites: [{ kind: 'yaei', x: 125, z: -200, name: '犬小屋の陣', inu: 1 }, { kind: 'mura', x: -175, z: -120, name: '霞の村' }, { kind: 'monomi', x: 175, z: -55, name: '物見櫓' },
          { kind: 'toride', x: 30, z: -15, name: '赤柵砦' }, { kind: 'sekisho', x: 85, z: 120, name: '霞の関' }, { kind: 'tera', x: 235, z: 150, name: '鬼灯の別邸' }],
        // 難所の崖（高さマップを持ち上げた台地）：dy＝まわりより高い分
        mesas: [{ id: 'hokora', x: -128, z: -250, r: 12, dy: 17 }, { id: 'toge', x: 165, z: 150, r: 14, dy: 30 }, { id: 'taki', x: -225, z: 120, r: 22, dy: 26 }, { id: 'taka', x: -255, z: 275, r: 20, dy: 48 }]
      } }    ,
    // ==== 道筋のあるステージ（Ver 0.76〜、docs/plan-stage.md）：谷の一本道。route＝[x, z, 床の高さ, 幅] の点の列（最初が本道、ほかは脇道）。
    // 道の外は登れないほど高い崖。点を1.5m以内に置いて高さを変えると、道の中の崖（段）になる
    michi1: { name: '霞野', sub: '崖の祠', seed: 8101, base: 6, relief: 0, ridge: 0, river: 0, lake: 0, time: 'day', core: 1, stage: 1,
      fog: 0xc6d0d8, hi: 0x5a86b8, exp: .9, far: 300, gc: 0x6f9446, grass: 1,
      pal: { g1: 0x548c34, g2: 0x92b046, rock: 0x857f74, dirt: 0x9c7a4c, sand: 0xb7a582, bed: 0x4a4a3c },
      trees: { pine: .5, broad: .35, maple: .15 }, treeN: 900, sites: [], names: [], boss: 'oni', bossName: '',
      fixed: {
        spawn: [0, -306], cliff: 30,
        route: [
          [[0, -318, 6, 44], [0, -280, 6, 24], [-22, -246, 5, 22], [-48, -210, 4, 22], [-66, -172, 4, 26], [-74, -108, 5, 88], [-75, -62, 5, 22], [-70, -28, 8, 20], [-54, 6, 12, 20], [-30, 34, 15, 22],
            [0, 72, 15, 68], [28, 106, 15, 20], [40, 124, 15, 20], [44, 131, 15, 20], [45, 132.5, 24.5, 20], [58, 160, 24.5, 20], [74, 196, 25, 20], [86, 240, 25, 60], [72, 278, 26, 26], [40, 300, 27, 22], [4, 314, 27, 58]],
          [[-74, -108, 5, 30], [-130, -96, 5, 16], [-160, -84, 5, 26]]],
        sites: [{ kind: 'mura', x: -74, z: -108, name: '霞の村' }, { kind: 'yaei', x: 0, z: 72, name: '犬小屋の陣', inu: 1, add: { inu: 1 } },
          { kind: 'monomi', x: 86, z: 240, name: '物見櫓', add: { hiya: 2 } }],
        mesas: [{ id: 'hokora', x: -4, z: 322, r: 12, dy: 17, a: .2 }], towers: [{ x: -26, z: 76, h: 14, s: 3.2 }],
        fences: [{ x: -75, z: -64, ax: 'x', w: 30 }, { x: 64, z: 172, ax: 'x', w: 28 }], holes: [{ x: -53, z: 4, ax: 'x', w: 44 }],
        pads: [{ x: 41, z: 125, vy: 26, to: [47, 137] }],
        gates: [{ x: 32, z: 112, ax: 'x', w: 30, site: 1 }, { x: 74, z: 272, ax: 'x', w: 34, site: 2 }],
        camps: [[68, 284]], chests: [[-162, -84]], chizu: [-150, -88], trial: { x: 60, z: 284, type: 'rings' }, goal: [4, 0, 326, 'hokora'], face: [0, -280]
      } },
    michi2: { name: '赤柵の谷', sub: '滝の上', seed: 8202, base: 6, relief: 0, ridge: 0, river: 0, lake: 0, time: 'dusk', core: 1, stage: 2,
      fog: 0xd2c0a8, hi: 0x8a6a5a, exp: .86, far: 280, gc: 0x7f9446, grass: .9,
      pal: { g1: 0x6a8a3a, g2: 0xa0a046, rock: 0x8a7464, dirt: 0xa07c4e, sand: 0xbcae84, bed: 0x4f4c3a },
      trees: { pine: .45, maple: .55 }, treeN: 900, sites: [], names: [], boss: 'oni', bossName: '',
      fixed: {
        spawn: [0, -306], cliff: 34,
        route: [
          [[0, -318, 4, 42], [0, -280, 4, 22], [8, -248, 4, 20], [13, -233, 4, 20], [14, -231.5, 15, 20], [22, -206, 15, 22], [30, -152, 15, 44], [27, -114, 15, 18], [23, -86, 15, 9], [21, -66, 15, 7],
            [20.5, -64.5, 31, 7], [17, -40, 31, 12], [10, 0, 31, 30], [2, 32, 31, 20], [-3, 54, 31, 22], [-4, 55.5, 53, 22], [-10, 86, 53, 22], [-15, 150, 53, 76], [-15, 198, 53, 22], [-15, 224, 53, 42]],
          [[10, 0, 31, 20], [44, 12, 31, 14], [80, 26, 4, 16], [100, 32, -5, 18], [126, 40, -5, 18], [148, 46, 1, 18]]],
        sites: [{ kind: 'sekisho', x: 30, z: -152, name: '赤柵の関', add: { amime: 1, teppo: 1 } }, { kind: 'toride', x: -15, z: 150, name: '赤柵砦', add: { horo: 2, teppo: 2 } }],
        mesas: [{ id: 'taki', x: -15, z: 234, r: 11, dy: 22 }], towers: [{ x: 22, z: -5, h: 12, s: 2.8 }],
        curtains: [{ x: 113, z: 37, ax: 'z', w: 64 }],
        gates: [{ x: 30, z: -152, ax: 'x', w: 7.5, site: 0 }],
        camps: [[8, 4]], chests: [[150, 46]], chizu: [44, 12], trial: { x: 10, z: -8, type: 'waves', r: 13 }, okugi: [{ id: 'mizu', x: -12, z: 236, top: 1 }], goal: [-18, 0, 238, 'taki'], face: [0, -280]
      } },
    michi3: { name: '鬼灯の湖', sub: '岬の祠', seed: 8303, base: 6, relief: 0, ridge: 0, river: 0, lake: 0, time: 'day', core: 1, stage: 3,
      fog: 0xb4c6d2, hi: 0x4a7aa8, exp: .88, far: 240, gc: 0x6f9a5a, grass: .9,
      pal: { g1: 0x3f8a4c, g2: 0x72ae54, rock: 0x707680, dirt: 0x86704e, sand: 0xa89c80, bed: 0x3a4a48 },
      trees: { broad: .5, pine: .5 }, treeN: 900, sites: [], names: [], boss: 'oni', bossName: '',
      fixed: {
        spawn: [0, -306], cliff: 30,
        route: [
          [[0, -318, 3, 40], [0, -284, 2, 30], [0, -258, -6, 30], [-18, -222, -6, 24], [-38, -186, -6, 22], [-42, -160, -6, 22], [-56, -104, -6, 92], [-40, -52, -6, 24], [-22, -16, -6, 26],
            [-12, 6, 1.5, 30], [-4, 26, 1.5, 24], [2, 50, -6, 24], [6, 88, -6, 24], [10, 120, -6, 30], [16, 170, -6, 116], [12, 230, -6, 28], [8, 256, 2.5, 32], [4, 292, 3, 50]],
          [[2, 50, -6, 16], [36, 58, -6, 14], [66, 64, -6, 16], [84, 70, -6, 22]]],
        isles: [{ x: -72, z: -104, r: 17, y: 1.6 }, { x: 20, z: 174, r: 38, y: 2 }, { x: -30, z: 186, r: 6, y: 1 }],
        sites: [{ kind: 'yagura', x: -72, z: -104, name: '船着き場', add: { teppo: 1 } }, { kind: 'tera', x: 20, z: 174, name: '鬼灯の別邸', add: { kemuri: 1, inu: 1 } }],
        mesas: [{ id: 'misaki', x: 0, z: 304, r: 9, dy: 20 }],
        curtains: [{ x: -40, z: -175, ax: 'x', w: 70 }, { x: 4, z: 70, ax: 'x', w: 70 }, { x: 52, z: 61, ax: 'z', w: 60 }],
        camps: [[-8, 16]], chests: [[-30, 186]], chizu: [66, 64], trial: { x: -4, z: 28, type: 'waves', r: 11 }, okugi: [{ id: 'ni', x: 84, z: 70 }, { id: 'tengu', x: 2, z: 306, top: 1 }], goal: [-3, 0, 308, 'misaki'], face: [0, -284]
      } },
    // 四の道：空。谷底の上に立つ柱の島を、クナイ・二段跳び・凧・上昇気流で渡る。強風の帯ではクナイが流され、壁にも張り付けない
    michi4: { name: '天狗の峰', sub: '鷹の巣', seed: 8404, base: 6, relief: 0, ridge: 0, river: 0, lake: 0, time: 'day', core: 1, stage: 4,
      fog: 0xc4d6ea, hi: 0x6a9ad0, exp: .92, far: 330, gc: 0x7aa04e, grass: .8,
      pal: { g1: 0x5a8e3e, g2: 0x9ab452, rock: 0x8c8880, dirt: 0x9a7c52, sand: 0xa89c86, bed: 0x6e6a66 },
      trees: { pine: .7, broad: .3 }, treeN: 260, sites: [], names: [], boss: 'oni', bossName: '',
      fixed: {
        spawn: [0, -306], cliff: 30, sky: -95,
        route: [
          [[0, -320, 30, 40], [0, -288, 30, 30]],
          [[-14, -262, 32, 14]], [[-34, -240, 35, 12]], [[-56, -214, 38, 12]], [[-64, -196, 41, 10]],
          [[-60, -152, 44, 64], [-60, -128, 44, 64]],
          [[-110, -150, 30, 12]],
          [[-92, -80, 62, 8]], [[-40, -82, 46, 12]], [[-18, -60, 49, 10]], [[-8, -42, 58, 14]],
          [[0, 28, 50, 36]], [[44, 16, 50, 10]],
          [[38, 78, 52, 66], [62, 100, 52, 66]],
          [[104, 66, 56, 10]], [[86, 128, 58, 8]],
          [[22, 236, 100, 70], [8, 262, 100, 70]],
          [[-22, 318, 104, 26]]],
        sites: [{ kind: 'yagura', x: -60, z: -140, name: '鴉の物見' }, { kind: 'yaei', x: 50, z: 90, name: '天狗の陣', obj: 'hawk', ev: 'hawk' },
          { kind: 'monomi', x: 15, z: 248, name: '鷹の巣', obj: 'taka', ev: 'taka' }],
        winds: [{ z0: -28, z1: 8, dx: 1 }, { z0: 138, z1: 216, dx: -1 }],
        drafts: [{ x: 46, z: 154, y: 20, h: 112, r: 7 }, { x: 18, z: 186, y: 30, h: 102, r: 7 }, { x: -80, z: -40, y: 20, h: 60, r: 6 }],
        air: [{ type: 'tako', x: -30, y: 70, z: -170, R: 30 }, { type: 'tako', x: 0, y: 75, z: -10, R: 40 }, { type: 'shiki', x: 20, y: 120, z: 180, R: 26, n: 4 }, { type: 'tako', x: 40, y: 82, z: 60, R: 34 }],
        camps: [[0, 30]], chests: [[-110, -150], [86, 128]], chizu: [-112, -146], trial: { x: 44, z: 16, type: 'rings' },
        okugi: [{ id: 'tako', x: -92, z: -80 }, { id: 'kaze', x: 104, z: 66 }, { id: 'san', x: -14, z: 324 }], goal: [-24, 0, 318, 'mine'], face: [-14, -262]
      } }
  };
  const ORDER = ['yama', 'take', 'mizu', 'kiri', 'yuki', 'miyako'];
  const KIND = {
    toride: { r: 34, raise: 11, ramp: 42, nm: n => n + '砦', obj: 'mitsu' },
    sekisho: { r: 24, raise: 0, ramp: 30, nm: n => n + 'の関', obj: 'ansatsu' },
    mura: { r: 38, raise: 0, ramp: 30, nm: n => n + '村', obj: 'kyushutsu' },
    yaei: { r: 28, raise: 0, ramp: 30, nm: n => n + 'の陣', obj: 'yakiuchi' },
    tera: { r: 32, raise: 13, ramp: 44, nm: n => n + '寺', obj: 'ansatsu' },
    yagura: { r: 30, raise: 4, ramp: 34, nm: n => n + 'の物見', obj: 'touchi' },
    monomi: { r: 26, raise: 0, ramp: 30, nm: n => n + 'の物見櫓', obj: 'touchi' }
  };

  // ---- noise
  function rngOf(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function noiseOf(seed) {
    const r = rngOf(seed), p = new Uint8Array(512), a = []; for (let i = 0; i < 256; i++) a.push(i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    const g = (i, j) => p[(p[i & 255] + (j & 255)) & 511] / 255;
    const n = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), a0 = g(i, j), b = g(i + 1, j), c = g(i, j + 1), d = g(i + 1, j + 1); return a0 + (b - a0) * su + (c - a0) * sv + (a0 - b - c + d) * su * sv; };
    n.fbm = (x, z, o = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, z); t += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= .5; } return s / t; };
    n.ridge = (x, z, o = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * (1 - Math.abs(n(x, z) * 2 - 1)); t += a; x = x * 2.07 + 5.3; z = z * 2.07 + 31.9; a *= .5; } return s / t; };
    return n;
  }
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; let t = l ? ((px - ax) * dx + (pz - az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z); }
  function polyDist(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) { const q = segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); if (q < d) d = q; } return d; }
  function chaikin(pts, n) { for (let k = 0; k < n; k++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(pts[pts.length - 1]); pts = o; } return pts; }
  function segX(a, b, c, d) { // intersection of segments ab and cd → t along ab or -1
    const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0; if (Math.abs(den) < 1e-9) return -1;
    const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
  }

  // ---- layout: where the river, lake, castle, bases and roads go
  function layout(def) {
    const r = rngOf(def.seed), nz = noiseOf(def.seed * 7 + 3), F = def.fixed, RT = !!(F && F.route);
    let baseH = (x, z) => {
      let h = def.base + def.relief * ((nz.fbm(x / 290, z / 290, 4) - .5) * 64) + def.ridge * Math.pow(nz.ridge(x / 150 + 40, z / 150 - 20, 4), 2.2) * 34 - def.ridge * 9;
      h += (nz.fbm(x / 60 + 90, z / 60, 2) - .5) * 5;
      if (h < 4) h = 4 - 3 * (1 - Math.exp(-(4 - h) / 12));
      return h;
    };
    // 道筋のあるステージ：一番近い道の床の高さ。道の幅の外は急な崖（1m離れるごとに3.2m上がる）で、上は台地（道から離れるほど高い山）
    let rtAt = null;
    if (RT) {
      const segs = [], CH = F.cliff || 30;
      for (const pth of F.route) { const ss = []; if (pth.length === 1) { const a = pth[0]; ss.push({ a, b: a, l: 1, sl: 0, one: 1 }); }
        for (let i = 0; i < pth.length - 1; i++) { const a = pth[i], b = pth[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; ss.push({ a, b, l, sl: Math.abs(b[2] - a[2]) / l }); }
        ss.forEach((q, i) => { q.capA = i > 0 && ss[i - 1].sl > 1; q.capB = i < ss.length - 1 && ss[i + 1].sl > 1; }); segs.push(...ss); }
      rtAt = (x, z) => { let best = 1e9, edge = 1e9;
        for (const q of segs) { const { a, b, l } = q, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; let t = (x - a[0]) * dx + (z - a[1]) * dz, e = 0;
          if (t < 0) { e = q.capA ? -t : 0; t = 0; } else if (t > l) { e = q.capB ? t - l : 0; t = l; }
          const u = t / l, d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), fy = a[2] + (b[2] - a[2]) * u, w = (a[3] + (b[3] - a[3]) * u) / 2 + (nz(x / 23, z / 23) - .5) * 5, o = Math.max(0, d - w) + e * 4;
          const v = fy + Math.min(CH + nz.fbm(x / 70, z / 70, 3) * 20, o * 3.2) + Math.min(60, Math.max(0, o - 22) * 1.2); if (v < best) best = v; if (o < edge) edge = o; }
        return [best, edge]; };
      // 空の道（F.sky）：道の外は深い谷底。道（柱の島の上面）は外へ向かって切り立つ崖になり、谷底（F.sky の深さ）まで落ちる。重なる所は高い方
      if (F.sky) rtAt = (x, z) => { let best = -1e9, edge = 1e9;
        for (const q of segs) { const { a, b, l } = q, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; let t = q.one ? 0 : (x - a[0]) * dx + (z - a[1]) * dz; t = Math.max(0, Math.min(l, t));
          const u = q.one ? 0 : t / l, d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), fy = a[2] + (b[2] - a[2]) * u, w = (a[3] + (b[3] - a[3]) * u) / 2 + (nz(x / 13, z / 13) - .5) * 4, o = Math.max(0, d - w);
          const v = Math.max(F.sky, fy - (o < 1.6 ? o * .9 : 1.44 + (o - 1.6) * 9) - (o > 4 ? (nz.fbm(x / 9, z / 9, 2) - .5) * 6 : 0)); if (v > best) best = v; if (o < edge) edge = o; }
        return [best, edge]; };
      baseH = (x, z) => rtAt(x, z)[0] + (nz.fbm(x / 30 + 7, z / 30, 2) - .5) * 1.1;
    }
    const L = { baseH, nz, sites: [], roads: [], bridges: [], river: null, lake: null, castle: null, spawn: null, rt: RT, inRoute: RT ? (x, z) => rtAt(x, z)[1] : () => 0 };
    // river from the north mountains to the south ones
    if (def.river) {
      const pts = []; let x = (r() - .5) * 240;
      for (let z = HW + 40; z >= -HW - 40; z -= 95) { pts.push([Math.max(-250, Math.min(250, x)), z]); x += (r() - .5) * 230; }
      L.river = chaikin(pts, 3); L.riverW = 9;
    }
    if (F) { if (F.river) { L.river = chaikin(F.river.map(p => p.slice()), 3); L.riverW = 9; } L.mesas = (F.mesas || []).map(m => Object.assign({ y: baseH(m.x, m.z) + m.dy }, m)); }
    if (def.lake) L.lake = { x: (r() - .5) * 60, z: 10 + (r() - .5) * 40, r: 118 };
    const rivD = (x, z) => L.river ? polyDist(x, z, L.river) : 1e9;
    const lakeD = (x, z) => L.lake ? Math.hypot(x - L.lake.x, z - L.lake.z) - L.lake.r : 1e9;
    // spawn (the hideout) in the south, the castle in the north
    if (F) { L.spawn = { x: F.spawn[0], z: F.spawn[1], r: 16 }; L.castle = RT ? { x: F.goal[0], z: F.goal[2], r: 0 } : { x: F.castle[0], z: F.castle[1], r: 62 };
      F.sites.forEach((st, i) => { const K = KIND[st.kind], isl = (F.isles || []).find(q => Math.hypot(q.x - st.x, q.z - st.z) < 3); L.sites.push({ id: i, kind: st.kind, x: st.x, z: st.z, r: K.r, y: isl ? isl.y : baseH(st.x, st.z) + (RT ? 0 : K.raise), ramp: K.ramp, name: st.name, obj: st.obj || K.obj, inu: st.inu, add: st.add, ev: st.ev }); }); }
    else {
    { let best = null; for (let t = 0; t < 60; t++) { const x = (r() - .5) * 300, z = -296 + r() * 12, s = Math.min(rivD(x, z), lakeD(x, z)); if (!best || s > best.s) best = { x, z, s }; if (s > 70) break; } L.spawn = { x: best.x, z: best.z, r: 16 }; }
    { let best = null; for (let t = 0; t < 80; t++) { const x = (r() - .5) * 300, z = 228 + r() * 12, s = Math.min(rivD(x, z), lakeD(x, z) + 40); if (!best || s > best.s) best = { x, z, s }; if (s > 110) break; } L.castle = { x: best.x, z: best.z, r: 62 }; }
    // bases
    const order = def.sites.slice();
    for (let i = 0; i < order.length; i++) {
      const K = KIND[order[i]]; let best = null;
      for (let t = 0; t < 500; t++) {
        const x = (r() - .5) * 2 * 285, z = -235 + r() * 430;
        let s = Math.min(rivD(x, z) - K.r - 34, lakeD(x, z) - K.r - 30, Math.hypot(x - L.spawn.x, z - L.spawn.z) - 140, Math.hypot(x - L.castle.x, z - L.castle.z) - 150);
        for (const o of L.sites) s = Math.min(s, Math.hypot(x - o.x, z - o.z) - 128);
        if (order[i] === 'sekisho' && L.river) s -= Math.max(0, rivD(x, z) - 90) * .2;  // checkpoints like to sit near the river crossing
        if (!best || s > best.s) best = { x, z, s }; if (s > 30 && t > 40) break;
      }
      const y = baseH(best.x, best.z) + K.raise;
      L.sites.push({ id: i, kind: order[i], x: best.x, z: best.z, r: K.r, y, ramp: K.ramp, name: K.nm(def.names[i]), obj: K.obj });
    }
    }
    if (RT) { L.castle.y = baseH(L.castle.x, L.castle.z); L.spawn.y = baseH(L.spawn.x, L.spawn.z);
      // 道：本道と脇道の線（8mごとの点。道の色・灯籠に使う）
      L.roads = F.route.map(pth => { const o = []; for (let i = 0; i < pth.length - 1; i++) { const a = pth[i], b = pth[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } const e = pth[pth.length - 1]; o.push([e[0], e[1]]); return o; });
      L.rivD = () => 1e9; L.lakeD = () => 1e9; return L; }
    L.castle.y = Math.max(baseH(L.castle.x, L.castle.z), baseH(L.castle.x + 40, L.castle.z), baseH(L.castle.x - 40, L.castle.z), baseH(L.castle.x, L.castle.z - 40)) + 17;
    L.spawn.y = baseH(L.spawn.x, L.spawn.z);
    // roads: a tree linking the hideout, the bases and the castle (shortest links first)
    const nodes = [L.spawn, ...L.sites, L.castle], inT = [0], edges = [];
    while (inT.length < nodes.length) {
      let bd = 1e9, bi = -1, bj = -1;
      for (const i of inT) for (let j = 0; j < nodes.length; j++) { if (inT.includes(j)) continue; const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) * (j === nodes.length - 1 ? 1.3 : 1); if (d < bd) { bd = d; bi = i; bj = j; } }
      inT.push(bj); edges.push([bi, bj]);
    }
    for (const [i, j] of edges) {
      const a = nodes[i], b = nodes[j], pts = [[a.x, a.z]];
      for (let k = 1; k < 4; k++) { const t = k / 4, px = -(b.z - a.z), pz = b.x - a.x, l = Math.hypot(px, pz) || 1, o = (r() - .5) * 50; pts.push([a.x + (b.x - a.x) * t + px / l * o, a.z + (b.z - a.z) * t + pz / l * o]); }
      pts.push([b.x, b.z]); L.roads.push(chaikin(pts, 2));
    }
    // bridges where a road crosses the river
    if (L.river) for (const rd of L.roads) for (let i = 0; i < rd.length - 1; i++) for (let j = 0; j < L.river.length - 1; j++) {
      const t = segX(rd[i], rd[i + 1], L.river[j], L.river[j + 1]); if (t < 0) continue;
      const x = rd[i][0] + (rd[i + 1][0] - rd[i][0]) * t, z = rd[i][1] + (rd[i + 1][1] - rd[i][1]) * t;
      if (!L.bridges.some(b => Math.hypot(b.x - x, b.z - z) < 30)) L.bridges.push({ x, z, ax: Math.abs(rd[i + 1][0] - rd[i][0]) > Math.abs(rd[i + 1][1] - rd[i][1]) ? 'x' : 'z' });
    }
    L.rivD = rivD; L.lakeD = lakeD;
    return L;
  }

  // ---- heights and colours on the grid
  function terrain(def, L) {
    const h = new Float32Array(N * N), col = new Float32Array(N * N * 3), nz = L.nz;
    const flats = [...L.sites.map(s => ({ x: s.x, z: s.z, r: s.r + 4, y: s.y, ramp: s.ramp })), { x: L.castle.x, z: L.castle.z, r: L.castle.r, y: L.castle.y, ramp: 48 }, { x: L.spawn.x, z: L.spawn.z, r: L.spawn.r, y: L.spawn.y, ramp: 26 }];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HW + i * S, z = -HW + j * S; let y = L.baseH(x, z);
      if (L.river) { const d = L.rivD(x, z), w = L.riverW + nz(x / 40, z / 40) * 6; const t = 1 - sstep(w, w + 26, d); if (t > 0) y = y + (-4.6 - y) * t; }
      if (L.lake) { const d = L.lakeD(x, z) + (nz.fbm(x / 50, z / 50, 2) - .5) * 40; const t = 1 - sstep(-30, 22, d); if (t > 0) y = y + (-6.5 - y) * t; }
      if (!L.rt) for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.ramp) { const t = 1 - sstep(f.r, f.r + f.ramp, d); y = y + (f.y - y) * t; } }
      if (L.rt && def.fixed.isles) for (const q of def.fixed.isles) { const d = Math.hypot(x - q.x, z - q.z) + (nz(x / 12 + 30, z / 12) - .5) * 5; if (d < q.r + 16) { const t = 1 - sstep(q.r, q.r + 16, d); y = Math.max(y, y + (q.y - y) * t); } }
      if (L.mesas) for (const m of L.mesas) { const d = Math.hypot(x - m.x, z - m.z) + (nz(x / 14 + 50, z / 14) - .5) * 7; if (d < m.r + 6) { const t = 1 - sstep(m.r, m.r + 5, d), my = y + (m.y + (nz(x / 9, z / 9) - .5) * 1.2 - y) * t; y = L.rt ? Math.max(y, my) : my; } }
      const e = Math.max(Math.abs(x), Math.abs(z)) - (L.rt ? 345 : 296); if (e > 0) y += Math.pow(e / 62, 2) * (70 + nz(x / 70, z / 70) * 50);
      h[j * N + i] = y;
    }
    // islands in the lake
    if (L.lake) { const r = rngOf(def.seed + 9); L.isles = []; for (let k = 0; k < 5; k++) { const a = r() * Math.PI * 2, d = r() * L.lake.r * .7, ix = L.lake.x + Math.cos(a) * d, iz = L.lake.z + Math.sin(a) * d, ir = 10 + r() * 14, iy = 1.5 + r() * 5;
      L.isles.push({ x: ix, z: iz, r: ir, y: iy });
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -HW + i * S, z = -HW + j * S, d = Math.hypot(x - ix, z - iz); if (d < ir + 16) { const t = 1 - sstep(ir, ir + 16, d), k2 = j * N + i; h[k2] = h[k2] + (iy - h[k2]) * t; } } } }
    const P = def.pal, C = {}; for (const k in P) C[k] = lin(P[k]);
    const mix = (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; }, c = [0, 0, 0], tmp = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = -HW + i * S, z = -HW + j * S, y = h[k];
      const hx = (h[k + (i < N - 1 ? 1 : 0)] - h[k - (i > 0 ? 1 : 0)]) / (2 * S), hz = (h[k + (j < N - 1 ? N : 0)] - h[k - (j > 0 ? N : 0)]) / (2 * S), ny = 1 / Math.sqrt(1 + hx * hx + hz * hz);
      mix(c, C.g1, C.g2, sstep(.3, .7, nz.fbm(x / 45, z / 45, 3)));
      for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r) { mix(tmp, c, C.dirt, .35 * (1 - d / f.r) + .2); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; } }
      let rd = 1e9; for (const r of L.roads) { const q = polyDist(x, z, r); if (q < rd) rd = q; }
      if (rd < 7) { mix(tmp, c, C.dirt, 1 - sstep(2.6, 6.5, rd)); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; }
      if (y < 1.4) { mix(tmp, c, C.sand, sstep(1.4, .2, y)); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; }
      if (y < -1.2) { mix(tmp, c, C.bed, sstep(-1.2, -3.5, y)); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; }
      const rk = sstep(.86, .68, ny); if (rk > 0) { mix(tmp, c, C.rock, rk); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; }
      if (y > 70 && !def.snow) { mix(tmp, c, lin(0xeef2f6), sstep(70, 95, y) * sstep(.5, .75, ny)); c[0] = tmp[0]; c[1] = tmp[1]; c[2] = tmp[2]; }
      const v = .9 + nz(x / 9, z / 9) * .2; col[k * 3] = c[0] * v; col[k * 3 + 1] = c[1] * v; col[k * 3 + 2] = c[2] * v;
    }
    return { h, col };
  }

  // ---- build everything
  function build(c, key) {
    const def = DEFS[key], L = layout(def), T = terrain(def, L), r = rngOf(def.seed + 77), F = def.fixed, RT = L.rt;
    c.setTerrain({ S, N, X0: -HW, h: T.h, col: T.col });
    const { B, D, G, M } = c, TH = c.TH;
    const info = { key, def, L, sites: [], spawn: null, castle: null, coins: [], seals: [], patrols: [], air: [], perches: [], okugi: [], chests: [] };
    const roadD = (x, z) => { let d = 1e9; for (const rd of L.roads) { const q = polyDist(x, z, rd); if (q < d) d = q; } return d; };
    const minH = (x0, x1, z0, z1) => Math.min(TH(x0, z0), TH(x1, z0), TH(x0, z1), TH(x1, z1), TH((x0 + x1) / 2, (z0 + z1) / 2));
    // boxes of the current base: guards are placed where nothing stands
    let occ = [];
    const box = (x0, x1, y0, y1, z0, z1, m, o) => { B(x0, x1, y0, y1, z0, z1, m, o); occ.push([x0, x1, z0, z1, y1]); };
    const free = (x, z, m = 1) => !occ.some(b => x > b[0] - m && x < b[1] + m && z > b[2] - m && z < b[3] + m);

    // invisible walls at the edge of the playable land (the mountains rise steeply there anyway)
    const E = PLAY + 2;
    B(-E - 10, E + 10, -50, 400, E, E + 10, 'rock', { hide: true }); B(-E - 10, E + 10, -50, 400, -E - 10, -E, 'rock', { hide: true });
    B(E, E + 10, -50, 400, -E, E, 'rock', { hide: true }); B(-E - 10, -E, -50, 400, -E, E, 'rock', { hide: true });

    // ---- pieces
    function roof(x, y, z, w, d, rh, mat = 'roof') {
      box(x - w / 2 - 1.2, x + w / 2 + 1.2, y, y + .45, z - d / 2 - 1.2, z + d / 2 + 1.2, mat);
      D(G.roof, M[mat], x, y + .45 + rh / 2, z, 0, w + 2.4, rh, d + 2.4);
      for (let k = 1; k <= 3; k++) { const f = 1 - .7 * k / 4, W = (w + 2.4) * f, Dd = (d + 2.4) * f; B(x - W / 2, x + W / 2, y + .45, y + .45 + rh * k / 4, z - Dd / 2, z + Dd / 2, mat, { hide: true }); }
      return y + .45 + rh;
    }
    function house(x, y, z, w, d, h, o = {}) {
      const y0 = minH(x - w / 2, x + w / 2, z - d / 2, z + d / 2) - .6;
      box(x - w / 2, x + w / 2, y0, y + h, z - d / 2, z + d / 2, o.wall || 'plaster');
      D(G.box, M.stone, x, y + .3, z, 0, w + .6, .6, d + .6);
      D(G.box, M.wood, x, y + 1.1, z, 0, w + .15, 1, d + .15);
      D(G.box, M.wood, x, y + h - .3, z, 0, w + .2, .3, d + .2);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) D(G.box, M.wood, x + sx * (w / 2 + .05), y + h / 2, z + sz * (d / 2 + .05), 0, .45, h, .45, false);
      if (w > 6) D(G.box, M.lattice, x, y + h * .55, z - d / 2 - .06, 0, Math.min(2.4, w * .35), 1.2, .1, false);
      D(G.box, o.lit ? M.paper : M.lattice, x, y + h * .45, z + d / 2 + .06, 0, Math.min(w * .5, 6), h * .42, .1, false);
      let top = roof(x, y + h, z, w, d, o.rh || Math.min(w, d) * .3, o.roof || 'roof');
      D(G.box, M.roofDark, x, top + .1, z, 0, w > d ? w * .5 : .5, .4, w > d ? .5 : d * .5);
      if (o.second) { box(x - w * .3, x + w * .3, y + h + .4, y + h + 4.5, z - d * .3, z + d * .3, o.wall || 'plaster'); top = roof(x, y + h + 4.5, z, w * .6, d * .6, Math.min(w, d) * .2, o.roof || 'roof'); }
      return top;
    }
    function tower(x, y, z, h, o = {}) { // 櫓: four posts, a floor high up with a low rail, a small roof. Returns the floor height.
      const s = o.s || 2.2;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * s, pz = z + sz * s; box(px - .25, px + .25, TH(px, pz) - .5, y + h + 3.2, pz - .25, pz + .25, 'wood'); }
      for (let k = 1; k < 3; k++) { D(G.box, M.wood, x, y + h * k / 3, z - s, 0, s * 2, .2, .2, false); D(G.box, M.wood, x, y + h * k / 3, z + s, 0, s * 2, .2, .2, false); D(G.box, M.wood, x - s, y + h * k / 3, z, 0, .2, .2, s * 2, false); D(G.box, M.wood, x + s, y + h * k / 3, z, 0, .2, .2, s * 2, false); }
      box(x - s - .4, x + s + .4, y + h - .4, y + h, z - s - .4, z + s + .4, 'wood');
      for (const [a, b, cc, dd] of [[-1, 1, -1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, 1, -1, 1]]) B(x + a * (s + .4) - (a === b ? .1 : 0), x + b * (s + .4) + (a === b ? .1 : 0), y + h, y + h + .9, z + cc * (s + .4) - (cc === dd ? .1 : 0), z + dd * (s + .4) + (cc === dd ? .1 : 0), 'wood');
      roof(x, y + h + 3.2, z, s * 2, s * 2, 1.4, o.roof || 'roofDark');
      if (o.bell) D(G.cyl, M.metal, x, y + h + 2, z, 0, .9, 1.2, .9);
      return y + h;
    }
    function fenceX(x0, x1, z, y, h, m = 'wood') { // palisade along x (stakes with pointed tops)
      const yb = Math.min(TH(x0, z), TH(x1, z), TH((x0 + x1) / 2, z)) - .8; box(x0, x1, yb, y + h, z - .4, z + .4, m);
      for (let x = x0 + .5; x < x1; x += 1.1) D(G.cone7, M.wood, x, y + h + .4, z, 0, .55, .8, .55, false);
    }
    function fenceZ(z0, z1, x, y, h, m = 'wood') {
      const yb = Math.min(TH(x, z0), TH(x, z1), TH(x, (z0 + z1) / 2)) - .8; box(x - .4, x + .4, yb, y + h, z0, z1, m);
      for (let z = z0 + .5; z < z1; z += 1.1) D(G.cone7, M.wood, x, y + h + .4, z, 0, .55, .8, .55, false);
    }
    function gate(x, y, z, w, ax) { // 門 over an opening (ax: the wall runs along x or z)
      const h = 6.5;
      for (const sg of [-1, 1]) { const px = ax === 'x' ? x + sg * w / 2 : x, pz = ax === 'x' ? z : z + sg * w / 2; box(px - .45, px + .45, y - .5, y + h, pz - .45, pz + .45, 'wood'); }
      if (ax === 'x') { D(G.box, M.wood, x, y + h - .6, z, 0, w + 1.6, .6, .7); roof(x, y + h, z, w + 1, 2, 1.2, 'roofDark'); }
      else { D(G.box, M.wood, x, y + h - .6, z, 0, .7, .6, w + 1.6); roof(x, y + h, z, 2, w + 1, 1.2, 'roofDark'); }
    }
    function nobori(x, y, z, m = 'clothR') { D(G.cyl6, M.wood, x, y + 3, z, 0, .12, 6, .12, false); D(G.box, M[m], x + .45, y + 3.6, z, 0, .8, 3.4, .05, false); }
    function fire(x, y, z) { D(G.cone7, M.wood, x, y + .4, z, 0, 1.4, .8, 1.4, false); info.fires.push([x, y + 1.2, z]); } // the flame itself is drawn (and can be put out) by the game
    function barrels(x, y, z) { box(x - .6, x + .6, y - .3, y + 1.2, z - .6, z + .6, 'wood'); D(G.cyl, M.wood, x, y + .6, z, 0, 1.1, 1.2, 1.1); }
    info.fires = [];

    // ---- trees and rocks
    const W = def.trees, wsum = Object.values(W).reduce((a, b) => a + b, 0);
    const pickTree = () => { let x = r() * wsum; for (const k in W) { x -= W[k]; if (x <= 0) return k; } return 'pine'; };
    function tree(kind, x, y, z, s) {
      if (kind === 'pine' || kind === 'snowpine') {
        B(x - .35 * s, x + .35 * s, y - 1, y + 6 * s, z - .35 * s, z + .35 * s, 'bark', { hide: true }); D(G.cyl6, M.kbark, x, y + 2.6 * s, z, r() * 3, .6 * s, 5.6 * s, .6 * s);
        for (let i = 0; i < 3; i++) D(G.cone7, kind === 'snowpine' ? (i === 2 ? M.ksnow : M.kleaf3) : M.kleaf, x, y + (4.6 + i * 2.1) * s, z, r() * 3, (5.2 - i * 1.35) * s, 3.2 * s, (5.2 - i * 1.35) * s);
        if (kind === 'snowpine') D(G.cone7, M.ksnow, x, y + 5.1 * s, z, 0, 4.6 * s, 1.4 * s, 4.6 * s, false);
        if (s > 1.05 && r() < .5) { B(x - 1.1 * s, x + 1.1 * s, y + 8.2 * s, y + 8.6 * s, z - 1.1 * s, z + 1.1 * s, 'leaf', { hide: true }); info.perches.push([x, y + 8.6 * s, z]); }
      } else if (kind === 'broad' || kind === 'maple' || kind === 'sakura') {
        const lm = kind === 'maple' ? (r() < .6 ? M.kmaple : M.kmaple2) : kind === 'sakura' ? M.sakura : (r() < .5 ? M.kleaf : M.kleaf2);
        B(x - .4 * s, x + .4 * s, y - 1, y + 5 * s, z - .4 * s, z + .4 * s, 'bark', { hide: true }); D(G.cyl6, M.kbark, x, y + 2.5 * s, z, 0, .75 * s, 5 * s, .75 * s);
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), rr = (i ? 1.6 : 0) * s; D(G.leaf || G.ico, lm, x + Math.cos(a) * rr, y + (5.6 + r() * 1.6 + (i ? 0 : 1.2)) * s, z + Math.sin(a) * rr, r() * 3, (3.4 + r()) * s, (2.7 + r() * .6) * s, (3.4 + r()) * s); }
        if (s > 1.05 && r() < .4) { B(x - 1.4 * s, x + 1.4 * s, y + 7.3 * s, y + 7.7 * s, z - 1.4 * s, z + 1.4 * s, 'leaf', { hide: true }); info.perches.push([x, y + 7.7 * s, z]); }
      } else if (kind === 'bamboo') {
        const n = 4 + Math.floor(r() * 5);
        for (let i = 0; i < n; i++) { const bx = x + (r() - .5) * 6, bz = z + (r() - .5) * 6, bh = (13 + r() * 9) * s, by = TH(bx, bz) - .3;
          B(bx - .22, bx + .22, by, by + bh, bz - .22, bz + .22, 'bamboo', { hide: true }); D(G.cyl6, M.bamboo, bx, by + bh / 2, bz, 0, .36, bh, .36, false);
          if (i % 2 === 0) D(G.leaf || G.ico, M.kleaf2, bx, by + bh - .5, bz, r() * 3, 3.2, 2.2, 3.2, false); }
      }
    }
    function rock(x, y, z, s) { D(G.ico, M.krock, x, y + s * .3, z, r() * 6, s * 1.6, s * 1.1, s * 1.4); B(x - s * .6, x + s * .6, y - .5, y + s * .85, z - s * .5, z + s * .5, 'rock', { hide: true }); }

    // ---- the hideout (隠れ家): where you arrive and leave
    { const s = L.spawn, y = TH(s.x, s.z); info.spawn = [s.x + 2, TH(s.x + 2, s.z - 5), s.z - 5]; occ = [];
      house(s.x - 7, y, s.z - 4, 7, 5, 3.4, { roof: 'straw', rh: 2.4, lit: true, wall: 'wood' });
      for (const sx of [-1.8, 1.8]) box(s.x + 6 + sx - .25, s.x + 6 + sx + .25, y - .5, y + 4.6, s.z + 4 - .25, s.z + 4 + .25, 'red');
      D(G.box, M.red, s.x + 6, y + 4.4, s.z + 4, 0, 5.2, .35, .45); D(G.box, M.roofDark, s.x + 6, y + 4.85, s.z + 4, 0, 5.8, .3, .6); D(G.box, M.red, s.x + 6, y + 3.6, s.z + 4, 0, 4, .25, .3);
      fire(s.x, y, s.z + 3); nobori(s.x - 3, y, s.z + 2, 'clothB');
      info.home = [s.x + 2.5, y, s.z + 1]; }

    // ---- bases
    const prefixes = def.names;
    for (const st of L.sites) {
      occ = []; const { x, z, r: R, y } = st, si = { id: st.id, kind: st.kind, name: st.name, obj: st.obj, x, y, z, r: R, guards: [], air: [], piles: [], scroll: null, cage: null, add: st.add, ev: st.ev };
      const addG = (type, gx, gz, o = {}) => { if (def.core && type === 'mihari') type = 'kane'; const gy = o.y != null ? o.y : TH(gx, gz); si.guards.push(Object.assign({ type, x: gx, y: gy, z: gz, yaw: r() * Math.PI * 2 }, o)); };
      const spot = (m = 1.2, rr = R * .8) => { for (let t = 0; t < 40; t++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rr, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (free(px, pz, m)) return [px, pz]; } return [x + (r() - .5) * 6, z + (r() - .5) * 6]; };
      const toward = Math.atan2(L.castle.x - x, L.castle.z - z);
      if (st.kind === 'toride') {
        const hs = 26, gw = 9;
        fenceX(x - hs, x + hs, z + hs, y, 5); fenceZ(z - hs, z + hs, x - hs, y, 5); fenceZ(z - hs, z + hs, x + hs, y, 5);
        fenceX(x - hs, x - gw / 2, z - hs, y, 5); fenceX(x + gw / 2, x + hs, z - hs, y, 5); gate(x, y, z - hs, gw, 'x');
        const tops = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => { const tx = x + a * (hs - 3.5), tz = z + b * (hs - 3.5); return [tx, tower(tx, y, tz, 9, { bell: i === 3 }), tz]; });
        tops.forEach((t, i) => addG(i === 3 ? 'mihari' : 'yumi', t[0], t[2], { y: t[1] + .02, post: true }));
        house(x - 10, y, z + 10, 12, 8, 4.2, { roof: 'roofDark' }); house(x + 11, y, z + 6, 9, 12, 4, { roof: 'roofDark', lit: true });
        // the storehouse (蔵): hollow with an open door, the secret letter inside
        { const kx = x - 9, kz = z - 6, kw = 8, kd = 7, kh = 5;
          box(kx - kw / 2, kx + kw / 2, y - .5, y + kh, kz + kd / 2 - .6, kz + kd / 2, 'plaster'); box(kx - kw / 2, kx - kw / 2 + .6, y - .5, y + kh, kz - kd / 2, kz + kd / 2, 'plaster'); box(kx + kw / 2 - .6, kx + kw / 2, y - .5, y + kh, kz - kd / 2, kz + kd / 2, 'plaster');
          box(kx - kw / 2, kx - 1.3, y - .5, y + kh, kz - kd / 2, kz - kd / 2 + .6, 'plaster'); box(kx + 1.3, kx + kw / 2, y - .5, y + kh, kz - kd / 2, kz - kd / 2 + .6, 'plaster'); box(kx - 1.3, kx + 1.3, y + 3, y + kh, kz - kd / 2, kz - kd / 2 + .6, 'plaster');
          D(G.box, M.wood, kx, y + .04, kz, 0, kw - 1, .08, kd - 1); D(G.box, M.wood, kx, y + .45, kz + 1, 0, 1.4, .9, .9); roof(kx, y + kh, kz, kw, kd, 2, 'roof');
          si.scroll = [kx, y + 1.25, kz + 1]; }
        if (def.core) { // 甲賀が捕らわれている牢（侍大将・赤熊が鍵を持つ）
          const cx = x + 12, cz = z - 13; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B(cx + Math.cos(a) * 1.9 - .12, cx + Math.cos(a) * 1.9 + .12, y, y + 3, cz + Math.sin(a) * 1.9 - .12, cz + Math.sin(a) * 1.9 + .12, 'wood'); }
          D(G.cyl, M.wood, cx, y + 3.1, cz, 0, 4.4, .3, 4.4); occ.push([cx - 2.4, cx + 2.4, cz - 2.4, cz + 2.4, y + 3]); si.koga = [cx, y, cz]; si.boss = [x - 2, y, z + 4]; }
        fire(x + 2, y, z - 4); nobori(x - 4, y, z - hs + 2); nobori(x + 4, y, z - hs + 2); for (let k = 0; k < 4; k++) { const [bx, bz] = spot(1.6, R * .6); barrels(bx, y, bz); }
        for (let k = 0; k < 6; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('samu', gx, gz, { leader: true }); }
        addG('ashi', x - 3, z - hs - 2, { yaw: Math.PI }); addG('ashi', x + 3, z - hs - 2, { yaw: Math.PI });
        si.air.push({ type: 'tako', x, y: y + 22, z, R: 30 });
        if (def.core && !RT) { const ty = tower(x, y, z + 18, 20, { s: 2.4 }); info.okugi.push({ id: 'tengu', x, y: ty, z: z + 18 }); }   // 大櫓
      } else if (st.kind === 'sekisho') {
        // a checkpoint: a fence across the land with a gate, a guardhouse; the officer (役人) is the target
        const ax = Math.abs(Math.cos(toward)) > .7 ? 'x' : 'z', hs = 22, gw = 7;
        if (ax === 'x') { fenceX(x - hs, x - gw / 2, z, y, 4.5); fenceX(x + gw / 2, x + hs, z, y, 4.5); } else { fenceZ(z - hs, z - gw / 2, x, y, 4.5); fenceZ(z + gw / 2, z + hs, x, y, 4.5); }
        gate(x, y, z, gw, ax);
        const hx = ax === 'x' ? x + 10 : x - 7, hz = ax === 'x' ? z - 7 : z + 10; house(hx, y, hz, 8, 6, 3.8, { roof: 'roofDark', lit: true });
        const t1 = ax === 'x' ? [x - 14, z + 5] : [x + 5, z - 14]; const ty = tower(t1[0], y, t1[1], 8, { bell: true }); addG('mihari', t1[0], t1[1], { y: ty + .02, post: true });
        nobori(x - 2, y, z - 3); nobori(x + 2, y, z + 3); fire(hx + (ax === 'x' ? -5 : 5), y, hz);
        addG('samu', x + (ax === 'x' ? 0 : 3), z + (ax === 'x' ? 3 : 0), { target: true, hat: true });
        for (let k = 0; k < 2; k++) addG('samu', x + (k ? 2.5 : -2.5) * (ax === 'x' ? 1 : 0) + (ax === 'z' ? -2 : 0), z + (k ? 2.5 : -2.5) * (ax === 'z' ? 1 : 0) + (ax === 'x' ? -2 : 0));
        for (let k = 0; k < 4; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('yumi', gx, gz); }
      } else if (st.kind === 'mura') {
        // an occupied village: houses, a cage with a captive, the occupiers
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + r() * .5, d = 14 + r() * 14, hx = x + Math.cos(a) * d, hz = z + Math.sin(a) * d; if (!free(hx, hz, 6)) continue; house(hx, y, hz, 7 + r() * 4, 6 + r() * 3, 3.4, { roof: r() < .5 ? 'straw' : 'roof', rh: 2.4, lit: r() < .5, wall: r() < .5 ? 'wood' : 'plaster' }); }
        { const cx = x + 3, cz = z - 2; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; B(cx + Math.cos(a) * 1.8 - .12, cx + Math.cos(a) * 1.8 + .12, y, y + 3, cz + Math.sin(a) * 1.8 - .12, cz + Math.sin(a) * 1.8 + .12, 'wood'); }
          D(G.cyl, M.wood, cx, y + 3.1, cz, 0, 4.2, .3, 4.2); occ.push([cx - 2, cx + 2, cz - 2, cz + 2, y + 3]); si.cage = [cx, y, cz]; }
        D(G.cyl, M.stone, x - 6, y + .5, z + 5, 0, 2.4, 1, 2.4); occ.push([x - 7.5, x - 4.5, z + 3.5, z + 6.5, y + 1]); fire(x + 8, y, z + 4);
        for (let k = 0; k < 6; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('shino', gx, gz); } { const [gx, gz] = spot(); addG('samu', gx, gz, { leader: true }); }
        si.air.push({ type: 'shiki', x, y: y + 14, z, R: 24, n: 4 });
      } else if (st.kind === 'yaei') {
        // a field camp: curtains (陣幕), tents, the supply piles (兵糧) to burn
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + r() * .6, d = 12 + r() * 10, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (!free(tx, tz, 4)) continue;
          D(G.roof, r() < .5 ? M.clothW : M.clothB, tx, y + 1.6, tz, 0, 5, 3.2, 5); box(tx - 1.8, tx + 1.8, y - .3, y + 1.6, tz - 1.8, tz + 1.8, 'clothW', { hide: true }); }
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const mx = x + a * 24, mz = z + b * 24; if (a) { box(mx - .1, mx + .1, y - .3, y + 2.6, mz - 9, mz + 9, 'clothB', { hide: true }); D(G.box, M.clothB, mx, y + 1.4, mz, 0, .1, 2.2, 18, false); } else { box(mx - 9, mx + 9, y - .3, y + 2.6, mz - .1, mz + .1, 'clothB', { hide: true }); D(G.box, M.clothB, mx, y + 1.4, mz, 0, 18, 2.2, .1, false); } }
        for (let k = 0; k < 3; k++) { const [px, pz] = spot(2.2, R * .55); si.piles.push([px, y, pz]); occ.push([px - 1.6, px + 1.6, pz - 1.6, pz + 1.6, y + 2]); }
        fire(x, y, z); nobori(x - 3, y, z + 3); nobori(x + 3, y, z - 3, 'clothB');
        for (const [a, b] of [[-1, -1], [1, 1]]) { const tx = x + a * 18, tz = z + b * 18, ty = tower(tx, y, tz, 7); addG('yumi', tx, tz, { y: ty + .02, post: true }); }
        for (let k = 0; k < 7; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('mihari', gx, gz); }
        si.air.push({ type: 'tako', x, y: y + 20, z, R: 26 }); si.air.push({ type: 'tako', x, y: y + 26, z, R: 34 });
      } else if (st.kind === 'tera') {
        // a mountain temple: main hall, a five-storey pagoda, a bell house; an enemy master ninja (上忍) is the target
        house(x, y, z + 10, 16, 11, 5.5, { roof: 'roofDark', rh: 4.5, lit: true, wall: 'wood' });
        { const px = x - 15, pz = z - 6; let py = y; for (let k = 0; k < 5; k++) { const w = 7 - k * .9; box(px - w / 2, px + w / 2, py - (k ? 0 : .6), py + 2.6, pz - w / 2, pz + w / 2, 'wood'); py = roof(px, py + 2.6, pz, w, w, .9, 'roofDark') - .5; }
          D(G.cyl6, M.metal, px, py + 3, pz, 0, .25, 6, .25, false); info.coinsCand = (info.coinsCand || []).concat([[px, py + .6, pz]]); }
        { const bx = x + 14, bz = z - 8; for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(bx + sx * 2 - .2, bx + sx * 2 + .2, y - .5, y + 5, bz + sz * 2 - .2, bz + sz * 2 + .2, 'wood'); roof(bx, y + 5, bz, 4, 4, 1.6, 'roofDark'); D(G.cyl, M.metal, bx, y + 3.6, bz, 0, 1.4, 1.8, 1.4); }
        gate(x, y, z - R + 4, 6, 'x'); for (const sx of [-1, 1]) { D(G.box, M.stone, x + sx * 4, y + .9, z - R + 8, 0, 1, 1.8, 1); }
        addG('shino', x, z + 3, { target: true, jonin: true });
        for (let k = 0; k < 4; k++) { const [gx, gz] = spot(); addG('shino', gx, gz); }
        for (let k = 0; k < 2; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        si.air.push({ type: 'shiki', x: x - 10, y: y + 18, z, R: 22, n: 5 }); si.air.push({ type: 'shiki', x: x + 10, y: y + 24, z: z + 6, R: 18, n: 4 });
      } else if (st.kind === 'monomi') {
        // 物見櫓：見上げるほど高い櫓がひとつ。梯子はない。壁を登れる者だけがてっぺんに立てる
        const ty = tower(x, y, z, RT ? 14 : 24, { s: 2.6, bell: true }); if (!RT) info.okugi.push({ id: 'ni', x: x, y: ty, z: z });
        for (const a of [-1, 1]) { const tx = x + a * 15, tz = z + 9, t2 = tower(tx, y, tz, 7); addG('yumi', tx, tz, { y: t2 + .02, post: true }); }
        house(x - 5, y, z - 14, 8, 6, 3.6, { roof: 'straw', rh: 2.4, wall: 'wood', lit: true }); fire(x + 7, y, z - 6); nobori(x - 3, y, z + 5); nobori(x + 3, y, z + 5, 'clothB');
        addG('mihari', x + 4, z - 5);
        for (let k = 0; k < 4; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('samu', gx, gz, { leader: true }); }
      } else if (st.kind === 'yagura') {
        // lookout towers on a rise: archers high up; rope lines between the towers
        const tw = []; for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4, tx = x + Math.cos(a) * 17, tz = z + Math.sin(a) * 17, ty = tower(tx, y, tz, 13 + (k % 2) * 4, { bell: k === 0 }); tw.push([tx, ty, tz]); addG(k === 0 ? 'mihari' : 'yumi', tx, tz, { y: ty + .02, post: true }); }
        for (let k = 0; k < 4; k++) { const a = tw[k], b = tw[(k + 1) % 4], mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, my = Math.min(a[1], b[1]) + 1, l = Math.hypot(b[0] - a[0], b[2] - a[2]); D(G.cyl6, M.straw, mx, my, mz, -Math.atan2(b[2] - a[2], b[0] - a[0]), l, .08, .08, false); }
        fire(x, y, z); nobori(x + 2, y, z + 2);
        for (let k = 0; k < 4; k++) { const [gx, gz] = spot(); addG('ashi', gx, gz); }
        { const [gx, gz] = spot(); addG('samu', gx, gz, { leader: true }); }
        si.air.push({ type: 'tako', x, y: y + 26, z, R: 28 }); si.air.push({ type: 'shiki', x, y: y + 20, z, R: 30, n: 4 });
      }
      if (def.core) {
        // 大盾：拠点ごとに足軽の1〜2人が大盾になる（村は除く）
        if (st.kind !== 'mura') { let n = st.kind === 'toride' || st.kind === 'sekisho' ? 2 : 1; for (const g of si.guards) if (n > 0 && g.type === 'ashi' && !g.post) { g.type = 'tate'; n--; } }
        if (st.inu) for (let k = 0; k < 3; k++) { const [kx, kz] = spot(2, R * .6); box(kx - .9, kx + .9, y - .3, y + 1.2, kz - .8, kz + .8, 'wood'); D(G.roof, M.straw, kx, y + 1.6, kz, 0, 2.2, .9, 2); }
        { const [cx, cz] = spot(1.4, R * .5); info.chests.push([cx, y, cz]); }
        // 天狗の峰：鷹の籠は高い櫓の上、鷹匠は鷹の巣の牢の中（侍大将は天狗面の上忍）
        if (st.ev === 'hawk') { let best = null; for (let t = 0; t < 40; t++) { const a = r() * Math.PI * 2, d = R * (.45 + r() * .3), tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (free(tx, tz, 4) && L.inRoute(tx, tz) < .5) { best = [tx, tz]; break; } }
          if (!best) best = [x + 8, z - 8]; const ty = tower(best[0], y, best[1], 18, { s: 2.4 }); si.hawk = [best[0], ty, best[1]]; }
        if (st.ev === 'taka') { const cx = x - 9, cz = z + 13; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B(cx + Math.cos(a) * 1.9 - .12, cx + Math.cos(a) * 1.9 + .12, y, y + 3, cz + Math.sin(a) * 1.9 - .12, cz + Math.sin(a) * 1.9 + .12, 'wood'); }
          D(G.cyl, M.wood, cx, y + 3.1, cz, 0, 4.4, .3, 4.4); occ.push([cx - 2.4, cx + 2.4, cz - 2.4, cz + 2.4, y + 3]); si.takaC = [cx, y, cz]; si.boss = [x + 4, y, z + 6]; }
      }
      info.sites.push(si);
    }
    // ---- 難所（固定の台地）：崖の祠＝壁の巻、峠＝凧の巻、滝の上＝水蜘蛛の巻、鷹の峰
    if (L.mesas) for (const m of L.mesas) {
      occ = []; const yt = TH(m.x, m.z);
      if (m.id === 'hokora') {
        house(m.x + 2.5, yt, m.z + 3, 4, 3.2, 2.6, { roof: 'red', rh: 1.6, wall: 'wood', lit: true });
        for (const sx of [-1.6, 1.6]) box(m.x - 3 + sx - .2, m.x - 3 + sx + .2, yt - .5, yt + 3.4, m.z - 5 - .2, m.z - 5 + .2, 'red');
        D(G.box, M.red, m.x - 3, yt + 3.3, m.z - 5, 0, 4.4, .3, .35); D(G.box, M.roofDark, m.x - 3, yt + 3.7, m.z - 5, 0, 5, .25, .5);
        info.okugi.push({ id: 'kabe', x: m.x - 3, y: yt, z: m.z - 1 });
        // 祠の裏の岩：崖の下から少しずつ高くなる岩の柱。跳んだ高さから一つ上の岩の上面へクナイを刺して登っていく
        const a0 = m.a != null ? m.a : Math.atan2(L.spawn.z - m.z, L.spawn.x - m.x) + .9, dd = m.r + 7.5, gb = TH(m.x + Math.cos(a0) * dd, m.z + Math.sin(a0) * dd), H = yt - gb, dh = 3.4, n = Math.max(2, Math.ceil(H / dh) - 1);   // 上から3.4mずつ下がる（跳んだ足の高さ2.85mより上、跳んだ手の高さ4.2mより下）。一番下の柱は跳んで乗れることもある
        info.steps = []; info.stepBase = gb;
        for (let i = 0; i < n; i++) { const a = a0 - i * .36, px = m.x + Math.cos(a) * dd, pz = m.z + Math.sin(a) * dd, top = yt - dh * (n - i);
          B(px - 1.4, px + 1.4, TH(px, pz) - 1, top, pz - 1.4, pz + 1.4, 'rock'); info.steps.push([px, top, pz]); }
      } else if (m.id === 'toge') { info.okugi.push({ id: 'tako', x: m.x, y: yt, z: m.z }); info.chests.push([m.x + 4, yt, m.z + 3]); nobori(m.x - 3, yt, m.z, 'clothR'); }
      else if (m.id === 'taki') { info.okugi.push({ id: 'mizu', x: m.x + 3, y: yt, z: m.z }); info.chests.push([m.x - 4, yt, m.z - 2]); }
      else if (m.id === 'taka') { info.chests.push([m.x, yt, m.z]); info.chests.push([m.x + 5, yt, m.z - 4]); }
      else if (m.id === 'misaki') { house(m.x + 3, yt, m.z + 3, 3.6, 3, 2.4, { roof: 'red', rh: 1.4, wall: 'wood', lit: true }); nobori(m.x - 4, yt, m.z - 2, 'clothR'); }
    }

    // ---- the castle (本城): stone walls on a raised hill, the keep (天守), the courtyard where the lord waits
    if (RT) { const k = L.castle; info.castle = { x: k.x, y: k.y, z: k.z, r: 0, barrier: 0, arena: [k.x, k.y, k.z], guards: [], gate: [k.x, k.y, k.z], none: true }; }
    else { const k = L.castle, x = k.x, z = k.z, y = k.y, hs = 46, th = 6, wh = 9, gw = 11; occ = [];
      const wallX = (x0, x1, zc) => { box(x0, x1, y - 6, y + wh, zc - th / 2, zc + th / 2, 'kstone'); D(G.box, M.plaster, (x0 + x1) / 2, y + wh + .7, zc, 0, x1 - x0, 1.4, .6); B(x0, x1, y + wh, y + wh + 1.4, zc + th / 2 - .6, zc + th / 2, 'plaster', { hide: true }); };
      const wallZ = (z0, z1, xc) => { box(xc - th / 2, xc + th / 2, y - 6, y + wh, z0, z1, 'kstone'); D(G.box, M.plaster, xc, y + wh + .7, (z0 + z1) / 2, 0, .6, 1.4, z1 - z0); };
      wallX(x - hs, x + hs, z + hs); wallZ(z - hs, z + hs, x - hs); wallZ(z - hs, z + hs, x + hs);
      wallX(x - hs, x - gw / 2, z - hs); wallX(x + gw / 2, x + hs, z - hs);
      // the main gate (大手門)
      for (const sg of [-1, 1]) box(x + sg * gw / 2 - .6, x + sg * gw / 2 + .6, y - .5, y + wh, z - hs - th / 2, z - hs + th / 2, 'wood');
      roof(x, y + wh, z - hs, gw + 2, th + 1, 2, 'roofDark');
      // corner turrets
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) house(x + a * (hs - 1), y + wh, z + b * (hs - 1), 8, 8, 3.6, { roof: 'roofDark', wall: 'plaster' });
      // the keep: a stone base and four storeys
      { const kx = x, kz = z + 18; box(kx - 13, kx + 13, y - .5, y + 6, kz - 10, kz + 10, 'kstone'); let ky = y + 6; const tiers = [[22, 16, 5], [17, 12, 4.4], [12, 9, 4], [7.5, 6, 3.6]];
        tiers.forEach(([w, d, h], i) => { box(kx - w / 2, kx + w / 2, ky, ky + h, kz - d / 2, kz + d / 2, 'plaster'); D(G.box, M.lattice, kx, ky + h * .5, kz - d / 2 - .06, 0, w * .6, h * .3, .1, false); ky = roof(kx, ky + h, kz, w, d, i === 3 ? 2.6 : 1.6, 'roofDark') - (i === 3 ? 0 : .8); });
        D(G.box, M.gold, kx - 2.2, ky + .4, kz, 0, .6, 1.2, .4); D(G.box, M.gold, kx + 2.2, ky + .4, kz, 0, .6, 1.2, .4);
        info.keepTop = [kx, ky, kz]; }
      for (const [a, b] of [[-1, -1], [1, -1]]) nobori(x + a * 8, y, z - hs + 5 + b, 'clothR');
      fire(x - 12, y, z - 20); fire(x + 12, y, z - 20);
      const g = []; const addG = (type, gx, gz, o = {}) => g.push(Object.assign({ type, x: gx, y: o.y != null ? o.y : TH(gx, gz), z: gz, yaw: Math.PI }, o));
      addG('samu', x - 4, z - hs - 4); addG('samu', x + 4, z - hs - 4);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addG('yumi', x + a * (hs - 1), z + b * (hs - 1), { y: y + wh + 4.1 + .45, post: true });
      addG('samu', x - 10, z - 26); addG('samu', x + 10, z - 26); addG('shino', x, z - 10);
      info.castle = { x, y, z, r: 62, barrier: 86, arena: [x, y, z - 14], guards: g, gate: [x, y, z - hs] };
      info.air.push({ type: 'tako', x, y: y + 34, z, R: 44 }); info.air.push({ type: 'tako', x: x + 20, y: y + 26, z: z - 30, R: 30 }); }

    // ---- bridges
    for (const b of L.bridges) {
      let a0 = 0, a1 = 0; const dx = b.ax === 'x' ? 1 : 0, dz = 1 - dx;
      while (a0 < 60 && TH(b.x - dx * a0, b.z - dz * a0) < 1.2) a0 += 1; while (a1 < 60 && TH(b.x + dx * a1, b.z + dz * a1) < 1.2) a1 += 1;
      a0 += 4; a1 += 4; const y = Math.max(TH(b.x - dx * a0, b.z - dz * a0), TH(b.x + dx * a1, b.z + dz * a1), 1.2) + .3, wd = 4.6;
      if (b.ax === 'x') { B(b.x - a0, b.x + a1, y - .6, y, b.z - wd / 2, b.z + wd / 2, 'wood'); for (const sg of [-1, 1]) D(G.box, M.red, b.x + (a1 - a0) / 2, y + .7, b.z + sg * (wd / 2 - .15), 0, a0 + a1, .14, .14, false);
        for (let t = -a0; t <= a1; t += 6) for (const sg of [-1, 1]) { D(G.box, M.red, b.x + t, y + .4, b.z + sg * (wd / 2 - .15), 0, .2, .8, .2, false); D(G.cyl6, M.wood, b.x + t, (y + TH(b.x + t, b.z) - 1) / 2, b.z + sg * 1.6, 0, .5, Math.max(.5, y - TH(b.x + t, b.z) + 1), .5, false); } }
      else { B(b.x - wd / 2, b.x + wd / 2, y - .6, y, b.z - a0, b.z + a1, 'wood'); for (const sg of [-1, 1]) D(G.box, M.red, b.x + sg * (wd / 2 - .15), y + .7, b.z + (a1 - a0) / 2, 0, .14, .14, a0 + a1, false);
        for (let t = -a0; t <= a1; t += 6) for (const sg of [-1, 1]) { D(G.box, M.red, b.x + sg * (wd / 2 - .15), y + .4, b.z + t, 0, .2, .8, .2, false); D(G.cyl6, M.wood, b.x + sg * 1.6, (y + TH(b.x, b.z + t) - 1) / 2, b.z + t, 0, .5, Math.max(.5, y - TH(b.x, b.z + t) + 1), .5, false); } }
      (info.coinsCand = info.coinsCand || []).push([b.x, -2.5, b.z]);
    }

    // ---- trees, rocks, a few roadside things
    const flats = [...L.sites.map(s => [s.x, s.z, s.r + 6]), [L.castle.x, L.castle.z, L.castle.r + 10], [L.spawn.x, L.spawn.z, L.spawn.r + 6], ...(L.mesas || []).map(m => [m.x, m.z, m.r + 14])];
    // the castle town (都): rows of houses along the roads, a lantern here and there
    if (def.town) {
      const hs = [];
      for (const rd of L.roads) for (let i = 3; i < rd.length - 3; i++) {
        const [x, z] = rd[i], [x2, z2] = rd[i + 1], l = Math.hypot(x2 - x, z2 - z) || 1, nx = -(z2 - z) / l, nzz = (x2 - x) / l;
        for (const sg of [-1, 1]) {
          if (r() < .15) continue;
          for (const back of [0, 1]) { if (back && r() < .45) continue;
          const w = 6 + r() * 4, d = 6 + r() * 3, off = 5.5 + Math.max(w, d) / 2 + back * 13, hx = x + nx * sg * off, hz = z + nzz * sg * off;
          if (Math.abs(hx) > PLAY - 20 || Math.abs(hz) > PLAY - 20) continue;
          const y = TH(hx, hz), lo = minH(hx - w / 2, hx + w / 2, hz - d / 2, hz + d / 2), hi = Math.max(TH(hx - w / 2, hz - d / 2), TH(hx + w / 2, hz - d / 2), TH(hx - w / 2, hz + d / 2), TH(hx + w / 2, hz + d / 2));
          if (lo < .6 || hi - lo > 3.2) continue;
          if (flats.some(f => Math.hypot(hx - f[0], hz - f[1]) < f[2] + Math.max(w, d) / 2)) continue;
          if (roadD(hx, hz) < Math.max(w, d) / 2 + 3) continue;
          if (hs.some(h => Math.abs(h[0] - hx) < (h[2] + w) / 2 + 2 && Math.abs(h[1] - hz) < (h[3] + d) / 2 + 2)) continue;
          if (L.river && polyDist(hx, hz, L.river) < 14) continue;
          hs.push([hx, hz, w, d]);
          const big = r() < .2;
          house(hx, y, hz, w, d, big ? 4.2 : 3.4, { second: big, lit: r() < .5, wall: r() < .3 ? 'wood' : 'plaster' });
          if (r() < .35) { const lx = hx + (r() < .5 ? -1 : 1) * (w / 2 + .5), lz = hz + d / 2 + .4; D(G.box, M.paper, lx, y + 2.6, lz, 0, .45, .7, .45, false); info.fires.push([lx, y + 2.6, lz, 1]); }
          }
        }
      }
      for (const h of hs) flats.push([h[0], h[1], Math.max(h[2], h[3]) / 2 + 2]);
      info.town = hs.length;
    }
    const nz = L.nz; let placed = 0;
    for (let t = 0; t < def.treeN * 5 && placed < def.treeN; t++) {
      const x = (r() * 2 - 1) * (PLAY + 14), z = (r() * 2 - 1) * (PLAY + 14), y = TH(x, z);
      if (y < .6) continue; const dens = nz.fbm(x / 110 + 300, z / 110, 3); if (r() > sstep(.36, .62, dens) * .95 + .05) continue;
      if (flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2])) continue; if (roadD(x, z) < 6) continue;
      const sl = Math.abs(TH(x + 2, z) - TH(x - 2, z)) + Math.abs(TH(x, z + 2) - TH(x, z - 2)); if (sl > 5) continue;
      tree(pickTree(), x, y, z, .8 + r() * .55); placed++;
    }
    for (let t = 0; t < 260; t++) { const x = (r() * 2 - 1) * PLAY, z = (r() * 2 - 1) * PLAY, y = TH(x, z); if (y < -2) continue; if (flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2])) continue; if (roadD(x, z) < 4) continue; rock(x, y, z, .6 + r() * r() * 3.2); }
    // stone lanterns and jizo along the roads
    for (const rd of L.roads) for (let i = 4; i < rd.length - 4; i += 6) { const [x, z] = rd[i], [x2, z2] = rd[i + 1], l = Math.hypot(x2 - x, z2 - z) || 1, px = x - (z2 - z) / l * 4, pz = z + (x2 - x) / l * 4, y = TH(px, pz); if (y < .5 || flats.some(f => Math.hypot(px - f[0], pz - f[1]) < f[2])) continue;
      B(px - .4, px + .4, y - .5, y + 1.4, pz - .4, pz + .4, 'stone'); D(G.box, M.stone, px, y + 1.65, pz, 0, 1.1, .25, 1.1); D(G.box, M.paper, px, y + 2.05, pz, 0, .55, .5, .55); D(G.roof, M.stone, px, y + 2.55, pz, 0, 1.3, .5, 1.3); info.fires.push([px, y + 2.05, pz, 1]); }
    // patrols walk the roads (a few points along a road)
    if (!RT) L.roads.forEach((rd, i) => { if (rd.length < 12 || r() < .2) return; const a = Math.floor(rd.length * (.2 + r() * .2)), b = Math.min(rd.length - 1, a + 8 + Math.floor(r() * 8)); info.patrols.push({ pts: rd.slice(a, b + 1).map(p => [p[0], TH(p[0], p[1]), p[1]]), n: 2 + (r() < .4 ? 1 : 0) }); });
    // air patrols between bases; ghost lights (鬼火) in the woods at night
    for (let k = 0; k < 3; k++) { const a = L.sites[k % L.sites.length], b = L.sites[(k + 2) % L.sites.length]; info.air.push({ type: 'tako', x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 30, z: (a.z + b.z) / 2, R: Math.hypot(a.x - b.x, a.z - b.z) / 2 }); }
    if (def.time === 'night' || def.time === 'mist' || def.time === 'nightcity') for (let k = 0; k < 6; k++) { const x = (r() - .5) * 560, z = (r() - .5) * 560; if (flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] + 20)) continue; info.air.push({ type: 'onibi', x, y: TH(x, z) + 4, z, R: 10, n: 3 }); }

    // ---- updrafts (上昇気流): ride them up with the kite. Near every base (an aerial way in), outside the castle wall and in a few valleys
    if (RT) info.drafts = F.drafts || [];
    else { const rr = rngOf(def.seed + 991); info.drafts = [];
      const ok = (x, z) => Math.abs(x) < PLAY - 30 && Math.abs(z) < PLAY - 30 && TH(x, z) > -.5 && !flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] + 3) && !info.drafts.some(d => Math.hypot(d.x - x, d.z - z) < 50);
      const put = (x, z, h) => { const y = TH(x, z); info.drafts.push({ x, y, z, r: 7, h }); };
      for (const st of L.sites) for (let t = 0; t < 30; t++) { const a = rr() * TAU, d = st.r + 22 + rr() * 25, x = st.x + Math.cos(a) * d, z = st.z + Math.sin(a) * d; if (ok(x, z)) { put(x, z, Math.max(42, st.y - TH(x, z) + 40)); break; } }
      for (let k = 0; k < 2; k++) for (let t = 0; t < 30; t++) { const a = (k ? -1 : 1) * (.6 + rr() * .8) - Math.PI / 2, d = 100 + rr() * 20, x = L.castle.x + Math.cos(a) * d, z = L.castle.z + Math.sin(a) * d; if (ok(x, z)) { put(x, z, Math.max(55, L.castle.y - TH(x, z) + 50)); break; } }
      for (let k = 0, t = 0; k < 3 && t < 200; t++) { const x = (rr() * 2 - 1) * 280, z = (rr() * 2 - 1) * 280; if (TH(x, z) < 6 && ok(x, z)) { put(x, z, 60); k++; } } }
    // ---- hidden koban (12): tower tops, tree tops, under bridges, peaks, the pagoda
    { const cand = (info.coinsCand || []).slice();
      for (const s of info.sites) for (const g of s.guards) if (g.post) cand.push([g.x + 1.4, g.y + .9, g.z + 1.4]);
      for (let k = 0; k < 8 && info.perches.length; k++) { const p = info.perches[Math.floor(r() * info.perches.length)]; cand.push([p[0], p[1] + 1, p[2]]); }
      const peaks = []; for (let t = 0; t < 600; t++) { const x = (r() * 2 - 1) * 285, z = (r() * 2 - 1) * 285, y = TH(x, z); if (y > 22 && !flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2] + 20)) peaks.push([x, y + 1.2, z]); }
      peaks.sort((a, b) => b[1] - a[1]); const far = []; for (const p of peaks) if (!far.some(q => Math.hypot(q[0] - p[0], q[2] - p[2]) < 90)) far.push(p);
      info.seals = RT ? [] : far.slice(0, 4).map(p => [p[0], p[1] - .2, p[2]]); if (!RT) cand.push(...far.slice(4, 9));
      if (RT) for (let i = cand.length - 1; i >= 0; i--) if (L.inRoute(cand[i][0], cand[i][2]) > 3) cand.splice(i, 1);
      if (info.keepTop) cand.push([info.keepTop[0], info.keepTop[1] + 1.4, info.keepTop[2]]);
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      info.coins = cand.slice(0, 12); info.fuda = cand.slice(12, 17); }   // hidden 札箱 (talisman boxes) on the leftover spots
    // ---- 道筋のあるステージの仕掛け：岩の幕（潜ってくぐる）・宝箱・奥義の巻・焚き火・ゴールの鳥居。柵・跳ね板・門は動く物なのでゲームの側で作る
    if (RT) {
      for (const c of F.curtains || []) { const fl = Math.min(TH(c.x, c.z), TH(c.x + (c.ax === 'x' ? 6 : 0), c.z + (c.ax === 'z' ? 6 : 0)), TH(c.x - (c.ax === 'x' ? 6 : 0), c.z - (c.ax === 'z' ? 6 : 0))), y0 = Math.max(fl + 2.6, WY - 2.4), hw = c.w / 2;
        if (c.ax === 'x') B(c.x - hw, c.x + hw, y0, y0 + 60, c.z - 1.4, c.z + 1.4, 'rock'); else B(c.x - 1.4, c.x + 1.4, y0, y0 + 60, c.z - hw, c.z + hw, 'rock');
        for (let k = 0; k < 6; k++) { const t = (k / 5 - .5) * c.w * .9, px = c.ax === 'x' ? c.x + t : c.x, pz = c.ax === 'z' ? c.z + t : c.z; D(G.ico, M.krock, px, y0 + .4, pz, r() * 6, 3.2, 2, 3.2, false); } }
      // 低い抜け穴：道をふさぐ岩に、伏せて這えばくぐれる低い穴（高さ1.15m）
      const holes = [];
      for (const h of F.holes || []) { const hw = h.w / 2, T = 3, ox = h.ax === 'x', a0 = ox ? [h.x - 1.3, h.x + 1.3, h.z - T, h.z + T] : [h.x - T, h.x + T, h.z - 1.3, h.z + 1.3];
        let gmax = -1e9, gmin = 1e9; for (let u = a0[0]; u <= a0[1]; u += .5) for (let v = a0[2]; v <= a0[3]; v += .5) { const g = TH(u, v); gmax = Math.max(gmax, g); gmin = Math.min(gmin, g); }
        const y = gmax + 1.15;
        if (ox) { B(h.x - hw, h.x - 1.3, gmin - 2, y + 60, h.z - T, h.z + T, 'rock'); B(h.x + 1.3, h.x + hw, gmin - 2, y + 60, h.z - T, h.z + T, 'rock'); }
        else { B(h.x - T, h.x + T, gmin - 2, y + 60, h.z - hw, h.z - 1.3, 'rock'); B(h.x - T, h.x + T, gmin - 2, y + 60, h.z + 1.3, h.z + hw, 'rock'); }
        B(a0[0], a0[1], y, y + 60, a0[2], a0[3], 'rock'); holes.push({ x: h.x, z: h.z, x0: a0[0], x1: a0[1], z0: a0[2], z1: a0[3], y });
        for (let k = 0; k < 7; k++) { const t = (k / 6 - .5) * h.w * .9, px = ox ? h.x + t : h.x, pz = ox ? h.z : h.z + t; D(G.ico, M.krock, px, y + 1 + r() * 2, pz, r() * 6, 3.4, 2.4, 3.4, false); }
        D(G.box, M.roofDark, h.x, (gmin + y) / 2, h.z, 0, ox ? 2.6 : .06, y - gmin, ox ? .06 : 2.6, false); }
      // 谷の見た目：崖の面の小さな木と草むら、崖を流れ落ちる滝（info.wfalls、帯は index が作る）、脇道の足跡（隠れた物への手がかり）
      info.wfalls = [];
      if (!F.sky) { const ed = (x, z) => L.inRoute(x, z), gr = (x, z) => [TH(x + 1, z) - TH(x - 1, z), TH(x, z + 1) - TH(x, z - 1)];
        for (let t = 0, n = 0; t < 4000 && n < 260; t++) { const x = (r() * 2 - 1) * PLAY, z = (r() * 2 - 1) * PLAY, o = ed(x, z); if (o < 5 || o > 16) continue; const y = TH(x, z);
          if (flats.some(f => Math.hypot(x - f[0], z - f[1]) < f[2])) continue; n++; const s = .35 + r() * .35;
          if (r() < .55) { D(G.cyl6, M.kbark, x, y + 1.2 * s, z, 0, .5 * s, 3 * s, .5 * s, false); for (let i = 0; i < 2; i++) D(G.cone7, M.kleaf, x, y + (3 + i * 1.8) * s, z, r() * 3, (4.4 - i * 1.3) * s, 2.8 * s, (4.4 - i * 1.3) * s, false); }
          else D(G.ico, r() < .5 ? M.kleaf2 : M.kleaf, x, y + .3, z, r() * 3, 2.2 + r() * 2, 1 + r(), 2.2 + r() * 2, false); }
        const fs = [];
        for (let t = 0; t < 8000 && fs.length < 3; t++) { const x = (r() * 2 - 1) * PLAY, z = (r() * 2 - 1) * PLAY, o = ed(x, z); if (o < 9 || o > 15) continue;
          if (fs.some(f => Math.hypot(f[0][0] - x, f[0][2] - z) < 90) || L.sites.some(q => Math.hypot(q.x - x, q.z - z) < 50) || (F.goal && Math.hypot(F.goal[0] - x, F.goal[2] - z) < 40) || Math.hypot(F.spawn[0] - x, F.spawn[1] - z) < 40) continue;
          const pts = []; let px = x, pz = z;
          for (let k = 0; k < 30; k++) { pts.push([px, TH(px, pz), pz]); if (ed(px, pz) < .3) break; const g = gr(px, pz), l = Math.hypot(g[0], g[1]) || 1; px -= g[0] / l; pz -= g[1] / l; }
          if (pts.length < 6 || pts[0][1] - pts[pts.length - 1][1] < 16 || ed(px, pz) > .5) continue;
          // 滝の上：落ち口の岩
          D(G.ico, M.krock, x, pts[0][1] + .4, z, r() * 3, 4.2, 1.6, 4.2, false); fs.push(pts); }
        info.wfalls = fs;
        // 足跡：脇道に沿って点々と（右・左を交互に）
        for (const pth of F.route.slice(1)) for (let i = 0; i < pth.length - 1; i++) { const a = pth[i], b = pth[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, ry = Math.atan2(dx, dz);
          let w = 0; for (let t = i ? 0 : 14, k = 0; t < l; t += .75, k++) { w += (r() - .5) * .5; w = Math.max(-1.5, Math.min(1.5, w)); const sd = (k % 2 ? .2 : -.2) + w, x = a[0] + dx * t - dz * sd, z = a[1] + dz * t + dx * sd;
            D(G.box, M.kbark, x, TH(x, z) + .03, z, ry + (r() - .5) * .3, .17, .04, .32, false); } } }
      for (const c of F.chests || []) info.chests.push([c[0], TH(c[0], c[1]), c[1]]);
      // 岩の棚：まわりより高い岩の上の宝箱（壁を覚えてから取りに来る）
      for (const t of F.towers || []) { const g = Math.min(TH(t.x - t.s, t.z - t.s), TH(t.x + t.s, t.z - t.s), TH(t.x - t.s, t.z + t.s), TH(t.x + t.s, t.z + t.s)), top = TH(t.x, t.z) + t.h;
        B(t.x - t.s, t.x + t.s, g - 1, top, t.z - t.s, t.z + t.s, 'rock'); D(G.ico, M.krock, t.x, top - .2, t.z, r() * 6, t.s * 2.1, 1.2, t.s * 2.1, false); info.chests.push([t.x, top, t.z]); }
      for (const o of F.okugi || []) info.okugi.push({ id: o.id, x: o.x, y: TH(o.x, o.z), z: o.z });
      info.camps = (F.camps || []).map(([x, z]) => { const y = TH(x, z); fire(x, y, z); nobori(x - 2.5, y, z + 1.5, 'clothB'); return [x, y, z]; });
      { const [gx, , gz] = F.goal, y = TH(gx, gz); info.goal = [gx, y, gz];
        for (const sx of [-1.7, 1.7]) B(gx + sx - .22, gx + sx + .22, y - .5, y + 4.2, gz - .22, gz + .22, 'red');
        D(G.box, M.red, gx, y + 4.1, gz, 0, 4.8, .32, .42); D(G.box, M.roofDark, gx, y + 4.5, gz, 0, 5.4, .28, .55); D(G.box, M.red, gx, y + 3.3, gz, 0, 3.8, .22, .3); }
      info.rt = { fences: (F.fences || []).map(f => Object.assign({ y: Math.min(TH(f.x, f.z), TH(f.x + 4, f.z), TH(f.x - 4, f.z)) }, f)),
        pads: (F.pads || []).map(p => Object.assign({ y: TH(p.x, p.z) }, p)), curtains: F.curtains || [], gates: (F.gates || []).map(g => Object.assign({ y: TH(g.x, g.z) }, g)) };
      info.rt.winds = F.winds || []; info.rt.holes = holes; info.sky = F.sky || 0; for (const a of F.air || []) info.air.push(a);
      if (F.chizu) info.chizu = [F.chizu[0], TH(F.chizu[0], F.chizu[1]), F.chizu[1]];
      if (F.trial) info.trial = Object.assign({ y: TH(F.trial.x, F.trial.z) }, F.trial);
      info.face = F.face;
    }
    return info;
  }

  window.KuniMap = { DEFS, ORDER, KIND, build, layout, HW, PLAY, S, N };
})();

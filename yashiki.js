// 屋敷（やしき）— the mansion of the story's 密命 (stealth mission). Rebuilt in Ver 0.41 after studying real buildings
// (docs/plan-yashiki.md): a 武家屋敷 made of separate wings joined by corridors around gardens, as in 書院造 palaces
// (二条城 二の丸御殿) and samurai houses, with the tricks of ninja houses (甲賀 望月家):
//   台所棟 … 土間 (かまど・水甕・井戸, open to the roof), 板の間 (囲炉裏・箱階段), 女中部屋, 厨子二階 (loft over the kitchen)
//   表     … 遠侍 (the guards' hall), 式台 (the formal entrance), 使者の間, 表廊下
//   大広間 … 三の間・二の間・一の間（上段）in a row, 武者隠しの間 behind the 帳台構え, 入側 and 縁側 facing the pond garden
//   渡り廊下 (鶯張り) across the 中庭 to the 奥御殿 … 仏間・寝所・書院, 北廊下; 二階 with a hidden room; 櫓 with the 望楼 (三階)
//   土蔵 … 観音開きの扉, 二階, 穴蔵 (the jail below)
// Each room is a rectangle with a floor height, a ceiling and wall finish by its rank and use. Walls, sliding doors, stairs, roofs
// and gardens are built from those rectangles through ctx.B (boxes) and ctx.R (roof triangles).
// YashikiMap.build(ctx, {seed, kind:'mitsu'|'ansatsu'|'kyushutsu', lv}) → info (spawn, guards, hides, doors, nav, rooms …)
(function () {
  'use strict';
  const TAU = Math.PI * 2, WT = .3;
  const makeRng = s => { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const mkFloorOf = T => y => { let f = 0; for (const t of T) if (y >= t) f++; return f; };
  const floorOf = mkFloorOf([-2, 5, 13.5]);
  const ri = (a, b) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6;
  const sub = (r, h) => {
    if (!ri(r, h)) return [r];
    const o = [], a = Math.max(r.x0, h.x0), b = Math.min(r.x1, h.x1);
    if (h.x0 > r.x0) o.push({ x0: r.x0, x1: h.x0, z0: r.z0, z1: r.z1 });
    if (h.x1 < r.x1) o.push({ x0: h.x1, x1: r.x1, z0: r.z0, z1: r.z1 });
    if (h.z0 > r.z0) o.push({ x0: a, x1: b, z0: r.z0, z1: h.z0 });
    if (h.z1 < r.z1) o.push({ x0: a, x1: b, z0: h.z1, z1: r.z1 });
    return o;
  };
  const subAll = (r, hs) => { let L = [{ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 }]; for (const h of hs) L = L.flatMap(q => sub(q, h)); return L.filter(q => q.x1 - q.x0 > .01 && q.z1 - q.z0 > .01); };
  const grow = (q, m) => ({ x0: q.x0 - m, x1: q.x1 + m, z0: q.z0 - m, z1: q.z1 + m });
  const BOUND = { x0: -66, x1: 66, z0: -54, z1: 54 }, SBOUND = { x0: -34, x1: 34, z0: -28, z1: 28 }, MBOUND = { x0: -38, x1: 38, z0: -38, z1: 38 }, MSBOUND = { x0: -54, x1: 54, z0: -42, z1: 42 }, MSYC = 6.3;

  // 無間城・城の層の3つの階（docs/design/mugen-floor-shiro*.js から写した。座標は m、x＝東・y＝南、80×60）
  const MFLOORS = [
    {"name":"城の階","rooms":[["",0,0,80,3,"corr","",3.4,0],["",0,57,80,3,"corr","",3.4,0],["",0,3,3,54,"corr","",3.4,0],["",77,3,3,54,"corr","",3.4,0],["破風の間",34,-4,12,4,"zashiki","",2.2,0.8],["破風の間",80,22,4,10,"zashiki","",2.2,0.8],["破風の間",-4,36,4,10,"secret","隠し",2.2,0.8],["",18,60,6,2,"hidden","",1,0],["武者隠し",3,3,4,10,"secret","",2.4,0.5],["武具の間",7,3,17,10,"store","槍・弓の棚",3,0.5],["",24,3,3,24,"corr","",2.6,0.5],["鉄砲の間",3,13,12,14,"store","鉄砲の棚",3,0.5],["番所",15,13,9,14,"zashiki","",2.8,0.5],["中廊下",3,27,53,3,"corr","",2.6,0.5],["武者溜まり",3,30,14,14,"hall","休む兵",3,0.5],["遠侍",17,30,10,14,"zashiki","詰めの侍",3,0.5],["階段の間",3,44,10,13,"stair","下の階から",3,0.5],["詰所",13,44,14,13,"zashiki","",2.8,0.5],["御用部屋",27,3,12,10,"lib","",3,0.5],["祐筆の間",39,3,9,10,"lib","",3,0.5],["書庫",48,3,8,10,"lib","本棚",2.8,0.5],["入側",27,13,29,2,"corr","",2.6,0.5],["次の間",27,15,10,12,"zashiki","",3,0.5],["老中の間",37,15,12,12,"zashiki","錠口の鍵",3,0.8],["納戸",49,15,7,12,"store","長持",2.4,0.5],["茶坊主部屋",27,30,9,10,"zashiki","",2.6,0.5],["囲炉裏の間",36,30,12,10,"zashiki","囲炉裏",2.8,0.5],["御膳所",48,30,8,10,"store","",2.8,0.5],["南の廊下",27,40,29,2,"corr","",2.6,0.5],["物置",27,42,10,15,"store","",2.6,0.5],["塩硝蔵",37,42,10,15,"store","火薬",3,0.5],["兵糧蔵",47,42,9,15,"store","俵",3,0.5],["物置",56,3,4,8,"store","",2.4,0.5],["上り階段",60,3,13,8,"stair","結界",3,0.5],["武者隠し",73,3,4,8,"secret","",2.4,0.5],["奥の入側",56,11,21,2,"corr","",2.6,0.5],["御次の間",56,13,6,10,"zashiki","",3,0.5],["御座の間",62,13,15,10,"target","上段",3.4,0.8],["茶道具",56,23,6,4,"store","",2.4,0.5],["御鈴廊下",56,27,6,3,"corr","",2.6,0.5],["",62,23,2,34,"corr","",2.6,0.5],["局",56,30,6,10,"zashiki","女中",2.6,0.5],["局",56,40,6,9,"zashiki","女中",2.6,0.5],["物置",56,49,6,8,"store","",2.4,0.5],["御寝所",64,23,13,10,"zashiki","",3,0.6],["御化粧の間",64,33,9,8,"zashiki","",2.6,0.5],["隠し部屋",73,33,4,12,"secret","",2.4,0.5],["御納戸",64,41,9,8,"store","",2.4,0.5],["宿直の間",64,49,9,8,"zashiki","",2.6,0.5],["武者隠し",73,45,4,12,"secret","",2.4,0.5]],"doors":[[1.5,3,"h","op"],[78.5,3,"h","op"],[1.5,57,"h","op"],[78.5,57,"h","op"],[40,0,"h","it"],[80,27,"v","it"],[0,41,"v","it"],[21,60,"h","op"],[3,20,"v","fu"],[3,37,"v","fu"],[3,28.5,"v","op"],[3,50,"v","op"],[20,57,"h","it"],[32,57,"h","it"],[51,57,"h","it"],[15,3,"h","it"],[52,3,"h","fk"],[24,8,"v","fu"],[10,13,"h","it"],[20,13,"h","fk"],[15,20,"v","fu"],[24,20,"v","sh"],[25.5,27,"h","op"],[27,8,"v","fu"],[27,21,"v","fu"],[27,14,"v","op"],[9,27,"h","fu"],[19,27,"h","sh"],[10,30,"h","fu"],[22,30,"h","fu"],[17,37,"v","fu"],[8,44,"h","fu"],[22,44,"h","fu"],[13,50,"v","fu"],[27,35,"v","fk"],[39,8,"v","fu"],[48,8,"v","fu"],[33,13,"h","sh"],[43,13,"h","sh"],[52,13,"h","it"],[32,15,"h","sh"],[43,15,"h","sh"],[37,21,"v","fu"],[49,21,"v","it"],[32,27,"h","fu"],[31,30,"h","fu"],[42,30,"h","fu"],[52,30,"h","it"],[36,35,"v","fu"],[48,35,"v","fu"],[31,40,"h","fu"],[52,40,"h","it"],[32,42,"h","it"],[42,42,"h","it"],[51,42,"h","it"],[27,41,"v","op"],[56,41,"v","fk"],[56,28.5,"v","lk"],[62,28.5,"v","op"],[63,23,"h","fu"],[64,28,"v","fu"],[64,37,"v","fu"],[64,45,"v","it"],[64,53,"v","fu"],[62,35,"v","fu"],[62,44,"v","fu"],[62,53,"v","it"],[59,27,"h","it"],[59,13,"h","sh"],[68,13,"h","sh"],[70,11,"h","lk"],[58,11,"h","it"],[56,12,"v","fk"],[62,18,"v","fu"],[59,23,"h","fu"],[70,23,"h","fu"],[68,33,"h","fu"],[68,41,"h","fu"],[68,49,"h","fu"],[75,45,"h","it"],[5,3,"h","it"],[77,7,"v","it"],[77,51,"v","it"],[77,43,"v","it"]],"hidden":[[5,3,"隠し戸→武者隠し"],[77,7,""],[77,51,""],[77,43,"内からだけ開く戸","end"],[56,16.5,"どんでん返し","end"],[73,35,"どんでん返し","end"],[0,41,"破風の間の隠し戸"],[10,5,"槍棚の裏→屋根裏"],[21,60,"石落とし↓（一方通行）"],[74.5,15,"天井板","end"]],"mezz":[[5,0,26,1.2,1.2,"石打棚（+1.2m）"],[44,58.8,30,1.2,1.2,"石打棚（+1.2m）"]],"enemies":[["足",20,50,null],["足",24,54,null],["侍",10,37,0],["足",6,40,null],["足",13,41,null],["侍",22,36,90],["回",30,1.5,0],["回",78.5,45,90],["見",9,20,90],["侍",19,20,180],["回",20,28.5,0],["役",43,20,90],["女",31,35,null],["足",42,35,null],["女",52,35,null],["番",53.5,28.5,0],["役",44,7,90],["護",59,17,0],["護",64,15.5,90],["標",71,18,180],["女",59,35,null],["女",59,44,null],["侍",68,53,270],["忍",75,51,270],["侍",66,7,90]],"patrols":[[[1.5,1.5],[78.5,1.5],[78.5,58.5],[1.5,58.5],[1.5,1.5]],[[4,28.5],[55,28.5]],[[63,24],[63,56]],[[28,14],[55,14]]],"atticFoe":{"at":[50,2],"path":[[4,2],[78,2],[78,22],[78,2]]},"hides":[[8,4,"槍棚"],[22,11,"鎧櫃"],[4,25,"鉄砲棚"],[23,14,"衝立"],[4,31,"屏風"],[26,56,"押入れ"],[28,4,"書棚"],[55,4,"書棚"],[28,26,"屏風"],[55,16,"長持"],[28,39,"押入れ"],[47,31,"衝立"],[28,56,"俵"],[46,56,"樽"],[55,56,"俵"],[20,0.6,"石打棚"],[-3,37,""],[83,23,""],[35,-3,""],[61,31,"押入れ"],[76,24,"屏風"],[72,42,"長持"],[65,56,"押入れ"]],"lamps":[[8,50],[20,50],[10,36],[22,34],[20,20],[9,18],[33,8],[44,8],[32,21],[43,21],[31,35],[42,35],[52,35],[69,18],[60,18],[70,28],[68,37],[68,53],[59,35],[59,44],[66,7]],"treasure":[[5,11.6,"宝"],[75,10.1,"宝"],[75,55.4,"宝"],[75,34.6,"豪華"],[35.5,-2.2,"札箱"],[44,51,"宝"]],"attic":[[0,0,80,6],[74.5,6,5.5,54],[62,13,12.5,10]],"atticMarks":[[10,5,"↑槍棚の裏から"],[40,-1,"↑破風の間の梯子"],[74.5,15,"↓天井板から御座の間へ"]]},
    {"name":"城の階・二（大広間の階）","rooms":[["",0,0,80,3,"corr","",3.4,0],["",0,57,80,3,"corr","",3.4,0],["",0,3,3,54,"corr","",3.4,0],["",77,3,3,54,"corr","",3.4,0],["破風の間",46,-4,12,4,"zashiki","",2.2,0.8],["破風の間",80,40,4,10,"secret","隠し",2.2,0.8],["破風の間",-4,22,4,10,"zashiki","",2.2,0.8],["",-2,38,2,6,"hidden","",1,0],["武者隠し",3,3,4,9,"secret","",2.4,0.5],["上り階段",7,3,12,9,"stair","結界",3,0.5],["御納戸",19,3,6,9,"store","長持",2.4,0.5],["御座の間",25,3,16,9,"target","上段",3.4,0.8],["御次の間",41,3,9,9,"zashiki","",3,0.5],["御寝所",50,3,12,9,"zashiki","",3,0.6],["御化粧の間",62,3,7,9,"zashiki","",2.6,0.5],["隠し部屋",69,3,4,9,"secret","",2.4,0.5],["武者隠し",73,3,4,9,"secret","",2.4,0.5],["奥の入側",7,12,66,2,"corr","鶯張り",2.6,0.5],["物置",3,12,4,8,"store","",2.4,0.5],["物置",73,12,4,8,"store","",2.4,0.5],["局",7,14,9,6,"zashiki","女中",2.6,0.5],["局",16,14,9,6,"zashiki","女中",2.6,0.5],["宿直の間",25,14,10,6,"zashiki","",2.6,0.5],["御鈴廊下",35,14,3,6,"corr","",2.6,0.5],["茶道具",38,14,7,6,"store","",2.4,0.5],["御湯殿",45,14,9,6,"store","",2.6,0.5],["女中部屋",54,14,10,6,"zashiki","",2.6,0.5],["長局",64,14,9,6,"zashiki","",2.6,0.5],["北の入側",11,20,62,2,"corr","",2.6,0.5],["東の入側",73,20,4,20,"corr","",2.6,0.5],["武者隠しの間",3,20,8,10,"secret","帳台構えの裏",2.6,0.5],["納戸",3,30,8,6,"store","",2.4,0.5],["一の間",11,22,16,14,"hall","上段",3.4,0.8],["二の間",27,22,16,14,"hall","",3.2,0.5],["三の間",43,22,16,14,"zashiki","",3,0.5],["四の間",59,22,14,14,"zashiki","",3,0.5],["南の入側",3,36,70,2,"corr","",2.6,0.5],["遠侍",3,38,12,9,"zashiki","詰めの侍",3,0.5],["老中の間",15,38,10,9,"zashiki","錠口の鍵",3,0.8],["使者の間",25,38,10,9,"zashiki","",3,0.5],["式台",35,38,12,9,"hall","",3.2,0.5],["番所",47,38,9,9,"zashiki","",2.8,0.5],["武具の間",56,38,9,9,"store","槍・弓の棚",3,0.5],["鉄砲の間",65,38,8,9,"store","鉄砲の棚",3,0.5],["物置",73,40,4,7,"store","梯子",2.4,0.5],["表廊下",3,47,62,2,"corr","",2.6,0.5],["武者隠し",3,49,4,8,"secret","",2.4,0.5],["武者溜まり",7,49,14,8,"hall","休む兵",3,0.5],["詰所",21,49,11,8,"zashiki","",2.8,0.5],["塩硝蔵",32,49,10,8,"store","火薬",3,0.5],["兵糧蔵",42,49,10,8,"store","俵",3,0.5],["御膳所",52,49,13,8,"store","",2.8,0.5],["階段の間",65,47,12,10,"stair","下の階から",3,0.5]],"doors":[[1.5,3,"h","op"],[78.5,3,"h","op"],[1.5,57,"h","op"],[78.5,57,"h","op"],[52,0,"h","it"],[80,45,"v","it"],[0,27,"v","it"],[0,41,"v","op"],[3,42,"v","fu"],[14,57,"h","it"],[37,57,"h","it"],[58,57,"h","it"],[77,52,"v","op"],[77,30,"v","op"],[77,44,"v","it"],[9,47,"h","fu"],[20,47,"h","fu"],[30,47,"h","fu"],[41,47,"h","op"],[51,47,"h","fu"],[60,47,"h","it"],[14,49,"h","fu"],[26,49,"h","fu"],[37,49,"h","it"],[47,49,"h","it"],[58,49,"h","it"],[65,48,"v","op"],[69,47,"h","fu"],[15,42,"v","fu"],[25,42,"v","fk"],[35,42,"v","fu"],[47,42,"v","fu"],[56,42,"v","it"],[65,42,"v","it"],[73,44,"v","it"],[9,38,"h","sh"],[30,38,"h","sh"],[41,38,"h","op"],[51,38,"h","sh"],[69,38,"h","it"],[61,38,"h","fk"],[21,53,"v","fu"],[32,53,"v","it"],[42,53,"v","it"],[52,53,"v","it"],[65,53,"v","fu"],[7,36,"h","fu"],[15,36,"h","sh"],[23,36,"h","sh"],[31,36,"h","sh"],[39,36,"h","sh"],[47,36,"h","sh"],[55,36,"h","sh"],[66,36,"h","sh"],[19,22,"h","sh"],[35,22,"h","sh"],[51,22,"h","sh"],[66,22,"h","sh"],[27,29,"v","ra"],[43,29,"v","ra"],[59,29,"v","fu"],[11,25,"v","ch"],[11,33,"v","fu"],[73,29,"v","sh"],[73,21,"v","op"],[73,37,"v","op"],[75,40,"h","it"],[36.5,20,"h","lk"],[36.5,14,"h","op"],[13,12,"h","it"],[22,12,"h","fu"],[29,12,"h","sh"],[37,12,"h","sh"],[45,12,"h","sh"],[56,12,"h","fu"],[65,12,"h","fu"],[11,14,"h","fu"],[20,14,"h","fu"],[30,14,"h","fu"],[41,14,"h","it"],[49,14,"h","it"],[59,14,"h","fu"],[68,14,"h","fu"],[7,13,"v","it"],[73,13,"v","it"],[41,7,"v","go"],[50,7,"v","fu"],[62,7,"v","fu"],[16,17,"v","fu"],[25,17,"v","fu"],[35,17,"v","fk"],[45,17,"v","it"],[64,17,"v","fu"],[7,17,"v","fu"],[5,3,"h","it"],[77,8,"v","it"],[7,7,"v","it"],[73,7,"v","it"],[3,53,"v","it"],[7,53,"v","it"],[69,7.5,"v","dn"],[25,7.5,"v","dn"],[5,20,"h","dn"]],"hidden":[[5,3,"隠し戸→武者隠し"],[77,8,"隠し戸→武者隠し","end"],[7,7,"隠し戸→上り階段"],[73,7,"","end"],[69,7.5,"どんでん返し","end"],[25,7.5,"どんでん返し（御納戸）"],[5,20,"どんでん返し（帳台構えの裏）"],[3,53,"隠し戸→武者隠し"],[7,53,""],[80,45,"破風の間の隠し戸","end"],[0,41,"石落とし↓（一方通行）"],[75.5,43,"物置の梯子→屋根裏","end"],[33,4.5,"天井板"]],"mezz":[[6,0,20,1.2,1.2,"石打棚（+1.2m）"],[40,58.8,24,1.2,1.2,"石打棚（+1.2m）"]],"enemies":[["足",10,52,null],["足",16,53,null],["侍",14,51,270],["侍",26,53,0],["侍",9,42,0],["役",20,42,90],["侍",41,42,270],["足",51,42,null],["見",60,42,180],["鉄",69,42,270],["侍",19,29,90],["侍",35,27,90],["足",35,32,null],["役",51,29,null],["女",66,29,null],["番",36.5,21.2,90],["標",33,6,90],["護",30,10,270],["護",38,10,270],["女",11,17,null],["女",20,17,null],["侍",30,17,0],["女",59,17,null],["女",68,17,null],["侍",45,7,180],["忍",75,8,180],["侍",13,8,0]],"patrols":[[[1.5,1.5],[78.5,1.5],[78.5,58.5],[1.5,58.5],[1.5,1.5]],[[4,48],[64,48]],[[4,37],[72,37],[75,30]],[[12,21],[72,21]],[[8,13],[72,13]]],"atticFoe":{"at":[40,2],"path":[[4,2],[78,2],[78,40],[78,2]]},"hides":[[10,56,"押入れ"],[31,56,"押入れ"],[4,46,"屏風"],[24,39,"衝立"],[26,46,"屏風"],[46,39,"屏風"],[33,56,"樽"],[51,56,"俵"],[64,56,"俵"],[64,39,"鎧櫃"],[72,46,"鉄砲棚"],[12,23,"屏風"],[42,23,"屏風"],[58,35,"屏風"],[72,23,"押入れ"],[4,35,"長持"],[8,19,"押入れ"],[34,19,"押入れ"],[44,15,"長持"],[63,15,"押入れ"],[20,4,"長持"],[49,4,"屏風"],[61,4,"押入れ"],[20,0.6,"石打棚"],[83,41,""],[-3,23,""],[47,-3,""]],"lamps":[[10,53],[26,53],[9,43],[20,43],[30,43],[41,43],[51,43],[60,43],[19,29],[35,29],[51,29],[66,29],[30,48],[50,37],[20,21],[50,21],[11,17],[30,17],[59,17],[33,8],[45,7],[56,7],[13,8]],"treasure":[[5,10,"宝"],[75,10.5,"宝"],[71,10,"豪華"],[5,55,"宝"],[82,48,"札箱"],[37,55,"宝"],[6,27,"宝"]],"attic":[[0,0,80,6],[74,6,6,51]],"atticMarks":[[75.5,43,"↑物置の梯子から"],[52,-1,"↑破風の間の梯子"],[33,4.5,"↓天井板から御座の間へ"]]},
    {"name":"城の階・三（奥の院の階）","rooms":[["",0,0,80,3,"corr","",3.4,0],["",0,57,80,3,"corr","",3.4,0],["",0,3,3,54,"corr","",3.4,0],["",77,3,3,54,"corr","",3.4,0],["破風の間",30,-4,12,4,"zashiki","",2.2,0.8],["破風の間",80,26,4,10,"zashiki","",2.2,0.8],["破風の間",-4,30,4,10,"secret","隠し",2.2,0.8],["",60,60,6,2,"hidden","",1,0],["階段の間",3,3,12,11,"stair","下の階から",3,0.5],["番所",15,3,7,11,"zashiki","",2.8,0.5],["武者溜まり",3,14,9,14,"hall","休む兵",3,0.5],["表の縦廊下",12,14,2,43,"corr","",2.6,0.5],["遠侍",14,14,8,14,"zashiki","詰めの侍",3,0.5],["鉄砲の間",3,28,9,12,"store","鉄砲の棚",3,0.5],["詰所",14,28,8,12,"zashiki","",2.8,0.5],["槍の間",3,40,9,8,"store","槍棚",3,0.5],["中の廊下",14,40,8,2,"corr","",2.6,0.5],["御用部屋",14,42,8,15,"lib","",3,0.5],["武者隠し",3,48,4,9,"secret","",2.4,0.5],["物置",7,48,5,9,"store","",2.4,0.5],["祐筆の間",22,3,9,11,"lib","書棚",3,0.5],["書庫",31,3,8,11,"lib","本棚",2.8,0.5],["次の間",39,3,9,11,"zashiki","",3,0.5],["老中の間",48,3,10,11,"zashiki","錠口の鍵",3,0.8],["北の入側",22,14,36,3,"corr","鶯張り",2.6,0.5],["南の入側",22,43,36,3,"corr","鶯張り",2.6,0.5],["西の入側",22,17,3,26,"corr","鶯張り",2.6,0.5],["東の入側",55,17,3,26,"corr","鶯張り",2.6,0.5],["御化粧の間",25,17,8,9,"zashiki","",2.6,0.5],["上り階段",33,17,13,9,"stair","結界",3,0.5],["御寝所",46,17,9,9,"zashiki","",3,0.6],["奥の廊下",25,26,30,2,"corr","",2.6,0.5],["局",25,28,8,8,"zashiki","女中",2.6,0.5],["宿直の間",25,36,8,7,"zashiki","",2.6,0.5],["御座の間",33,28,15,15,"target","上段",3.4,0.8],["御次の間",48,28,7,15,"zashiki","",3,0.5],["東の縦廊下",58,14,2,43,"corr","",2.6,0.5],["台所",58,3,15,11,"store","囲炉裏",3.2,0.5],["武者隠し",73,3,4,11,"secret","",2.4,0.5],["囲炉裏の間",60,14,9,12,"zashiki","囲炉裏",2.8,0.5],["御膳所",69,14,8,12,"store","",2.8,0.5],["茶坊主部屋",60,26,9,10,"zashiki","",2.6,0.5],["女中部屋",69,26,8,10,"zashiki","",2.6,0.5],["塩硝蔵",60,36,10,11,"store","火薬",3,0.5],["物置",70,36,7,11,"store","",2.4,0.5],["兵糧蔵",60,47,13,10,"store","俵",3,0.5],["武者隠し",73,47,4,10,"secret","",2.4,0.5],["物置",22,46,8,11,"store","",2.6,0.5],["納戸",30,46,10,11,"store","長持",2.4,0.5],["茶室",40,46,8,11,"zashiki","",2.6,0.5],["武具の間",48,46,10,11,"store","槍・弓の棚",3,0.5]],"doors":[[1.5,3,"h","op"],[78.5,3,"h","op"],[1.5,57,"h","op"],[78.5,57,"h","op"],[36,0,"h","it"],[80,31,"v","it"],[0,35,"v","it"],[63,60,"h","op"],[15,8,"v","fu"],[7,14,"h","fu"],[3,21,"v","fu"],[3,34,"v","it"],[9,57,"h","it"],[13,57,"h","op"],[26,57,"h","it"],[52,57,"h","it"],[59,57,"h","op"],[66,57,"h","it"],[77,31,"v","sh"],[65,3,"h","it"],[26,3,"h","fk"],[44,3,"h","it"],[22,8,"v","fu"],[18,14,"h","fu"],[12,21,"v","fu"],[14,21,"v","sh"],[22,22,"v","fk"],[12,34,"v","it"],[14,34,"v","fu"],[7,28,"h","fu"],[18,28,"h","fu"],[12,44,"v","it"],[7,40,"h","it"],[14,41,"v","op"],[14,50,"v","fu"],[22,51,"v","fu"],[12,52,"v","it"],[22,41,"v","lk"],[31,8,"v","fu"],[39,8,"v","fu"],[48,8,"v","fu"],[58,8,"v","it"],[35,14,"h","fk"],[59,14,"h","op"],[64,14,"h","fu"],[71,14,"h","it"],[60,20,"v","fu"],[60,31,"v","fu"],[60,41,"v","it"],[60,52,"v","it"],[58,51,"v","it"],[69,20,"v","it"],[64,26,"h","fu"],[69,31,"v","fu"],[73,26,"h","it"],[73,36,"h","it"],[70,41,"v","it"],[65,47,"h","it"],[58,22,"v","lk"],[30,51,"v","it"],[40,51,"v","fu"],[48,51,"v","it"],[44,46,"h","fk"],[23.5,17,"h","op"],[56.5,17,"h","op"],[23.5,43,"h","op"],[56.5,43,"h","op"],[29,17,"h","sh"],[39.5,17,"h","it"],[50,17,"h","sh"],[25,27,"v","op"],[25,32,"v","sh"],[25,39,"v","sh"],[25,21,"v","sh"],[55,27,"v","op"],[55,35,"v","sh"],[55,21,"v","fu"],[29,43,"h","fu"],[37,43,"h","sh"],[44,43,"h","sh"],[51,43,"h","fu"],[29,26,"h","fu"],[50,26,"h","fu"],[29,28,"h","fu"],[40,28,"h","go"],[51,28,"h","fu"],[29,36,"h","fu"],[48,35,"v","go"],[77,8,"v","it"],[73,8,"v","it"],[3,52,"v","it"],[7,52,"v","it"],[77,52,"v","it"],[73,52,"v","it"],[35,46,"h","dn"],[33,40,"v","dn"]],"hidden":[[77,8,"隠し戸→武者隠し","end"],[73,8,"",""],[3,52,"隠し戸→武者隠し"],[7,52,""],[77,52,"隠し戸→武者隠し","end"],[73,52,""],[0,35,"破風の間の隠し戸"],[35,46,"どんでん返し（長持の奥）"],[33,40,"どんでん返し（御座の間からだけ）","end"],[63,60,"石落とし↓（一方通行）"],[24,5,"書棚の裏→天井裏"],[53,8,"天井板"],[52,15.5,"天井板"]],"mezz":[[25,0,30,1.2,1.2,"石打棚（+1.2m）"],[14,58.8,26,1.2,1.2,"石打棚（+1.2m）"]],"enemies":[["足",7,21,null],["足",9,24,null],["侍",6,18,90],["侍",18,21,180],["足",18,34,null],["侍",17,31,0],["鉄",7,34,0],["見",18,8,90],["役",18,50,null],["番",18,41,0],["役",53,9,180],["役",26,8,null],["侍",43,8,180],["女",64,20,null],["足",73,20,null],["女",64,31,null],["女",73,31,null],["足",65,41,null],["番",59,24,180],["侍",66,8,180],["標",40,34,90],["護",37,31,90],["護",44,31,90],["女",29,32,null],["侍",29,39,0],["侍",51,35,180],["女",29,21,null],["侍",39,22,270],["忍",75,52,180],["足",26,51,null],["侍",53,51,180]],"patrols":[[[1.5,1.5],[78.5,1.5],[78.5,58.5],[1.5,58.5],[1.5,1.5]],[[23.5,15.5],[56.5,15.5],[56.5,44.5],[23.5,44.5],[23.5,15.5]],[[13,15],[13,56]],[[59,15],[59,56]],[[26,27],[54,27]]],"atticFoe":{"at":[40,8],"path":[[24,2],[56,2],[56,15.5],[24,15.5],[24,2]]},"hides":[[20,4,"押入れ"],[4,15,"屏風"],[21,26,"押入れ"],[4,38,"鉄砲棚"],[21,38,"押入れ"],[4,46,"槍棚"],[21,56,"書棚"],[23,4,"書棚"],[38,4,"書棚"],[40,13,"屏風"],[57,4,"長持"],[72,4,"樽"],[68,25,"衝立"],[76,15,"樽"],[61,35,"押入れ"],[76,35,"押入れ"],[61,46,"樽"],[72,56,"俵"],[76,40,"長持"],[23,56,"俵"],[34,56,"長持"],[47,47,"屏風"],[57,56,"鎧櫃"],[26,18,"屏風"],[54,18,"押入れ"],[26,35,"押入れ"],[26,42,"押入れ"],[47,29,"屏風"],[54,42,"押入れ"],[30,0.6,"石打棚"],[83,27,""],[-3,31,""],[31,-3,""]],"lamps":[[8,8],[7,22],[18,20],[7,33],[18,33],[18,49],[26,8],[35,8],[43,8],[53,8],[65,8],[64,20],[73,20],[64,31],[73,31],[65,41],[29,21],[29,32],[29,39],[40,32],[51,35],[40,27],[26,51],[44,51],[53,51]],"treasure":[[5,55,"宝"],[75,5,"宝"],[75,55,"豪華"],[-2.5,38,"札箱"],[66,45,"宝"],[44,8,"宝（天井裏）"],[27,41.5,"宝"]],"attic":[[22,0,36,17]],"atticMarks":[[24,5,"↑書棚の裏から"],[36,-1,"↑破風の間の梯子"],[53,8,"↕老中の間の天井板"],[52,15.5,"↓天井板から内の入側へ"]]}
  ];

  function build(ctx, opt) {
    const seed = opt.seed | 0, kind = opt.kind || 'mitsu', lv = opt.lv || 0, R = makeRng(seed * 31 + 7), pick = a => a[Math.floor(R() * a.length)];
    const SHIRO = opt.plan === 'shiro';                             // the castle keep (天守) instead of the mansion
    const MUGEN = opt.plan === 'mugen';                             // one 区画 of the endless castle (無間城)
    const MSH = opt.plan === 'mshiro';                              // one floor of the endless castle's 城の層 (no well)
    const FX = R() < .5 && !SHIRO && !MUGEN && !MSH ? -1 : 1;
    const floorOf = SHIRO ? mkFloorOf([-2, 5, 11, 17, 22.5]) : MSH ? mkFloorOf([-30, MSYC - .6]) : MUGEN ? mkFloorOf([-30, 7, 13.5, 20, 26.5]) : mkFloorOf([-2, 5, 13.5]);                                   // the whole house is mirrored for half of the seeds
    const gnd = [];                                                 // every solid box at walking height on the ground (for the garden walks)
    const B = (x0, x1, y0, y1, z0, z1, k, o) => { if (x1 - x0 < .005 || y1 - y0 < .005 || z1 - z0 < .005) return; if (!(o && o.nc) && y0 < 1.6 && y1 > .75 && y0 > -1) gnd.push({ x0, x1, z0, z1 }); if (FX > 0) ctx.B(x0, x1, y0, y1, z0, z1, k, o); else ctx.B(-x1, -x0, y0, y1, z0, z1, k, o); };
    const M = (x0, x1, y0, y1, z0, z1, k) => B(x0, x1, y0, y1, z0, z1, k, { nc: true });
    const NB = (x0, x1, y0, y1, z0, z1) => B(x0, x1, y0, y1, z0, z1, 'none');
    const TR = {};
    const tri = (k, ps, uvs) => { const t = TR[k] || (TR[k] = { p: [], uv: [] }); for (const p of ps) t.p.push(FX * p[0], p[1], p[2]); for (const u of uvs) t.uv.push(u[0], u[1]); };
    const info = { hides: [], dons: [], fusuma: [], lamps: [], coins: [], guards: [], kind, uguisu: [], zones: [], bounds: SHIRO ? SBOUND : MUGEN ? MBOUND : MSH ? MSBOUND : BOUND };
    const obst = [];                                                // footprints on the ground (for the garden walks)

    // =========================================================== the plan: rooms
    const rooms = [], RM = {};
    const room = (id, name, l, x0, x1, z0, z1, y, h, o = {}) => { const r = Object.assign({ id, name, lv: l, x0, x1, z0, z1, y, h, fl: 'tatami', ceil: 'sao', wall: 'plain', ext: {}, top: null }, o); rooms.push(r); RM[id] = r; return r; };
    const CN = new Map(), conn = (a, b, ...ops) => CN.set([a, b].sort().join('|'), ops.map(o => typeof o === 'string' ? { t: o } : o));
    const stairs = [];
    const stair = (lo, hi, x, z, dir, w, look) => {
      const a = RM[lo], b = RM[hi], rise = b.y - a.y, n = Math.round(rise / .5), run = n * .5, ex = x + dir[0] * run, ez = z + dir[1] * run, hw = w / 2;
      const s = { lo, hi, x, z, dir, w, rise, n, run, look };
      s.rect = { x0: Math.min(x, ex) - (dir[0] ? 0 : hw), x1: Math.max(x, ex) + (dir[0] ? 0 : hw), z0: Math.min(z, ez) - (dir[1] ? 0 : hw), z1: Math.max(z, ez) + (dir[1] ? 0 : hw) };
      s.foot = [x - dir[0] * 1.2, a.y, z - dir[1] * 1.2]; s.top = [ex + dir[0] * 1.2, b.y, ez + dir[1] * 1.2];
      stairs.push(s); return s;
    };
    const FU = new Map(), FK = r => FU.get(r.id) || (FU.set(r.id, { keep: [], used: [] }), FU.get(r.id));
    const keep = (r, q) => FK(r).keep.push(q);
    const sideRect = (r, side, u0, u1, d) => side === 'n' ? { x0: u0, x1: u1, z0: r.z0, z1: r.z0 + d } : side === 's' ? { x0: u0, x1: u1, z0: r.z1 - d, z1: r.z1 } : side === 'w' ? { x0: r.x0, x1: r.x0 + d, z0: u0, z1: u1 } : { x0: r.x1 - d, x1: r.x1, z0: u0, z1: u1 };
    // ---- 天守 (the castle keep, Ver 0.58): five floors, each smaller than the one below, like a real 望楼型 keep.
    //      Every floor has a ring corridor (武者走り / 入側) along the outer wall and rooms inside it. One flight of stairs per floor,
    //      in a different corner each time, so each floor is crossed on the way up. The lord waits on the 上段 of the fifth floor.
    function planShiro() {
      const ring = (p, lv, X, Z, w, y, h, names, o = {}) => {
        const ext = o.ext || 'win', base = Object.assign({ fl: 'ita', wall: 'roka', ceil: 'sao' }, o.look || {});
        room(p + 'n', names[0], lv, -X, X, -Z, -Z + w, y, h, Object.assign({}, base, { ext: { n: ext, w: ext, e: ext } }));
        room(p + 's', names[1], lv, -X, X, Z - w, Z, y, h, Object.assign({}, base, { ext: { s: ext, w: ext, e: ext } }));
        room(p + 'w', names[2], lv, -X, -X + w, -Z + w, Z - w, y, h, Object.assign({}, base, { ext: { w: ext } }));
        room(p + 'e', names[3], lv, X - w, X, -Z + w, Z - w, y, h, Object.assign({}, base, { ext: { e: ext } }));
        for (const [a, b] of [['n', 'w'], ['n', 'e'], ['s', 'w'], ['s', 'e']]) conn(p + a, p + b, 'open');
      };
      const MUSHA = ['北の武者走り', '南の武者走り', '西の武者走り', '東の武者走り'], IRI = ['北の入側', '南の入側', '西の入側', '東の入側'];
      // 一階 (54×42): the stores and the guards' rooms
      const y1 = 1.2, h1 = 5.6;
      ring('a', 1, 27, 21, 3.5, y1, h1, MUSHA);
      room('bugu', '武具蔵', 1, -23.5, -6, -17.5, -6, y1, h1, { fl: 'ita', ceil: 'beam', wall: 'kura' });
      room('shosho', '煙硝蔵', 1, -6, 8, -17.5, -6, y1, h1, { fl: 'ita', ceil: 'beam', wall: 'kura' });
      room('hyoro', '兵糧蔵', 1, 8, 23.5, -17.5, -6, y1, h1, { fl: 'ita', ceil: 'beam', wall: 'kura' });
      room('ita1', '板の間', 1, -23.5, 10, -6, 7, y1, h1, { fl: 'ita', ceil: 'beam', wall: 'ita' });
      room('ido', '井戸の間', 1, 10, 23.5, -6, 7, y1, h1, { fl: 'ita', ceil: 'beam', wall: 'ita' });
      room('tsume', '詰所', 1, -23.5, -8, 7, 17.5, y1, h1, { wall: 'tora' });
      room('iri', '入口の間', 1, -8, 8, 7, 17.5, y1, h1, { fl: 'ita', wall: 'ita' });
      room('hikae1', '控えの間', 1, 8, 23.5, 7, 17.5, y1, h1, { wall: 'fusuma' });
      conn('bugu', 'an', 'itado'); conn('bugu', 'aw', 'itado'); conn('bugu', 'ita1', { t: 'itado', u: -16 }); conn('shosho', 'ita1', 'itado'); conn('shosho', 'an', 'itado');
      conn('hyoro', 'ido', 'itado'); conn('hyoro', 'ae', 'itado'); conn('ita1', 'aw', 'itado'); conn('ita1', 'tsume', { t: 'fusuma', u: -12 }); conn('ita1', 'iri', 'open'); conn('ita1', 'ido', 'fusuma');
      conn('ido', 'ae', 'itado'); conn('ido', 'hikae1', 'fusuma'); conn('tsume', 'aw', 'fusuma'); conn('tsume', 'as', { t: 'fusuma', u: -16 }); conn('tsume', 'iri', 'fusuma');
      conn('iri', 'as', 'open'); conn('hikae1', 'as', 'shoji'); conn('hikae1', 'ae', 'shoji');
      // 二階 (46×36): the great hall, the study, the tea room; a turning wall between the store and the study
      const y2 = 7.4, h2 = 5.4;
      ring('b', 2, 23, 18, 3, y2, h2, IRI);
      room('shoin2', '書院の間', 2, -20, -4, -15, -6, y2, h2, { ceil: 'gou', wall: 'shoin' });
      room('nando', '納戸', 2, -4, 6, -15, -6, y2, h2, { fl: 'ita', wall: 'kura', ceil: 'beam' });
      room('cha', '茶の間', 2, 6, 20, -15, -6, y2, h2, { wall: 'plain' });
      room('ohiroma', '大広間', 2, -20, 8, -6, 15, y2, h2, { ceil: 'gou', wall: 'gold' });
      room('tsugi2', '次の間', 2, 8, 20, -6, 4, y2, h2, { wall: 'fusuma' });
      room('tsume2', '詰の間', 2, 8, 20, 4, 15, y2, h2, { wall: 'tora' });
      conn('shoin2', 'bn', 'shoji'); conn('shoin2', 'bw', 'shoji'); conn('shoin2', 'ohiroma', 'fusuma'); conn('nando', 'shoin2', 'donden'); conn('nando', 'bn', 'itado');
      conn('cha', 'bn', 'shoji'); conn('cha', 'be', 'shoji'); conn('cha', 'tsugi2', 'fusuma');
      conn('ohiroma', 'bw', { t: 'shoji', u: 0 }, { t: 'shoji', u: 9 }); conn('ohiroma', 'bs', { t: 'shoji', u: -12 }, { t: 'shoji', u: 0 }); conn('ohiroma', 'tsugi2', 'ranma'); conn('ohiroma', 'tsume2', 'fusuma');
      conn('tsugi2', 'be', 'fusuma'); conn('tsugi2', 'tsume2', 'fusuma'); conn('tsume2', 'be', 'itado'); conn('tsume2', 'bs', 'fusuma');
      // 三階 (38×30): under the roofs: the attic, the gun room, the guard post
      const y3 = 13.4, h3 = 5.2;
      ring('c', 3, 19, 15, 2.5, y3, h3, IRI, { look: { fl: 'ita', wall: 'kura', ceil: 'beam' } });
      room('yane', '屋根裏の間', 3, -16.5, 0, -12.5, 0, y3, h3, { fl: 'ita', ceil: 'beam', wall: 'kura' });
      room('mono', '物置', 3, 0, 16.5, -12.5, 0, y3, h3, { fl: 'ita', ceil: 'beam', wall: 'kura' });
      room('bansho', '番所', 3, -16.5, -2, 0, 12.5, y3, h3, { fl: 'ita', ceil: 'beam', wall: 'ita' });
      room('teppo', '鉄砲の間', 3, -2, 16.5, 0, 12.5, y3, h3, { fl: 'ita', ceil: 'beam', wall: 'ita' });
      conn('yane', 'cn', 'itado'); conn('yane', 'cw', 'itado'); conn('yane', 'mono', 'itado'); conn('yane', 'bansho', 'donden');
      conn('mono', 'cn', 'itado'); conn('mono', 'ce', 'itado'); conn('mono', 'teppo', { t: 'itado', u: 12 });
      conn('bansho', 'cw', 'fusuma'); conn('bansho', 'cs', 'fusuma'); conn('bansho', 'teppo', 'fusuma'); conn('teppo', 'ce', 'itado'); conn('teppo', 'cs', 'itado');
      // 四階 (28×22): the lord's waiting room and audience room
      const y4 = 19.2, h4 = 5;
      ring('d', 4, 14, 11, 2.5, y4, h4, IRI);
      room('hikae4', '御次の間', 4, -11.5, 0, -8.5, 8.5, y4, h4, { wall: 'fusuma', ceil: 'gou' });
      room('goza', '御座の間', 4, 0, 11.5, -8.5, 8.5, y4, h4, { wall: 'gold', ceil: 'gou' });
      conn('hikae4', 'dw', 'fusuma'); conn('hikae4', 'dn', 'fusuma'); conn('hikae4', 'ds', 'fusuma'); conn('hikae4', 'goza', { t: 'gold', w: 5 });
      conn('goza', 'de', 'shoji'); conn('goza', 'dn', 'shoji'); conn('goza', 'ds', 'shoji');
      // 五階 (26×20) 望楼: the lord's room, gold walls, a raised 上段。城主と戦える広さ（前は18×14）
      const y5 = 24.8, h5 = 5.6;
      room('shu', '城主の間', 5, -13, 5, -10, 10, y5, h5, { wall: 'gold', ceil: 'oriage' });
      room('jodan', '上段の間', 5, 5, 13, -10, 10, y5 + .3, h5 - .3, { wall: 'gold', ceil: 'oriage' });
      conn('shu', 'jodan', 'ranma');
      for (const id of ['bn', 'bs', 'bw', 'be']) { const r = RM[id]; info.uguisu.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }); }
      // the way in: the great door in the south corridor of the first floor (shut behind you)
      portals = [{ r: RM.as, side: 's', u: 0, w: 4, k: 'none', look: 'katte' }];
      stair('ita1', 'ohiroma', -14, -4, [0, 1], 3.2);
      stair('tsume2', 'teppo', 14, 12, [0, -1], 3.2);
      stair('mono', 'goza', 6, -7.5, [0, 1], 3.2);
      stair('hikae4', 'shu', -5, 5, [0, -1], 3.2);
      keep(RM.as, { x0: -3, x1: 3, z0: 17.5, z1: 21 });
      keep(RM.jodan, { x0: 6, x1: 13, z0: -3, z1: 3 });
      RM.shu.spot = [-2, y5, 0]; RM.goza.spot = [8, y4, 4];
    }
    // ---- 無間城（Ver 0.81）: one 区画 of the endless castle, the 吹き抜けの層 (docs/design/mugen-fukinuke.html, ideas.md 1v).
    //      A bottomless square well (44m) in the middle; on four floors, galleries with rails run round it (cut here and there,
    //      a room juts into the void here and there) and behind them a band of rooms laid out at random (no two floors alike):
    //      hidden passages behind turning walls, a hidden stair, hatches up into the crawl space under the next floor, floor hatches.
    //      Rooms float in the void; long stairs and bridges cross it; beams span it. The fifth floor is the hall above the barrier.
    const MA = 22, MG = 25, MW = 37, MFH = 6.5, MRH = 4.6, MY = f => 1 + (f - 1) * MFH;
    const flights = [], MZ = { links: [], floors: [], blocks: [], bridges: [], beams: [], secret: [], stairRooms: [], hatches: [], regions: [] };
    function planMugen() {
      info.mugen = { ku: opt.ku | 0, kind: R() < .5 ? 'ansatsu' : 'fuda', hatches: [], chests: [], seals: [] };
      const snap = v => Math.round(v * 2) / 2, rr = (a, b) => a + R() * (b - a);
      const GS = { n: { ax: 'x', a0: -MG, a1: MG, inS: 's', e0: 'w', e1: 'e', nm: '北' }, s: { ax: 'x', a0: -MG, a1: MG, inS: 'n', e0: 'w', e1: 'e', nm: '南' },
        w: { ax: 'z', a0: -MA, a1: MA, inS: 'e', e0: 'n', e1: 's', nm: '西' }, e: { ax: 'z', a0: -MA, a1: MA, inS: 'w', e0: 'n', e1: 's', nm: '東' } };
      const gRect = (sk, u0, u1, jut) => { const J = jut ? 3.5 : 0; return sk === 'n' ? { x0: u0, x1: u1, z0: -MG, z1: -MA + J } : sk === 's' ? { x0: u0, x1: u1, z0: MA - J, z1: MG } : sk === 'w' ? { x0: -MG, x1: -MA + J, z0: u0, z1: u1 } : { x0: MA - J, x1: MG, z0: u0, z1: u1 }; };
      // the bands of rooms: long axis, the back (the outer wall) and the front (the galleries)
      const BANDS = [{ k: 'n', q: { x0: -MW, x1: MW, z0: -MW, z1: -MG }, ax: 'x', back: 'n' }, { k: 's', q: { x0: -MW, x1: MW, z0: MG, z1: MW }, ax: 'x', back: 's' },
        { k: 'w', q: { x0: -MW, x1: -MG, z0: -MG, z1: MG }, ax: 'z', back: 'w' }, { k: 'e', q: { x0: MG, x1: MW, z0: -MG, z1: MG }, ax: 'z', back: 'e' }];
      MZ.regions = BANDS;
      // a strip of the band against the back wall: depth d, along the long axis from u0 to u1
      const backRect = (b, u0, u1, d) => b.ax === 'x' ? (b.back === 'n' ? { x0: u0, x1: u1, z0: b.q.z0, z1: b.q.z0 + d } : { x0: u0, x1: u1, z0: b.q.z1 - d, z1: b.q.z1 })
        : (b.back === 'w' ? { x0: b.q.x0, x1: b.q.x0 + d, z0: u0, z1: u1 } : { x0: b.q.x1 - d, x1: b.q.x1, z0: u0, z1: u1 });
      const frontRect = (b, d0, d1) => b.ax === 'x' ? (b.back === 'n' ? { x0: b.q.x0, x1: b.q.x1, z0: b.q.z1 - d1, z1: b.q.z1 - d0 } : { x0: b.q.x0, x1: b.q.x1, z0: b.q.z0 + d0, z1: b.q.z0 + d1 })
        : (b.back === 'w' ? { x0: b.q.x1 - d1, x1: b.q.x1 - d0, z0: b.q.z0, z1: b.q.z1 } : { x0: b.q.x0 + d0, x1: b.q.x0 + d1, z0: b.q.z0, z1: b.q.z1 });
      const uOf = (b, q) => b.ax === 'x' ? [q.x0, q.x1] : [q.z0, q.z1], uRange = b => b.ax === 'x' ? [b.q.x0, b.q.x1] : [b.q.z0, b.q.z1];
      // ---- stairs between the floors: rooms 4.4 deep against the outer wall, the flight along the wall; the same rect on both floors
      const resv = { 1: [], 2: [], 3: [], 4: [] };                     // per floor: [band, rect, what]
      const fits = (b, f, u0, u1) => { const [A0, A1] = uRange(b); if (u0 < A0 - .01 || u1 > A1 + .01) return false; if (u0 - A0 > .01 && u0 - A0 < 4.5 || A1 - u1 > .01 && A1 - u1 < 4.5) return false;
        for (const [b2, q] of resv[f]) { if (b2 !== b) continue; const [v0, v1] = uOf(b, q); if (u1 > v0 - 4.5 && u0 < v1 + 4.5 && !(Math.abs(u1 - v0) < .01 || Math.abs(u0 - v1) < .01)) return false; } return true; };
      const reserve = (fs, len, d, what) => { for (let t = 0; t < 60; t++) { const b = pick(BANDS), [A0, A1] = uRange(b), u0 = snap(A0 + R() * (A1 - A0 - len)), u1 = u0 + len;
        if (fs.every(f => fits(b, f, u0, u1))) { const q = backRect(b, u0, u1, d); for (const f of fs) resv[f].push([b, q, what]); return { b, q, u0, u1 }; } } return null; };
      const stairPlan = [];
      for (let t = 1; t <= 3; t++) for (let k = 0; k < 2; k++) { const s = reserve([t, t + 1], 11, 4.4, 'stair'); if (s) stairPlan.push(Object.assign(s, { t, secret: false })); }
      { const t = 1 + Math.floor(R() * 3), s = reserve([t, t + 1], 11, 4.2, 'stair'); if (s) stairPlan.push(Object.assign(s, { t, secret: true })); }
      for (let f = 1; f <= 4; f++) { const n = R() < .75 ? 1 : 2; for (let k = 0; k < n; k++) { const s = reserve([f], snap(rr(9, 17)), 2.4, 'pass'); if (s) s.f = f, MZ.secret.push(Object.assign(s, { pass: true })); } }
      const TYPES = [
        { n: '座敷', look: {}, w: 5 }, { n: '次の間', look: { wall: 'fusuma' }, w: 4 }, { n: '書院', look: { wall: 'shoin', ceil: 'gou' }, w: 2, min: 45 },
        { n: '広間', look: { wall: 'gold', ceil: 'gou' }, w: 2, min: 80, hi: 1 }, { n: '詰所', look: { wall: 'tora' }, w: 3 }, { n: '控えの間', look: { wall: 'plain' }, w: 3 },
        { n: '納戸', look: { fl: 'ita', wall: 'kura', ceil: 'beam' }, w: 3, max: 55 }, { n: '書庫', look: { fl: 'ita', wall: 'kura', ceil: 'beam' }, w: 2 },
        { n: '武具蔵', look: { fl: 'ita', wall: 'kura', ceil: 'beam' }, w: 2 }, { n: '板の間', look: { fl: 'ita', wall: 'ita', ceil: 'beam' }, w: 2 },
        { n: '仏間', look: { wall: 'plain' }, w: 1, max: 70 }, { n: '茶の間', look: { wall: 'plain' }, w: 2, max: 50 }, { n: '寝所', look: { wall: 'fusuma', ceil: 'gou' }, w: 1, hi: 1 },
        { n: '女中部屋', look: { wall: 'plain' }, w: 2, max: 50 }, { n: '道場', look: { fl: 'ita', wall: 'ita', ceil: 'beam' }, w: 1, min: 90 }, { n: '御座の間', look: { wall: 'gold', ceil: 'oriage' }, w: 1, min: 60, hi: 2 }];
      const typeFor = (q, f) => { const a = (q.x1 - q.x0) * (q.z1 - q.z0), s = Math.min(q.x1 - q.x0, q.z1 - q.z0);
        if (s < 3.2) return { n: '廊下', look: { fl: 'ita', wall: 'roka' }, roka: true };
        const L = TYPES.filter(t => (!t.min || a >= t.min) && (!t.max || a <= t.max) && (!t.hi || f >= t.hi + 1)); let sum = 0; for (const t of L) sum += t.w; let u = R() * sum; for (const t of L) { u -= t.w; if (u <= 0) return t; } return L[0]; };
      // BSP: cut a piece of a band into rooms, never in a grid (the cuts fall anywhere)
      const split = (q, out) => { const w = q.x1 - q.x0, d = q.z1 - q.z0, L = Math.max(w, d), maxL = rr(9.5, 16), maxA = rr(75, 150);
        if ((L <= maxL && w * d <= maxA) || L < 7) { out.push(q); return; }
        const along = w >= d ? 'x' : 'z', lo = along === 'x' ? q.x0 : q.z0, c = snap(lo + L * rr(.32, .68));
        if (along === 'x') { split({ x0: q.x0, x1: c, z0: q.z0, z1: q.z1 }, out); split({ x0: c, x1: q.x1, z0: q.z0, z1: q.z1 }, out); }
        else { split({ x0: q.x0, x1: q.x1, z0: q.z0, z1: c }, out); split({ x0: q.x0, x1: q.x1, z0: c, z1: q.z1 }, out); } };
      const UG = [];
      let gid = 0;
      for (let f = 1; f <= 4; f++) {
        const y = MY(f), top = y + MFH - .3, FL = { f, y, bays: [], rooms: [], gal: [] };
        MZ.floors[f] = FL;
        // the galleries round the well, cut into bays: most are open galleries with a rail, some rooms jut into the void, some are missing
        for (const sk of ['n', 's', 'w', 'e']) {
          const S = GS[sk]; let u = S.a0; const cuts = [];
          while (u < S.a1 - .01) { let L = snap(rr(7, 13.5)); if (S.a1 - u - L < 6) L = S.a1 - u; cuts.push([u, u + L]); u += L; }
          cuts.forEach(([u0, u1], i) => {
            const corner = (sk === 'n' || sk === 's') && (i === 0 || i === cuts.length - 1), q = R();
            const kind = corner ? 'gal' : q < .66 ? 'gal' : q < .82 ? 'jut' : 'none';
            const bay = { sk, u0, u1, kind, f };
            if (kind === 'gal') {
              const id = 'g' + f + sk + i, ext = { [S.inS]: 'rail', [S.e0]: 'rail', [S.e1]: 'rail' }, r = room(id, S.nm + 'の回廊', f, 0, 0, 0, 0, y, MFH - .6, { fl: 'ita', wall: 'roka', ceil: 'none', top, ext, gal: sk, gaps: {} });
              Object.assign(r, gRect(sk, u0, u1)); bay.r = r; FL.gal.push(r);
            } else if (kind === 'jut') {
              const id = 'j' + f + sk + i, r = room(id, pick(['張り出しの間', '張り出しの間', '宙見の間', '月見の間']), f, 0, 0, 0, 0, y, MRH, Object.assign({ top, jut: sk }, pick([{ wall: 'fusuma' }, { wall: 'shoin', ceil: 'gou' }, { wall: 'plain' }])));
              Object.assign(r, gRect(sk, u0, u1, true)); bay.r = r; FL.rooms.push(r);
            }
            FL.bays.push(bay);
          });
        }
        // the bands: reserved strips first (stairs, hidden passages), sometimes a corridor, then the rooms
        for (const b of BANDS) {
          const mine = resv[f].filter(v => v[0] === b).map(v => v[1]);
          const cuts = mine.slice();
          if (R() < .5) { const d0 = 4.6 + snap(R() * .6), cr = frontRect(b, d0, d0 + 2.4);   // a corridor along the band (never into the stair rooms at the back)
            for (const q of subAll(cr, mine)) { if (Math.max(q.x1 - q.x0, q.z1 - q.z0) < 4) continue; cuts.push(q); const r = room('c' + (gid++), '廊下', f, q.x0, q.x1, q.z0, q.z1, y, MRH, { fl: 'ita', wall: 'roka', top, roka: true }); FL.rooms.push(r); if (R() < .5) UG.push(r); } }
          const pieces = subAll(b.q, cuts), leaves = [];
          for (const p of pieces) split(p, leaves);
          for (const q of leaves) { const t = typeFor(q, f); const r = room('m' + (gid++), t.n, f, q.x0, q.x1, q.z0, q.z1, y, MRH, Object.assign({ top, kind: t.n }, t.look)); if (t.roka) r.roka = true; FL.rooms.push(r); }
        }
      }
      // the stair rooms and the hidden ones
      for (const s of stairPlan) {
        const lo = room('s' + (gid++), s.secret ? '隠し階段' : '階段の間', s.t, s.q.x0, s.q.x1, s.q.z0, s.q.z1, MY(s.t), MRH, Object.assign({ top: MY(s.t) + MFH - .3 }, s.secret ? { wall: 'secret', fl: 'ita', secret: true } : { fl: 'ita', wall: 'ita', ceil: 'beam' }));
        const hi = room('s' + (gid++), s.secret ? '隠し階段の上' : '階段の間', s.t + 1, s.q.x0, s.q.x1, s.q.z0, s.q.z1, MY(s.t + 1), MRH, Object.assign({ top: MY(s.t + 1) + MFH - .3 }, s.secret ? { wall: 'secret', fl: 'ita', secret: true } : { fl: 'ita', wall: 'ita', ceil: 'beam' }));
        const b = s.b, dir = R() < .5 ? 1 : -1, wS = s.secret ? 1.8 : 2.2, c = (b.ax === 'x' ? (b.back === 'n' ? s.q.z0 + wS / 2 + .15 : s.q.z1 - wS / 2 - .15) : (b.back === 'w' ? s.q.x0 + wS / 2 + .15 : s.q.x1 - wS / 2 - .15));
        const st = b.ax === 'x' ? stair(lo.id, hi.id, dir > 0 ? s.u0 + 2.2 : s.u1 - 2.2, c, [dir, 0], wS) : stair(lo.id, hi.id, c, dir > 0 ? s.u0 + 2.2 : s.u1 - 2.2, [0, dir], wS);
        st.secret = s.secret;
        if (s.secret) MZ.secret.push({ lo, hi, b, stair: true }); else { MZ.floors[s.t].rooms.push(lo); MZ.floors[s.t + 1].rooms.push(hi); MZ.stairRooms.push(lo, hi); }
      }
      for (const s of MZ.secret) if (s.pass) s.r = room('h' + (gid++), '隠し通路', s.f, s.q.x0, s.q.x1, s.q.z0, s.q.z1, MY(s.f), MRH, { top: MY(s.f) + MFH - .3, wall: 'secret', fl: 'ita', secret: true });
      for (const id of UG.map(r => r.id)) { const r = RM[id]; info.uguisu.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }); }
      if (R() < .6) for (const r of MZ.floors[2 + Math.floor(R() * 3)].gal) info.uguisu.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y });
      // ---- the doors: a random tree through each floor (every room reachable), then a few more for loops; hidden rooms only by turning walls
      const shared = (a, b) => { let ax = null, pos, u0, u1;
        if (Math.abs(a.x1 - b.x0) < .01 || Math.abs(b.x1 - a.x0) < .01) { ax = 'x'; pos = Math.abs(a.x1 - b.x0) < .01 ? a.x1 : a.x0; u0 = Math.max(a.z0, b.z0); u1 = Math.min(a.z1, b.z1); }
        else if (Math.abs(a.z1 - b.z0) < .01 || Math.abs(b.z1 - a.z0) < .01) { ax = 'z'; pos = Math.abs(a.z1 - b.z0) < .01 ? a.z1 : a.z0; u0 = Math.max(a.x0, b.x0); u1 = Math.min(a.x1, b.x1); }
        return ax && u1 - u0 > .01 ? { ax, pos, u0, u1, len: u1 - u0 } : null; };
      const doorT = (a, b) => { if (a.gal && b.gal) return 'open'; const g = a.gal || b.gal ? (a.gal ? b : a) : null;
        if (g) return g.roka ? 'open' : pick(['shoji', 'shoji', 'fusuma', 'shoji', 'open']);
        if (a.roka || b.roka) { const o = a.roka ? b : a; return o.roka ? 'open' : o.wall === 'kura' || o.wall === 'ita' ? 'itado' : pick(['fusuma', 'shoji', 'fusuma']); }
        if (a.wall === 'kura' || b.wall === 'kura' || a.wall === 'ita' || b.wall === 'ita') return 'itado';
        if (a.wall === 'gold' && b.wall === 'gold') return 'ranma';
        if (a.wall === 'gold' || b.wall === 'gold') return R() < .5 ? 'gold' : 'fusuma';
        if (a.fl !== 'ita' && b.fl !== 'ita' && R() < .3) return 'ranma';       // a wide opening under a carved transom (rooms in a row)
        return pick(['fusuma', 'fusuma', 'fusuma', 'shoji', 'open']); };
      for (let f = 1; f <= 4; f++) {
        const FL = MZ.floors[f], all = FL.gal.concat(FL.rooms), P = new Map(all.map(r => [r.id, r.id])), find = x => { while (P.get(x) !== x) { P.set(x, P.get(P.get(x))); x = P.get(x); } return x; };
        const E = [];
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const s = shared(all[i], all[j]); if (s && s.len >= 2.4) E.push({ a: all[i], b: all[j], s }); }
        const join = (e, t) => { conn(e.a.id, e.b.id, t || doorT(e.a, e.b)); P.set(find(e.a.id), find(e.b.id)); e.used = true; };
        for (const e of E) if ((e.a.gal && e.b.gal) || ((e.a.gal || e.b.gal) && (e.a.jut || e.b.jut))) join(e);   // the ring (through the jutting rooms)
        for (const e of E) e.k = R() + (e.s.len < 3.2 ? 1 : 0) + (e.a.gal || e.b.gal ? .35 : 0);
        E.sort((p, q) => p.k - q.k);
        for (const e of E) if (!e.used && find(e.a.id) !== find(e.b.id)) join(e);
        for (const e of E) if (!e.used && e.s.len >= 3 && R() < (e.a.gal || e.b.gal ? .3 : .22)) join(e);
        FL.E = E;
      }
      // hidden rooms: a turning wall (どんでん返し) to one or two rooms beside them; the floor's tree never runs through them
      for (const s of MZ.secret) {
        for (const r of s.stair ? [s.lo, s.hi] : [s.r]) {
          const FL = MZ.floors[r.lv], cand = FL.rooms.concat(FL.gal).map(o => ({ o, s: shared(r, o) })).filter(c => c.s && c.s.len >= 3.4 && !c.o.gal);
          cand.sort(() => R() - .5); const n = s.stair ? 1 : Math.min(2, cand.length);
          for (let k = 0; k < n && k < cand.length; k++) conn(r.id, cand[k].o.id, 'donden');
          if (!cand.length) { const any = FL.rooms.concat(FL.gal).map(o => ({ o, s: shared(r, o) })).filter(c => c.s && c.s.len >= 2.4); if (any[0]) conn(r.id, any[0].o.id, 'donden'); }
        }
      }
      // ---- the rooms floating in the well (on their own levels: no walls shared with the floors)
      const BL = MZ.blocks, clear = (q, y0, y1, own) => {
        for (const b of BL) if (b !== own && ri(grow(b.q, 3), q) && y1 > b.yb - 1.2 && y0 < b.yt + 3) return false;
        for (const g of flights) if (ri(grow(g.rect, .6), q) && y1 > Math.min(g.foot[1], g.top[1]) - 1.5 && y0 < Math.max(g.foot[1], g.top[1]) + 2.8) return false;
        for (const g of MZ.bridges) if (ri(grow(g.q, .6), q) && y1 > g.y - 1 && y0 < g.y + 2.8) return false;
        for (const r of rooms) if (r.jut && ri(grow(r, 1), q) && y1 > r.y - .8 && y0 < r.y + MFH) return false;
        for (const b of MZ.beams) if (ri(grow(b.q, .3), q) && y1 > b.y - .8 && y0 < b.y + 1.9) return false;
        return true; };
      const mkBlock = (cx, cz, w, d, yb, main) => {
        const q = { x0: snap(cx - w / 2), x1: snap(cx + w / 2), z0: snap(cz - d / 2), z1: snap(cz + d / 2) };
        if (q.x0 < -MA + 2.5 || q.x1 > MA - 2.5 || q.z0 < -MA + 2.5 || q.z1 > MA - 2.5) return null;
        const h = 4.2, yt = yb + h + .3; if (!clear(grow(q, .5), yb - .6, yt + 2.5)) return null;
        const i = BL.length, lv = 10 + i, nm = main ? '中の塊' : pick(['浮き間', '宙の間', '浮き間', '霞の間']);
        const r = room('bk' + i, nm, lv, q.x0, q.x1, q.z0, q.z1, yb, h, Object.assign({ top: yt, block: true }, main ? { wall: 'gold', ceil: 'gou' } : pick([{ wall: 'fusuma' }, { wall: 'shoin' }, { wall: 'plain' }, { wall: 'secret' }])));
        const t = room('bt' + i, nm + 'の上', lv, q.x0, q.x1, q.z0, q.z1, yt, 3, { bare: true, terrace: true, gaps: {} });
        const B0 = { i, q, yb, yt, r, t, main, h };
        if (Math.max(w, d) >= 9.5) {                                  // a stair up through the ceiling to the roof terrace
          const alongX = w >= d, dir = R() < .5 ? 1 : -1;
          B0.st = alongX ? stair(r.id, t.id, dir > 0 ? q.x0 + 2 : q.x1 - 2, q.z0 + 1.2, [dir, 0], 1.6) : stair(r.id, t.id, q.x0 + 1.2, dir > 0 ? q.z0 + 2 : q.z1 - 2, [0, dir], 1.6);
        }
        else B0.hatch = [snap((q.x0 + q.x1) / 2 + rr(-1, 1)), snap((q.z0 + q.z1) / 2 + rr(-1, 1))];   // no room for a stair: a hatch in the roof
        BL.push(B0); return B0; };
      { const f0 = R() < .5 ? 2 : 3; mkBlock(snap(rr(-3, 3)), snap(rr(-3, 3)), snap(rr(11, 14)), snap(rr(9, 12)), MY(f0), true); }
      for (let t = 0; t < 90 && BL.length < 5; t++) {
        const al = R() < .45, f = 1 + Math.floor(R() * 3), yb = al ? MY(f) : snap(MY(f) + rr(2.5, 4)), w = snap(rr(6.5, 10)), d = snap(rr(6, 9));
        mkBlock(snap(rr(-MA + 3 + w / 2, MA - 3 - w / 2)), snap(rr(-MA + 3 + d / 2, MA - 3 - d / 2)), w, d, yb, false);
      }
      // what lies at u along a side of the well on floor f (the gallery bay, a jutting room or nothing)
      const bayAt = (f, sk, u) => MZ.floors[f].bays.find(b => b.sk === sk && u > b.u0 + .01 && u < b.u1 - .01);
      const galOK = (f, sk, u, hw) => { const b = bayAt(f, sk, u); return b && b.kind === 'gal' && u - hw > b.u0 + .4 && u + hw < b.u1 - .4 && !(b.r.gaps[GS[sk].inS] || []).some(g => u + hw > g[0] - .6 && u - hw < g[1] + .6) ? b : null; };
      const sideNorm = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
      // a long open stair across the void: from (x,z) on the edge line, going dir; lo/hi = the rooms at its ends
      const addFlight = (lo, hi, x, z, y0, y1, dir, n, st, w) => {
        const run = n * st, ex = x + dir[0] * run, ez = z + dir[1] * run, hw = w / 2;
        const rect = { x0: Math.min(x, ex) - (dir[0] ? 0 : hw), x1: Math.max(x, ex) + (dir[0] ? 0 : hw), z0: Math.min(z, ez) - (dir[1] ? 0 : hw), z1: Math.max(z, ez) + (dir[1] ? 0 : hw) };
        const F = { lo, hi, x, z, y0, y1, dir, n, st, w, rect, foot: [x - dir[0] * 1.2, y0, z - dir[1] * 1.2], top: [ex + dir[0] * 1.2, y1, ez + dir[1] * 1.2] };
        flights.push(F); return F; };
      // stairs from the galleries to the roof terraces of the floating rooms (up from a lower gallery, or down from a higher one)
      const flightTo = (B0, f, ok) => {
        const yg = MY(f), up = yg < B0.yt, R0 = Math.abs(B0.yt - yg); if (R0 < 1.5) return false;
        for (const sk of pickOrder(['n', 's', 'w', 'e'])) {
          const nrm = sideNorm[sk], q = B0.q, edge = sk === 'n' ? q.z0 : sk === 's' ? q.z1 : sk === 'w' ? q.x0 : q.x1, d = Math.abs((sk === 'n' || sk === 'w' ? -MA : MA) - edge);
          const n = Math.max(4, Math.round(R0 / .3)), st = d / n; if (st < .34 || st > 1.0 || d < 4) continue;
          const lat0 = sk === 'n' || sk === 's' ? [q.x0 + 1.4, q.x1 - 1.4] : [q.z0 + 1.4, q.z1 - 1.4];
          for (let k = 0; k < 6; k++) {
            const u = snap(rr(lat0[0], lat0[1])), bay = galOK(f, sk, u, 1.3); if (!bay) continue;
            const tg = B0.t.gaps[sk] || []; if (tg.some(g => u + 1.2 > g[0] - .5 && u - 1.2 < g[1] + .5)) continue;
            // the low end is the gallery when going up, the terrace when going down
            const gx = sk === 'w' ? -MA : sk === 'e' ? MA : u, gz = sk === 'n' ? -MA : sk === 's' ? MA : u, tx = sk === 'w' ? q.x0 : sk === 'e' ? q.x1 : u, tz = sk === 'n' ? q.z0 : sk === 's' ? q.z1 : u;
            const dir = up ? [-nrm[0], -nrm[1]] : [nrm[0], nrm[1]], sx = up ? gx : tx, sz = up ? gz : tz;
            const run = n * st, ex = sx + dir[0] * run, ez = sz + dir[1] * run, hw = 1.05, rect = { x0: Math.min(sx, ex) - (dir[0] ? 0 : hw), x1: Math.max(sx, ex) + (dir[0] ? 0 : hw), z0: Math.min(sz, ez) - (dir[1] ? 0 : hw), z1: Math.max(sz, ez) + (dir[1] ? 0 : hw) };
            if (!clear(rect, Math.min(yg, B0.yt), Math.max(yg, B0.yt), B0)) continue;
            const F = up ? addFlight(bay.r.id, B0.t.id, sx, sz, yg, B0.yt, dir, n, st, 2.1) : addFlight(B0.t.id, bay.r.id, sx, sz, B0.yt, yg, dir, n, st, 2.1);
            (bay.r.gaps[GS[sk].inS] = bay.r.gaps[GS[sk].inS] || []).push([u - 1.2, u + 1.2]); tg.push([u - 1.2, u + 1.2]); B0.t.gaps[sk] = tg; void ok; return F;
          }
        }
        return false; };
      function pickOrder(a) { return a.slice().sort(() => R() - .5); }
      // bridges: a floating room level with a floor gets a flat bridge to the gallery (a door in its wall)
      const bridgeTo = (B0, f) => {
        if (Math.abs(MY(f) - B0.yb) > .01) return false;
        for (const sk of pickOrder(['n', 's', 'w', 'e'])) {
          const q = B0.q, edge = sk === 'n' ? q.z0 : sk === 's' ? q.z1 : sk === 'w' ? q.x0 : q.x1, d = Math.abs((sk === 'n' || sk === 'w' ? -MA : MA) - edge); if (d < 2) continue;
          const lat0 = sk === 'n' || sk === 's' ? [q.x0 + 1.6, q.x1 - 1.6] : [q.z0 + 1.6, q.z1 - 1.6];
          for (let k = 0; k < 6; k++) {
            const u = snap(rr(lat0[0], lat0[1])), bay = galOK(f, sk, u, 1.4); if (!bay) continue;
            const bq = sk === 'n' ? { x0: u - 1.1, x1: u + 1.1, z0: -MA, z1: q.z0 } : sk === 's' ? { x0: u - 1.1, x1: u + 1.1, z0: q.z1, z1: MA } : sk === 'w' ? { x0: -MA, x1: q.x0, z0: u - 1.1, z1: u + 1.1 } : { x0: q.x1, x1: MA, z0: u - 1.1, z1: u + 1.1 };
            if (!clear(bq, B0.yb - .5, B0.yb + 1, B0)) continue;
            const id = 'br' + MZ.bridges.length, br = room(id, '橋', B0.r.lv, bq.x0, bq.x1, bq.z0, bq.z1, B0.yb, 3, { bare: true });
            MZ.bridges.push({ q: bq, y: B0.yb, r: br, sk, u, B0, bay });
            (bay.r.gaps[GS[sk].inS] = bay.r.gaps[GS[sk].inS] || []).push([u - 1.2, u + 1.2]);
            const ax = sk === 'n' || sk === 's' ? 'z' : 'x';
            MZ.links.push({ t: 'door', a: bay.r.id, b: id, p: ax === 'z' ? [u, B0.yb, sk === 'n' ? -MA : MA] : [sk === 'w' ? -MA : MA, B0.yb, u], ax, w: 2 });
            MZ.links.push({ t: 'door', a: id, b: B0.r.id, p: ax === 'z' ? [u, B0.yb, edge] : [edge, B0.yb, u], ax, w: 1.6 });
            portals.push({ r: B0.r, side: sk, u, w: 1.8, k: 'flat', nolink: true });
            return true;
          }
        }
        return false; };
      for (const B0 of BL) {
        let linked = 0;
        for (let f = 1; f <= 4; f++) if (Math.abs(MY(f) - B0.yb) < .01 && bridgeTo(B0, f)) { linked++; if (B0.main && R() < .7) bridgeTo(B0, f); }
        const fs = pickOrder([1, 2, 3, 4]); let nf = 0;
        for (const f of fs) { if (nf >= (B0.main ? 2 : 1 + (R() < .4 ? 1 : 0))) break; if (flightTo(B0, f)) nf++; }
        B0.linked = linked + nf;
      }
      // one long flight right across the well, from a gallery to the gallery two floors up on the far side
      for (let t = 0; t < 30; t++) {
        const f = 1 + Math.floor(R() * 2), sk = pick(['n', 's', 'w', 'e']), op = { n: 's', s: 'n', w: 'e', e: 'w' }[sk], u = snap(rr(-MA + 4, MA - 4));
        const b0 = galOK(f, sk, u, 1.3), b1 = galOK(f + 2, op, u, 1.3); if (!b0 || !b1) continue;
        const nrm = sideNorm[sk], dir = [-nrm[0], -nrm[1]], x = sk === 'w' ? -MA : sk === 'e' ? MA : u, z = sk === 'n' ? -MA : sk === 's' ? MA : u, n = Math.round(2 * MFH / .3), st = 2 * MA / n;
        const ex = x + dir[0] * 2 * MA, ez = z + dir[1] * 2 * MA, rect = { x0: Math.min(x, ex) - (dir[0] ? 0 : 1.05), x1: Math.max(x, ex) + (dir[0] ? 0 : 1.05), z0: Math.min(z, ez) - (dir[1] ? 0 : 1.05), z1: Math.max(z, ez) + (dir[1] ? 0 : 1.05) };
        if (!clear(rect, MY(f), MY(f + 2))) continue;
        addFlight(b0.r.id, b1.r.id, x, z, MY(f), MY(f + 2), dir, n, st, 2.1);
        (b0.r.gaps[GS[sk].inS] = b0.r.gaps[GS[sk].inS] || []).push([u - 1.2, u + 1.2]); (b1.r.gaps[GS[op].inS] = b1.r.gaps[GS[op].inS] || []).push([u - 1.2, u + 1.2]);
        break;
      }
      // beams (梁) across the well a little above the rails: a hidden way for those who can jump (and a perch for the kunai)
      for (let t = 0; t < 40 && MZ.beams.length < 5; t++) {
        const f = 1 + Math.floor(R() * 4), ax = pick(['x', 'z']), c = snap(rr(-MA + 3, MA - 3)), y = MY(f) + 3.3;
        const sA = ax === 'x' ? 'w' : 'n', sB = ax === 'x' ? 'e' : 's', bA = bayAt(f, sA, c), bB = bayAt(f, sB, c);
        const endOf = b => !b ? MG : b.kind === 'gal' ? MA + .5 : b.kind === 'jut' ? MA - 3.5 : MG;
        const e0 = -endOf(bA), e1 = endOf(bB), q = ax === 'x' ? { x0: e0, x1: e1, z0: c - .3, z1: c + .3 } : { x0: c - .3, x1: c + .3, z0: e0, z1: e1 };
        if (!clear(grow(q, .4), y - 1.5, y + .5)) continue;
        if (MZ.beams.some(b => b.f === f && b.ax === ax && Math.abs(b.c - c) < 6)) continue;
        MZ.beams.push({ f, ax, c, y, q, e0, e1 });
      }
      // ---- the fifth floor: the hall above the barrier (a resting place, or the general's hall every other 区画)
      const y5 = MY(5), shou = (opt.ku | 0) % 2 === 1;
      MZ.shou = shou;
      MZ.hall = room('hall', shou ? '将の間' : '踊り場', 5, -27, 27, -27, 27, y5, 9, shou ? { wall: 'gold', ceil: 'oriage' } : { wall: 'tora', ceil: 'gou' });
      // the way up to it: the barrier gate, a stair in a long gallery bay of the fourth floor
      { const F4 = MZ.floors[4]; let best = null; for (const b of F4.bays) if (b.u1 - b.u0 >= 10 && (!best || (b.kind === 'gal') > (best.kind === 'gal') || b.u1 - b.u0 > best.u1 - best.u0)) best = b;
        if (best.kind !== 'gal') { const S = GS[best.sk]; if (best.r) { rooms.splice(rooms.indexOf(best.r), 1); delete RM[best.r.id]; F4.rooms.splice(F4.rooms.indexOf(best.r), 1); }
          const r = room('g4gate', S.nm + 'の回廊', 4, 0, 0, 0, 0, MY(4), MFH - .6, { fl: 'ita', wall: 'roka', ceil: 'none', top: MY(4) + MFH - .3, ext: { [S.inS]: 'rail', [S.e0]: 'rail', [S.e1]: 'rail' }, gal: best.sk, gaps: {} });
          Object.assign(r, gRect(best.sk, best.u0, best.u1)); best.kind = 'gal'; best.r = r; F4.gal.push(r);
          // join it to whatever it touches (it was not in the tree)
          for (const o of F4.gal.concat(F4.rooms)) { if (o === r) continue; const s = shared(r, o); if (s && s.len >= 2.4) conn(r.id, o.id, o.gal ? 'open' : doorT(r, o)); } }
        const S = GS[best.sk], bay = best, len = 6.5, mid = (bay.u0 + bay.u1) / 2, u0 = mid - len / 2;
        const c = best.sk === 'n' ? -MA - 1.5 : best.sk === 's' ? MA + 1.5 : best.sk === 'w' ? -MA - 1.5 : MA + 1.5;
        const st = S.ax === 'x' ? stair(bay.r.id, 'hall', u0, c, [1, 0], 2.2, 'gate') : stair(bay.r.id, 'hall', c, u0, [0, 1], 2.2, 'gate');
        MZ.gate = { st, bay, sk: best.sk };
      }
      // the start: a gallery bay of the first floor (you come up from the floor below)
      { const g = MZ.floors[1].gal.filter(r => r.gal === 's'); const r = pick(g.length ? g : MZ.floors[1].gal); MZ.start = r; }
      // the crawl spaces (天井裏) between the floors: one walkable sheet over each band (named for the map and the HUD)
      for (let f = 1; f <= 4; f++) for (const b of BANDS) room('at' + f + b.k, '天井裏', f, b.q.x0, b.q.x1, b.q.z0, b.q.z1, MY(f) + MRH + .3, 1.3, { bare: true, attic: true });
      // keep the floating rooms' bridge doors clear
      for (const b of MZ.bridges) keep(b.B0.r, sideRect(b.B0.r, b.sk, b.u - 1.4, b.u + 1.4, 2.4));
    }
    // ---- 無間城・城の層（Ver 0.83）: one floor of the castle with no well, made from a plan in MFLOORS
    //      (docs/design/mugen-shiro.html and its two siblings). The plan is 80×60m; here ×1.2 (96×72), mirrored at random.
    //      A ring of 武者走り round the outside, 表 / 中奥 / 奥 inside; the lord's 御錠口 is locked (the 老中 or the 番 has the key);
    //      hidden doors, turning walls, the crawl space over part of the rooms, a 石落とし. The way up is a short stair behind a barrier.
    const MSQ = { S: 1.2, Y0: 1, YC: MSYC, AH: 2.0, CH: 1.3 };
    function planMShiro() {
      const fi = opt.fi || 1, ku = opt.ku | 0, N = 4 * ku + fi, RL = makeRng(((opt.base | 0) + ku * 7919 + 5) >>> 0);
      // the plans of this 区画: the three in a shuffled order, then the general's floor (not the plan just before it)
      const ord = [0, 1, 2].sort(() => RL() - .5); ord.push([0, 1, 2].filter(i => i !== ord[2])[RL() < .5 ? 0 : 1]);
      const lay = opt.lay != null ? opt.lay : ord[(fi - 1) % 4], D = MFLOORS[lay], mx = opt.mx != null ? opt.mx : R() < .5, mz = opt.mz != null ? opt.mz : R() < .5;
      const S = MSQ.S, Y0 = MSQ.Y0, YC = MSQ.YC, shou = fi === 4, kind = shou ? 'shou' : R() < .5 ? 'ansatsu' : 'fuda';
      const tx = x => ((mx ? 80 - x : x) - 40) * S, tz = y => ((mz ? 60 - y : y) - 30) * S;
      const tr = (x, y, w, d) => { const a = tx(x), b = tx(x + w), c = tz(y), e = tz(y + d); return { x0: Math.min(a, b), x1: Math.max(a, b), z0: Math.min(c, e), z1: Math.max(c, e) }; };
      const tside = s => s === 'n' ? (mz ? 's' : 'n') : s === 's' ? (mz ? 'n' : 's') : s === 'w' ? (mx ? 'e' : 'w') : (mx ? 'w' : 'e');
      const yawOf = f => { const a = f * Math.PI / 180; return Math.atan2((mx ? -1 : 1) * Math.cos(a), (mz ? -1 : 1) * Math.sin(a)); };
      const IM = info.mugen = { sh: true, ku, fi, N, lay, mx, mz, name: D.name, kind, shou, hatches: [], chests: [], seals: [], fakes: [], ochi: null, keyRoom: null, corr: [], Y: [0, Y0], YC };
      MZ.ms = { D, tx, tz, tr, tside, yawOf, rooms: [], doorPts: {}, guards: [], jobs: [] };
      const MS = MZ.ms;
      // ---- the rooms (all on one level; the floor heights by rank, the ceilings raised to the crawl space where it lies above)
      const ATT = D.attic.map(a => tr(...a));
      const lookOf = (t, nm) => {
        if (t === 'corr') return { fl: 'ita', wall: 'roka', ceil: 'sao' };
        if (t === 'store') return { fl: 'ita', wall: 'kura', ceil: 'beam' };
        if (t === 'stair') return { fl: 'ita', wall: 'ita', ceil: 'beam' };
        if (t === 'lib') return { wall: 'shoin', ceil: 'gou' };
        if (t === 'secret') return { fl: 'ita', wall: /武者隠し/.test(nm) ? 'dark' : 'secret', ceil: 'sao' };
        if (t === 'target') return { wall: 'gold', ceil: 'oriage' };
        if (t === 'hall') return nm === '武者溜まり' ? { fl: 'ita', wall: 'ita', ceil: 'beam' } : nm === '一の間' ? { wall: 'gold', ceil: 'oriage' } : nm === '式台' ? { fl: 'ita', wall: 'gold', ceil: 'sao' } : { wall: 'gold', ceil: 'gou' };
        if (/局|女中|宿直|茶坊主|茶室/.test(nm)) return { wall: 'plain' };
        if (/遠侍|番所|詰所/.test(nm)) return { wall: 'tora' };
        if (/老中/.test(nm)) return { wall: 'shoin', ceil: 'gou' };
        if (/御寝所|御化粧/.test(nm)) return { wall: 'fusuma', ceil: 'gou' };
        if (/破風/.test(nm)) return { fl: 'ita', wall: 'ita', ceil: 'beam' };
        if (/囲炉裏/.test(nm)) return { fl: 'ita', wall: 'plain', ceil: 'beam' };
        return { wall: 'fusuma' };
      };
      D.rooms.forEach(([nm, x, y, w, d, t, note, c, o], i) => {
        if (t === 'hidden') return;
        const q = tr(x, y, w, d), yy = Y0 + o * .7, name = nm || (t === 'corr' ? (o === 0 ? '武者走り' : '廊下') : '間');
        let h = c * MSQ.CH; if (ATT.some(a => ri(a, q)) || yy + h > YC - .3) h = YC - .3 - yy;
        const r = room('r' + i, name, 1, q.x0, q.x1, q.z0, q.z1, yy, h, Object.assign(lookOf(t, name), { t, note: note || '', d: { x0: x, x1: x + w, z0: y, z1: y + d } }));
        if (t === 'stair') r.ceil = 'none';
        MS.rooms.push(r);
        if (t === 'corr') { IM.corr.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }); if (/鶯/.test(note)) info.uguisu.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }); }
        if (t === 'stair' && /結界/.test(note)) MS.up = r;
        if (t === 'stair' && /下の階/.test(note)) MS.down = r;
        if (t === 'target') MS.target = r;
        if (/錠口の鍵/.test(note)) { MS.rou = r; IM.keyRoom = name; }
      });
      const rAt = (px, py) => MS.rooms.find(r => px > r.d.x0 + 1e-6 && px < r.d.x1 - 1e-6 && py > r.d.z0 + 1e-6 && py < r.d.z1 - 1e-6);
      MS.rAt = rAt;
      MS.yAt = (px, py) => { const r = rAt(px, py); return r ? r.y : Y0; };
      // ---- the doors: by their kind in the plan; several on one pair of rooms go together (conn keeps one list per pair)
      const shE = (a, b) => { let ax = null, pos, u0, u1;
        if (Math.abs(a.x1 - b.x0) < .01 || Math.abs(b.x1 - a.x0) < .01) { ax = 'x'; pos = Math.abs(a.x1 - b.x0) < .01 ? a.x1 : a.x0; u0 = Math.max(a.z0, b.z0); u1 = Math.min(a.z1, b.z1); }
        else if (Math.abs(a.z1 - b.z0) < .01 || Math.abs(b.z1 - a.z0) < .01) { ax = 'z'; pos = Math.abs(a.z1 - b.z0) < .01 ? a.z1 : a.z0; u0 = Math.max(a.x0, b.x0); u1 = Math.min(a.x1, b.x1); }
        return ax && u1 - u0 > .01 ? { ax, pos, u0, u1, len: u1 - u0 } : null; };
      const hid = new Map(D.hidden.map(h => [h[0] + ',' + h[1], h]));
      const PAIR = new Map(), addOp = (a, b, op) => { const k = [a.id, b.id].sort().join('|'); if (!PAIR.has(k)) PAIR.set(k, { a, b, ops: [] }); PAIR.get(k).ops.push(op); };
      const W = { fu: 2.6, sh: 2.6, it: 2, go: 3.4, ch: 3, lk: 2, dn: 2.2 }, T = { fu: 'fusuma', sh: 'shoji', it: 'itado', go: 'gold', ch: 'chodai', lk: 'itado', dn: 'donden' };
      const dpt = (r, x, z) => (MS.doorPts[r.id] = MS.doorPts[r.id] || []).push([x, z]);
      for (const [x, y, o, t] of D.doors) {
        const a = rAt(...(o === 'h' ? [x, y - .3] : [x - .3, y])), b = rAt(...(o === 'h' ? [x, y + .3] : [x + .3, y])), H = hid.get(x + ',' + y);
        if (!a || !b) {                                                     // the 石落とし: a hole in the floor by the outer wall
          const r = a || b; if (r && H && /石落とし/.test(H[2])) { const s = a ? 1 : -1, px = o === 'h' ? x : x - s * 1.1, py = o === 'h' ? y - s * 1.1 : y; IM.ochi = { p: [tx(px), r.y, tz(py)], rid: r.id }; }
          continue; }
        const e = shE(a, b); if (!e) continue;
        let u = o === 'h' ? tx(x) : tz(y);
        const [px, pz] = e.ax === 'x' ? [e.pos, u] : [u, e.pos];
        if (t === 'fk') { MS.jobs.push({ fake: true, ax: e.ax, pos: e.pos, u, a, b }); continue; }
        dpt(a, px, pz); dpt(b, px, pz);
        if (t === 'ra') { addOp(a, b, { t: 'ranma' }); continue; }
        if (t === 'op') { if (e.len <= 4.5) addOp(a, b, { t: 'open' }); else addOp(a, b, { t: 'open', u: Math.max(e.u0 + 1.9, Math.min(e.u1 - 1.9, u)), w: 3.2 }); continue; }
        let tt = T[t] || 'fusuma', w = W[t] || 2.6, one = null;
        if (H && (t === 'it' || t === 'dn')) { tt = 'donden'; w = 2.2; if (/からだけ/.test(H[2])) { const sa = a.t === 'secret' || a.t === 'target', sb = b.t === 'secret' || b.t === 'target'; one = sa && !sb ? a.id : sb && !sa ? b.id : /内から/.test(H[2]) ? (a.t === 'secret' ? a.id : b.id) : null; } }
        const lock = t === 'lk' && a.t !== 'stair' && b.t !== 'stair';
        w = Math.min(w, e.len - 1.2); u = Math.max(e.u0 + w / 2 + .3, Math.min(e.u1 - w / 2 - .3, u));
        addOp(a, b, Object.assign({ t: tt, u, w }, lock ? { lock: true } : {}, one ? { one } : {}));
      }
      // turning walls marked only in the list of hidden things (plan A): find the wall they stand in
      for (const [x, y, lab] of D.hidden) { if (!/どんでん/.test(lab) || D.doors.some(d => d[0] === x && d[1] === y)) continue;
        let a = rAt(x - .3, y), b = rAt(x + .3, y), o = 'v'; if (!a || !b || a === b) { a = rAt(x, y - .3); b = rAt(x, y + .3); o = 'h'; } if (!a || !b || a === b) continue;
        const e = shE(a, b); if (!e) continue; const w = Math.min(2.2, e.len - 1.2); let u = o === 'h' ? tx(x) : tz(y); u = Math.max(e.u0 + w / 2 + .3, Math.min(e.u1 - w / 2 - .3, u));
        const sa = a.t === 'secret' || a.t === 'target', sb = b.t === 'secret' || b.t === 'target', one = /からだけ/.test(lab) ? (sa && !sb ? a.id : sb && !sa ? b.id : null) : null;
        addOp(a, b, Object.assign({ t: 'donden', u, w }, one ? { one } : {})); }
      for (const { a, b, ops } of PAIR.values()) conn(a.id, b.id, ...ops);
      // ---- the crawl space (天井裏): walkable sheets at YC, joined where they touch
      ATT.forEach((q, i) => { const r = room('at' + i, '天井裏', 2, q.x0, q.x1, q.z0, q.z1, YC, MSQ.AH, { bare: true, attic: true }); MS.attic = MS.attic || []; MS.attic.push(r); });
      for (let i = 0; i < ATT.length; i++) for (let j = i + 1; j < ATT.length; j++) { const e = shE(ATT[i], ATT[j]); if (!e || e.len < 1.4) continue;
        MZ.links.push({ t: 'door', a: 'at' + i, b: 'at' + j, p: e.ax === 'x' ? [e.pos, YC, (e.u0 + e.u1) / 2] : [(e.u0 + e.u1) / 2, YC, e.pos], ax: e.ax, w: e.len }); }
      // ---- the way up (a short stair against a wall with no door, under a dark shaft) and the way you came (a stairwell going down)
      const freeSide = r => { const used = new Set((MS.doorPts[r.id] || []).map(([x, z]) => Math.abs(z - r.z0) < .05 ? 'n' : Math.abs(z - r.z1) < .05 ? 's' : Math.abs(x - r.x0) < .05 ? 'w' : 'e'));
        const L = s => s === 'n' || s === 's' ? r.x1 - r.x0 : r.z1 - r.z0, all = ['n', 's', 'w', 'e'].sort((p, q) => L(q) - L(p));
        return all.find(s => !used.has(s) && L(s) >= 5.5) || all[0]; };
      const band = (r, side, len, dep) => { const ns = side === 'n' || side === 's', c = ns ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2;
        return sideRect(r, side, c - len / 2, c + len / 2, dep + .15); };
      if (MS.up) { const r = MS.up, side = freeSide(r), n = 5, rise = .45, tread = .55, run = n * tread, q = band(r, side, run, 2.2), ns = side === 'n' || side === 's';
        const dir = ns ? [1, 0] : [0, 1], u0 = ns ? q.x0 : q.z0, c = ns ? (side === 'n' ? q.z0 + .15 + 1.1 : q.z1 - .15 - 1.1) : (side === 'w' ? q.x0 + .15 + 1.1 : q.x1 - .15 - 1.1);
        const P = (u, v) => ns ? [u, v] : [v, u], top = P(u0 + run - .35, c), foot = P(u0 - 1.2, c);
        const hole = ns ? { x0: u0 + 2 * tread, x1: q.x1 + .25, z0: c - 1.25, z1: c + 1.25 } : { x0: c - 1.25, x1: c + 1.25, z0: u0 + 2 * tread, z1: q.z1 + .25 };
        MS.upSt = { r, side, n, rise, tread, run, u0, c, dir, ns, q, hole };
        IM.up = [top[0], r.y + n * rise, top[1]]; IM.gate = { rect: grow(q, .1), y0: r.y, y1: r.y + n * rise, foot: [foot[0], r.y, foot[1]], top: IM.up.slice() };
        keep(r, grow(q, .4)); keep(r, grow({ x0: foot[0], x1: foot[0], z0: foot[1], z1: foot[1] }, 1.2)); }
      if (MS.down) { const r = MS.down, side = freeSide(r), q = band(r, side, Math.min(4, (side === 'n' || side === 's' ? r.x1 - r.x0 : r.z1 - r.z0) - 2), 2.4);
        const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, qx = (q.x0 + q.x1) / 2, qz = (q.z0 + q.z1) / 2, L = Math.hypot(cx - qx, cz - qz) || 1, k = Math.min(3, L);
        MS.downQ = { r, side, q }; keep(r, grow(q, .5));
        const sx = qx + (cx - qx) / L * (k + 1.2), sz = qz + (cz - qz) / L * (k + 1.2); MS.spawn = [sx, r.y + .05, sz];
        const dp = (MS.doorPts[r.id] || [])[0]; MS.spawnYaw = dp ? Math.atan2(dp[0] - sx, dp[1] - sz) : Math.atan2(cx - qx, cz - qz); keep(r, grow({ x0: sx, x1: sx, z0: sz, z1: sz }, 1.2)); }
      // ---- the guards of the plan (kept clear of the furniture). 回 = a walker of the patrols below; 標 = the man to strike (or the general)
      const TYP = { 足: 'ashi', 侍: 'samu', 見: 'mihari', 鉄: 'teppo', 役: 'yaku', 女: 'yaku', 番: 'samu', 護: ku >= 2 ? 'jonin' : 'samu', 忍: 'shino', 標: 'yaku' };
      for (const [c, x, y, f] of D.enemies) {
        if (c === '回') continue;
        const r = rAt(x, y), X = tx(x), Z = tz(y), yy = r ? r.y : Y0;
        if (r) keep(r, { x0: X - 1.1, x1: X + 1.1, z0: Z - 1.1, z1: Z + 1.1 });
        if (c === '標') { IM.lordP = [X, yy, Z]; IM.lordYaw = f == null ? 0 : yawOf(f); if (shou) { IM.shouP = [X, yy, Z]; continue; } if (kind === 'ansatsu') { MS.guards.push({ type: 'yaku', x: X, y: yy, z: Z, yaw: IM.lordYaw, post: true, target: true }); continue; } }
        const g = { type: TYP[c] || 'ashi', x: X, y: yy, z: Z };
        if (c === '番') g.key = 'ban'; else if (c === '役' && r && r === MS.rou) g.key = 'rou';
        if (f != null) Object.assign(g, { yaw: yawOf(f), post: true });
        else if (r) { const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, d = Math.hypot(cx - X, cz - Z);   // a short walk in the room
          let p2 = d > 2.5 ? [cx, yy, cz] : (r.x1 - r.x0 > r.z1 - r.z0 ? [X + (X < cx ? 3 : -3), yy, Z] : [X, yy, Z + (Z < cz ? 3 : -3)]);
          p2 = [Math.max(r.x0 + 1, Math.min(r.x1 - 1, p2[0])), yy, Math.max(r.z0 + 1, Math.min(r.z1 - 1, p2[2]))]; g.path = [[X, yy, Z], p2]; g.pi = 0; }
        MS.guards.push(g);
      }
      D.patrols.forEach((path, i) => { const pts = path.map(([x, y]) => [tx(x), MS.yAt(x, y), tz(y)]);
        if (i === 0) { MS.guards.push({ type: 'samu', x: pts[0][0], y: pts[0][1], z: pts[0][2], path: pts, pi: 0 }); const rv = pts.slice().reverse(), k = Math.floor(rv.length / 2); MS.guards.push({ type: 'ashi', x: rv[k][0], y: rv[k][1], z: rv[k][2], path: rv, pi: k }); }
        else { const k = Math.floor(R() * pts.length); MS.guards.push({ type: R() < .5 ? 'samu' : 'ashi', x: pts[k][0], y: pts[k][1], z: pts[k][2], path: pts, pi: k }); } });
      if (D.atticFoe) { const pts = D.atticFoe.path.map(([x, y]) => [tx(x), YC, tz(y)]), a = D.atticFoe.at; MS.guards.push({ type: 'shino', x: tx(a[0]), y: YC, z: tz(a[1]), path: pts, pi: 0 }); }
      info.where = { lord: `${N}階 ${MS.target ? MS.target.name : ''}` };
    }
    // the furniture, the hiding places, the way up and down, the crawl space, the hatches, the treasure and the seals
    function furnishMShiro() {
      const MS = MZ.ms, IM = info.mugen, { tx, tz, tside, rAt } = MS, YC = MSQ.YC, AH = MSQ.AH;
      // the way up: five steps against the wall, a dark shaft above the upper ones
      if (MS.upSt) { const s = MS.upSt, r = s.r, P = (u, v) => s.ns ? [u, v] : [v, u];
        for (let k = 0; k < s.n; k++) { const a = s.u0 + k * s.tread, b = a + s.tread + (k === s.n - 1 ? .01 : 0), yt = r.y + (k + 1) * s.rise, [x0, z0] = P(a, s.c - 1.1), [x1, z1] = P(b, s.c + 1.1);
          const q = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) };
          if (yt - .45 > r.y + .05) M(q.x0, q.x1, r.y, yt - .45, q.z0, q.z1, 'ydark'); M(q.x0, q.x1, yt - .45, yt, q.z0, q.z1, 'yfloor'); NB(q.x0, q.x1, r.y, yt, q.z0, q.z1); }
        const top = r.y + r.h, h = s.hole, sh = YC + AH + .3;
        for (const q of subAll(r, [h])) B(q.x0, q.x1, top, top + .3, q.z0, q.z1, 'yceil');
        for (const [x0, x1, z0, z1] of [[h.x0 - .3, h.x0, h.z0 - .3, h.z1 + .3], [h.x1, h.x1 + .3, h.z0 - .3, h.z1 + .3], [h.x0, h.x1, h.z0 - .3, h.z0], [h.x0, h.x1, h.z1, h.z1 + .3]]) B(x0, x1, top, sh, z0, z1, 'ydark');
        B(h.x0 - .3, h.x1 + .3, sh, sh + .3, h.z0 - .3, h.z1 + .3, 'ydark');
        for (let k = 0; k < 3; k++) { const [x, z] = P(s.u0 + s.run - .4, s.c + (k - 1) * .9); M(x - .05, x + .05, top - 1.2 - k * .2, top + .3, z - .05, z + .05, 'ylacqr'); }   // 注連縄 hanging from the hole
        lampAt(...(() => { const [x, z] = P(s.u0 - .7, s.c + 1.6 * (s.side === 'n' || s.side === 'w' ? 1 : -1)); return [x, r.y, z]; })(), false); }
      // the way you came: a stairwell going down (rails round it)
      if (MS.downQ) { const { r, side, q } = MS.downQ, y = r.y;
        M(q.x0 + .1, q.x1 - .1, y + .01, y + .03, q.z0 + .1, q.z1 - .1, 'ydark');
        for (let k = 0; k < 3; k++) { const f = .25 + k * .55; if (side === 'n') M(q.x0 + .3, q.x1 - .3, y + .03, y + .05, q.z1 - f - .35, q.z1 - f, 'yfloor'); else if (side === 's') M(q.x0 + .3, q.x1 - .3, y + .03, y + .05, q.z0 + f, q.z0 + f + .35, 'yfloor'); else if (side === 'w') M(q.x1 - f - .35, q.x1 - f, y + .03, y + .05, q.z0 + .3, q.z1 - .3, 'yfloor'); else M(q.x0 + f, q.x0 + f + .35, y + .03, y + .05, q.z0 + .3, q.z1 - .3, 'yfloor'); }
        if (side === 'n' || side === 's') { railRun('x', q.x0, q.z0, q.z1, y, -1); railRun('x', q.x1, q.z0, q.z1, y, 1); railRun('z', side === 'n' ? q.z1 : q.z0, q.x0, q.x1, y, side === 'n' ? 1 : -1); }
        else { railRun('z', q.z0, q.x0, q.x1, y, -1); railRun('z', q.z1, q.x0, q.x1, y, 1); railRun('x', side === 'w' ? q.x1 : q.x0, q.z0, q.z1, y, side === 'w' ? 1 : -1); }
      }
      // the crawl space: a floor of boards (with the shaft cut out), low walls round it, a lid of rafters
      const hole = MS.upSt ? [MS.upSt.hole] : [];
      for (const a of MS.attic || []) {
        for (const q of subAll(a, hole.map(h => grow(h, .3)))) { NB(q.x0, q.x1, YC - .3, YC, q.z0, q.z1); M(q.x0, q.x1, YC, YC + .02, q.z0, q.z1, 'yfloor'); }
        B(a.x0, a.x1, YC + AH, YC + AH + .3, a.z0, a.z1, 'ydark');
        const alongX = a.x1 - a.x0 >= a.z1 - a.z0;
        if (alongX) for (let x = a.x0 + 1.2; x < a.x1; x += 2.4) M(x - .12, x + .12, YC + AH - .28, YC + AH, a.z0 + .2, a.z1 - .2, 'ylacq'); else for (let z = a.z0 + 1.2; z < a.z1; z += 2.4) M(a.x0 + .2, a.x1 - .2, YC + AH - .28, YC + AH, z - .12, z + .12, 'ylacq');
        if (alongX) M(a.x0, a.x1, YC + AH - .5, YC + AH - .28, (a.z0 + a.z1) / 2 - .16, (a.z0 + a.z1) / 2 + .16, 'ydark'); else M((a.x0 + a.x1) / 2 - .16, (a.x0 + a.x1) / 2 + .16, YC + AH - .5, YC + AH - .28, a.z0, a.z1, 'ydark');
        for (const [ax, pos, a0, a1] of [['z', a.z0, a.x0, a.x1], ['z', a.z1, a.x0, a.x1], ['x', a.x0, a.z0, a.z1], ['x', a.x1, a.z0, a.z1]]) {
          let segs = [[a0, a1]];
          for (const o of MS.attic) { if (o === a) continue; const e = ax === 'z' ? (Math.abs((pos === a.z0 ? o.z1 : o.z0) - pos) < .01 ? [Math.max(a0, o.x0), Math.min(a1, o.x1)] : null) : (Math.abs((pos === a.x0 ? o.x1 : o.x0) - pos) < .01 ? [Math.max(a0, o.z0), Math.min(a1, o.z1)] : null);
            if (e && e[1] > e[0]) segs = segs.flatMap(([p, q]) => { const r = []; if (e[0] > p) r.push([p, Math.min(q, e[0])]); if (e[1] < q) r.push([Math.max(p, e[1]), q]); return r.filter(([p2, q2]) => q2 - p2 > .05); }); }
          const sd = pos === a.z0 || pos === a.x0 ? 1 : -1, o0 = pos, o1 = pos + sd * .3;
          for (const [p, q] of segs) { if (ax === 'z') B(p, q, YC, YC + AH, Math.min(o0, o1), Math.max(o0, o1), 'yfloor'); else B(Math.min(o0, o1), Math.max(o0, o1), YC, YC + AH, p, q, 'yfloor'); }
        }
        for (let k = 0; k < 2; k++) info.lamps.push({ p: [a.x0 + (a.x1 - a.x0) * (k ? .75 : .25), YC + .6, (a.z0 + a.z1) / 2], andon: true, dim: true });
      }
      // the hatches: ceiling boards in the rooms (and ladders from the gable rooms and the closets)
      const inAtt = (x, z) => (MS.attic || []).find(a => x > a.x0 + .3 && x < a.x1 - .3 && z > a.z0 + .3 && z < a.z1 - .3);
      for (const [dx, dy, lab] of MS.D.atticMarks) {
        const r = rAt(dx, dy) || rAt(dx, dy + .5) || rAt(dx, dy - .5); if (!r) continue;
        const x = tx(dx), z = tz(dy), ladder = /梯子/.test(lab), yc = r.y + r.h;
        let tp = null;
        if (!inAtt(x, z)) { let best = null, bd = 1e9; for (const a of MS.attic || []) { const px = Math.max(a.x0 + 1.2, Math.min(a.x1 - 1.2, x)), pz = Math.max(a.z0 + 1.2, Math.min(a.z1 - 1.2, z)), d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz]; } } tp = best; }
        keep(r, { x0: x - 1.3, x1: x + 1.3, z0: z - 1.3, z1: z + 1.3 });
        M(x - .62, x + .62, yc - .035, yc, z - .62, z + .62, 'yhatch'); for (const s of [-1, 1]) { M(x - .7, x + .7, yc - .06, yc - .02, z + s * .66 - .05, z + s * .66 + .05, 'ydark'); M(x + s * .66 - .05, x + s * .66 + .05, yc - .06, yc - .02, z - .7, z + .7, 'ydark'); }
        if (ladder) { for (const s of [-1, 1]) M(x + s * .32 - .05, x + s * .32 + .05, r.y, yc, z - .05, z + .05, 'ydark'); for (let yy = r.y + .35; yy < yc - .1; yy += .4) M(x - .32, x + .32, yy, yy + .05, z - .05, z + .05, 'yfloor'); }
        const t2 = tp || [x, z]; M(t2[0] - .62, t2[0] + .62, YC + .02, YC + .04, t2[1] - .62, t2[1] + .62, 'yhatch');
        IM.hatches.push(Object.assign({ p: [x, r.y, z], top: YC, f: 1, name: r.name, rid: r.id }, ladder ? { ladder: true } : {}, tp ? { tp } : {}));
      }
      // the 石落とし: a trap in the floor by the outer wall (drop out, run round below, come back up the stair)
      if (IM.ochi) { const [x, y, z] = IM.ochi.p, r = RM[IM.ochi.rid]; keep(r, { x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2 }); M(x - .65, x + .65, y + .01, y + .03, z - .65, z + .65, 'ydark'); for (const s of [-1, 1]) { M(x - .75, x + .75, y + .01, y + .05, z + s * .7 - .06, z + s * .7 + .06, 'ylacq'); M(x + s * .7 - .06, x + s * .7 + .06, y + .01, y + .05, z - .75, z + .75, 'ylacq'); } }
      // fake sliding doors (偽の襖): painted on a wall that does not open
      for (const j of MS.jobs) if (j.fake) { const { ax, pos, u, a, b } = j, base = Math.max(a.y, b.y), ht = base + Math.min(2.9, Math.min(a.y + a.h, b.y + b.h) - base - .6), w = 2.6;
        for (const [r, sd] of [[a, (ax === 'x' ? (Math.abs(pos - a.x0) < .01 ? 1 : -1) : (Math.abs(pos - a.z0) < .01 ? 1 : -1))], [b, (ax === 'x' ? (Math.abs(pos - b.x0) < .01 ? 1 : -1) : (Math.abs(pos - b.z0) < .01 ? 1 : -1))]]) {
          plate(ax, pos, sd, WT / 2 + .06, u - w / 2, u + w / 2, base, ht, 'yfusuma', .03); plate(ax, pos, sd, WT / 2 + .09, u - .03, u + .03, base, ht, 'ydark', .02);
          plate(ax, pos, sd, WT / 2 + .06, u - w / 2 - .12, u - w / 2, base, ht + .18, 'ydark', .06); plate(ax, pos, sd, WT / 2 + .06, u + w / 2, u + w / 2 + .12, base, ht + .18, 'ydark', .06); plate(ax, pos, sd, WT / 2 + .06, u - w / 2 - .12, u + w / 2 + .12, ht, ht + .18, 'ydark', .06);
          keep(r, sideRect(r, sideOf(r, ax, pos), u - w / 2 - .4, u + w / 2 + .4, 1.6)); }
        const p = ax === 'x' ? [pos, base, u] : [u, base, pos]; IM.fakes.push({ p, ax, w }); }
      // 石打棚: a raised shelf along the outer wall to shoot from (and to lie on)
      for (const [x, y, w, d, h] of MS.D.mezz) { const q = MS.tr(x, y, w, d), r = rAt(x + w / 2, y + d / 2); if (!r) continue; B(q.x0, q.x1, r.y, r.y + h, q.z0, q.z1, 'yfloor'); M(q.x0 - .02, q.x1 + .02, r.y + h - .08, r.y + h, q.z0 - .02, q.z1 + .02, 'ydark'); keep(r, grow(q, .3)); MS.mezz = (MS.mezz || []).concat([[q, r.y + h, r]]); }
      // the hiding places of the plan (each against the nearest wall of its room)
      const ITEM = { 押入れ: 'oshiire', 屏風: 'byobu', 衝立: 'byobu', 長持: 'nagamochi', 鎧櫃: 'nagamochi', 俵: 'tawara', 樽: 'kame', 鉄砲棚: 'tansu', 槍棚: 'tansu', 書棚: 'tansu' };
      const REN = { 鉄砲棚: '鉄砲棚の陰', 槍棚: '槍棚の陰', 書棚: '書棚の裏', 鎧櫃: '鎧櫃の中', 樽: '大樽の中' };
      for (const [dx, dy, nm] of MS.D.hides) {
        if (nm === '石打棚') { const m = (MS.mezz || []).find(([q]) => { const x = tx(dx), z = tz(dy); return x > q.x0 - .5 && x < q.x1 + .5 && z > q.z0 - .5 && z < q.z1 + .5; }); if (!m) continue;
          const [q, top] = m, x = Math.max(q.x0 + .8, Math.min(q.x1 - .8, tx(dx))), cz = (q.z0 + q.z1) / 2, cx = (q.x0 + q.x1) / 2, alongX = q.x1 - q.x0 > q.z1 - q.z0, r = m[2];
          const into = alongX ? Math.sign((r.z0 + r.z1) / 2 - cz) : Math.sign((r.x0 + r.x1) / 2 - cx), p = alongX ? [x, top, cz] : [cx, top, Math.max(q.z0 + .8, Math.min(q.z1 - .8, tz(dy)))];
          hide({ k: 'byobu', name: '石打棚の上', p, eye: alongX ? [p[0], top + .45, cz + into * .5] : [cx + into * .5, top + .45, p[2]], yaw: alongX ? (into > 0 ? 0 : Math.PI) : (into > 0 ? Math.PI / 2 : -Math.PI / 2), out: alongX ? [p[0], r.y, cz + into * 1.6] : [cx + into * 1.6, r.y, p[2]], f: 1, exp: 2.2 }); continue; }
        const r = rAt(dx, dy); if (!r) continue;
        const it = ITEM[nm] || 'nagamochi', dd = r.d, ds = [['n', dy - dd.z0], ['s', dd.z1 - dy], ['w', dx - dd.x0], ['e', dd.x1 - dx]].sort((p, q) => p[1] - q[1]);
        const n0 = info.hides.length; let ok = false;
        for (const [s0] of ds.slice(0, 2)) { const s = tside(s0), ns = s === 'n' || s === 's', wI = ITEMS[it][0], lo = (ns ? r.x0 : r.z0) + wI / 2 + .6, hi = (ns ? r.x1 : r.z1) - wI / 2 - .6; if (hi < lo) continue;
          const u = Math.max(lo, Math.min(hi, ns ? tx(dx) : tz(dy))); if (place(r.id, it, { side: s, u })) { ok = true; break; } }
        if (!ok) place(r.id, it, { side: tside(ds[0][0]) }) || place(r.id, it);
        if (REN[nm] && info.hides.length > n0) info.hides[info.hides.length - 1].name = REN[nm];
      }
      // lamps of the plan
      for (const [dx, dy] of MS.D.lamps) { const r = rAt(dx, dy); if (!r) continue; const x = tx(dx), z = tz(dy); lampAt(x, r.y, z, false); keep(r, { x0: x - .6, x1: x + .6, z0: z - .6, z1: z + .6 }); }
      // the treasure of the plan (chests, a talisman box, a chest in the crawl space)
      for (const [dx, dy, t] of MS.D.treasure) { const x = tx(dx), z = tz(dy);
        if (/天井裏/.test(t)) { IM.chests.push([x, YC, z, 0]); continue; }
        const r = rAt(dx, dy) || rAt(dx + .5, dy) || rAt(dx - .5, dy); if (!r) continue;
        keep(r, { x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2 });
        if (t === '札箱') info.coins.push([x, r.y + .6, z]); else IM.chests.push([x, r.y, z, t === '豪華' ? 1 : 0]); }
      // the furniture by the kind of room
      const FURN = r => { const n = r.name, t = r.t;
        if (t === 'corr' || t === 'stair') return [];
        if (t === 'store') return /武具/.test(n) ? ['armor', 'armor', 'yari', 'katana'] : /鉄砲/.test(n) ? ['shelf', 'chest', 'katana'] : /槍/.test(n) ? ['yari', 'yari', 'armor'] : /塩硝/.test(n) ? ['barrel', 'barrel', 'chest'] : /兵糧/.test(n) ? ['tawara', 'barrel', 'kame'] : /膳所|台所/.test(n) ? ['zen', 'mizuya', 'kame', 'nagashi'] : /湯殿/.test(n) ? ['kame', 'nagashi'] : /茶道具/.test(n) ? ['mizuya'] : /納戸/.test(n) ? ['tansu', 'nagamochi', 'chest'] : ['shelf', 'nagamochi', 'barrel'];
        if (t === 'lib') return ['shelf', 'shelf', 'tsukue', 'shoin'];
        if (t === 'secret') return ['candle', 'shelf', 'katana'];
        if (t === 'target') return ['toko', 'tana', 'byobu', 'candle', 'candle'];
        if (t === 'hall') return /武者溜/.test(n) ? ['armor', 'katana', 'yari', 'zen'] : /一の間/.test(n) ? ['toko', 'tana', 'candle', 'candle'] : ['byobu', 'candle'];
        if (/遠侍|番所|詰所/.test(n)) return ['katana', 'yari', 'zen', 'oshiire'];
        if (/老中/.test(n)) return ['toko', 'tana', 'tsukue'];
        if (/局|女中|長局/.test(n)) return ['oshiire', 'tansu'];
        if (/寝所/.test(n)) return ['byobu', 'tansu', 'katana'];
        if (/化粧/.test(n)) return ['tansu', 'byobu'];
        if (/宿直/.test(n)) return ['katana', 'oshiire'];
        if (/茶坊主|茶室/.test(n)) return ['mizuya', 'zen'];
        if (/囲炉裏/.test(n)) return ['zen', 'mizuya'];
        if (/破風/.test(n)) return ['nagamochi'];
        return ['oshiire', 'byobu']; };
      for (const r of MS.rooms) {
        if (/囲炉裏/.test(r.note)) { const [x, z] = center(r), y = r.y; M(x - 1.2, x + 1.2, y, y + .06, z - 1.2, z + 1.2, 'ydark'); M(x - 1, x + 1, y + .02, y + .07, z - 1, z + 1, 'yash'); M(x - .3, x + .3, y + .07, y + .3, z - .3, z + .3, 'yfire'); M(x - .03, x + .03, y + .3, r.y + r.h, z - .03, z + .03, 'ydark'); M(x - .35, x + .35, y + 1.1, y + 1.6, z - .35, z + .35, 'ymetal');
          info.lamps.push({ p: [x, y + .5, z], fire: true }); keep(r, { x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6 }); }
        for (const it of FURN(r)) place(r.id, it);
        if (r.t === 'target') { const [x, z] = IM.lordP ? [IM.lordP[0], IM.lordP[2]] : center(r); M(x - .9, x + .9, r.y, r.y + .08, z - .9, z + .9, 'ycloth'); }
      }
      // a few pairs of floor hatches (床下) between rooms of the same wing
      { const L = MS.rooms.filter(r => r.t === 'zashiki' || r.t === 'hall').sort(() => R() - .5); let a = null, n = 0;
        for (const r of L) { if (n >= 2) break; const h = yuka(r.id); if (!h || !h.k) continue; if (!a) { a = h; continue; } a.link = h; h.link = a; a = null; n++; } }
      // the seals (封じ札): in the crawl space, a hidden room and by the lord's seat
      const freeSpot = (r, m = 1.2) => { for (let t = 0; t < 30; t++) { const x = snapH(rrr(r.x0 + m, r.x1 - m)), z = snapH(rrr(r.z0 + m, r.z1 - m)), q = { x0: x - .9, x1: x + .9, z0: z - .9, z1: z + .9 };
        if (FK(r).keep.some(k => ri(k, q)) || FK(r).used.some(k => ri(k, q))) continue; FK(r).used.push(q); return [x, r.y, z]; } return null; };
      if (IM.kind === 'fuda') { const S = IM.seals, A = MS.attic || [];
        if (A.length) { const a = pick(A); S.push({ p: [snapH(rrr(a.x0 + 1.5, a.x1 - 1.5)), YC, snapH(rrr(a.z0 + 1.5, a.z1 - 1.5))], where: '天井裏' }); }
        const sec = MS.rooms.filter(r => r.t === 'secret').sort(() => R() - .5); for (const r of sec) { const p = freeSpot(r, .8); if (p) { S.push({ p, where: r.name }); break; } }
        if (MS.target) { const p = freeSpot(MS.target); if (p) S.push({ p, where: MS.target.name }); }
        while (S.length < 3) { const r = pick(MS.rooms.filter(r => r.t !== 'corr' && r.t !== 'stair')); const p = freeSpot(r); if (p) S.push({ p, where: r.name }); } }
    }
    function guardsMShiro() { for (const g of MZ.ms.guards) info.guards.push(Object.assign({}, g)); }
    const A1 = 10.5, B1 = 7.8, C1 = 9.8, D1 = 8.2, D2 = 14.8, E1 = 11.4;   // the house's roof heights
    let portals = [], scrollIn = null, keyIn = null, lordIn = null;
    if (MUGEN) planMugen();
    else if (MSH) planMShiro();
    else if (!SHIRO) {
      // 台所棟 (kitchen wing): the back door (勝手口) is here
      room('doma', '土間', 1, -60, -45, 0, 36, 0, A1, { fl: 'doma', ceil: 'roof', wall: 'doma', top: A1, ext: { n: 'win', w: 'win', s: 'win' } });
      room('ita', '板の間', 1, -45, -30, 15, 36, 1.2, 5.5, { fl: 'ita', ceil: 'beam', wall: 'ita', top: 7, ext: { s: 'win' } });
      room('jochu', '女中部屋', 1, -45, -30, 0, 15, 1.2, 5.5, { wall: 'plain', top: 7, ext: { n: 'win', e: 'win' } });
      room('zushi', '厨子二階', 2, -45, -30, 0, 36, 7, 2.5, { fl: 'ita', ceil: 'roof', wall: 'kura', top: A1, ext: { w: 'rail', n: 'wall', s: 'wall', e: 'wall' } });
      // 表 (the public front): guards' hall, the formal entrance, the envoys' room
      room('kroka', '表廊下', 1, -30, 6, 6, 10.5, 1.2, 5, { fl: 'ita', wall: 'roka', top: B1, ext: { n: 'win' } });
      room('toza', '遠侍', 1, -30, -9, 10.5, 36, 1.2, 6, { wall: 'tora', top: B1, ext: { s: 'win' } });
      room('shiki', '式台', 1, -9, 6, 24, 36, 1.2, 6, { fl: 'ita', wall: 'gold', top: B1, ext: { s: 'ooto' } });
      room('shisha', '使者の間', 1, -9, 6, 10.5, 24, 1.2, 6, { ceil: 'gou', wall: 'gold', top: B1 });
      // 大広間 (the great hall): three rooms in a row, the rank rising toward the 上段
      room('nk', '北の入側', 1, 6, 30, 6, 10.5, 1.2, 5, { fl: 'ita', wall: 'roka', top: C1, ext: { n: 'open' } });
      room('musha', '武者隠しの間', 1, 30, 45, 6, 10.5, 1.5, 4.2, { wall: 'dark', top: C1, ext: { n: 'wall' } });
      room('h3', '三の間', 1, 6, 18, 10.5, 27, 1.2, 6.5, { wall: 'fusuma', top: C1 });
      room('h2', '二の間', 1, 18, 30, 10.5, 27, 1.2, 7, { ceil: 'gou', wall: 'gold', top: C1 });
      room('h1', '一の間（上段）', 1, 30, 45, 10.5, 27, 1.5, 7.7, { ceil: 'oriage', wall: 'gold', top: C1 });
      room('iri1', '入側', 1, 6, 49.5, 27, 31.5, 1.2, 5, { wall: 'roka', top: 8 });
      room('iri2', '東の入側', 1, 45, 49.5, 6, 27, 1.2, 5, { wall: 'roka', top: 8, ext: { n: 'wall' } });
      room('en1', '縁側', 1, 6, 52.5, 31.5, 34.5, 1.2, 4.4, { fl: 'ita', ceil: 'none', wall: 'roka', top: 5.8, ext: { s: 'open', e: 'open' } });
      room('en2', '東の縁側', 1, 49.5, 52.5, 6, 31.5, 1.2, 4.4, { fl: 'ita', ceil: 'none', wall: 'roka', top: 5.8, ext: { e: 'open', n: 'open' } });
      room('wata', '渡り廊下', 1, 21, 25.5, -18, 6, 1.2, 4.2, { fl: 'ita', ceil: 'none', wall: 'roka', top: 5.4, ext: { e: 'rail', w: 'rail' } });
      // 奥御殿 (the private inner palace), two storeys and a tower
      room('oiri', '奥の入側', 1, -24, 30, -24, -18, 1.2, 5, { fl: 'ita', wall: 'roka', top: D1, ext: { s: 'open', w: 'win', e: 'win' } });
      room('butsu', '仏間', 1, -24, -6, -37.5, -24, 1.2, 6, { wall: 'plain', top: D1, ext: { w: 'win' } });
      room('shinjo', '寝所', 1, -6, 12, -37.5, -24, 1.2, 6, { ceil: 'gou', wall: 'fusuma', top: D1 });
      room('shoin', '書院', 1, 12, 30, -37.5, -24, 1.2, 6.5, { ceil: 'gou', wall: 'shoin', top: D1, ext: { e: 'win' } });
      room('kitakoro', '北廊下', 1, -24, 30, -43.5, -37.5, 1.2, 5.5, { fl: 'ita', wall: 'roka', top: D1, ext: { n: 'win', w: 'win' } });
      room('yag1', '櫓の納戸', 1, 30, 42, -43.5, -30, 1.2, 6, { fl: 'ita', ceil: 'beam', wall: 'kura', top: D1, ext: { n: 'win', e: 'win', s: 'win' } });
      room('kakushi', '隠し部屋', 2, -15, -6, -43.5, -18, 8.2, 5.5, { wall: 'secret', top: D2, ext: { n: 'wall', s: 'wall', w: 'wall' } });
      room('roka2', '二階の廊下', 2, -6, 30, -24, -18, 8.2, 5.5, { fl: 'ita', wall: 'roka', top: D2, ext: { s: 'rail' } });
      room('tsugi', '次の間', 2, -6, 12, -37.5, -24, 8.2, 5.5, { wall: 'fusuma', top: D2 });
      room('kami', '上の御座敷', 2, 12, 30, -37.5, -24, 8.2, 6, { ceil: 'oriage', wall: 'gold', top: D2, ext: { e: 'win' } });
      room('kita2', '二階の北廊下', 2, -6, 30, -43.5, -37.5, 8.2, 5.5, { fl: 'ita', wall: 'roka', top: D2, ext: { n: 'win' } });
      room('yag2', '櫓の二階', 2, 30, 42, -43.5, -30, 8.2, 5.9, { fl: 'ita', ceil: 'beam', wall: 'kura', top: 14.7, ext: { n: 'win', e: 'win', s: 'win' } });
      room('bourou', '望楼', 3, 30, 42, -43.5, -30, 14.7, 4.5, { fl: 'ita', ceil: 'roof', wall: 'roka', top: 19.2, ext: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' } });
      // 土蔵 (the storehouse), thick walls, with the 穴蔵 (pit cellar) used as a jail
      room('ana', '穴蔵（牢）', 0, -57, -39, -42, -24, -5, 4.2, { fl: 'stone', ceil: 'stone', wall: 'stone', thick: .9 });
      room('kura', '土蔵', 1, -57, -39, -42, -24, 1.2, 6, { fl: 'ita', ceil: 'beam', wall: 'kura', top: 7.8, thick: .9, ext: { n: 'wall', e: 'win', w: 'wall', s: 'wall' } });
      room('kura2', '蔵の二階', 2, -57, -39, -42, -24, 7.8, 3.6, { fl: 'ita', ceil: 'roof', wall: 'kura', top: E1, thick: .9, ext: { n: 'wall', s: 'win', e: 'wall', w: 'wall' } });
      const UG = ['iri1', 'iri2', 'en1', 'en2', 'wata', 'oiri', 'nk', 'roka2'];          // 鶯張り: these floors sing when you run
      for (const id of UG) { const r = RM[id]; info.uguisu.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }); }

      // ---- what joins the rooms (everything not listed is a wall)
      conn('doma', 'ita', 'agari'); conn('doma', 'jochu', { t: 'itado', u: 9 }); conn('ita', 'jochu', 'fusuma'); conn('ita', 'toza', { t: 'itado', u: 32 });
      conn('jochu', 'kroka', 'itado'); conn('toza', 'kroka', { t: 'fusuma', u: -24 }, { t: 'fusuma', u: -15 }); conn('toza', 'shiki', { t: 'fusuma', u: 30 });
      conn('shiki', 'shisha', { t: 'gold', w: 5 }); conn('shisha', 'kroka', 'fusuma'); conn('shisha', 'h3', { t: 'gold', w: 5 });
      conn('kroka', 'nk', 'open'); conn('shiki', 'iri1', 'open'); conn('h3', 'h2', 'ranma'); conn('h2', 'h1', 'ranma');
      conn('h3', 'iri1', 'shoji'); conn('h2', 'iri1', 'shoji'); conn('h1', 'iri1', 'shoji'); conn('h1', 'iri2', 'shoji');
      conn('h3', 'nk', 'fusuma'); conn('h2', 'nk', 'fusuma'); conn('h1', 'musha', 'chodai'); conn('nk', 'musha', 'donden');
      for (const [a, b] of [['iri1', 'iri2'], ['iri1', 'en1'], ['iri1', 'en2'], ['iri2', 'en2'], ['en1', 'en2'], ['nk', 'wata'], ['wata', 'oiri']]) conn(a, b, 'open');
      conn('oiri', 'butsu', 'fusuma'); conn('oiri', 'shinjo', 'shoji'); conn('oiri', 'shoin', 'shoji'); conn('butsu', 'shinjo', 'fusuma'); conn('shinjo', 'shoin', 'fusuma');
      conn('butsu', 'kitakoro', 'itado'); conn('shinjo', 'kitakoro', 'fusuma'); conn('kitakoro', 'yag1', 'itado');
      conn('tsugi', 'kami', { t: 'gold', w: 5 }); conn('tsugi', 'roka2', 'fusuma'); conn('kami', 'roka2', 'shoji'); conn('tsugi', 'kita2', 'fusuma'); conn('kita2', 'yag2', 'itado');
      conn('kakushi', 'tsugi', 'donden');
      // doors to the outside: [room, side, u, width, kind ('step' = 沓脱石 up to a raised floor, 'flat', 'none' = shut), look]
      portals = [['doma', 'n', -50, 3.6, 'flat', 'itado'], ['kura', 's', -50, 3, 'step', 'kannon'], ['doma', 's', -52, 3, 'none', 'katte'], ['shiki', 's', -1.5, 7, 'none', 'ooto'],
        ['nk', 'n', 12, 2, 'step'], ['en1', 's', 16, 2, 'step'], ['en1', 's', 40, 2, 'step'], ['en2', 'e', 18, 2, 'step'], ['oiri', 's', -14, 2, 'step'], ['oiri', 's', 0, 2, 'step']]
        .map(([r, side, u, w, k, look]) => ({ r: RM[r], side, u, w, k, look }));

      // ---- stairs: x,z = the middle of the lower edge of the first step, dir = the way up
      stair('ita', 'zushi', -32.4, 22, [0, 1], 3.4, 'hako');           // 箱階段: a staircase that is also a chest of drawers
      stair('ana', 'kura', -54.8, -39.5, [0, 1], 3.2, 'stone');
      stair('kura', 'kura2', -41.2, -39.5, [0, 1], 3.2);
      stair('kitakoro', 'kita2', -4, -41.7, [1, 0], 3.2);
      stair('oiri', 'roka2', 13, -19.8, [-1, 0], 3.2);
      stair('yag2', 'bourou', 33, -41.7, [1, 0], 3.2);

      // =========================================================== furnishing bookkeeping (what must stay clear)
      // where the objectives are this time (the 密書, the jail key, the man to strike)
      scrollIn = R() < .5 ? 'kura2' : 'kakushi'; keyIn = R() < .5 ? 'toza' : 'bourou'; lordIn = R() < .5 ? 'shoin' : 'kami';
      keep(RM.kakushi, { x0: -12.5, x1: -8.5, z0: -32, z1: -28 }); keep(RM.kura2, { x0: -50, x1: -46, z0: -40, z1: -37 }); keep(RM.toza, { x0: -29, x1: -26, z0: 32.5, z1: 36 }); keep(RM.bourou, { x0: 34.5, x1: 37.5, z0: -35.5, z1: -32.5 });
      keep(RM.kami, { x0: 14, x1: 28, z0: -36, z1: -29 }); keep(RM.shoin, { x0: 17, x1: 25, z0: -34, z1: -28 }); keep(RM.doma, { x0: -54.5, x1: -49.5, z0: 30, z1: 36 }); keep(RM.shiki, { x0: -6, x1: 3, z0: 25, z1: 27 });
      RM.shinjo.spot = [3, 1.2, -26.5]; RM.roka2.spot = [20, 8.2, -21]; RM.kitakoro.spot = [12, 1.2, -39]; RM.shiki.spot = [-1.5, 1.2, 26.5];
    } else planShiro();
    for (const s of stairs) { keep(RM[s.lo], grow(s.rect, .4)); keep(RM[s.lo], grow({ x0: s.foot[0], x1: s.foot[0], z0: s.foot[2], z1: s.foot[2] }, 1.2)); keep(RM[s.hi], grow(s.rect, .5)); keep(RM[s.hi], grow({ x0: s.top[0], x1: s.top[0], z0: s.top[2], z1: s.top[2] }, 1.2)); }

    // =========================================================== shared walls between rooms
    const edges = [];
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i], b = rooms[j]; if (a.lv !== b.lv || a.bare || b.bare) continue;
      let ax = null, pos, u0, u1;
      if (Math.abs(a.x1 - b.x0) < .01 || Math.abs(b.x1 - a.x0) < .01) { ax = 'x'; pos = Math.abs(a.x1 - b.x0) < .01 ? a.x1 : a.x0; u0 = Math.max(a.z0, b.z0); u1 = Math.min(a.z1, b.z1); }
      else if (Math.abs(a.z1 - b.z0) < .01 || Math.abs(b.z1 - a.z0) < .01) { ax = 'z'; pos = Math.abs(a.z1 - b.z0) < .01 ? a.z1 : a.z0; u0 = Math.max(a.x0, b.x0); u1 = Math.min(a.x1, b.x1); }
      if (!ax || u1 - u0 < .4) continue;
      edges.push({ a, b, ax, pos, u0, u1, ops: CN.get([a.id, b.id].sort().join('|')) || [] });
    }
    const hasAbove = r => rooms.some(q => q.lv === r.lv + 1 && ri(q, r));
    const sideOf = (r, ax, pos) => ax === 'x' ? (Math.abs(pos - r.x0) < .01 ? 'w' : 'e') : (Math.abs(pos - r.z0) < .01 ? 'n' : 's');
    const inward = (r, ax, pos) => ax === 'x' ? (Math.abs(pos - r.x0) < .01 ? 1 : -1) : (Math.abs(pos - r.z0) < .01 ? 1 : -1);
    const DW = { fusuma: 4, shoji: 4.5, itado: 3, gold: 5, chodai: 3.2, donden: 2.2 };
    const MAT = { fusuma: 'yfusuma', shoji: 'yshojiD', itado: 'yitado', gold: 'ygold', chodai: 'ychodai' };
    const wallBox = (ax, pos, a0, a1, y0, y1, m, th = WT, nc) => { if (a1 - a0 < .01 || y1 - y0 < .01) return; (nc ? M : B)(ax === 'x' ? pos - th / 2 : a0, ax === 'x' ? pos + th / 2 : a1, y0, y1, ax === 'x' ? a0 : pos - th / 2, ax === 'x' ? a1 : pos + th / 2, m); };
    // a thin plate on the face of a wall (sd = the side of the plane it faces into), u along the wall, v up
    const plate = (ax, pos, sd, off, u0, u1, v0, v1, m, d = .05) => { if (u1 - u0 < .01 || v1 - v0 < .01) return; const o = pos + sd * off, p0 = Math.min(o, o + sd * d), p1 = Math.max(o, o + sd * d); if (ax === 'x') M(p0, p1, v0, v1, u0, u1, m); else M(u0, u1, v0, v1, p0, p1, m); };
    const nage = r => r.y + Math.min(r.h - 1.2, 4.4) + .25;           // 長押 height (the rail that runs over the doors)
    const WALLM = { tora: ['ytora', 'yjuraku'], gold: ['ygold', 'ygoldc'], fusuma: ['yfusuma', 'yjuraku'], shoin: ['yfusuma3', 'yjuraku'], secret: ['yfusuma2', 'yfusuma2'], plain: ['yjuraku', 'yjuraku'], dark: ['ysoot', 'ysoot'] };
    // decorate the inside face of a wall piece, by the room's rank and use
    const face = (r, ax, pos, a0, a1, sd, v0, v1) => {
      if (a1 - a0 < .25) return;
      const th = (r.thick || WT) / 2 + .01, y = r.y, top = r.y + r.h, nh = nage(r), lo = Math.max(v0, y), hi = Math.min(v1, top);
      if (hi - lo < .2) return;
      const P = (u0, u1, p0, p1, m, d) => plate(ax, pos, sd, th, u0, u1, Math.max(p0, lo), Math.min(p1, hi), m, d);
      const posts = (step, m = 'ydark') => { for (let u = a0; u <= a1 + .01; u += step) { const c = Math.min(Math.max(u, a0 + .12), a1 - .12); P(c - .12, c + .12, y, top, m, .09); } };
      const W = WALLM[r.wall];
      if (W) {
        P(a0, a1, y, nh - .25, W[0]); P(a0, a1, nh - .25, nh, 'ydark', .11); P(a0, a1, nh, top, W[1]); P(a0, a1, top - .22, top, 'ydark', .08);
        if (r.wall !== 'plain' && r.wall !== 'dark') for (let u = a0 + 2.2; u < a1 - .6; u += 2.2) P(u - .035, u + .035, y + .02, nh - .25, 'ydark', .065);   // the fusuma frames
        P(a0, a1, y, y + .12, 'ydark', .07); posts(6);
      } else if (r.wall === 'roka') { P(a0, a1, y, y + 1, 'yfloor', .06); P(a0, a1, y + 1, top, 'yjuraku'); P(a0, a1, nh - .25, nh, 'ydark', .1); posts(6); }
      else if (r.wall === 'ita' || r.wall === 'doma') { const k = r.wall === 'doma' ? 1.6 : 1.4; P(a0, a1, y, y + k, 'yfloor', .06); P(a0, a1, y + k, top, 'ysoot'); P(a0, a1, y + k, y + k + .12, 'ydark', .09); posts(3); }
      else if (r.wall === 'kura') { P(a0, a1, y, top, 'yfloor', .04); posts(3); P(a0, a1, y + 2.4, y + 2.55, 'ydark', .08); }
      else if (r.wall === 'stone') P(a0, a1, y, y + .4, 'ydark', .05);
    };
    // the outside face: dark boards low, white plaster above, posts and beams showing (真壁), 海鼠壁 on the storehouse
    const extFace = (r, ax, pos, a0, a1, sd, ybot, top) => {
      if (a1 - a0 < .25 || r.lv === 0) return;
      const th = (r.thick || WT) / 2 + .01, P = (u0, u1, p0, p1, m, d) => plate(ax, pos, sd, th, u0, u1, p0, p1, m, d);
      if (r.thick) { if (r.lv === 1) P(a0, a1, ybot, Math.min(top, ybot + 2.6), 'ynamako', .06); else P(a0, a1, top - 1.5, top - 1.2, 'ydark', .12); return; }
      if (r.lv === 1) P(a0, a1, ybot, r.y + 1.1, 'ywoodO', .06); else P(a0, a1, ybot, ybot + .5, 'ywoodO', .07);
      for (let u = a0; u <= a1 + .01; u += 6) { const c = Math.min(Math.max(u, a0 + .14), a1 - .14); P(c - .14, c + .14, ybot, top, 'ydark', .1); }
      if (r.ceil !== 'roof' && top - (r.y + r.h) > .5) P(a0, a1, r.y + r.h, r.y + r.h + .3, 'ydark', .1);
    };
    // shoji windows every 6m: pale from inside (moonlight), warm from outside (lamplight), with a lattice outside
    const windows = (r, ax, pos, a0, a1, sd, holes) => {
      if (r.lv === 0) return;
      const th = (r.thick || WT) / 2, small = !!r.thick, wy0 = r.y + (small ? 3.4 : r.fl === 'doma' ? 2.4 : 1.5), wy1 = wy0 + (small ? 1 : 1.8), ww = small ? 1.4 : 2.6;
      if (wy1 > r.y + r.h - .4) return;
      for (let c = a0 + 3; c < a1 - 1.6; c += 6) {
        if (holes.some(h => c + ww / 2 + .3 > h[0] && c - ww / 2 - .3 < h[1])) continue;
        plate(ax, pos, sd, th + .015, c - ww / 2, c + ww / 2, wy0, wy1, 'yshoji', .03); plate(ax, pos, -sd, th + .015, c - ww / 2, c + ww / 2, wy0, wy1, 'ywinO', .03);
        for (let q = -2; q <= 2; q++) plate(ax, pos, -sd, th + .04, c + q * ww / 4.4 - .04, c + q * ww / 4.4 + .04, wy0, wy1, 'ydark', .07);
        plate(ax, pos, sd, th + .04, c - ww / 2 - .06, c + ww / 2 + .06, wy0 - .08, wy0, 'ydark', .06); plate(ax, pos, sd, th + .04, c - .03, c + .03, wy0, wy1, 'ydark', .05);
      }
    };
    const postsDone = new Set();
    const post = (x, z, y0, y1, s = .36, m = 'ydark') => { const k = x.toFixed(1) + ',' + z.toFixed(1) + ',' + y0.toFixed(1); if (postsDone.has(k)) return; postsDone.add(k); B(x - s / 2, x + s / 2, y0, y1, z - s / 2, z + s / 2, m); };
    const ptOn = (ax, pos, u) => ax === 'x' ? [pos, u] : [u, pos];
    const dhOf = (a, b) => { const base = Math.max(a.y, b.y); return Math.max(2.6, Math.min(Math.min(a.y + a.h, b.y + b.h) - base - 1, 4.4)); };
    const ftype = r => r.wall === 'secret' ? 'secret' : WALLM[r.wall] && r.wall !== 'dark' ? 'wa' : 'roka';
    const links = [];                                               // the walking graph (built from the doors)

    for (const e of edges) {
      const { a, b, ax, pos } = e, y0 = Math.min(a.y, b.y), y1 = a.ceil === 'roof' && hasAbove(b) ? b.y + b.h + .3 : b.ceil === 'roof' && hasAbove(a) ? a.y + a.h + .3 : Math.max(a.y + a.h, b.y + b.h) + .3, base = Math.max(a.y, b.y), dh = dhOf(a, b);
      const sA = inward(a, ax, pos), sB = inward(b, ax, pos), sideA = sideOf(a, ax, pos), sideB = sideOf(b, ax, pos);
      const holes = [];                                              // [u0, u1, type, opening top]
      for (const o of e.ops) {
        if ((o.t === 'open' && !o.w) || o.t === 'ranma' || o.t === 'agari') { holes.push([e.u0 + .2, e.u1 - .2, o.t, o.t === 'agari' ? Math.min(a.y + a.h, b.y + b.h) : o.t === 'ranma' ? base + dh + .4 : Math.min(a.y + a.h, b.y + b.h)]); continue; }
        const w = Math.min(o.w || DW[o.t], e.u1 - e.u0 - 1), u = o.u != null ? o.u : (e.u0 + e.u1) / 2;
        holes.push([u - w / 2, u + w / 2, o.t, base + (o.t === 'donden' ? 3.2 : dh), o]);
      }
      holes.sort((p, q) => p[0] - q[0]);
      const m = a.lv === 0 ? 'ystone' : a.thick ? 'yplaster' : 'yjuraku';
      let u = e.u0;
      const solid = (p0, p1, v0, v1) => { wallBox(ax, pos, p0, p1, v0, v1, m); face(a, ax, pos, p0, p1, sA, v0, v1); face(b, ax, pos, p0, p1, sB, v0, v1); };
      for (const h of holes) { solid(u, h[0], y0, y1); u = h[1]; }
      solid(u, e.u1, y0, y1);
      for (const [h0, h1, t, ht, o5] of holes) {
        const mid = (h0 + h1) / 2, w = h1 - h0;
        for (const r of [a, b]) keep(r, sideRect(r, sideOf(r, ax, pos), h0 - .6, h1 + .6, t === 'open' || t === 'ranma' || t === 'agari' ? 1.6 : 2.4));
        if (base - y0 > .05) wallBox(ax, pos, h0, h1, y0, base, t === 'agari' ? 'ydark' : m);          // the sill (or the 上がり框)
        wallBox(ax, pos, h0, h1, ht, y1, m); face(a, ax, pos, h0, h1, sA, ht, y1); face(b, ax, pos, h0, h1, sB, ht, y1);
        const [px, pz] = ptOn(ax, pos, mid);
        if (t === 'donden') {
          const n = ax === 'x' ? [1, 0] : [0, 1], ya = a.y, yb = b.y;        // one point on each side, 1.6m from the wall
          const pa = [px + n[0] * 1.6 * sA, ya, pz + n[1] * 1.6 * sA], pb = [px + n[0] * 1.6 * sB, yb, pz + n[1] * 1.6 * sB];
          info.dons.push({ p: [px, Math.min(ya, yb), pz], ax, w, h: 3.2, f: floorOf(base), a: pa, b: pb, tA: ftype(a), tB: ftype(b), short: a.id !== 'kakushi' && b.id !== 'kakushi', ra: a.id, rb: b.id, one: o5 && o5.one ? (o5.one === a.id ? 'a' : 'b') : null });
          continue;
        }
        // frame posts and lintel (鴨居); a carved transom (欄間) over doors between grand rooms
        const fr = t === 'open' || t === 'agari' ? .2 : .14;
        for (const s2 of [-1, 1]) post(...ptOn(ax, pos, s2 < 0 ? h0 - fr : h1 + fr), y0, ht, fr * 2);
        wallBox(ax, pos, h0 - .2, h1 + .2, ht - .02, ht + .26, 'ydark', WT + .14, true);
        const grand = WALLM[a.wall] && WALLM[b.wall];
        if ((t === 'ranma' || grand) && y1 - ht > 1.6 && t !== 'agari') wallBox(ax, pos, h0 + .1, h1 - .1, ht + .45, Math.min(y1 - .4, ht + 1.5), 'ylattice', .12, true);
        if (t === 'ranma' || t === 'open' || t === 'agari') {               // wide openings keep posts every few metres (the agari gets the big 大黒柱)
          const nb = Math.max(1, Math.round(w / (t === 'ranma' ? 99 : 6))), st = w / nb;
          for (let k = 1; k < nb; k++) post(...ptOn(ax, pos, h0 + k * st), y0, ht, t === 'agari' && k === Math.floor(nb / 2) ? .9 : .36);
          if (t === 'agari') { const lowR = a.y < b.y ? a : b, sd = lowR === a ? sA : sB, o0 = pos + sd * WT / 2, o1 = pos + sd * (WT / 2 + .9); if (ax === 'x') B(Math.min(o0, o1), Math.max(o0, o1), lowR.y, lowR.y + .6, h0, h1, 'yfloor'); else B(h0, h1, lowR.y, lowR.y + .6, Math.min(o0, o1), Math.max(o0, o1), 'yfloor'); }   // the 踏み台 along the 上がり框
          links.push({ t: 'door', a: a.id, b: b.id, p: [px, base, pz], ax, w: w - .6 });
          continue;
        }
        // a sill step when the floors differ a lot (土間 → 女中部屋)
        if (Math.abs(a.y - b.y) > .8) { const lowR = a.y < b.y ? a : b, sd = lowR === a ? sA : sB, o0 = pos + sd * (WT / 2), o1 = pos + sd * (WT / 2 + .9); if (ax === 'x') B(Math.min(o0, o1), Math.max(o0, o1), lowR.y, lowR.y + (base - lowR.y) / 2, h0, h1, 'ystone'); else B(h0, h1, lowR.y, lowR.y + (base - lowR.y) / 2, Math.min(o0, o1), Math.max(o0, o1), 'ystone'); }
        info.fusuma.push({ p: [px, base, pz], ax, w, h: ht - base, f: floorOf(base), m: MAT[t], lord: t === 'gold' || t === 'chodai', lock: !!(o5 && o5.lock) });
        if (t === 'chodai') { for (const s2 of [-1, 1]) { const [qx, qz] = ptOn(ax, pos, s2 < 0 ? h0 - .25 : h1 + .25); M(qx - .22, qx + .22, base, ht + .3, qz - .22, qz + .22, 'ylacqr'); } const [qx, qz] = ptOn(ax, pos, mid); if (ax === 'x') M(qx - .25, qx + .25, ht, ht + .35, qz - w / 2 - .3, qz + w / 2 + .3, 'ylacqr'); else M(qx - w / 2 - .3, qx + w / 2 + .3, ht, ht + .35, qz - .25, qz + .25, 'ylacqr'); for (let k = -1; k <= 1; k += 2) { const [tx, tz] = ptOn(ax, pos, mid + k * w * .32); M(tx - .07, tx + .07, ht - 1.2, ht, tz - .07, tz + .07, 'ycloth'); } }
        links.push({ t: 'door', a: a.id, b: b.id, p: [px, base, pz], ax, w });
      }
    }

    // =========================================================== outer walls of every room
    const sides = r => [['n', 'z', r.z0, r.x0, r.x1], ['s', 'z', r.z1, r.x0, r.x1], ['w', 'x', r.x0, r.z0, r.z1], ['e', 'x', r.x1, r.z0, r.z1]];
    const railRun = (ax, pos, a0, a1, y, sd) => {
      const o = pos + sd * .12;
      if (ax === 'x') { B(o - .1, o + .1, y, y + 1.05, a0, a1, 'ylacq'); M(o - .14, o + .14, y + .95, y + 1.12, a0, a1, 'ylacqr'); } else { B(a0, a1, y, y + 1.05, o - .1, o + .1, 'ylacq'); M(a0, a1, y + .95, y + 1.12, o - .14, o + .14, 'ylacqr'); }
      for (let u = a0; u <= a1 + .01; u += 1.5) { const [x, z] = ptOn(ax, o, Math.min(u, a1 - .1)); M(x - .1, x + .1, y, y + 1.2, z - .1, z + .1, 'ydark'); }
    };
    for (const r of rooms) {
      if (r.bare) continue;
      const ybot = r.lv === 1 ? 0 : r.lv === 0 ? r.y - .5 : r.y - .3, top = r.top != null ? r.top : r.y + r.h + .3;
      for (const [side, ax, pos, s0, s1] of sides(r)) {
        let segs = [[s0, s1]];
        for (const e of edges) if ((e.a === r || e.b === r) && e.ax === ax && Math.abs(e.pos - pos) < .01) segs = segs.flatMap(([p, q]) => { const o = []; if (e.u0 > p) o.push([p, Math.min(q, e.u0)]); if (e.u1 < q) o.push([Math.max(p, e.u1), q]); return o.filter(([p2, q2]) => q2 - p2 > .05); });
        const type = r.ext[side] || 'win', sd = inward(r, ax, pos), th = r.thick || WT;
        for (const [a0, a1] of segs) {
          const ps = portals.filter(p => p.r === r && p.side === side && p.u > a0 && p.u < a1);
          if (type === 'open' || type === 'rail') {
            keep(r, sideRect(r, side, a0, a1, 1.4));
            const nb = Math.max(1, Math.round((a1 - a0) / 6)), st = (a1 - a0) / nb, ptop = r.ceil === 'roof' || r.ceil === 'none' ? top : r.y + r.h;
            const gp = (r.gaps && r.gaps[side]) || [];
            for (let k = 0; k <= nb; k++) { const uu = a0 + k * st; if (!gp.some(g => uu > g[0] - .2 && uu < g[1] + .2)) post(...ptOn(ax, pos, uu), ybot, ptop, .32); }
            for (const g of gp) for (const uu of g) if (uu > a0 + .3 && uu < a1 - .3) post(...ptOn(ax, pos, uu), ybot, r.y + 1.2, .26);
            if (r.ceil !== 'roof' && r.ceil !== 'none') { wallBox(ax, pos, a0, a1, r.y + r.h, top, r.lv === 0 ? 'ystone' : 'yplasterO', th); M(...(ax === 'x' ? [pos - .25, pos + .25, r.y + r.h - .3, r.y + r.h, a0, a1] : [a0, a1, r.y + r.h - .3, r.y + r.h, pos - .25, pos + .25]), 'ydark'); }
            else if (r.ceil === 'none') { if (ax === 'x') M(pos - .2, pos + .2, top - .35, top, a0, a1, 'ydark'); else M(a0, a1, top - .35, top, pos - .2, pos + .2, 'ydark'); }
            if (type === 'rail') { let rs = [[a0, a1]]; for (const g of gp) rs = rs.flatMap(([p, q]) => { const o = []; if (g[0] > p) o.push([p, Math.min(q, g[0])]); if (g[1] < q) o.push([Math.max(p, g[1]), q]); return o.filter(([p2, q2]) => q2 - p2 > .1); }); for (const [p, q] of rs) railRun(ax, pos, p, q, r.y, sd); }
            if (r.lv === 1 && r.y > .5) { plate(ax, pos, -sd, -.02, a0, a1, 0, r.y, 'yunder', .02); }
            continue;
          }
          // a solid wall with windows; doors to the outside cut into it
          const cuts = ps.map(p => [p.u - p.w / 2, p.u + p.w / 2, p]).sort((p, q) => p[0] - q[0]);
          let u = a0;
          const piece = (p0, p1, v0, v1) => { wallBox(ax, pos, p0, p1, v0, v1, r.lv === 0 ? 'ystone' : 'yplasterO', th); face(r, ax, pos, p0, p1, sd, v0, v1); extFace(r, ax, pos, p0, p1, -sd, v0, v1); };
          for (const c of cuts) { piece(u, c[0], ybot, top); u = c[1]; }
          piece(u, a1, ybot, top);
          windows(r, ax, pos, a0, a1, sd, cuts.map(c => [c[0], c[1]]));
          for (const [c0, c1, p] of cuts) {
            const dh = Math.min(r.h - 1, p.look === 'ooto' ? 4.6 : 4), ht = r.y + dh;
            piece(c0, c1, ht, top); if (r.y - ybot > .05) wallBox(ax, pos, c0, c1, ybot, r.y, 'ydark', th);
            for (const s2 of [-1, 1]) post(...ptOn(ax, pos, s2 < 0 ? c0 - .15 : c1 + .15), ybot, ht + .2, .34);
            wallBox(ax, pos, c0 - .3, c1 + .3, ht, ht + .3, 'ydark', th + .16, true);
            const mid = (c0 + c1) / 2, w = c1 - c0, out = pos - sd * (th / 2 + .02), inn = pos + sd * (th / 2 + .02);
            if (p.k === 'none') {                                      // shut: the main gate doors / the back door (the way out)
              keep(r, sideRect(r, side, c0 - .5, c1 + .5, 3));
              wallBox(ax, pos, c0, c1, r.y, ht, p.look === 'katte' ? 'yitado' : 'yitado', th * .6);
              if (p.look === 'katte') { plate(ax, pos, sd, th / 2 + .01, mid - .1, mid + .1, r.y + .05, ht - .1, 'yexit', .03); plate(ax, pos, sd, th / 2 + .01, c0, c1, r.y + .05, r.y + .15, 'yexit', .02); }
              else for (let k = 1; k < 4; k++) plate(ax, pos, sd, th * .3 + .01, c0 + k * w / 4 - .05, c0 + k * w / 4 + .05, r.y, ht, 'ydark', .06);
              continue;
            }
            keep(r, sideRect(r, side, c0 - .5, c1 + .5, 2.4));
            if (p.look === 'kannon') {                                 // 観音開き: the two thick storehouse doors stand open outside
              for (const s2 of [-1, 1]) { const uu = s2 < 0 ? c0 : c1, [x0, z0] = ptOn(ax, pos - sd * (th / 2), uu), [x1, z1] = ptOn(ax, pos - sd * (th / 2 + w / 2), uu + s2 * .45); B(Math.min(x0, x1), Math.max(x0, x1), r.y, ht, Math.min(z0, z1), Math.max(z0, z1), 'yplasterO'); }
            } else if (p.look === 'itado') { if (ax === 'x') M(inn - .06, inn + .06, r.y, ht, c1 - .1, c1 + w * .5, 'yitado'); else M(c1 - .1, c1 + w * .5, r.y, ht, inn - .06, inn + .06, 'yitado'); }
            void out;
            // 沓脱石 (a flat stepping stone) below a raised floor
            const o0 = pos - sd * (th / 2 + .02), o1 = pos - sd * (th / 2 + 1.3);
            if (p.k === 'step') { const hh = r.y > 1 ? r.y / 2 : .6; if (ax === 'x') B(Math.min(o0, o1), Math.max(o0, o1), 0, hh, mid - 1, mid + 1, 'yrock'); else B(mid - 1, mid + 1, 0, hh, Math.min(o0, o1), Math.max(o0, o1), 'yrock'); }
          }
        }
        // stepping stones for the open sides
        for (const p of portals) if (p.r === r && p.side === side && (type === 'open' || type === 'rail') && p.k === 'step') {
          const o0 = pos - sd * .05, o1 = pos - sd * 1.35, hh = r.y / 2; if (ax === 'x') B(Math.min(o0, o1), Math.max(o0, o1), 0, hh, p.u - 1, p.u + 1, 'yrock'); else B(p.u - 1, p.u + 1, 0, hh, Math.min(o0, o1), Math.max(o0, o1), 'yrock');
        }
      }
      // corner posts
      if (r.ceil !== 'stone') for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) post(x, z, ybot, top, r.thick ? .2 : .38);
    }

    // =========================================================== floors and ceilings
    const holeUp = id => stairs.filter(s => s.hi === id).map(s => grow(s.rect, .05)), holeDn = id => stairs.filter(s => s.lo === id).map(s => grow(s.rect, .05));
    const FLM = { tatami: 'ytatami', ita: 'yfloor', doma: 'ydoma', stone: 'ystone' };
    for (const r of rooms) {
      const below = rooms.find(q => q.lv === r.lv - 1 && ri(q, r)), bot = r.lv === 0 ? r.y - .6 : r.lv === 1 ? (below ? below.y + below.h + .3 : 0) : r.y - .3, th = (r.thick || WT) / 2;
      if (!r.bare) for (const q of subAll(r, holeUp(r.id))) {
        if (r.y > .05 || r.lv !== 1) B(q.x0, q.x1, bot, r.y, q.z0, q.z1, 'ydark');
        const e = r.fl === 'tatami' ? .25 : 0;
        M(Math.max(q.x0, r.x0 + th + e), Math.min(q.x1, r.x1 - th - e), r.y, r.y + .02, Math.max(q.z0, r.z0 + th + e), Math.min(q.z1, r.z1 - th - e), FLM[r.fl]);
        if (e) M(Math.max(q.x0, r.x0 + th), Math.min(q.x1, r.x1 - th), r.y, r.y + .015, Math.max(q.z0, r.z0 + th), Math.min(q.z1, r.z1 - th), 'yfloor');
      }
      // rails around stair holes on the upper floor
      for (const s of stairs.filter(s => s.hi === r.id)) {
        const q = s.rect, y = r.y, up = s.dir;
        const runs = [];
        if (up[0]) { runs.push(['z', q.z0, q.x0, q.x1, -1], ['z', q.z1, q.x0, q.x1, 1]); runs.push(['x', up[0] > 0 ? q.x0 : q.x1, q.z0, q.z1, up[0] > 0 ? -1 : 1]); }
        else { runs.push(['x', q.x0, q.z0, q.z1, -1], ['x', q.x1, q.z0, q.z1, 1]); runs.push(['z', up[1] > 0 ? q.z0 : q.z1, q.x0, q.x1, up[1] > 0 ? -1 : 1]); }
        for (const [ax, pos, a0, a1, sd] of runs) { const wallNear = ax === 'x' ? Math.min(Math.abs(pos - r.x0), Math.abs(pos - r.x1)) < .6 : Math.min(Math.abs(pos - r.z0), Math.abs(pos - r.z1)) < .6; if (!wallNear) railRun(ax, pos, a0, a1, y, -sd); }
      }
      const top = r.y + r.h, pieces = subAll(r, holeDn(r.id));
      if (r.bare || r.ceil === 'roof' || r.ceil === 'none') continue;
      for (const q of pieces) B(q.x0, q.x1, top, top + .3, q.z0, q.z1, r.ceil === 'stone' ? 'ystone' : r.ceil === 'oriage' ? 'ydark' : 'yceil');
      const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
      const rib = (q, m, step, dep, both) => {
        for (let k = (alongX ? q.x0 : q.z0) + step; k < (alongX ? q.x1 : q.z1) - .3; k += step) { if (alongX) M(k - .07, k + .07, top - dep, top, q.z0, q.z1, m); else M(q.x0, q.x1, top - dep, top, k - .07, k + .07, m); }
        if (both) for (let k = (alongX ? q.z0 : q.x0) + step; k < (alongX ? q.z1 : q.x1) - .3; k += step) { if (alongX) M(q.x0, q.x1, top - dep, top, k - .07, k + .07, m); else M(k - .07, k + .07, top - dep, top, q.z0, q.z1, m); }
      };
      for (const q of pieces) {
        if (r.ceil === 'sao') rib(q, 'ydark', 1.5, .1);
        else if (r.ceil === 'gou') { M(q.x0, q.x1, top - .02, top, q.z0, q.z1, 'yceilg'); rib(q, 'ydark', 2.2, .22, true); }
        else if (r.ceil === 'beam') rib(q, 'ydark', 3, .5);
      }
      if (r.ceil === 'oriage') {                                        // 折上格天井: a coved border, gold coffers raised in the middle
        const b = 1.6, x0 = r.x0 + th, x1 = r.x1 - th, z0 = r.z0 + th, z1 = r.z1 - th;
        for (const q of [[x0, x1, z0, z0 + b], [x0, x1, z1 - b, z1], [x0, x0 + b, z0 + b, z1 - b], [x1 - b, x1, z0 + b, z1 - b]]) M(q[0], q[1], top - .7, top - .55, q[2], q[3], 'ylacq');
        M(x0 + b, x1 - b, top - .02, top, z0 + b, z1 - b, 'ygoldc'); const iq = { x0: x0 + b, x1: x1 - b, z0: z0 + b, z1: z1 - b }; rib(iq, 'ylacq', 2, .2, true);
        for (const q of [[x0 + b - .1, x0 + b + .1, z0 + b, z1 - b], [x1 - b - .1, x1 - b + .1, z0 + b, z1 - b]]) M(q[0], q[1], top - .55, top, q[2], q[3], 'ylacq');
        for (const q of [[x0 + b, x1 - b, z0 + b - .1, z0 + b + .1], [x0 + b, x1 - b, z1 - b - .1, z1 - b + .1]]) M(q[0], q[1], top - .55, top, q[2], q[3], 'ylacq');
      }
    }

    // =========================================================== stairs
    for (const s of stairs) {
      const a = RM[s.lo], hw = s.w / 2;
      for (let k = 0; k < s.n; k++) {
        const u0 = k * .5, u1 = u0 + .5 + (k === s.n - 1 ? .01 : 0), yt = a.y + (k + 1) * s.rise / s.n;
        const [p0x, p0z] = [s.x + s.dir[0] * u0, s.z + s.dir[1] * u0], [p1x, p1z] = [s.x + s.dir[0] * u1, s.z + s.dir[1] * u1];
        const x0 = s.dir[0] ? Math.min(p0x, p1x) : s.x - hw, x1 = s.dir[0] ? Math.max(p0x, p1x) : s.x + hw, z0 = s.dir[1] ? Math.min(p0z, p1z) : s.z - hw, z1 = s.dir[1] ? Math.max(p0z, p1z) : s.z + hw;
        const yb = yt - .5 > a.y + .1 ? yt - .5 : a.y;              // no sliver under the first step (it stops the step-up)
        if (yb > a.y) M(x0, x1, a.y, yb, z0, z1, s.look === 'hako' ? 'ylacq' : s.look === 'stone' ? 'ystone' : 'ydark');   // the closed side (drawers on the 箱階段)
        M(x0, x1, yb, yt, z0, z1, s.look === 'stone' ? 'ystone' : 'yfloor'); NB(x0, x1, a.y, yt, z0, z1);   // one solid block per step to stand on (two would stop the step-up)
        if (s.look === 'hako' && k % 2 === 1 && yt > a.y + 1) { const o = s.dir[0] ? [ (x0 + x1) / 2, s.z - hw - .03] : [s.x - hw - .03, (z0 + z1) / 2]; M(o[0] - .2, o[0] + .2, yt - .9, yt - .75, o[1] - .2, o[1] + .2, 'ymetal'); }
      }
      // handrail on the open side (away from the wall)
      const rm = RM[s.lo], side = s.dir[0] ? (Math.abs(s.z - hw - rm.z0) < .8 ? 1 : -1) : (Math.abs(s.x - hw - rm.x0) < .8 ? 1 : -1);
      for (let k = 1; k < s.n; k += 3) {
        const yt = a.y + (k + 1) * s.rise / s.n, u = k * .5 + .25, px = s.x + s.dir[0] * u + (s.dir[0] ? 0 : side * (hw - .08)), pz = s.z + s.dir[1] * u + (s.dir[1] ? 0 : side * (hw - .08));
        M(px - .06, px + .06, yt, yt + 1, pz - .06, pz + .06, 'ydark');
      }
    }

    // =========================================================== roofs (tiles above, rafters below, collision as thin steps)
    const ROOFM = 'yroof';
    const plane = (k, P, downDir, cosA) => {                       // P: 4 corners [x,y,z]; uv along the slope and across it
      const across = [downDir[1], -downDir[0]], uv = P.map(p => [(p[0] * across[0] + p[2] * across[1]) / 2.4, (p[0] * downDir[0] + p[2] * downDir[1]) / cosA / 2.4]);
      tri(k, [P[0], P[1], P[2], P[0], P[2], P[3]], [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]]);
      const D = P.map(p => [p[0], p[1] - .3, p[2]]); tri('yrafter', [D[0], D[2], D[1], D[0], D[3], D[2]], [uv[0], uv[2], uv[1], uv[0], uv[3], uv[2]]);
    };
    const tri3 = (k, a, b, c, downDir, cosA) => {
      const across = [downDir[1], -downDir[0]], f = p => [(p[0] * across[0] + p[2] * across[1]) / 2.4, (p[0] * downDir[0] + p[2] * downDir[1]) / cosA / 2.4];
      tri(k, [a, b, c], [f(a), f(b), f(c)]); tri('yrafter', [[a[0], a[1] - .3, a[2]], [c[0], c[1] - .3, c[2]], [b[0], b[1] - .3, b[2]]], [f(a), f(c), f(b)]);
    };
    const slab = (x0, x1, y, z0, z1) => NB(x0, x1, y - .4, y, z0, z1);
    // a hipped roof (寄棟) over x0..x1 × z0..z1 with eaves at ye and the ridge rise higher; ov = overhang per side [n,s,w,e]
    const hip = (x0, x1, z0, z1, ye, rise, ov, k = ROOFM) => {
      const o = Array.isArray(ov) ? ov : [ov, ov, ov, ov], hz0 = Math.min(x1 - x0, z1 - z0) / 2, slope = rise / hz0;
      const X0 = x0 - o[2], X1 = x1 + o[3], Z0 = z0 - o[0], Z1 = z1 + o[1], yE = ye - Math.max(...o) * slope * .5, along = x1 - x0 >= z1 - z0;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, yr = ye + rise, hl = along ? (x1 - x0) / 2 - hz0 : (z1 - z0) / 2 - hz0;
      const cosA = Math.cos(Math.atan(slope)), r0 = along ? [cx - hl, yr, cz] : [cx, yr, cz - hl], r1 = along ? [cx + hl, yr, cz] : [cx, yr, cz + hl];
      const c00 = [X0, yE, Z0], c10 = [X1, yE, Z0], c01 = [X0, yE, Z1], c11 = [X1, yE, Z1];
      if (along) { plane(k, [c01, c11, r1, r0], [0, 1], cosA); plane(k, [c10, c00, r0, r1], [0, -1], cosA); tri3(k, c00, c01, r0, [-1, 0], cosA); tri3(k, c11, c10, r1, [1, 0], cosA); }
      else { plane(k, [c11, c10, r0, r1], [1, 0], cosA); plane(k, [c00, c01, r1, r0], [-1, 0], cosA); tri3(k, c10, c00, r0, [0, -1], cosA); tri3(k, c01, c11, r1, [0, 1], cosA); }
      if (along) M(r0[0] - .3, r1[0] + .3, yr - .1, yr + .45, cz - .32, cz + .32, 'yroofD'); else M(cx - .32, cx + .32, yr - .1, yr + .45, r0[2] - .3, r1[2] + .3, 'yroofD');
      // walkable: rings of thin slabs climbing to the ridge
      const HZ = Math.min(X1 - X0, Z1 - Z0) / 2, RS = yr - yE, n = Math.max(2, Math.ceil(RS / .5));
      for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = (i + 1) / n, y = yE + RS * (i + .6) / n, d0 = HZ * f0, d1 = HZ * f1;
        slab(X0 + d0, X1 - d0, y, Z0 + d0, Z0 + d1); slab(X0 + d0, X1 - d0, y, Z1 - d1, Z1 - d0);
        slab(X0 + d0, X0 + d1, y, Z0 + d1, Z1 - d1); slab(X1 - d1, X1 - d0, y, Z0 + d1, Z1 - d1);
      }
      return yr;
    };
    // a gabled roof (切妻); ax = the ridge direction; the gable ends are plastered triangles
    const gable = (x0, x1, z0, z1, ye, rise, ax, ov, k = ROOFM, endM = 'yplasterO') => {
      const ovs = ov * .9, X0 = x0 - (ax === 'x' ? ovs : ov), X1 = x1 + (ax === 'x' ? ovs : ov), Z0 = z0 - (ax === 'z' ? ovs : ov), Z1 = z1 + (ax === 'z' ? ovs : ov);
      const hz = ax === 'x' ? (z1 - z0) / 2 : (x1 - x0) / 2, slope = rise / hz, yE = ye - ov * slope, yr = ye + rise, cosA = Math.cos(Math.atan(slope)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (ax === 'x') { plane(k, [[X0, yE, Z1], [X1, yE, Z1], [X1, yr, cz], [X0, yr, cz]], [0, 1], cosA); plane(k, [[X1, yE, Z0], [X0, yE, Z0], [X0, yr, cz], [X1, yr, cz]], [0, -1], cosA);
        for (const x of [x0, x1]) tri(endM, [[x, ye, z0], [x, ye, z1], [x, yr - .2, cz]], [[z0 / 4, ye / 4], [z1 / 4, ye / 4], [cz / 4, yr / 4]]);
        M(X0 - .2, X1 + .2, yr - .1, yr + .45, cz - .32, cz + .32, 'yroofD'); }
      else { plane(k, [[X1, yE, Z0], [X1, yE, Z1], [cx, yr, Z1], [cx, yr, Z0]], [1, 0], cosA); plane(k, [[X0, yE, Z1], [X0, yE, Z0], [cx, yr, Z0], [cx, yr, Z1]], [-1, 0], cosA);
        for (const z of [z0, z1]) tri(endM, [[x0, ye, z], [x1, ye, z], [cx, yr - .2, z]], [[x0 / 4, ye / 4], [x1 / 4, ye / 4], [cx / 4, yr / 4]]);
        M(cx - .32, cx + .32, yr - .1, yr + .45, Z0 - .2, Z1 + .2, 'yroofD'); }
      const HZ = hz + ov, RS = yr - yE, n = Math.max(2, Math.ceil(RS / .5));
      for (let i = 0; i < n; i++) { const d0 = HZ * i / n, d1 = HZ * (i + 1) / n, y = yE + RS * (i + .6) / n;
        if (ax === 'x') { slab(X0, X1, y, Z0 + d0, Z0 + d1); slab(X0, X1, y, Z1 - d1, Z1 - d0); } else { slab(X0 + d0, X0 + d1, y, Z0, Z1); slab(X1 - d1, X1 - d0, y, Z0, Z1); } }
      return yr;
    };
    // a lean-to roof (庇): high along one edge of the rect, low toward `low` ('n','s','w','e')
    const pent = (x0, x1, z0, z1, low, yh, yl, ov, k = ROOFM) => {
      const run = low === 'n' || low === 's' ? z1 - z0 : x1 - x0, slope = (yh - yl) / run, yo = yl - ov * slope, cosA = Math.cos(Math.atan(slope));
      let P, dd;
      if (low === 's') { P = [[x0, yh, z0], [x1, yh, z0], [x1, yo, z1 + ov], [x0, yo, z1 + ov]]; dd = [0, 1]; }
      else if (low === 'n') { P = [[x1, yh, z1], [x0, yh, z1], [x0, yo, z0 - ov], [x1, yo, z0 - ov]]; dd = [0, -1]; }
      else if (low === 'e') { P = [[x0, yh, z1], [x0, yh, z0], [x1 + ov, yo, z0], [x1 + ov, yo, z1]]; dd = [1, 0]; }
      else { P = [[x1, yh, z0], [x1, yh, z1], [x0 - ov, yo, z1], [x0 - ov, yo, z0]]; dd = [-1, 0]; }
      plane(k, [P[3], P[2], P[1], P[0]], dd, cosA);
      const L = run + ov, n = Math.max(2, Math.ceil((yh - yo) / .5));
      for (let i = 0; i < n; i++) { const d0 = L * i / n, d1 = L * (i + 1) / n, y = yh - (yh - yo) * (i + .4) / n;
        if (low === 's') slab(x0, x1, y, z0 + d0, z0 + d1); else if (low === 'n') slab(x0, x1, y, z1 - d1, z1 - d0); else if (low === 'e') slab(x0 + d0, x0 + d1, y, z0, z1); else slab(x1 - d1, x1 - d0, y, z0, z1); }
    };
    let kitRidge = 0, omoRidge = 0, hallRidge = 0, okuRidge = 0, towerRidge = 0, kuraRidge = 0;
    if (!SHIRO && !MUGEN && !MSH) {
      kitRidge = gable(-60, -30, 0, 36, A1, 6, 'z', 1.6);
      { const y = kitRidge; B(-47, -43, y, y + 1.6, 12, 22, 'ydark'); gable(-47.5, -42.5, 11.5, 22.5, y + 1.6, 1.2, 'z', .5); }        // 煙出し (the smoke vent on the ridge)
      omoRidge = hip(-30, 6, 6, 36, B1, 5.5, [1.8, 1.8, 0, 0]);
      gable(-7.5, 4.5, 36, 40.5, 6.4, 2.2, 'z', .9); for (const x of [-7, 4]) post(x, 40, 0, 6.4, .45);   // the porch over the formal entrance
      hallRidge = hip(6, 45, 6, 27, C1, 7, [2, 0, 1.2, 0]);
      pent(6, 52.5, 27, 34.5, 's', 8.0, 5.8, 1.6); pent(45, 52.5, 6, 27, 'e', 8.0, 5.8, 1.6); pent(6, 45, 4, 6, 'n', 8.2, 7.6, .8);
      gable(21, 25.5, -18, 6, 5.4, 1.6, 'z', .8);
      okuRidge = hip(-15, 30, -43.5, -18, D2, 5, [1.8, 1.8, 1.8, 0]);
      pent(-24, -15, -43.5, -18, 'w', 9.4, 8.2, 1.6);
      pent(-15, 30, -18, -16.2, 's', 8.1, 7.4, .2); pent(-15, 42, -45.3, -43.5, 'n', 8.1, 7.4, .2);
      for (const yb of [8.1, 14.6]) { pent(42, 43.8, -43.5, -30, 'e', yb, yb - .7, .2); pent(30, 43.8, -30, -28.2, 's', yb, yb - .7, .2); }
      pent(30, 42, -45.3, -43.5, 'n', 14.6, 13.9, .2);
      towerRidge = hip(30, 42, -43.5, -30, 19.2, 3.5, 1.8);
      kuraRidge = gable(-57, -39, -42, -24, E1, 4.5, 'x', 1.4);
      gable(-52.5, -47.5, -24, 0, 4.0, 1.5, 'z', .6); for (let z = -22; z <= -1; z += 7) for (const x of [-52.2, -47.8]) post(x, z, 0, 4.0, .3);   // the covered passage to the storehouse
      for (let z = -16; z < 6; z += 6) for (const x of [21.2, 25.3]) post(x, z, 0, 1.2, .3);
    }

    // =========================================================== grounds: the walls around, gardens, the gate, the pond
    if (SHIRO) { B(SBOUND.x0, SBOUND.x1, -2, 0, SBOUND.z0, SBOUND.z1, 'ystone'); info.zones.push({ name: '本丸', x0: SBOUND.x0, x1: SBOUND.x1, z0: SBOUND.z0, z1: SBOUND.z1 }); }
    else if (!MUGEN && !MSH) {
      const pond = { x0: 22, x1: 46, z0: 39, z1: 49 };
      for (const q of subAll(BOUND, [pond, RM.kura])) B(q.x0, q.x1, -2, 0, q.z0, q.z1, 'ydirt');
      // a real pond: the water lies 1m below the garden (y −1, the game's water level) and is about 2.6m deep (swim, dive, breathe through a bamboo tube)
      B(pond.x0 - .5, pond.x1 + .5, -5, -3.6, pond.z0 - .5, pond.z1 + .5, 'ymud');
      B(pond.x0 - .5, pond.x0, -3.6, -2, pond.z0, pond.z1, 'ystone'); B(pond.x1, pond.x1 + .5, -3.6, -2, pond.z0, pond.z1, 'ystone');
      B(pond.x0 - .5, pond.x1 + .5, -3.6, -2, pond.z0 - .5, pond.z0, 'ystone'); B(pond.x0 - .5, pond.x1 + .5, -3.6, -2, pond.z1, pond.z1 + .5, 'ystone');
      for (const [x, z] of [[pond.x0 + 3, pond.z0 + 4], [pond.x1 - 4, pond.z1 - 3], [pond.x0 + 9, pond.z1 - 2.5], [pond.x1 - 9, pond.z0 + 2.5]]) B(x - .8, x + .8, -3.6, -2.6 + R() * .6, z - .7, z + .7, 'yrock');   // rocks on the bottom
      obst.push(pond); info.pond = Object.assign({}, pond);
      for (let t = 0; t < 26; t++) { const s = R() * 4, side = t % 4, w = 1 + R() * 1.4, h = .3 + R() * .7; const x = side < 2 ? pond.x0 + 1 + R() * (pond.x1 - pond.x0 - 2) : side === 2 ? pond.x0 : pond.x1, z = side >= 2 ? pond.z0 + 1 + R() * (pond.z1 - pond.z0 - 2) : side === 0 ? pond.z0 : pond.z1; void s; B(x - w / 2, x + w / 2, -.8, h, z - w * .4, z + w * .4, 'yrock'); }
      B(33.5, 36.5, -.2, .3, pond.z0 - .5, pond.z1 + .5, 'ystone');                                    // a stone bridge
      // ground cover: white sand in the inner court, moss in the gardens, gravel in front
      M(-30, 21, 0, .02, -18, 6, 'ysand'); M(25.5, 66, 0, .02, -18, 6, 'ymoss'); for (const q of subAll({ x0: 6, x1: 66, z0: 34.5, z1: 54 }, [pond])) M(q.x0, q.x1, 0, .02, q.z0, q.z1, 'ymoss'); M(52.5, 66, 0, .02, -54, 34.5, 'ymoss'); M(-24, 52.5, 0, .02, -54, -43.5, 'ymoss'); M(-30, 6, 0, .02, 36, 48, 'ygravel');
      for (const z of [-15, -12, -9, -6, -3, 0, 3]) M(-30, 21, .02, .03, z - .06, z + .06, 'ysandL');                        // raked lines
      info.zones.push({ name: '中庭', x0: -30, x1: 21, z0: -18, z1: 6 }, { name: '庭園', x0: 6, x1: 66, z0: 34.5, z1: 54 }, { name: '東の庭', x0: 25.5, x1: 66, z0: -54, z1: 34.5 }, { name: '奥庭', x0: -24, x1: 25.5, z0: -54, z1: -43.5 },
        { name: '蔵の前', x0: -66, x1: -24, z0: -54, z1: 0 }, { name: '前庭', x0: -30, x1: 6, z0: 36, z1: 54 }, { name: '勝手口の外', x0: -66, x1: -30, z0: 36, z1: 54 }, { name: '台所の脇', x0: -66, x1: -60, z0: 0, z1: 36 });
      // the outer wall (塀) with a tiled cap; invisible above so the house stays the stage
      for (const [x0, x1, z0, z1] of [[-66, 66, -54, -53], [-66, 66, 53, 54], [-66, -65, -54, 54], [65, 66, -54, 54]]) { B(x0, x1, 0, 4.4, z0, z1, 'yplasterO'); M(x0 - .5, x1 + .5, 4.4, 4.9, z0 - .5, z1 + .5, 'yroofD'); M(x0 - .02, x1 + .02, 0, 1.2, z0 - .02, z1 + .02, 'ywoodO'); NB(x0, x1, 4.4, 70, z0, z1); }
      // 長屋門 (the gatehouse) in the south wall: a long building with the gate in the middle (barred at night)
      B(-27, 3, 0, 5.6, 48.5, 54, 'yplasterO'); M(-27.02, 3.02, 0, 2.2, 48.48, 54.02, 'ynamako'); hip(-27, 3, 48.5, 54, 5.6, 2.6, 1.2); obst.push({ x0: -27, x1: 3, z0: 48.5, z1: 54 });
      M(-15, -9, 0, 4.6, 48.4, 48.5, 'yitado'); M(-15.4, -8.6, 4.6, 5.0, 48.3, 48.5, 'ydark'); for (let k = 0; k < 6; k++) M(-14.8 + k, -14.7 + k, 0, 4.6, 48.35, 48.42, 'ydark');
      for (let x = -24; x < 1; x += 6) { if (x > -17 && x < -7) continue; M(x - .9, x + .9, 2.6, 3.6, 48.42, 48.48, 'ywinO'); for (let q = -2; q <= 2; q++) M(x + q * .4 - .04, x + q * .4 + .04, 2.6, 3.6, 48.36, 48.42, 'ydark'); }
      // bamboo fences (竹垣) between the front court, the service yard and the garden, each with a small gap
      const fence = (x, z0, z1, gap) => { for (const [a, b] of [[z0, gap - 1.9], [gap + 1.9, z1]]) { B(x - .12, x + .12, 0, 2.3, a, b, 'ybamboo'); for (const yy of [.6, 1.5, 2.2]) M(x - .18, x + .18, yy, yy + .1, a, b, 'ydark'); obst.push({ x0: x - .2, x1: x + .2, z0: a, z1: b }); } };
      fence(6, 34.5, 53, 44); fence(-30, 36, 53, 44);
      // the tea house in the inner court: a thatched hut; you can squeeze in through the tiny 躙口
      { const x0 = -28.5, x1 = -21.5, z0 = -16, z1 = -9; B(x0, x1, 0, 3.6, z0, z1, 'yjuraku'); M(x0 - .02, x1 + .02, 0, .7, z0 - .02, z1 + .02, 'ywoodO'); hip(x0, x1, z0, z1, 3.6, 2.8, 1.1, 'ythatch'); obst.push({ x0, x1, z0, z1 });
        for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) M(x - .15, x + .15, 0, 3.6, z - .15, z + .15, 'ybark');
        M(-25.6, -24.6, .45, 1.4, z1, z1 + .04, 'ydark'); M(-23.6, -22.4, 1.6, 2.6, z1, z1 + .04, 'ywinO'); for (const k of [0, 1, 2]) M(-23.5 + k * .45, -23.45 + k * .45, 1.6, 2.6, z1 + .04, z1 + .08, 'ybamboo');
        B(-25.7, -24.5, 0, .3, z1, z1 + 1, 'yrock');
        info.hides.push({ k: 'tansu', name: '茶室（躙口から）', p: [-25.1, 0, z1 - 1.2], eye: [-23, 1.6, z1 - .1], yaw: 0, out: [-25.1, 0, z1 + 1.8], f: 1 }); }
      // trees, lanterns, a 手水鉢, the well
      const pine = (x, z, s = 1) => { B(x - .35 * s, x + .35 * s, 0, 5 * s, z - .35 * s, z + .35 * s, 'ybark'); obst.push({ x0: x - .5, x1: x + .5, z0: z - .5, z1: z + .5 });
        for (const [ox, oy, oz, r] of [[0, 5.2, 0, 2.6], [1.8, 4.0, .9, 1.8], [-1.6, 4.4, -.7, 1.7], [.5, 6.4, .3, 1.5], [-.8, 3.3, 1.2, 1.3]]) M(x + (ox - r) * s, x + (ox + r) * s, (oy - .5) * s, (oy + .5) * s, z + (oz - r * .8) * s, z + (oz + r * .8) * s, 'ypine'); };
      const maple = (x, z, s = 1) => { B(x - .25 * s, x + .25 * s, 0, 3.6 * s, z - .25 * s, z + .25 * s, 'ybark'); obst.push({ x0: x - .4, x1: x + .4, z0: z - .4, z1: z + .4 }); for (const [ox, oy, oz, r] of [[0, 4.2, 0, 2.2], [1.2, 3.4, .6, 1.4], [-1.1, 3.6, -.5, 1.3]]) M(x + (ox - r) * s, x + (ox + r) * s, (oy - .7) * s, (oy + .7) * s, z + (oz - r) * s, z + (oz + r) * s, 'ymaple'); };
      const toro = (x, z) => { B(x - .4, x + .4, 0, 1.4, z - .4, z + .4, 'yrock'); M(x - .55, x + .55, 1.4, 2.2, z - .55, z + .55, 'yrock'); M(x - .34, x + .34, 1.6, 2.05, z - .34, z + .34, 'ypaperL'); M(x - .85, x + .85, 2.2, 2.5, z - .85, z + .85, 'yrock'); M(x - .3, x + .3, 2.5, 2.8, z - .3, z + .3, 'yrock'); obst.push({ x0: x - .6, x1: x + .6, z0: z - .6, z1: z + .6 }); info.lamps.push({ p: [x, 1.85, z], andon: true, toro: true }); };
      pine(-4, -8, 1.1); pine(13, -3, .9); maple(-12, 1); toro(-17, 3); toro(16, -14); B(-1.2, 1.2, 0, .9, -15.2, -13.8, 'yrock'); M(-.7, .7, .85, .92, -14.9, -14.1, 'ywater');
      pine(14, 41, 1.2); pine(58, 46, 1.1); pine(56, 37); maple(28, 52); maple(52, 50, .9); maple(60, 24); pine(60, -4, 1.2); pine(58, -28); maple(48, -48); toro(20, 37); toro(47, 51); toro(57, 14); toro(56, -36); toro(-36, -48); toro(-14, 42);
      for (let x = -20; x < 62; x += 1.6 + R() * 1.4) { const z = -52 + R() * 3, h = 7 + R() * 4; B(x - .14, x + .14, 0, h, z - .14, z + .14, 'ybamboo'); M(x - .7, x + .7, h - 1.6, h, z - .7, z + .7, 'ypine'); }   // bamboo along the back wall
      obst.push({ x0: -20, x1: 62, z0: -53, z1: -48.5 });
      { const x = -62, z = -8; B(x - 1, x + 1, 0, 1, z - 1, z + 1, 'ystone'); M(x - .8, x + .8, .9, 1.0, z - .8, z + .8, 'ywater'); for (const s2 of [-1, 1]) M(x + s2 * 1.1 - .1, x + s2 * 1.1 + .1, 0, 3.4, z - .1, z + .1, 'ydark'); M(x - 1.4, x + 1.4, 3.3, 3.5, z - .2, z + .2, 'ydark'); M(x - .25, x + .25, 2.6, 3.1, z - .25, z + .25, 'ydark'); obst.push({ x0: x - 1.3, x1: x + 1.3, z0: z - 1.3, z1: z + 1.3 }); }
      for (let k = 0; k < 4; k++) B(-63.5, -60.5, 0, .9, 40 + k * 1.1, 40.9 + k * 1.1, 'ystraw');                   // firewood by the back door
      obst.push({ x0: -63.6, x1: -60.4, z0: 39.9, z1: 44.5 });
    }

    // =========================================================== furniture, hiding places, lamps
    const rot = (s, u, v) => { const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); return [s.x + fx * v + fz * u, s.z + fz * v - fx * u]; };
    const bx = (s, u, v, y0, y1, w, d, m, col) => { const [px, pz] = rot(s, u, v), hw = s.ax === 'x' ? d / 2 : w / 2, hd = s.ax === 'x' ? w / 2 : d / 2; (col ? B : M)(px - hw, px + hw, y0, y1, pz - hd, pz + hd, m); };
    const hide = h => { info.hides.push(h); return h; };
    const H = (s, k, name, pv, ev, ey, ov, o = {}) => { const [px, pz] = rot(s, 0, pv), [ex, ez] = rot(s, o.eu || 0, ev), [ox, oz] = rot(s, 0, ov); return hide(Object.assign({ k, name, p: [px, s.y + (o.py || 0), pz], eye: [ex, s.y + ey, ez], yaw: s.yaw, out: [ox, s.y, oz], f: floorOf(s.y) }, o.x || {})); };
    const lampAt = (x, y, z, big) => { M(x - .28, x + .28, y, y + .14, z - .28, z + .28, 'ydark'); M(x - .25, x + .25, y + .14, y + 1.05, z - .25, z + .25, 'ypaperL'); for (const u of [-.27, .27]) M(x + u - .03, x + u + .03, y, y + 1.1, z - .27, z + .27, 'ydark'); info.lamps.push({ p: [x, y + .7, z], andon: true, big: !!big }); };
    const candle = (x, y, z) => { M(x - .3, x + .3, y, y + .1, z - .3, z + .3, 'ylacq'); M(x - .05, x + .05, y + .1, y + 1.9, z - .05, z + .05, 'ylacq'); M(x - .2, x + .2, y + 1.9, y + 1.96, z - .2, z + .2, 'ylacq'); M(x - .05, x + .05, y + 1.96, y + 2.2, z - .05, z + .05, 'yfire'); info.lamps.push({ p: [x, y + 2.1, z], andon: true, big: true }); };
    const hang = (x, y, z) => { M(x - .02, x + .02, y + .9, y + 2.6, z - .02, z + .02, 'ydark'); M(x - .4, x + .4, y - .2, y + .9, z - .4, z + .4, 'ypaperL'); M(x - .3, x + .3, y - .3, y - .2, z - .3, z + .3, 'ydark'); info.lamps.push({ p: [x, y + .3, z], hang: true }); };
    const ITEMS = {
      tansu: [1.9, 1, (r, s) => { const y = s.y; bx(s, 0, .5, y, y + 2.5, 1.9, 1, 'ylacq', 1); for (let k = 0; k < 4; k++) bx(s, 0, 1.01, y + .35 + k * .55, y + .39 + k * .55, 1.7, .02, 'ydark'); for (let k = 0; k < 4; k++) for (const u of [-.45, .45]) bx(s, u, 1.03, y + .5 + k * .55, y + .56 + k * .55, .16, .04, 'ymetal');
        H(s, 'tansu', '箪笥', .5, 1.12, 1.55, 1.7); }],
      oshiire: [3.4, 1.1, (r, s) => { const y = s.y; bx(s, 0, .55, y, y + 2.8, 3.4, 1.1, 'yjuraku', 1); bx(s, 0, 1.11, y + .05, y + 2.65, 3.3, .02, 'yfusuma'); bx(s, 0, 1.13, y + 1.3, y + 1.37, 3.3, .03, 'ydark'); bx(s, -.1, 1.14, y + .8, y + 1.7, .06, .03, 'ydark');
        H(s, 'oshiire', '押入れ', .55, 1.22, 1.4, 1.8, { eu: -.05 }); }],
      toko: [3.6, 1.2, (r, s) => { const y = s.y, t = Math.min(r.h - .6, 4.6); bx(s, 0, .6, y, y + .24, 3.6, 1.2, 'ylacq', 1); bx(s, 1.85, .6, y, y + t, .26, .26, 'ybark', 1); bx(s, 0, .6, y + t - .3, y + t, 3.8, 1.2, 'ydark');
        bx(s, 0, .04, y + 1.0, y + 3.6, 1.2, .04, 'yscroll'); bx(s, 0, .07, y + 3.55, y + 3.65, 1.35, .06, 'ydark'); bx(s, 0, .07, y + .95, y + 1.05, 1.3, .06, 'ydark'); bx(s, 0, .06, y + 1.5, y + 3, .7, .02, 'yink'); bx(s, 1.1, .6, y + .24, y + .8, .32, .32, 'yvase');
        H(s, 'jiku', '掛け軸の裏', .25, .14, 1.6, 1.9, { eu: .74, py: .24 }); }],
      tana: [3.6, 1, (r, s) => { const y = s.y; bx(s, 0, .5, y, y + .8, 3.6, 1, 'ylacq', 1); bx(s, -.8, .5, y + 1.9, y + 1.98, 1.9, .9, 'ylacq'); bx(s, .8, .5, y + 2.3, y + 2.38, 1.9, .9, 'ylacq'); bx(s, 0, .5, y + 2.1, y + 2.16, .1, .9, 'ylacq'); bx(s, 0, .5, y + 3.4, y + 4, 3.6, 1, 'ylacq');
        bx(s, 0, 1.01, y + .1, y + .7, 3.4, .02, 'ygold'); bx(s, 0, 1.01, y + 3.45, y + 3.95, 3.4, .02, 'ygold'); bx(s, -1, .5, y + 1.98, y + 2.3, .4, .4, 'yvase'); }],
      shoin: [3.6, .8, (r, s) => { const y = s.y; bx(s, 0, .4, y, y + 1, 3.6, .8, 'ylacq', 1); bx(s, 0, .03, y + 1.2, y + 3.1, 3.3, .04, 'yshoji'); for (let k = -2; k <= 2; k++) bx(s, k * .8, .06, y + 1.2, y + 3.1, .05, .04, 'ydark'); bx(s, 0, .06, y + 2.1, y + 2.16, 3.3, .04, 'ydark'); bx(s, -.9, .5, y + 1, y + 1.06, .6, .4, 'ypaper'); bx(s, .6, .5, y + 1, y + 1.3, .12, .12, 'ydark'); }],
      tsukue: [2.8, 2.4, (r, s) => { const y = s.y; bx(s, 0, 1.6, y + .95, y + 1.07, 2.6, 1.4, 'ylacq', 1); bx(s, 0, 2.31, y + .72, y + 1, 2.6, .03, 'ycloth'); bx(s, -1.31, 1.6, y + .3, y + 1, .03, 1.4, 'ycloth'); bx(s, 1.31, 1.6, y + .3, y + 1, .03, 1.4, 'ycloth');
        for (const u of [-1.2, 1.2]) for (const v of [1, 2.2]) bx(s, u, v, y, y + .95, .1, .1, 'ydark'); bx(s, -.6, 1.6, y + 1.07, y + 1.13, .5, .35, 'ypaper'); bx(s, .7, 1.7, y + 1.07, y + 1.32, .08, .08, 'ydark');
        H(s, 'tsukue', '机の下', 1.6, 2.2, .45, 3.4, { x: { exp: 3.2 } }); }],
      byobu: [5.6, 1.8, (r, s) => { const y = s.y; for (let k = 0; k < 6; k++) { const u = -1.5 + k * .6, v = 1.3 + (k % 2 ? .12 : -.12); bx(s, u, v, y, y + 1.9, .6, .06, 'ygold'); bx(s, u - .3, v, y, y + 1.92, .04, .08, 'ydark'); } bx(s, 0, 1.3, y + 1.88, y + 1.95, 3.6, .12, 'ydark'); B(...(() => { const [px, pz] = rot(s, 0, 1.3), hw = s.ax === 'x' ? .1 : 1.8, hd = s.ax === 'x' ? 1.8 : .1; return [px - hw, px + hw, y, y + 1.9, pz - hd, pz + hd]; })(), 'none');
        H(s, 'byobu', '屏風の陰', .55, .7, .9, 2.4, { eu: 1.9, x: { exp: 2.6 }, }); const h = info.hides[info.hides.length - 1]; const [ox, oz] = rot(s, 2.5, 1.5); h.out = [ox, y, oz]; }],
      yuka: [1.6, 2.8, (r, s) => { const y = s.y, [hx, hz] = rot(s, 0, 1.3), hw = s.ax === 'x' ? .95 : .55, hd = s.ax === 'x' ? .55 : .95; M(hx - hw, hx + hw, y + .02, y + .045, hz - hd, hz + hd, 'yhatch');
        return H(s, 'yuka', '床下', 1.3, 1.3, .12, 2.7, { py: -.2 }); }],
      armor: [1.4, 1, (r, s) => { const y = s.y; bx(s, 0, .5, y, y + .5, 1.4, 1, 'ylacq', 1); bx(s, 0, .5, y + .5, y + 1.6, .9, .6, 'yarmor'); bx(s, 0, .5, y + 1.6, y + 2.05, .55, .5, 'yarmor'); bx(s, 0, .6, y + 2.0, y + 2.12, .9, .2, 'ygoldt'); bx(s, 0, .5, y + .9, y + 1.4, 1.4, .3, 'yarmor'); }],
      katana: [1.6, .6, (r, s) => { const y = s.y; bx(s, 0, .3, y, y + .9, 1.6, .6, 'ylacq', 1); for (let k = 0; k < 3; k++) bx(s, 0, .35, y + 1 + k * .25, y + 1.06 + k * .25, 1.5, .06, k ? 'ydark' : 'ylacqr'); }],
      yari: [4.2, .4, (r, s) => { const y = s.y; for (const u of [-1.6, 1.6]) bx(s, u, .1, y + 2.2, y + 3.4, .12, .2, 'ydark'); for (let k = 0; k < 3; k++) { bx(s, 0, .22, y + 2.5 + k * .3, y + 2.56 + k * .3, 4.4, .06, 'ylacq'); bx(s, 2.35, .22, y + 2.49 + k * .3, y + 2.57 + k * .3, .5, .07, 'ymetal'); } }],
      nagamochi: [2.6, 1.2, (r, s) => { const y = s.y; bx(s, 0, .6, y, y + 1.1, 2.6, 1.2, 'ylacq', 1); bx(s, 0, .6, y + 1.1, y + 1.18, 2.7, 1.3, 'ydark'); for (const u of [-1, 1]) bx(s, u, 1.21, y + .3, y + .9, .25, .02, 'ymetal'); bx(s, 0, 1.22, y + .75, y + .95, .3, .03, 'ygoldt');
        H(s, 'tansu', '長持の中', .6, 1.3, 1.0, 1.9); }],
      shelf: [2.6, .8, (r, s) => { const y = s.y; bx(s, 0, .4, y, y + 2.6, 2.6, .8, 'yfloor', 1); for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) bx(s, -.85 + k * .85, .45, y + .3 + q * .85, y + .75 + q * .85, .6, .5, R() < .5 ? 'ypaper' : 'yvase'); }],
      tawara: [3.4, 2.9, (r, s) => { const y = s.y; for (let k = 0; k < 3; k++) { const [px, pz] = rot(s, -1.1 + k * 1.1, 1.4); B(px - .5, px + .5, y, y + .9, pz - .45, pz + .45, 'ystraw'); } for (let k = 0; k < 2; k++) { const [px, pz] = rot(s, -.55 + k * 1.1, 1.4); B(px - .5, px + .5, y + .9, y + 1.8, pz - .45, pz + .45, 'ystraw'); }
        H(s, 'byobu', '米俵の陰', .45, .75, 1.0, 2.6, { eu: 1.4, x: { exp: 2.2 } }); }],
      barrel: [2.6, 1.1, (r, s) => { const y = s.y; for (let k = 0; k < 2; k++) { const [px, pz] = rot(s, -.7 + k * 1.4, .55); B(px - .55, px + .55, y, y + 1.3, pz - .55, pz + .55, 'yfloor'); M(px - .58, px + .58, y + .25, y + .33, pz - .58, pz + .58, 'ydark'); M(px - .58, px + .58, y + .95, y + 1.03, pz - .58, pz + .58, 'ydark'); } }],
      kamado: [5, 1.5, (r, s) => { const y = s.y; bx(s, 0, .75, y, y + 1.1, 5, 1.5, 'ydirtw', 1); for (const u of [-1.5, 0, 1.5]) { bx(s, u, .75, y + 1.1, y + 1.45, .9, .9, 'ymetal'); bx(s, u, 1.51, y + .15, y + .65, .55, .02, 'yfire'); } bx(s, 0, .75, y + 1.45, y + 1.6, 1, 1, 'yfloor');
        const [lx, lz] = rot(s, 0, 1.9); info.lamps.push({ p: [lx, y + .6, lz], fire: true }); }],
      kame: [1.8, 1.8, (r, s) => { const y = s.y, [px, pz] = rot(s, 0, .9); B(px - .75, px + .75, y, y + 1.4, pz - .75, pz + .75, 'ykame'); M(px - .85, px + .85, y + 1.3, y + 1.45, pz - .85, pz + .85, 'ykame'); M(px - .6, px + .6, y + 1.45, y + 1.5, pz - .6, pz + .6, 'yfloor');
        H(s, 'tansu', '大甕の中', .9, 1.0, 1.62, 2.3); }],
      nagashi: [3.2, 1, (r, s) => { const y = s.y; bx(s, 0, .5, y, y + .9, 3.2, 1, 'ystone', 1); bx(s, 0, .5, y + .9, y + .92, 2.8, .7, 'ywater'); bx(s, 1.1, .6, y + .9, y + 1.3, .5, .5, 'yfloor'); }],
      mizuya: [2.4, .9, (r, s) => { const y = s.y; bx(s, 0, .45, y, y + 2.3, 2.4, .9, 'ylacq', 1); bx(s, 0, .91, y + 1.2, y + 2.1, 2.2, .02, 'ylattice'); bx(s, 0, .91, y + .1, y + 1.1, 2.2, .02, 'yitado'); }],
      butsudan: [2.6, 1.2, (r, s) => { const y = s.y; bx(s, 0, .6, y, y + 2.9, 2.6, 1.2, 'ylacq', 1); bx(s, 0, 1.21, y + .7, y + 2.6, 2.1, .02, 'ygoldt'); for (const u of [-1.25, 1.25]) bx(s, u * 1.05, 1.5, y + .7, y + 2.6, .05, .6, 'ygold');
        bx(s, 0, 1.3, y + 1.2, y + 1.6, .5, .3, 'ygoldt'); const [lx, lz] = rot(s, .6, 1.4); M(lx - .04, lx + .04, y + .9, y + 1.15, lz - .04, lz + .04, 'yfire'); info.lamps.push({ p: [lx, y + 1.1, lz], andon: true }); }],
      hibachi: [1, 1, (r, s) => { const y = s.y; bx(s, 0, .5, y, y + .55, .9, .9, 'ylacq', 1); bx(s, 0, .5, y + .5, y + .58, .7, .7, 'yash'); bx(s, 0, .5, y + .58, y + .64, .3, .3, 'yfire'); }],
      zen: [3.6, .8, (r, s) => { const y = s.y; for (let k = 0; k < 4; k++) bx(s, -1.35 + k * .9, .4, y, y + .4, .7, .7, 'ylacqr'); }],
      chest: [2.2, 1.1, (r, s) => { const y = s.y; bx(s, 0, .55, y, y + 1.1, 2.2, 1.1, 'ylacq', 1); bx(s, 0, 1.11, y + .75, y + .95, .3, .02, 'ymetal'); }],
      andon: [.8, .8, (r, s) => { const [x, z] = rot(s, 0, .5); lampAt(x, s.y, z, false); }],
      candle: [.8, .8, (r, s) => { const [x, z] = rot(s, 0, .5); candle(x, s.y, z); }],
    };
    // put an item against a wall of the room: a random free spot (or the given side / position)
    const place = (id, it, o = {}) => {
      const r = RM[id], [w, d, fn] = ITEMS[it], inset = (r.thick || WT) / 2 + .03;
      for (let t = 0; t < 40; t++) {
        const side = o.side || pick(['n', 's', 'e', 'w']), ns = side === 'n' || side === 's', len = ns ? r.x1 - r.x0 : r.z1 - r.z0;
        if (len < w + 1.2) continue;
        const lo = (ns ? r.x0 : r.z0) + w / 2 + .6, hi = (ns ? r.x1 : r.z1) - w / 2 - .6, u = o.u != null ? o.u : lo + R() * (hi - lo);
        const q = sideRect(r, side, u - w / 2, u + w / 2, inset + d), qq = grow(q, .25), fr = sideRect(r, side, u - .7, u + .7, inset + d + 1.1);   // fr: room to step out in front
        if (FK(r).keep.some(k => ri(k, qq) || ri(k, fr)) || FK(r).used.some(k => ri(k, qq) || ri(k, fr))) { if (o.u != null && t > 0) return null; continue; }
        FK(r).used.push(q);
        const s = side === 'n' ? { x: u, z: r.z0 + inset, yaw: 0, ax: 'z' } : side === 's' ? { x: u, z: r.z1 - inset, yaw: Math.PI, ax: 'z' } : side === 'w' ? { x: r.x0 + inset, z: u, yaw: Math.PI / 2, ax: 'x' } : { x: r.x1 - inset, z: u, yaw: -Math.PI / 2, ax: 'x' };
        s.y = r.y; return fn(r, s) || true;
      }
      return null;
    };
    const center = r => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
    const lampIn = (id, n = 1, kind = 'andon') => { for (let k = 0; k < n; k++) place(id, kind); };
    const yukas = {};
    const yuka = (id, name) => { const h = place(id, 'yuka'); if (h && h.k) { if (name) h.name = name; (yukas[id] = h); } return h; };

    // ---- 天守の中の調度（Ver 0.58）: stores below, halls in the middle, the lord's gold rooms on top
    function furnishShiro() {
      for (const id of ['an', 'as', 'aw', 'ae', 'bn', 'bs', 'bw', 'be', 'cn', 'cs', 'cw', 'ce', 'dn', 'ds', 'dw', 'de']) lampIn(id);
      place('aw', 'yari', { side: 'w' }); place('ae', 'yari', { side: 'e' }); place('an', 'katana'); place('ae', 'barrel'); place('aw', 'tawara');
      place('bugu', 'armor', { side: 'n' }); place('bugu', 'armor', { side: 'n' }); place('bugu', 'armor'); place('bugu', 'yari'); place('bugu', 'katana'); place('bugu', 'nagamochi'); lampIn('bugu');
      place('shosho', 'barrel'); place('shosho', 'barrel'); place('shosho', 'chest'); place('shosho', 'nagamochi'); hang(1, 5.2, -12);
      place('hyoro', 'tawara'); place('hyoro', 'tawara'); place('hyoro', 'barrel'); place('hyoro', 'kame'); hang(16, 5.2, -12);
      place('ita1', 'zen'); place('ita1', 'mizuya'); place('ita1', 'chest'); lampIn('ita1', 2);
      { const x = 17, z = 1; B(x - 1, x + 1, 1.2, 2.2, z - 1, z + 1, 'ystone'); M(x - .8, x + .8, 2.1, 2.2, z - .8, z + .8, 'ywater'); for (const s2 of [-1, 1]) M(x + s2 * 1.1 - .1, x + s2 * 1.1 + .1, 1.2, 4.4, z - .1, z + .1, 'ydark'); M(x - 1.3, x + 1.3, 4.3, 4.5, z - .15, z + .15, 'ydark'); keep(RM.ido, { x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6 }); }   // the well inside the keep
      place('ido', 'kame'); place('ido', 'nagashi'); lampIn('ido');
      place('tsume', 'oshiire'); place('tsume', 'tansu'); place('tsume', 'katana'); place('tsume', 'zen'); lampIn('tsume');
      for (const x of [-5, 5]) candle(x, 1.2, 8); place('iri', 'byobu');
      place('hikae1', 'oshiire'); place('hikae1', 'byobu'); place('hikae1', 'tsukue'); lampIn('hikae1');
      place('shoin2', 'toko', { side: 'n' }); place('shoin2', 'tana', { side: 'n' }); place('shoin2', 'tsukue'); lampIn('shoin2');
      place('nando', 'tansu'); place('nando', 'tansu'); place('nando', 'nagamochi'); place('nando', 'chest'); lampIn('nando');
      place('cha', 'mizuya'); place('cha', 'byobu'); { const [x, z] = center(RM.cha); ITEMS.hibachi[2](RM.cha, { x, z, yaw: 0, ax: 'z', y: RM.cha.y }); keep(RM.cha, { x0: x - .8, x1: x + .8, z0: z - .8, z1: z + .8 }); } lampIn('cha');
      place('ohiroma', 'byobu'); place('ohiroma', 'byobu'); place('ohiroma', 'toko'); for (const [x, z] of [[-17, -3], [5, -3], [-17, 12], [5, 12]]) candle(x, 7.4, z);
      place('tsugi2', 'oshiire'); place('tsugi2', 'byobu'); lampIn('tsugi2');
      place('tsume2', 'yari'); place('tsume2', 'katana'); place('tsume2', 'armor'); place('tsume2', 'oshiire'); lampIn('tsume2');
      place('yane', 'nagamochi'); place('yane', 'nagamochi'); place('yane', 'chest'); place('yane', 'shelf'); hang(-8, 16.8, -6);
      place('mono', 'shelf'); place('mono', 'shelf'); place('mono', 'barrel'); place('mono', 'tawara'); hang(11, 16.8, -9);
      place('bansho', 'armor'); place('bansho', 'katana'); place('bansho', 'tansu'); place('bansho', 'zen'); lampIn('bansho');
      place('teppo', 'shelf'); place('teppo', 'yari'); place('teppo', 'katana'); place('teppo', 'chest'); lampIn('teppo');
      place('hikae4', 'oshiire'); place('hikae4', 'byobu'); place('hikae4', 'tansu'); lampIn('hikae4', 2);
      place('goza', 'toko', { side: 'e' }); place('goza', 'tana', { side: 'n' }); place('goza', 'byobu'); candle(2, 19.2, -6); candle(10, 19.2, 6);
      place('shu', 'byobu', { side: 'w' }); for (const [x, z] of [[-11.5, -8.5], [-11.5, 8.5], [3.5, -8.5], [3.5, 8.5], [-4, -8.5], [-4, 8.5]]) candle(x, 24.8, z);
      place('jodan', 'toko', { side: 'e', u: -3.5 }); place('jodan', 'tana', { side: 'e', u: 3.5 });
      { const y = 25.1; M(9.6, 11.4, y, y + .1, -1, 1, 'ycloth'); M(11.1, 11.5, y + .1, y + .7, -.6, .6, 'ylacq'); }   // the lord's cushion and armrest
      for (const [p, q] of [['tsume', 'hikae1'], ['nando', 'cha'], ['bansho', 'teppo']]) { const a = yuka(p), b = yuka(q); if (a && a.k && b && b.k) { a.link = b; b.link = a; } }
      yuka('hikae4', '床下（天井裏）');
      info.lordP = [9.5, 25.1, 0]; info.where = { lord: '五階 上段の間' };
      info.coins.push([-20, 2.4, -14], [20, 8.6, -12]);
    }
    // ---- 無間城: the things in the well (bridges, open stairs, beams, the roofs of the floating rooms), the hall on top, the floors below
    const quad = (k, a, b, c, d) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2.4, H = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 2.4;
      tri(k, [a, b, c, a, c, d, a, c, b, a, d, c], [[0, 0], [L, 0], [L, H], [0, 0], [L, H], [0, H], [0, 0], [L, H], [L, 0], [0, 0], [0, H], [L, H]]); };
    const flightGeo = F => {
      const { x, z, y0, y1, dir, n, st, w } = F, rise = (y1 - y0) / n, hw = w / 2, sx = -dir[1], sz = dir[0], L = n * st, k0 = rise / st;
      const P = (u, v, y) => [x + dir[0] * u + sx * v, y, z + dir[1] * u + sz * v];
      const bx2 = (u0, u1, v0, v1, ya, yb, k) => { const a = P(u0, v0, 0), b = P(u1, v1, 0); B(Math.min(a[0], b[0]), Math.max(a[0], b[0]), ya, yb, Math.min(a[2], b[2]), Math.max(a[2], b[2]), k); };
      const mx2 = (u0, u1, v0, v1, ya, yb, k) => { const a = P(u0, v0, 0), b = P(u1, v1, 0); M(Math.min(a[0], b[0]), Math.max(a[0], b[0]), ya, yb, Math.min(a[2], b[2]), Math.max(a[2], b[2]), k); };
      for (let k = 0; k < n; k++) {
        const u0 = k * st, u1 = (k + 1) * st + (k === n - 1 ? .02 : 0), yt = y0 + (k + 1) * rise;
        bx2(u0, u1, -hw + .1, hw - .1, yt - .32, yt, 'none'); mx2(u0 + .02, u1, -hw + .14, hw - .14, yt - .09, yt, F.look || 'yfloor');
        for (const s of [-1, 1]) bx2(u0, u1, s < 0 ? -hw : hw - .12, s < 0 ? -hw + .12 : hw, yt, yt + 1.05, 'none');        // the rails (solid, so nobody walks off)
        if (k % 3 === 1) for (const s of [-1, 1]) mx2(u0 + st * .4, u0 + st * .4 + .09, s * (hw - .06) - .045, s * (hw - .06) + .045, yt - .2, yt + 1.02, 'ydark');
      }
      // the stringers and the handrails: sloped planks
      for (const s of [-1, 1]) {
        const vo = s * hw, vi = s * (hw - .14), top = u => y0 + u * k0 + .14, bot = u => y0 + u * k0 - .5;
        quad('ydark', P(0, vo, top(0)), P(L, vo, top(L)), P(L, vo, bot(L)), P(0, vo, bot(0))); quad('ydark', P(0, vi, top(0)), P(L, vi, top(L)), P(L, vi, bot(L)), P(0, vi, bot(0)));
        quad('ydark', P(0, vo, bot(0)), P(L, vo, bot(L)), P(L, vi, bot(L)), P(0, vi, bot(0))); quad('ydark', P(0, vo, top(0)), P(L, vo, top(L)), P(L, vi, top(L)), P(0, vi, top(0)));
        const hv0 = s * (hw - .01), hv1 = s * (hw - .13), ht = u => y0 + u * k0 + 1.08;
        quad('ylacq', P(0, hv0, ht(0)), P(L, hv0, ht(L)), P(L, hv1, ht(L)), P(0, hv1, ht(0))); quad('ylacq', P(0, hv0, ht(0) - .08), P(L, hv0, ht(L) - .08), P(L, hv0, ht(L)), P(0, hv0, ht(0)));
        quad('ylacq', P(0, hv1, ht(0) - .08), P(L, hv1, ht(L) - .08), P(L, hv1, ht(L)), P(0, hv1, ht(0)));
      }
    };
    function mugenExtras() {
      info.zones.push({ name: '吹き抜け', x0: -MA, x1: MA, z0: -MA, z1: MA });
      // the open stairs
      for (const F of flights) flightGeo(F);
      // bridges: a plank deck with rails both sides, a beam under it
      for (const b of MZ.bridges) { const q = b.q, y = b.y, alongX = b.sk === 'w' || b.sk === 'e';
        B(q.x0, q.x1, y - .3, y, q.z0, q.z1, 'yfloor'); M(q.x0, q.x1, y - .02, y, q.z0, q.z1, 'yfloor');
        if (alongX) { railRun('z', q.z0, q.x0, q.x1, y, 1); railRun('z', q.z1, q.x0, q.x1, y, -1); M(q.x0, q.x1, y - .75, y - .3, (q.z0 + q.z1) / 2 - .25, (q.z0 + q.z1) / 2 + .25, 'ydark'); }
        else { railRun('x', q.x0, q.z0, q.z1, y, 1); railRun('x', q.x1, q.z0, q.z1, y, -1); M((q.x0 + q.x1) / 2 - .25, (q.x0 + q.x1) / 2 + .25, y - .75, y - .3, q.z0, q.z1, 'ydark'); } }
      // the floating rooms: the roof is a terrace with tatami and a rail (gaps where the stairs land), dark beams and a lantern below
      for (const b of MZ.blocks) { const q = b.q, yt = b.yt, t = b.t;
        M(q.x0 + .35, q.x1 - .35, yt, yt + .02, q.z0 + .35, q.z1 - .35, b.main ? 'ytatami' : 'yfloor'); M(q.x0, q.x1, yt, yt + .015, q.z0, q.z1, 'ydark');
        M(q.x0 - .12, q.x1 + .12, yt - .3, yt, q.z0 - .12, q.z1 + .12, 'ylacq');
        for (const [sk, ax, pos, a0, a1, sd] of [['n', 'z', q.z0, q.x0, q.x1, 1], ['s', 'z', q.z1, q.x0, q.x1, -1], ['w', 'x', q.x0, q.z0, q.z1, 1], ['e', 'x', q.x1, q.z0, q.z1, -1]]) {
          let segs = [[a0, a1]]; for (const g of t.gaps[sk] || []) segs = segs.flatMap(([p, qq]) => { const o = []; if (g[0] > p) o.push([p, Math.min(qq, g[0])]); if (g[1] < qq) o.push([Math.max(p, g[1]), qq]); return o.filter(([p2, q2]) => q2 - p2 > .15); });
          for (const [p, qq] of segs) railRun(ax, pos, p, qq, yt, sd); }
        for (const [x, z] of [[q.x0, q.z0], [q.x1, q.z0], [q.x0, q.z1], [q.x1, q.z1]]) M(x - .2, x + .2, b.yb - 1.2, yt + 1.2, z - .2, z + .2, 'ydark');
        for (let k = 1; k < 4; k++) { const x = q.x0 + (q.x1 - q.x0) * k / 4; M(x - .18, x + .18, b.yb - .75, b.yb - .3, q.z0, q.z1, 'ydark'); }
        hang((q.x0 + q.x1) / 2, b.yb - 3.6, (q.z0 + q.z1) / 2);
        if (b.main) { lampAt(q.x0 + 1.2, yt, q.z1 - 1.2); lampAt(q.x1 - 1.2, yt, q.z0 + 1.2);
          const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2; for (let k = 0; k < 6; k++) { const u = cx - 1.5 + k * .6, v = cz + (k % 2 ? .1 : -.1); M(u - .3, u + .3, yt, yt + 1.9, v - .03, v + .03, 'ygold'); }
          B(cx - 1.8, cx + 1.8, yt, yt + 1.9, cz - .12, cz + .12, 'none'); hide({ k: 'byobu', name: '屏風の陰', p: [cx, yt, cz - .7], eye: [cx + 1.9, yt + .9, cz - .5], yaw: Math.PI, out: [cx + 2.6, yt, cz - 1.2], f: floorOf(yt), exp: 2.6 }); }
      }
      // beams across the well, a post where they meet the galleries, now and then a lantern hanging from one
      for (const b of MZ.beams) { const q = b.q; B(q.x0, q.x1, b.y - .45, b.y, q.z0, q.z1, 'ydark'); M(q.x0, q.x1, b.y - .02, b.y + .02, q.z0 + .05, q.z1 - .05, 'ylacq');
        for (const e of [b.e0, b.e1]) if (Math.abs(Math.abs(e) - (MA + .5)) < .01) { const [x, z] = b.ax === 'x' ? [Math.sign(e) * (MA + .1), b.c] : [b.c, Math.sign(e) * (MA + .1)]; post(x, z, MY(b.f) - .3, MY(b.f) + MFH - .3, .42); }
        if (R() < .7) { const u = rrr(-MA + 5, MA - 5); hang(b.ax === 'x' ? u : b.c, b.y - .45 - 2.6, b.ax === 'x' ? b.c : u); } }
      // rafters in the crawl spaces under each floor (only to be seen from inside)
      for (let f = 1; f <= 4; f++) for (const b of MZ.regions) { const q = b.q, y = MY(f) + MFH - .3;
        if (b.ax === 'x') for (let x = q.x0 + 1.5; x < q.x1; x += 3) M(x - .14, x + .14, y - .3, y, q.z0 + .3, q.z1 - .3, 'ydark'); else for (let z = q.z0 + 1.5; z < q.z1; z += 3) M(q.x0 + .3, q.x1 - .3, y - .3, y, z - .14, z + .14, 'ydark');
        if (b.ax === 'x') M(q.x0, q.x1, y - .5, y - .3, (q.z0 + q.z1) / 2 - .18, (q.z0 + q.z1) / 2 + .18, 'ydark'); else M((q.x0 + q.x1) / 2 - .18, (q.x0 + q.x1) / 2 + .18, y - .5, y - .3, q.z0, q.z1, 'ydark'); }
      // ---- the fifth floor: a lid over the bands, pillars in the hall, the stair up to the next 区画, the fire (or the general)
      const y5 = MY(5);
      for (const q of subAll({ x0: -MW, x1: MW, z0: -MW, z1: MW }, [{ x0: -27, x1: 27, z0: -27, z1: 27 }])) B(q.x0, q.x1, y5 - .3, y5, q.z0, q.z1, 'ydark');
      for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14], [-21, 0], [21, 0], [0, 21]]) { B(x - .55, x + .55, y5, y5 + 9, z - .55, z + .55, MZ.shou ? 'ylacq' : 'ydark'); M(x - .75, x + .75, y5, y5 + .5, z - .75, z + .75, 'ystone'); }
      { const F = { x: 0, z: -11, y0: y5, y1: y5 + 4.5, dir: [0, -1], n: 15, st: .6, w: 3.4, look: 'ylacq' }; flightGeo(F);
        B(-3, 3, y5, y5 + 4.5, -26.85, -20, 'ylacq'); M(-2.8, 2.8, y5 + 4.5, y5 + 4.52, -26.6, -20.2, 'ytatami');
        for (const x of [-2.4, 2.4]) M(x - .22, x + .22, y5 + 4.5, y5 + 8.6, -25.6, -25.2, 'ylacqr'); M(-3.2, 3.2, y5 + 8.2, y5 + 8.6, -25.7, -25.1, 'ylacqr'); M(-3.6, 3.6, y5 + 8.6, y5 + 8.85, -25.75, -25.05, 'ydark');
        railRun('x', -3, -26.8, -20, y5 + 4.5, 1); railRun('x', 3, -26.8, -20, y5 + 4.5, -1);
        info.mugen.up = [0, y5 + 4.5, -24]; }
      for (const [x, z] of [[-24, -24], [24, -24], [-24, 24], [24, 24], [-8, -24], [8, -24]]) candle(x, y5, z);
      if (!MZ.shou) { const x = 0, z = 6; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; M(x + Math.cos(a) * 1.3 - .3, x + Math.cos(a) * 1.3 + .3, y5, y5 + .35, z + Math.sin(a) * 1.3 - .3, z + Math.sin(a) * 1.3 + .3, 'yrock'); } M(x - .9, x + .9, y5, y5 + .06, z - .9, z + .9, 'yash'); info.mugen.fire = [x, y5, z]; info.lamps.push({ p: [x, y5 + .8, z], fire: true }); }
      else info.mugen.shouP = [0, y5, 8];
      // ---- the floors below, endlessly: the same galleries and fronts going down into the fog (only to look at)
      for (let d = 1; d <= 3; d++) { const y = MY(1) - d * MFH;
        for (const q of [{ x0: -MG, x1: MG, z0: -MG, z1: -MA }, { x0: -MG, x1: MG, z0: MA, z1: MG }, { x0: -MG, x1: -MA, z0: -MA, z1: MA }, { x0: MA, x1: MG, z0: -MA, z1: MA }]) M(q.x0, q.x1, y - .4, y, q.z0, q.z1, 'yfloor');
        for (const [ax, pos] of [['z', -MA], ['z', MA], ['x', -MA], ['x', MA]]) {
          if (ax === 'z') { M(-MA, MA, y + .95, y + 1.1, pos - .07, pos + .07, 'ylacq'); M(-MA, MA, y - .7, y - .4, pos - .2, pos + .2, 'ydark'); } else { M(pos - .07, pos + .07, y + .95, y + 1.1, -MA, MA, 'ylacq'); M(pos - .2, pos + .2, y - .7, y - .4, -MA, MA, 'ydark'); }
          for (let u = -MA; u <= MA; u += 2.2) { const [x, z] = ax === 'z' ? [u, pos] : [pos, u]; M(x - .06, x + .06, y, y + 1.1, z - .06, z + .06, 'ydark'); }
          for (let u = -MA; u <= MA + .1; u += 5.5) { const [x, z] = ax === 'z' ? [u, pos] : [pos, u]; M(x - .2, x + .2, y - .4, y + MFH - .4, z - .2, z + .2, 'ydark'); } }
        for (const [ax, pos] of [['z', -MG], ['z', MG], ['x', -MG], ['x', MG]]) for (let u = -MG; u < MG - .1; u += 5) {
          const m = (Math.abs(u * 7 + d * 3) % 3) < 1 ? 'yfusuma' : 'yshoji', [x0, z0] = ax === 'z' ? [u + .1, pos - .06] : [pos - .06, u + .1], [x1, z1] = ax === 'z' ? [u + 4.9, pos + .06] : [pos + .06, u + 4.9];
          M(x0, x1, y, y + 4.2, z0, z1, m); M(x0, x1, y + 4.2, y + MFH - .4, z0, z1, 'yjuraku'); M(x0, x1, y + 4.2, y + 4.45, z0, z1, 'ydark'); }
        for (const [x, z] of [[-MA - 1.4, 0], [MA + 1.4, 8], [6, -MA - 1.4], [-10, MA + 1.4]]) info.lamps.push({ p: [x, y + 1.2, z], andon: true, deco: true }); }
    }
    function rrr(a, b) { return a + R() * (b - a); }

    // ---- 無間城の調度・隠し・目標
    function furnishMugen() {
      const IM = info.mugen, FUR = {
        座敷: ['toko', 'oshiire', 'tansu', 'byobu'], 次の間: ['oshiire', 'byobu', 'tansu'], 書院: ['toko', 'tana', 'shoin', 'tsukue'], 広間: ['byobu', 'byobu', 'toko', 'candle', 'candle'],
        詰所: ['yari', 'katana', 'armor', 'oshiire', 'zen'], 控えの間: ['oshiire', 'byobu', 'tsukue'], 納戸: ['tansu', 'tansu', 'nagamochi', 'chest'], 書庫: ['shelf', 'shelf', 'shelf', 'tsukue'],
        武具蔵: ['armor', 'armor', 'yari', 'katana', 'nagamochi'], 板の間: ['zen', 'mizuya', 'chest', 'barrel'], 仏間: ['butsudan', 'oshiire'], 茶の間: ['mizuya', 'byobu'],
        寝所: ['tansu', 'byobu', 'katana'], 女中部屋: ['oshiire', 'tansu'], 道場: ['katana', 'yari', 'armor', 'katana'], 御座の間: ['toko', 'tana', 'byobu', 'candle', 'candle'],
        張り出しの間: ['byobu', 'tsukue'], 宙見の間: ['byobu'], 月見の間: ['tsukue'], 階段の間: ['barrel'], 廊下: [], 中の塊: ['toko', 'byobu', 'candle'], 浮き間: ['tansu', 'nagamochi'], 宙の間: ['oshiire'], 霞の間: ['byobu', 'tansu'] };
      const band = [], all = [];
      for (let f = 1; f <= 4; f++) for (const r of MZ.floors[f].rooms) { all.push(r); if (!r.jut && !r.roka && MZ.stairRooms.indexOf(r) < 0) band.push(r); }
      // the hatches up into the crawl space (天井板) first, so nothing stands under them
      for (let f = 1; f <= 4; f++) {
        const L = band.filter(r => r.lv === f && (r.x1 - r.x0) > 3.4 && (r.z1 - r.z0) > 3.4).sort(() => R() - .5).slice(0, 3 + (R() < .4 ? 1 : 0));
        for (const r of L) { const x = snapH(rrr(r.x0 + 1.5, r.x1 - 1.5)), z = snapH(rrr(r.z0 + 1.5, r.z1 - 1.5)), yc = r.y + r.h, ya = yc + .3;
          keep(r, { x0: x - 1.3, x1: x + 1.3, z0: z - 1.3, z1: z + 1.3 });
          M(x - .62, x + .62, yc - .035, yc, z - .62, z + .62, 'yhatch'); for (const s of [-1, 1]) { M(x - .7, x + .7, yc - .06, yc - .02, z + s * .66 - .05, z + s * .66 + .05, 'ydark'); M(x + s * .66 - .05, x + s * .66 + .05, yc - .06, yc - .02, z - .7, z + .7, 'ydark'); }
          M(x - .62, x + .62, ya, ya + .02, z - .62, z + .62, 'yhatch');
          IM.hatches.push({ p: [x, r.y, z], top: ya, f, name: r.name, rid: r.id }); }
      }
      for (const b of MZ.blocks) if (b.hatch) { const [x, z] = b.hatch, yc = b.yb + b.h; keep(b.r, { x0: x - 1.3, x1: x + 1.3, z0: z - 1.3, z1: z + 1.3 });
        M(x - .62, x + .62, yc - .035, yc, z - .62, z + .62, 'yhatch'); M(x - .62, x + .62, b.yt + .02, b.yt + .04, z - .62, z + .62, 'yhatch'); M(x - .7, x + .7, b.yt + .015, b.yt + .03, z - .7, z + .7, 'ydark');
        IM.hatches.push({ p: [x, b.yb, z], top: b.yt, f: floorOf(b.yb), name: b.r.name, rid: b.r.id, roof: true }); }
      // floor hatches (床下) in pairs on each floor
      for (let f = 1; f <= 4; f++) { const L = band.filter(r => r.lv === f).sort(() => R() - .5); let a = null;
        for (const r of L) { const h = yuka(r.id); if (!h || !h.k) continue; if (!a) { a = h; continue; } a.link = h; h.link = a; a = null; } }
      // furniture by the kind of room, a lamp in most (some stay dark)
      for (const r of all.concat(MZ.blocks.map(b => b.r))) {
        const L = FUR[r.name] || FUR.座敷;
        for (const it of L) place(r.id, it);
        if (!r.roka && R() < .78) lampIn(r.id); else if (r.roka && R() < .5) lampIn(r.id);
        if (r.wall === 'gold' && R() < .6) { const [x, z] = center(r); candle(x + (r.x1 - r.x0) * .3, r.y, z); }
      }
      for (let f = 1; f <= 4; f++) for (const g of MZ.floors[f].gal) if (R() < .55) { const S = { n: 'n', s: 's', w: 'w', e: 'e' }[g.gal]; place(g.id, R() < .8 ? 'andon' : 'yari', { side: S }); }
      for (const s of MZ.secret) for (const r of s.stair ? [s.lo, s.hi] : [s.r]) { if (R() < .6) place(r.id, 'candle'); if (R() < .5) place(r.id, 'shelf'); }
      for (const r of MZ.stairRooms) lampIn(r.id);
      lampIn('hall', 2); if (MZ.shou) { place('hall', 'armor', { side: 'n' }); place('hall', 'armor', { side: 'n' }); place('hall', 'yari'); } else { place('hall', 'byobu'); place('hall', 'tansu'); }
      // a spot on the floor of a room, clear of everything
      const freeSpot = (r, m = 1.2) => { for (let t = 0; t < 30; t++) { const x = snapH(rrr(r.x0 + m, r.x1 - m)), z = snapH(rrr(r.z0 + m, r.z1 - m)), q = { x0: x - .9, x1: x + .9, z0: z - .9, z1: z + .9 };
        if (FK(r).keep.some(k => ri(k, q)) || FK(r).used.some(k => ri(k, q))) continue; FK(r).used.push(q); return [x, r.y, z]; } return null; };
      const atticSpot = () => { const f = 1 + Math.floor(R() * 4), b = pick(MZ.regions), q = b.q, x = snapH(rrr(q.x0 + 2, q.x1 - 2)), z = snapH(rrr(q.z0 + 2, q.z1 - 2));
        const under = rooms.find(r => r.lv === f && !r.bare && x > r.x0 + .3 && x < r.x1 - .3 && z > r.z0 + .3 && z < r.z1 - .3 && r.ceil !== 'none');
        if (!under || stairs.some(s => RM[s.lo] === under || RM[s.hi] === under)) return null; return [x, under.y + under.h + .3, z, f]; };
      // treasure: a rich chest in a hidden room, others in a floating room, the crawl space, the rooms
      const C = IM.chests, secr = MZ.secret.map(s => s.stair ? s.lo : s.r);
      { const r = pick(secr); const p = r && freeSpot(r, .9); if (p) C.push([...p, 1]); }
      { const b = pick(MZ.blocks); const p = freeSpot(b.r); if (p) C.push([...p, b.linked ? 0 : 1]); }
      for (const b of MZ.blocks) if (!b.linked) C.push([(b.q.x0 + b.q.x1) / 2 + 1, b.yt, (b.q.z0 + b.q.z1) / 2, 1]);
      for (let k = 0; k < 2; k++) { const p = atticSpot(); if (p) C.push([p[0], p[1], p[2], 0]); }
      for (let k = 0; k < 2; k++) { const r = pick(band); const p = freeSpot(r); if (p) C.push([...p, 0]); }
      // the aim of this 区画: strike down the 奉行 / or gather three seals (封じ札) from hard places
      const kind = IM.kind;
      if (kind === 'ansatsu') { const L = band.filter(r => r.lv >= 3 && (r.x1 - r.x0) * (r.z1 - r.z0) >= 36).sort(() => R() - .5), r = L[0] || band[band.length - 1], [x, z] = center(r);
        keep(r, { x0: x - 1.5, x1: x + 1.5, z0: z - 1.5, z1: z + 1.5 }); M(x - .9, x + .9, r.y, r.y + .08, z - .9, z + .9, 'ycloth'); info.lordP = [x, r.y, z]; info.where = { lord: `${r.lv + 5 * IM.ku}階 ${r.name}` }; IM.lordRoom = r.id; }
      else {
        const S = IM.seals, tb = MZ.blocks.slice().sort((a, b) => b.yt - a.yt)[0];
        if (tb) S.push({ p: [(tb.q.x0 + tb.q.x1) / 2 - 1, tb.yt, (tb.q.z0 + tb.q.z1) / 2 + .5], where: tb.r.name + 'の屋根' });
        for (let t = 0; t < 20; t++) { const p = atticSpot(); if (p) { S.push({ p: [p[0], p[1], p[2]], where: `${p[3] + 5 * IM.ku}階の天井裏` }); break; } }
        { const r = pick(secr); const p = r && freeSpot(r, .8); if (p) S.push({ p, where: r.name }); }
        while (S.length < 3) { const r = pick(band); const p = freeSpot(r); if (p) S.push({ p, where: r.name }); }
      }
      // where the hatches, the hidden rooms are: for the map and the hints
      IM.secretRooms = secr.map(r => r.id);
    }
    function snapH(v) { return Math.round(v * 2) / 2; }
    function guardsMugen() {
      const K = info.mugen.ku, TY = () => { const u = R(); return K >= 3 && u < .08 ? 'jonin' : u < .14 + K * .02 ? 'shino' : u < .55 ? 'samu' : 'ashi'; };
      const nb = id => { const o = []; for (const [k, v] of CN) { const [a, b] = k.split('|'); if (v.some(d => d.t === 'donden')) continue; if (a === id) o.push(b); else if (b === id) o.push(a); } return o.filter(x => RM[x] && !RM[x].bare); };
      for (let f = 1; f <= 4; f++) {
        const FL = MZ.floors[f], G = FL.gal, band = FL.rooms.filter(r => !r.jut);
        for (let k = 0; k < 2; k++) { let r = pick(G); const ids = [r.id]; for (let s = 0; s < 3; s++) { const nx = nb(r.id).filter(x => RM[x].gal && ids.indexOf(x) < 0); if (!nx.length) break; r = RM[pick(nx)]; ids.push(r.id); } if (ids.length > 1) patrol(ids, k ? TY() : 'samu'); else postAt(...spot(ids[0]), Math.atan2(-(RM[ids[0]].x0 + RM[ids[0]].x1) / 2, -(RM[ids[0]].z0 + RM[ids[0]].z1) / 2), TY()); }
        if (R() < .75) { const g = pick(G), [x, y, z] = spot(g.id); postAt(x, y, z, Math.atan2(-x, -z), 'yumi'); }
        for (let k = 0; k < 2; k++) { let r = pick(band); const ids = [r.id]; for (let s = 0; s < 2; s++) { const nx = nb(r.id).filter(x => !RM[x].gal && ids.indexOf(x) < 0); if (!nx.length) break; r = RM[pick(nx)]; ids.push(r.id); } if (ids.length > 1) patrol(ids, TY()); }
        for (let k = 0; k < 1 + Math.min(3, Math.floor(K / 2)) + (f > 2 ? 1 : 0); k++) { const r = pick(band), [x, y, z] = spot(r.id); postAt(x + rrr(-1, 1), y, z + rrr(-1, 1), R() * TAU, TY()); }
      }
      for (const b of MZ.blocks) { const cx = (b.q.x0 + b.q.x1) / 2, cz = (b.q.z0 + b.q.z1) / 2;
        if (b.main || R() < .5) postAt(cx + 1, b.yb, cz + .5, R() * TAU, TY());
        if (b.linked && (b.main || R() < .5)) postAt(cx - 1.5, b.yt, cz - 1, Math.atan2(-cx, -cz), b.main ? 'mihari' : 'yumi'); }
      { const F = flights.find(F => F.n > 20) || flights[0]; if (F) patrol(null, TY(), [F.foot, F.top]); }
      if (info.mugen.kind === 'ansatsu') { const p = info.lordP, r = RM[info.mugen.lordRoom];
        info.guards.push({ type: 'yaku', x: p[0], y: p[1], z: p[2], yaw: R() * TAU, post: true, target: true });
        info.guards.push({ type: K >= 2 ? 'jonin' : 'samu', x: Math.min(r.x1 - 1, p[0] + 2.5), y: r.y, z: p[2] + 1.5, yaw: 0, post: true }); info.guards.push({ type: 'samu', x: Math.max(r.x0 + 1, p[0] - 2.5), y: r.y, z: p[2] - 1.5, yaw: Math.PI, post: true }); }
      if (MZ.shou) { const y5 = MY(5); for (const [x, z, t] of [[-6, 4, 'samu'], [6, 4, 'samu'], [0, 14, 'shino']]) info.guards.push({ type: t, x, y: y5, z, yaw: Math.PI, post: true, keepY: y5 }); }
    }
    if (SHIRO) furnishShiro();
    else if (MUGEN) { mugenExtras(); furnishMugen(); }
    else if (MSH) furnishMShiro();
    else {
      // 台所: kamado, water jars, the sink, firewood, rice bales; the hearth in the 板の間 with an escape hole beside it
      place('doma', 'kamado', { side: 'w' }); place('doma', 'kame'); place('doma', 'kame'); place('doma', 'nagashi', { side: 'n' }); place('doma', 'tawara'); place('doma', 'barrel');
      { const x = -55, z = 8; B(x - 1, x + 1, 0, 1, z - 1, z + 1, 'ystone'); M(x - .8, x + .8, .9, 1, z - .8, z + .8, 'ywater'); for (const s2 of [-1, 1]) M(x + s2 * 1.1 - .1, x + s2 * 1.1 + .1, 0, 3.2, z - .1, z + .1, 'ydark'); M(x - 1.3, x + 1.3, 3.1, 3.3, z - .15, z + .15, 'ydark'); keep(RM.doma, { x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6 }); }   // the inner well
      for (let z = 6; z < 36; z += 6) B(-60, -45, 6.7, 7.2, z - .3, z + .3, 'ydark');                   // the great beams over the 土間 (you can stand on them)
      hang(-52.5, 5.2, 24); hang(-52.5, 5.2, 12);
      { const [x, z] = [-38.5, 26], y = 1.2; M(x - 1.2, x + 1.2, y, y + .06, z - 1.2, z + 1.2, 'ydark'); M(x - 1, x + 1, y + .02, y + .07, z - 1, z + 1, 'yash'); M(x - .3, x + .3, y + .07, y + .3, z - .3, z + .3, 'yfire'); M(x - .03, x + .03, y + .3, 7, z - .03, z + .03, 'ydark'); M(x - .35, x + .35, y + 1.1, y + 1.6, z - .35, z + .35, 'ymetal');
        info.lamps.push({ p: [x, y + .5, z], fire: true }); keep(RM.ita, { x0: x - 1.4, x1: x + 1.4, z0: z - 1.4, z1: z + 1.4 });
        M(x - .55, x + .55, y + .02, y + .045, z + 2.2, z + 4.0, 'yhatch'); yukas.irori = hide({ k: 'yuka', name: '炉端の床下（抜け穴）', p: [x, y - .2, z + 3.1], eye: [x, y + .12, z + 3.1], yaw: 0, out: [x, y, z + 5], f: 1 }); keep(RM.ita, { x0: x - 1, x1: x + 1, z0: z + 2, z1: z + 6 }); }
      place('ita', 'mizuya'); place('ita', 'zen'); lampIn('ita');
      place('jochu', 'oshiire'); place('jochu', 'tansu'); lampIn('jochu');
      place('zushi', 'tawara'); place('zushi', 'chest'); place('zushi', 'barrel'); place('zushi', 'nagamochi');
      // 表
      lampIn('kroka');
      place('toza', 'yari', { side: 'w' }); place('toza', 'yari'); place('toza', 'katana'); place('toza', 'armor'); place('toza', 'oshiire'); place('toza', 'zen'); lampIn('toza', 2);
      { const [x, z] = center(RM.toza); for (const dx of [-4, 4]) { const s = { x: x + dx, z: z - .5, yaw: 0, ax: 'z', y: 1.2 }; ITEMS.hibachi[2](RM.toza, s); keep(RM.toza, { x0: x + dx - .8, x1: x + dx + .8, z0: z - .8, z1: z + .8 }); } }
      { const r = RM.shiki, x = -1.5, z = 30, y = r.y; B(x - 2.4, x + 2.4, y, y + 2.6, z - .15, z + .15, 'ygold'); M(x - 2.5, x + 2.5, y, y + .2, z - .45, z + .45, 'ylacq'); M(x - 2.5, x + 2.5, y + 2.55, y + 2.7, z - .2, z + .2, 'ylacq');   // 衝立 (a painted standing screen)
        hide({ k: 'byobu', name: '衝立の陰', p: [x, y, z - 1], eye: [x + 2.6, y + 1.1, z - .7], yaw: Math.PI, out: [x + 3.6, y, z - 1.4], f: 1, exp: 2.6 }); keep(r, { x0: x - 3, x1: x + 3, z0: z - 2, z1: z + 1 }); }
      for (const x of [-6, 3]) candle(x, 1.2, 25.5);
      place('shisha', 'toko', { side: 'n' }); place('shisha', 'byobu'); lampIn('shisha');
      // 大広間: 座敷飾り on the 上段 (床の間・違い棚・付書院・帳台構え), candle stands, folding screens
      place('h1', 'toko', { side: 'n', u: 32.6 }); place('h1', 'tana', { side: 'n', u: 42.4 }); place('h1', 'shoin', { side: 'e', u: 13 });
      { const y = 1.5; M(36.4, 38.6, y, y + .1, 13.2, 15.6, 'ycloth'); M(37, 38, y + .1, y + .7, 12.4, 12.8, 'ylacq'); }   // the lord's cushion and armrest
      candle(32, 1.5, 25); candle(43, 1.5, 25); candle(32, 1.5, 19); candle(43, 1.5, 19);
      place('h2', 'byobu'); candle(20, 1.2, 25); candle(28, 1.2, 25); place('h3', 'byobu'); place('h3', 'tsukue'); lampIn('h3');
      place('musha', 'armor', { side: 'n' }); place('musha', 'armor', { side: 'n' }); place('musha', 'katana'); lampIn('musha');
      lampIn('iri1'); lampIn('iri2'); lampIn('oiri', 2); lampIn('nk');
      // 奥
      place('butsu', 'butsudan', { side: 'n', u: -20 }); place('butsu', 'oshiire'); place('butsu', 'tansu');
      { const r = RM.shinjo, [x, z] = center(r), y = r.y; B(x - 2.6, x + 2.6, y, y + .3, z - 3.2, z + 1.2, 'ylacq'); M(x - 2, x + 2, y + .3, y + .55, z - 2.8, z + .8, 'yfuton'); M(x - .6, x + .6, y + .55, y + .75, z - 2.6, z - 1.9, 'ypaper');
        for (const [px, pz] of [[x - 2.6, z - 3.2], [x + 2.6, z - 3.2], [x - 2.6, z + 1.2], [x + 2.6, z + 1.2]]) M(px - .1, px + .1, y, y + 3.6, pz - .1, pz + .1, 'ylacq');
        M(x - 2.7, x + 2.7, y + 3.5, y + 3.7, z - 3.3, z + 1.3, 'ylacq'); for (const s2 of [-1, 1]) M(x + s2 * 2.6 - .02, x + s2 * 2.6 + .02, y + 1.6, y + 3.5, z - 3.2, z + 1.2, 'ycloth');   // 御帳台 (a curtained bed)
        keep(r, { x0: x - 3.2, x1: x + 3.2, z0: z - 3.8, z1: z + 1.8 }); }
      place('shinjo', 'byobu'); place('shinjo', 'katana'); place('shinjo', 'tansu'); lampIn('shinjo');
      place('shoin', 'toko', { side: 'n' }); place('shoin', 'tana', { side: 'n' }); place('shoin', 'shoin', { side: 'e', u: -27 }); place('shoin', 'tsukue'); place('shoin', 'shelf'); lampIn('shoin');
      place('kitakoro', 'tansu'); lampIn('kitakoro', 2);
      place('yag1', 'nagamochi'); place('yag1', 'shelf'); place('yag1', 'armor'); place('yag1', 'tawara'); lampIn('yag1');
      place('tsugi', 'oshiire'); place('tsugi', 'byobu'); lampIn('tsugi'); lampIn('roka2'); place('kita2', 'tansu'); lampIn('kita2');
      place('kami', 'toko', { side: 'n' }); place('kami', 'tana', { side: 'n' }); place('kami', 'byobu'); candle(14, 8.2, -26); candle(28, 8.2, -26);
      place('yag2', 'nagamochi'); place('yag2', 'armor'); lampIn('yag2');
      place('kakushi', 'katana'); place('kakushi', 'chest'); place('kakushi', 'shelf'); lampIn('kakushi');
      hang(36, 17.4, -36.75);
      // 土蔵
      place('kura', 'nagamochi'); place('kura', 'shelf'); place('kura', 'shelf'); place('kura', 'tawara'); place('kura', 'barrel'); hang(-48, 5.2, -33);
      place('kura2', 'nagamochi'); place('kura2', 'chest'); place('kura2', 'shelf'); place('kura2', 'armor'); hang(-48, 10, -36);
      // the floor hatches (床下): pairs you can crawl between, and the escape tunnel from the hearth to the storehouse pit
      for (const [p, q] of [['toza', 'shisha'], ['butsu', 'shinjo'], ['h3', 'jochu']]) { const a = yuka(p), b = yuka(q); if (a && a.k && b && b.k) { a.link = b; b.link = a; } }
      yuka('tsugi', '床下（天井裏）');
      yukas.ana = hide({ k: 'yuka', name: '穴蔵の抜け穴', p: [-55, -5.2, -27], eye: [-55, -4.88, -27], yaw: Math.PI, out: [-55, -5, -29.2], f: 0 }); M(-55.55, -54.45, -4.98, -4.95, -27.95, -26.05, 'yhatch');
      yukas.irori.link = yukas.ana; yukas.ana.link = yukas.irori;

      // =========================================================== the objectives (by the seed and the mission)
      const coin = (x, y, z) => info.coins.push([x, y, z]);
      if (scrollIn === 'kakushi') { B(-11.6, -9.4, 8.2, 9.1, -31, -29, 'ylacqr'); info.scroll = [-10.5, 9.45, -30]; coin(-48, 9.2, -38.5); }
      else { B(-49.3, -46.7, 7.8, 8.8, -39.4, -38, 'ylacqr'); info.scroll = [-48, 9.15, -38.7]; coin(-10.5, 9.4, -30); }
      if (keyIn === 'bourou') { B(35.5, 36.5, 14.7, 15.6, -34.5, -33.5, 'ylacq'); info.key = [36, 15.95, -34]; }
      else { B(-28.4, -27.2, 1.2, 2.3, 33.6, 34.8, 'ylacq'); M(-28.5, -27.1, 2.3, 3.2, 34.75, 34.85, 'ydark'); info.key = [-27.8, 2.65, 34.2]; }
      if (lordIn === 'kami') { B(14.5, 27.5, 8.2, 8.5, -35.6, -31, 'ytatami'); M(14.4, 27.6, 8.2, 8.52, -31.1, -30.9, 'ydark'); info.lordP = [21, 8.5, -33.4]; } else info.lordP = [21, 1.2, -31.5];
      info.where = { scroll: RM[scrollIn].name, key: RM[keyIn].name, lord: RM[lordIn].name };
      // the jail in the pit (地下牢): wooden bars across a corner, the prisoner inside
      { const y = -5, X = -47, Z = -31, x1 = -39.45, z0 = -41.55;
        for (let u = z0; u <= Z; u += .42) M(X - .07, X + .07, y, y + 4.2, u - .07, u + .07, 'ydark');
        for (let u = X; u <= x1; u += .42) M(u - .07, u + .07, y, y + 4.2, Z - .07, Z + .07, 'ydark');
        B(X - .1, X + .1, y, y + 4.2, z0, Z, 'none'); const dc = -43.2;
        B(X, dc - .8, y, y + 4.2, Z - .1, Z + .1, 'none'); B(dc + .8, x1, y, y + 4.2, Z - .1, Z + .1, 'none'); B(dc - .8, dc + .8, y + 2.5, y + 4.2, Z - .1, Z + .1, 'none');
        M(X, x1, y + 2.5, y + 2.7, Z - .12, Z + .12, 'ydark'); M(X - .12, X + .12, y + 2.5, y + 2.7, z0, Z, 'ydark');
        info.cage = { p: [dc, y, -36.5], door: [dc, y, Z + 1.2] }; info.cageBox = [dc - .8, dc + .8, y, y + 2.5, Z - .1, Z + .1]; M(dc - 1, dc + 1, y, y + .15, -37, -36, 'ystraw');
        keep(RM.ana, { x0: X - 1, x1: x1, z0: z0, z1: Z + 2.4 }); hang(-50, -2.4, -28); }
      place('ana', 'barrel');
      // koban hidden around the house (on beams, roofs, in corners)
      coin(-52.5, 8.2, 30); coin(-42, 8, 3); coin(36, towerRidge + 1.4, -36.75); coin(-45, kitRidge + 1.3, 30); coin(35, 1.3, 44); coin(42, 2.6, 8.2); coin(-4, 7.6, -8);
      coin(25.5, hallRidge + 1.3, 16.5); coin(-42, -4, -26); coin(-25, 7.6, -12.5); coin(3, okuRidge + 1.3, -30.75); coin(-48, kuraRidge + 1.3, -33); void omoRidge;
    }

    // =========================================================== the walking graph: rooms + garden areas, doors, stairs, steps
    const nodes = [];
    for (const r of rooms) nodes.push(r.nd = { id: r.id, name: r.name, lv: r.lv, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y, h: r.ceil === 'roof' || r.ceil === 'none' ? (r.top || r.y + r.h) - r.y + 4 : r.h, room: true, L: [] });
    // the gardens: free 1.5m cells merged into rectangles
    if (!SHIRO && !MUGEN && !MSH) { const S = 1.5, X0 = -64.5, Z0 = -52.5, nx = 86, nz = 70, free = new Uint8Array(nx * nz), id = new Int32Array(nx * nz).fill(-1);
      const blk = rooms.filter(r => r.lv <= 1).map(r => grow(r, .9)).concat(obst.map(q => grow(q, .7)), gnd.map(q => grow(q, .3)), [grow({ x0: -52.5, x1: -47.5, z0: -24, z1: 0 }, -1.2)].filter(() => false));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = { x0: X0 + i * S, x1: X0 + (i + 1) * S, z0: Z0 + j * S, z1: Z0 + (j + 1) * S }; free[i * nz + j] = blk.some(q => ri(q, c)) ? 0 : 1; }
      let n = 0;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        if (!free[i * nz + j] || id[i * nz + j] >= 0) continue;
        let w = 1; while (i + w < nx && free[(i + w) * nz + j] && id[(i + w) * nz + j] < 0) w++;
        let h = 1; grow: while (j + h < nz) { for (let k = 0; k < w; k++) if (!free[(i + k) * nz + j + h] || id[(i + k) * nz + j + h] >= 0) break grow; h++; }
        for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) id[(i + a) * nz + j + b] = n;
        const q = { x0: X0 + i * S, x1: X0 + (i + w) * S, z0: Z0 + j * S, z1: Z0 + (j + h) * S }, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, zn = info.zones.find(z => cx >= z.x0 && cx <= z.x1 && cz >= z.z0 && cz <= z.z1);
        nodes.push(Object.assign(q, { id: 'g' + n, name: zn ? zn.name : '庭', lv: 1, y: 0, h: 99, room: false, L: [] })); n++;
      }
      const G = nodes.filter(q => !q.room);
      for (let a = 0; a < G.length; a++) for (let b = a + 1; b < G.length; b++) {
        const p = G[a], q = G[b];
        if (Math.abs(p.x1 - q.x0) < .01 || Math.abs(q.x1 - p.x0) < .01) { const u0 = Math.max(p.z0, q.z0), u1 = Math.min(p.z1, q.z1); if (u1 - u0 >= 1.4) links.push({ t: 'door', a: p.id, b: q.id, p: [Math.abs(p.x1 - q.x0) < .01 ? p.x1 : p.x0, 0, (u0 + u1) / 2], ax: 'x', w: u1 - u0 }); }
        else if (Math.abs(p.z1 - q.z0) < .01 || Math.abs(q.z1 - p.z0) < .01) { const u0 = Math.max(p.x0, q.x0), u1 = Math.min(p.x1, q.x1); if (u1 - u0 >= 1.4) links.push({ t: 'door', a: p.id, b: q.id, p: [(u0 + u1) / 2, 0, Math.abs(p.z1 - q.z0) < .01 ? p.z1 : p.z0], ax: 'z', w: u1 - u0 }); }
      }
    }
    const NM = {}; for (const n of nodes) NM[n.id] = n;
    const inN = (n, x, z, m = .25) => x > n.x0 - m && x < n.x1 + m && z > n.z0 - m && z < n.z1 + m;
    const roomAt = (x, y, z) => { let best = null; for (const n of nodes) if (inN(n, x, z) && y >= n.y + .2 && (!best || n.y > best.y)) best = n; return best; };
    // the node a walker belongs to: the one it stands in, else the nearest within 2.5m (stepping stones, door frames)
    const nodeAt = (x, y, z) => { const n0 = roomAt(x, y, z); if (n0) return n0; let best = null, bd = 2.5;
      for (const n of nodes) { if (n.y > y - .35 || y - .5 - n.y > 1.5) continue; const d = Math.hypot(Math.max(n.x0 - x, 0, x - n.x1), Math.max(n.z0 - z, 0, z - n.z1)); if (d < bd) { bd = d; best = n; } } return best; };
    for (const s of stairs.concat(flights)) links.push({ t: 'stair', a: s.lo, b: s.hi, lo: s.lo, foot: s.foot, top: s.top, rect: s.rect });
    for (const l of MZ.links) links.push(l);
    for (const p of portals) {
      if (p.k === 'none' || p.nolink) continue;
      const r = p.r, ax = p.side === 'n' || p.side === 's' ? 'z' : 'x', pos = p.side === 'n' ? r.z0 : p.side === 's' ? r.z1 : p.side === 'w' ? r.x0 : r.x1, sd = inward(r, ax, pos);
      const pin = ax === 'x' ? [pos + sd * 1.5, r.y, p.u] : [p.u, r.y, pos + sd * 1.5], pout = ax === 'x' ? [pos - sd * 2.4, 0, p.u] : [p.u, 0, pos - sd * 2.4];
      const g = roomAt(pout[0], .5, pout[2]); if (!g || g.room) continue;
      if (p.k === 'flat') links.push({ t: 'door', a: r.id, b: g.id, p: ax === 'x' ? [pos, 0, p.u] : [p.u, 0, pos], ax, w: p.w });
      else links.push({ t: 'step', a: r.id, b: g.id, pin, pout });
    }
    for (const l of links) { if (NM[l.a] && NM[l.b]) { NM[l.a].L.push(l); NM[l.b].L.push(l); } }
    const PC = new Map();
    const HC = new Map();
    const hops = (a, b) => { const k = a + '>' + b; if (HC.has(k)) return HC.get(k); const D = new Map([[a, 0]]), q = [a];
      while (q.length) { const u = q.shift(); if (u === b) break; for (const l of NM[u].L) { const v = l.a === u ? l.b : l.a; if (!D.has(v)) { D.set(v, D.get(u) + 1); q.push(v); } } }
      const r = D.has(b) ? D.get(b) : 1e9; HC.set(k, r); return r; };
    const firstLink = (a, b) => {
      const k = a.id + '>' + b.id; if (PC.has(k)) return PC.get(k);
      const prev = new Map([[a.id, null]]), q = [a.id]; let found = null;
      while (q.length && !found) { const u = q.shift(); for (const l of NM[u].L) { const v = l.a === u ? l.b : l.a; if (prev.has(v)) continue; prev.set(v, [u, l]); if (v === b.id) { found = v; break; } q.push(v); } }
      let res = null; if (found) { let v = found; while (prev.get(v) && prev.get(v)[0] !== a.id) v = prev.get(v)[0]; res = prev.get(v)[1]; }
      PC.set(k, res); return res;
    };
    // the next point a walker should head for, from (fx,fy,fz) toward (gx,gy,gz); null = just walk straight
    // stair bodies (and the holes above them) stand in the middle of rooms: walk round them by a free corner
    const segHit = (ax, az, bx, bz, r) => { let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
      for (const [p, q] of [[-dx, ax - r.x0], [dx, r.x1 - ax], [-dz, az - r.z0], [dz, r.z1 - az]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
      return true; };
    const detour = (a, fx, fy, fz, t) => {
      if (!t) return t;
      for (const s of stairs) {
        if (fy < s.foot[1] - 1 || fy > s.top[1] + 1) continue;
        const lo = Math.abs(fy - s.foot[1]) < .7, hi = Math.abs(fy - s.top[1]) < .7;
        if (t === s.top && lo && Math.hypot(fx - s.foot[0], fz - s.foot[2]) < 1.6 || t === s.foot && hi && Math.hypot(fx - s.top[0], fz - s.top[2]) < 1.6) continue;   // taking this very flight
        const raw = s.rect, inG = (q, m) => fx > q.x0 - m && fx < q.x1 + m && fz > q.z0 - m && fz < q.z1 + m;
        if (inG(raw, .05)) continue;                                  // on it (or under it): handled elsewhere
        if (hi && inG(raw, .45) && t !== s.foot) return s.top;        // on the landing by the hole: step clear of it first
        const r = inG(raw, .45) ? grow(raw, .05) : grow(raw, .45);
        if (!segHit(fx, fz, t[0], t[2], r)) continue;
        const g = grow(s.rect, 1.1); let best = null, bd = 1e9;
        for (const [cx, cz] of [[g.x0, g.z0], [g.x1, g.z0], [g.x0, g.z1], [g.x1, g.z1]]) {
          if (a && !(cx > a.x0 + .3 && cx < a.x1 - .3 && cz > a.z0 + .3 && cz < a.z1 - .3)) continue;
          if (Math.hypot(cx - fx, cz - fz) < .6) continue;
          const d = Math.hypot(cx - fx, cz - fz) + Math.hypot(t[0] - cx, t[2] - cz) + (segHit(fx, fz, cx, cz, r) ? 50 : 0) + (segHit(cx, cz, t[0], t[2], r) ? 20 : 0);
          if (d < bd) { bd = d; best = [cx, fy, cz]; }
        }
        if (best) return best;
      }
      return t;
    };
    const step = (e, fx, fy, fz, gx, gy, gz) => { const a0 = nodeAt(fx, fy + .5, fz); return detour(a0, fx, fy, fz, step0(e, fx, fy, fz, gx, gy, gz) || (a0 ? [gx, gy, gz] : null)); };
    const step0 = (e, fx, fy, fz, gx, gy, gz) => {
      const a = nodeAt(fx, fy + .5, fz), b = nodeAt(gx, gy + .5, gz);
      // halfway up a flight: finish it first (stepping off the side runs into the rails)
      for (const t of stairs.concat(flights)) { const r = t.rect; if (fx > r.x0 - .2 && fx < r.x1 + .2 && fz > r.z0 - .2 && fz < r.z1 + .2 && fy > t.foot[1] + .3 && fy < t.top[1] + .4) { if (e) e._nv = null; return b && hops(t.hi, b.id) <= hops(t.lo, b.id) ? t.top : t.foot; } }
      if (!a || !b || a === b) { if (e) e._nv = null; return null; }
      if (!e._nv || e._nv.a !== a || e._nv.b !== b) e._nv = { a, b, l: firstLink(a, b), st: 0 };
      const l = e._nv.l; if (!l) return null;
      if (l.t === 'door') {
        const s = l.ax === 'x' ? Math.sign((a.x0 + a.x1) / 2 - l.p[0]) || 1 : Math.sign((a.z0 + a.z1) / 2 - l.p[2]) || 1, nx = l.ax === 'x' ? s : 0, nz = l.ax === 'x' ? 0 : s;
        const along = l.ax === 'x' ? fz - l.p[2] : fx - l.p[0], before = (l.ax === 'x' ? fx - l.p[0] : fz - l.p[2]) * s, ok = Math.max(.2, l.w / 2 - .8);
        const other = l.a === a.id ? NM[l.b] : NM[l.a];
        if (Math.abs(along) > ok + .5) { const c = Math.max(-ok, Math.min(ok, along)); return l.ax === 'x' ? [l.p[0] + nx * 1.4, a.y, l.p[2] + c] : [l.p[0] + c, a.y, l.p[2] + nz * 1.4]; }
        const c = Math.max(-ok, Math.min(ok, along));
        return l.ax === 'x' ? [l.p[0] - nx * 2, other.y, l.p[2] + c] : [l.p[0] + c, other.y, l.p[2] - nz * 2];
      }
      if (l.t === 'stair') {
        const inR = fx > l.rect.x0 - .3 && fx < l.rect.x1 + .3 && fz > l.rect.z0 - .3 && fz < l.rect.z1 + .3;
        if (a.id === l.lo) return inR || Math.hypot(fx - l.foot[0], fz - l.foot[2]) < .9 ? l.top : l.foot;
        return inR || Math.hypot(fx - l.top[0], fz - l.top[2]) < .9 ? l.foot : l.top;
      }
      const [p1, p2] = a.id === l.a ? [l.pin, l.pout] : [l.pout, l.pin];
      if (!e._nv.st && Math.hypot(fx - p1[0], fz - p1[2]) < 1) e._nv.st = 1;
      else if (e._nv.st) { const dx = p2[0] - p1[0], dz = p2[2] - p1[2], L = Math.hypot(dx, dz) || 1; if (Math.abs(((fx - p1[0]) * dz - (fz - p1[2]) * dx) / L) > 1.1) e._nv.st = 0; }   // drifted off the stone: line up again
      return e._nv.st ? p2 : p1;
    };
    const spot = id => { if (RM[id] && RM[id].spot) return RM[id].spot.slice(); const n = NM[id]; return [(n.x0 + n.x1) / 2, n.y, (n.z0 + n.z1) / 2]; };

    // =========================================================== the guards
    const TYP = () => { const u = R(); return lv >= 4 && u < .18 ? 'jonin' : lv >= 1 && u < .32 ? 'shino' : u < .55 + lv * .05 ? 'samu' : 'ashi'; };
    const patrol = (ids, type, pts) => { const P = pts || ids.map(spot), k0 = Math.floor(R() * P.length); info.guards.push({ type: type || TYP(), x: P[k0][0], y: P[k0][1], z: P[k0][2], path: P, pi: k0 }); };
    const postAt = (x, y, z, yaw, type) => info.guards.push({ type: type || TYP(), x, y, z, yaw, post: true });
    function guardsShiro() {
      const L = Math.max(2, lv);
      patrol(['ita1', 'tsume', 'hikae1', 'ido']); patrol(['bugu', 'ita1', 'shosho']); patrol(['an', 'aw', 'ae'], 'ashi');
      postAt(-16, 1.2, 12, Math.PI / 2, 'samu'); postAt(16, 1.2, -10, 0, 'ashi');
      patrol(['ohiroma', 'tsugi2', 'tsume2']); patrol(['bn', 'bw', 'bs', 'be']); postAt(-12, 7.4, -10, -Math.PI / 2); postAt(13, 7.4, -10, Math.PI);
      patrol(['yane', 'mono', 'teppo', 'bansho']); postAt(6, 13.4, 6, 0, 'yumi'); postAt(-14, 13.4, 9, Math.PI / 2, 'samu'); patrol(['cn', 'ce', 'cs', 'cw'], 'shino');
      patrol(['hikae4', 'dn', 'goza', 'ds']); postAt(9, 19.2, -6, -Math.PI / 2, 'samu'); postAt(-9, 19.2, -6, Math.PI / 2, L >= 3 ? 'jonin' : 'shino');
      postAt(-8, 24.8, -6, Math.PI / 2, 'samu'); postAt(-8, 24.8, 6, Math.PI / 2, 'shino'); postAt(1, 24.8, -7, Math.PI / 2, 'samu');   // 側近（五階から降りない）
    }
    if (SHIRO) guardsShiro();
    else if (MUGEN) guardsMugen();
    else if (MSH) guardsMShiro();
    else {
      patrol(['toza', 'shiki', 'shisha']); patrol(['h3', 'h2', 'h1']); patrol(['oiri', 'wata', 'nk']); patrol(['ita', 'jochu'], 'ashi'); patrol(['roka2', 'tsugi', 'kita2']);
      patrol(null, 'ashi', [[-8, 0, -12], [14, 0, 1], [-14, 0, -2]]);
      postAt(-22, 1.2, 20, 0); postAt(-15, 1.2, 28, -Math.PI / 2); postAt(34, 1.5, 8.2, 0, 'samu'); postAt(36, 14.7, -31.5, Math.PI / 4, 'mihari'); postAt(-48, -5, -27, Math.atan2(4.8, -4), 'ashi');
      if (lv >= 1) { patrol(['iri1', 'iri2', 'en2']); patrol(['kitakoro', 'butsu', 'oiri']); postAt(6, 8.2, -40, -Math.PI / 2); }
      if (lv >= 2) { patrol(null, 'ashi', [[-62, 0, -30], [-34, 0, -48], [-34, 0, -20]]); patrol(['kura', 'kura2']); postAt(40, 1.5, 8.2, 0, 'samu'); }
      if (lv >= 3) { patrol(['kita2', 'yag2']); patrol(['shoin', 'shinjo', 'butsu']); }
      if (lv >= 4) { patrol(null, 'shino', [[12, 0, 49], [58, 0, 30], [58, 0, -10]]); postAt(-1.5, 1.2, 33, Math.PI, 'samu'); }
      if (kind === 'ansatsu') {
        const p = info.lordP; info.guards.push({ type: 'yaku', x: p[0], y: p[1], z: p[2], yaw: 0, post: true, target: true });
        info.guards.push({ type: lv >= 3 ? 'jonin' : 'samu', x: p[0] - 4.5, y: RM[lordIn].y, z: p[2] + 4, yaw: 0, post: true }); info.guards.push({ type: 'samu', x: p[0] + 4.5, y: RM[lordIn].y, z: p[2] + 4, yaw: 0, post: true });
      }
      if (kind === 'kyushutsu' && keyIn === 'toza') postAt(-25, 1.2, 31, Math.PI * .8, 'samu');
    }

    // =========================================================== the way in (and out): the back door of the kitchen
    if (SHIRO) { info.spawn = [0, 1.25, 19]; info.spawnYaw = Math.PI; info.exit = [0, 1.2, 20.4]; }
    else if (MUGEN) { const r = MZ.start, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2; info.spawn = [x, r.y + .05, z]; info.spawnYaw = Math.atan2(-x, -z); info.exit = [x, r.y, z];
      const g = MZ.gate.st; info.mugen.gate = { rect: g.rect, y0: MY(4), y1: MY(5), foot: g.foot, top: g.top }; info.mugen.kekkai = { y: MY(5) - .3, A: MA }; info.mugen.Y = [0, 1, 2, 3, 4, 5].map(MY); info.mugen.FH = MFH; info.mugen.A = MA; info.mugen.G = MG; info.mugen.W = MW; info.mugen.shou = MZ.shou;
      info.mugen.blocks = MZ.blocks.map(b => ({ q: b.q, yb: b.yb, yt: b.yt, name: b.r.name, linked: b.linked })); }
    else if (MSH) { const MS = MZ.ms; info.spawn = MS.spawn || [0, 1.05, 0]; info.spawnYaw = MS.spawnYaw || 0; info.exit = info.spawn.slice(); }
    else { info.spawn = [-52, .05, 33]; info.spawnYaw = Math.PI; info.exit = [-52, 0, 34.4]; }
    info.rooms = rooms.filter(r => !r.bare).map(r => ({ id: r.id, name: r.name, lv: r.lv, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y }));
    info.stairsMap = stairs.map(s => ({ lv: RM[s.lo].lv, x0: s.rect.x0, x1: s.rect.x1, z0: s.rect.z0, z1: s.rect.z1 }));
    info.floorOf = floorOf; info.FL = SHIRO ? ['地下', '一階', '二階', '三階', '四階', '五階'] : MUGEN ? ['下', 1, 2, 3, 4, 5].map((v, i) => i ? `${5 * (opt.ku | 0) + i}階` : '下') : ['地下', '一階', '二階', '三階']; info.floors = SHIRO || MUGEN ? [1, 2, 3, 4, 5] : MSH ? [1] : [0, 1, 2, 3];
    if (MSH) info.FL = ['下', `${info.mugen.N}階`, '天井裏']; info.shiro = SHIRO;
    info.nav = {
      roomAt: (x, y, z) => roomAt(FX * x, y, z),
      step: (e, fx, fy, fz, gx, gy, gz) => { const r = step(e, FX * fx, fy, fz, FX * gx, gy, gz); return r && [FX * r[0], r[1], r[2]]; },
      nodes, links, NM, firstLink: (a, b) => firstLink(NM[a], NM[b]), stairs
    };
    for (const k in TR) ctx.R && ctx.R(TR[k].p, TR[k].uv, k);
    // mirror everything handed out
    if (FX < 0) {
      const fp = a => { if (a) a[0] = -a[0]; }, fr = q => { const t = q.x0; q.x0 = -q.x1; q.x1 = -t; };
      info.hides.forEach(h => { fp(h.p); fp(h.eye); fp(h.out); h.yaw = -h.yaw; });
      info.dons.forEach(d => { fp(d.p); fp(d.a); fp(d.b); });
      info.fusuma.forEach(d => fp(d.p)); info.lamps.forEach(l => fp(l.p)); info.coins.forEach(fp);
      info.guards.forEach(g => { g.x = -g.x; if (g.yaw != null) g.yaw = -g.yaw; if (g.path) g.path = g.path.map(p => [-p[0], p[1], p[2]]); });
      fp(info.scroll); fp(info.key); fp(info.lordP); if (info.cage) { fp(info.cage.p); fp(info.cage.door); }
      { const b = info.cageBox, t = b[0]; b[0] = -b[1]; b[1] = -t; }
      fp(info.spawn); fp(info.exit); info.spawnYaw = -info.spawnYaw;
      fr(info.pond); info.rooms.forEach(fr); info.zones.forEach(fr); info.uguisu.forEach(fr); info.stairsMap.forEach(fr);
    }
    info.mirror = FX;
    return info;
  }

  window.YashikiMap = { build, floorOf };
})();

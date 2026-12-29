# 閃迅（せんじん）— 開発メモ

スマホのブラウザで遊ぶ3D忍者アクション。クナイを投げてその位置へワープし、空中と地上を高速で移動しながら戦う。
目的は「7時間のフライト中、オフラインで夢中になれるゲーム」。作者は個人開発で、このファイルの決まりを毎回守ること。

**このファイルには「決まり」と「どこに何があるか」だけを書く。** 今の仕様は docs/spec.md、経緯・変えた理由・やめた形は docs/changelog.md、案は docs/ideas.md、資料の一覧は docs/README.md。

## 作者と進め方の前提

- 作者は日本人。**返答は日本語**で、短く、結論から。専門用語は言い換えるか一言で説明する。
- 作者は**iPhoneのみ**で遊ぶ・確認する（PCはWindows、Macなし）。操作は**タッチだけ**で成立させる（キーボードはデバッグ用）。
- **横画面専用**。縦向きでは「横向きにしてください」の画面で止める。
- 公開先は **GitHub Pages**：https://nakamura-g.github.io/senjin/ （リポジトリ nakamura-G/senjin、`main` ブランチのルート）。
  作者はホーム画面に追加したWebアプリを**タスクキルして開き直す**だけで更新を受け取る。この流れを壊さないこと。
- 作業は `main` に直接コミットしてプッシュしてよい。コミットの作者は `nakamura-G <nakamura-G@users.noreply.github.com>`。
- claude.ai のArtifact（作品ページ）版は**使わない・更新しない**。
- デザイン判断は任されている（「良いと思う方向に」）。ただし大きな見た目の変更は、実装前に案を見せる。
- 報告で docs/ideas.md（や他の資料）に触れるときは、**どの節のどの項目か（例「ideas.md 1r の末尾『作者の意見（4回目）』」）と、その中身の要約**を書く。ファイル名だけでは作者が見つけられない。
- ゲームの名前は**閃迅（せんじん）**。リポジトリ・公開のURL・保存の鍵（`senjin-…`）・キャッシュ名も `senjin`。前の `senku-…` の保存は起動の最初（index.html の `<head>` の小さなスクリプト）で `senjin-…` へ写す（新しい方が無い時だけ。古い方は消さない）。
- このゲームはネットに一切頼らずに動くこと（ライブラリもフォントも同梱。フォントは `fonts/` の日本語4書体）。

## トークン節約ルール
- 必要なファイルだけを読み込むこと。
- プロジェクト全体の再調査を避けること。
- 既に把握している仕様を再確認しないこと。
- ファイル全体ではなく必要な部分だけ読むこと。
- コマンド出力は必要な情報だけ取得すること。
- 修正後のコード全文を回答に貼り付けないこと。
- 作業完了後は変更点とテスト結果だけ簡潔に報告すること。

## 毎回の手順（ゲームを変えてプッシュする前に必ず）

1. `python3 tools/bump.py 1.24`（次の版の数字）… `index.html` の `Ver x.y`（タイトル右下。作者はこれで更新を確認する）・`sw.js` の `VERSION = 'senjin-vNN'`・読み込む部品の `?v=NN` を、まとめて同じ番号に上げる。手で1つだけ変えない。
2. `.js`・`.bin` を足したら `sw.js` の `FILES` にも足す（`?v=` は自動で付く）。
3. 構文チェック：`node --check chars.js`（ほかの .js も）、`index.html` 内のメインスクリプトも（`python3 -c` で `<script>` を抜き出して `node --check`）。数秒。
4. 起動の確認：`python3 tools/shot.py '[["click","#go"],["wait",800]]'` で最後に `error box: none`（約15秒。宣言前の `let` など、起動しなくなる誤りを拾う）。見た目や動きを変えたら、同じ shot.py でスクリーンショットを撮って目で確認する（本物の three.js で描画するので THREE の使い方の誤りも見つかる）。
5. docs/changelog.md に版の項目を足す（何を・なぜ）。新しい案・やめた案は docs/ideas.md へ。仕様が変わった所は docs/spec.md を書き換える（経緯は書かない）。このファイルは決まりやファイル構成が変わった時だけ。
6. 作者への報告は「何ができるようになったか」中心に。確認した内容も一言添える。

**その部分を変えたときだけ**（時間がかかるので毎回はしない）：
- `python3 tools/check_update.py`（約2分）… `sw.js` の中身（版の数字以外）・`manifest.webmanifest`・読み込むファイルの増減・更新や再読み込みの処理を変えたとき。GitHub Pagesの10分キャッシュを再現し、開き直し1回で新しい版になり、オフラインでも起動するか。**ALL OK 必須**。
- `python3 tools/check_kasumi.py`（約20秒）… 霞野（kuni.js の `kasumi`・台地・櫓）や、動きの制限（`SK`・クナイ・跳）を変えたとき。奥義の巻が崖・櫓の上にあるか、祠の柱を覚える前の技で登れるか。**ALL OK 必須**。
- `python3 tools/check_michi.py`（約15秒）… 道筋のあるステージ（kuni.js の `michi1`〜`michi4`、道 `route`・岩の幕・跳ね板・抜け穴・風・古地図と試しの門）や、動きの制限を変えたとき。覚えた技ごとにどこまで行けるか、宝箱が床の上か、霞野の祠の柱を技なしで登れるか。**ALL OK 必須**。
- `python3 tools/check_layout.py`（約1分半）… タイトル画面のHTML・CSSを変えたとき。全iPhone横画面サイズで「はじめる」が画面内に収まり押せるか。**ALL OK 必須**。

md だけの変更は 1〜4 不要。

### 試験用の道具

`window.__P`＝プレイヤー、`window.__cam([yaw,pitch])`＝視点、`window.__G`＝中身（試験用コピーにだけ付く）。`__G.ev('式')` でメインスクリプトの中の何でも読める・呼べる（例 `__G.ev("setChar('taka')")`）。主なもの：
`enterHub()`、`startRun(任務)`、`talk()`、`hurt()`、`save`、`hub`、`talkSpot`、`renderer`、`stageClear()`、`openPick()`、`kill(e)`、`runEnd(win)`、`run`、`stageInfo`、`enemies`、`SC`（術符のLv）、`sealGet()`、`makeCarrier(e,id)`、`panelMaki()`、`panelShop()`、`damage`、`stunE`、`sealO`、`sealEv`、
国：`enterKuni(key)`、`kuni`、`step(n,dt)`（更新だけをn回）、`spawnFoe`、`spawnLord`、`siteDone`、`objDone`、`panelMap`、`panelBoard`、`fieldEnd`、`TH`、
雲城の城内：`goJonai()`（読み込みから）、`ysk.info.u.X(設計図のx)`。
天梯：`enterSora(種)`、`sora`（`.K`＝天守の外の情報、`.door`＝門）、`enterYashiki(null,true)`＝天守の中（`ysk.lord`＝城主）、`skyEnd(how)`、`pl`・`rig`（撮影でプレイヤーを隠すとき）。
無間城：`enterYashiki(null,false,区画)`、`goMugen(区画)`、`ysk.mu`（区画の状態）・`ysk.mugen`（生成の情報）、`mugenObj()`、`mugenNext()`、`mugenEnd(how)`、`mugenFire()`、`panelMugen()`。
屋敷：`enterYashiki(key)`、`ysk`、`yskHide(h)`、`yskUnhide()`、`yskPeekDoor(d)`、`yskTalk`、`yskEnd`、`panelYMap`、`yskDon`、`wallNear`、`kakureOn`、`toggleProne`、`cast`、`fbox`、`yFaces`、`Pk`（＝P.kakure）。
shot.py では「はじめの話」は出ない。

```
python3 tools/shot.py '[["click","#go"],["wait",800],["js","(()=>{__P.pos.set(0,25,0);__cam([1.57,0.1]);return 1})()"],["down"," "],["wait",900],["shot","/tmp/glide.png"]]'
python3 tools/shot.py '[["click","#go"],["wait",800],["shot","/tmp/hud.png"]]' 568x320   # 一番小さいiPhone横画面
python3 tools/shot.py '[["click","#go"],["wait",800],["js","__G.stageClear()"],["wait",300],["shot","/tmp/pick.png"]]' 568x320   # 術符の3択
```

キー操作（デバッグ用）：WASD移動、矢印で視点、Space跳（空中でもう一度押すと凧）、J斬（甲賀は押し続けで分銅）、K投（弓は押している間が狙い）、L飛、U技、Q替、H固有の技（鷹匠は鷹）、B起爆（甲賀）、F術、G分、Shift駆、C伏、Z隠れ身、E話す、Esc メニュー。

## ファイル構成

- `index.html` … ゲーム本体（HTML/CSS/メインスクリプトが1ファイル）。メインスクリプトは `try{...}catch` で包まれ、エラーはタイトル画面の赤枠に出る。
- `sato.js` … 閃の里（拠点）の地図。`window.SatoMap.build(ctx)` が箱（当たり判定つき）と飾りを置き、施設の位置・村人の道・的当ての的を返す（隠し小判の場所 `coins` も返すが今は使わない）。
- `kuni.js` … 国の生成。`KuniMap.build(ctx,key)`：高さマップ（4m格子、`TH(x,z)`）、川・湖、道、拠点、本城、木・岩（`coins` は今は使わない）。6つの国（`DEFS`、`ORDER`）＋メインの霞野（`DEFS.kasumi`、`core:1`、`fixed`＝隠れ家・城・川・6拠点・台地 `mesas` の位置が固定。`ORDER` には入れない）。霞野では奥義の巻 `info.okugi`、宝箱 `info.chests`、祠の岩の柱 `info.steps`、物見櫓 `monomi`、見張り→鐘番・足軽の一部→大盾、赤柵砦に甲賀の牢（`si.koga`）と赤熊の場所（`si.boss`）。
  道筋のあるステージ（`DEFS.michi1`〜`michi4`、`stage:1〜4`、`fixed.route`＝道の点 `[x,z,床,幅]` の列（1点だけの道も可）。道の外は急な崖と台地、`L.inRoute(x,z)`＝道の端からの距離。`fixed.sky`＝空のステージ：道の外は深い谷底）。`isles`（島）・`curtains`（岩の幕）・`towers`（岩の棚）・`holes`（低い抜け穴）・`winds`（強風の帯）・`drafts`・`air`・`fences`・`pads`・`gates`・`camps`・`chizu`（古地図）・`trial`（試しの門）・`goal`。谷の見た目（崖の小さな木・草むら、滝 `info.wfalls`、脇道の足跡）もここ。城は無い（`info.castle.none`）。
- `sora.js` … 天梯の生成。`SoraMap.build(ctx,{seed,season})`：決まった並びの浮島（でこぼこの輪郭 `outline`、芝・土・地層の岩・苔・垂れた根を頂点色で、当たりは輪郭の内側の帯 `strips`）、雲海から立つ岩の柱（`cliff`）、吊り橋、櫓、小屋、頂上の台地と**天守**（`tenshu`＝当たりと各階、`keepArt`＝外観）。道筋 `route`、砦 `camps`、空の敵 `air`、札箱 `fuda`、滝 `falls`、季節 `season` を返す。
- `yashiki.js` … 屋敷の生成。`YashikiMap.build(ctx,{seed,kind,lv,plan})`。部屋・階段・屋根（`ctx.R`）・庭・塀・門、襖・どんでん返し・隠れ場所・行灯・見張り・道（`nav`）を返す。`plan:'shiro'` は天梯の天守の中（5階、`info.floorOf` の段の高さも別）。`plan:'mugen'`（`ku`＝区画）は無間城の1区画（`planMugen`・`mugenExtras`・`furnishMugen`・`guardsMugen`、返すのは `info.mugen`）。`plan:'mshiro'`（`fi`＝区画の中の階）は無間城・城の層の1階（`MFLOORS`＝間取り3つのデータ、`planMShiro`・`furnishMShiro`・`guardsMShiro`）。階段の段は1つの当たりの箱（`NB`）。調査は docs/plan-yashiki.md。
- `foes.js` … 人型の敵（足軽・侍・役人・弓兵・見張り・鐘番（光る鐘と撞木）・大盾（大きな木の盾）・焙烙担ぎ（背中の壺）・鉄砲足軽（火縄銃）・伝令（母衣）・煙使い（腰の壺）・鎖網使い（回す鎖網）・犬使い（引き綱）・火矢櫓の弓兵（矢筒）・敵の忍・上忍）、猟犬（`dog()`、四つ足）、空の敵（凧忍・式神・鬼火）、城主（6種）・侍大将の赤熊（`akakuma`）・鈴蘭（`suzuran`）・城主の鬼灯玄蕃（`genba`）。部位ごとに頂点色で1メッシュ。`Foes.build(type)`。
- `chars.js` … 4キャラの関節つき3Dモデルと手続き的アニメーション。`window.NinjaRig.build(key, look)` → `rig.update(dt, state)` / `rig.play(action)`。
- `kumo.js` … 「雲城の谷」（作者の絵のイメージのステージ）。`Kumo.load()`→`textures()`→`stage(add)`、主人公 `Kumo.hero()`（NinjaRig と同じ使い方）、敵 `Kumo.foe('kasa'|'kasaY'|'kasaO')`、専用シェーダー（画面の色をそのまま出す）、紫の軌跡 `streak`。index.html 側は `goKumo`・`enterKumo`・`kumoTick`・`kumoEnd`（天梯の仕組みを借り、`sora.kumo`・`run.kumo` が印）。
  城内（`Kumo.jonai`、`Kumo.loadJo`）の見た目もここ。
  形・色・当たり・敵の場所は `tools/kumo/` で作る：`chibi.py`（体 → art/kumo-chars.bin）、`tex.py`（筆あと・葉・雲・空の絵）→ `stage.py`（谷 → art/kumo-stage.bin、約30秒）。要るもの：numpy scipy scikit-image fast-simplification shapely mapbox_earcut opencv と gcc。体だけ見るのは `view.py`。
- `jonai.js` … 雲城の城内（3階の隠密、Ver 1.23〜）の当たり・部屋・見張り・敵の道。元は作者の設計図 `tools/kumo/castle_geometry.json`（**形はこの座標だけを元にする**。全体を同じ1.55倍）→ `tools/kumo/jonai.py` → `art/kumo-jonai.bin`。index.html 側は `goJonai`・`enterJonai`・`joTick`（屋敷の仕組みを借り、`ysk.jo`・`run.jo` が印）。
- `gfx.js` … 見た目の仕上げ（`three.min.js` の直後に読む）。`Gfx.toonize(mat)`（キャラ・敵の2段の陰影＋縁の光、`SENJIN_TOON`）、`Gfx.outline(root)`（輪郭線＝裏返しの殻）、`Gfx.render`（後処理：ブルーム・色調整・周辺減光、MSAA）、画質 `Gfx.q`／`Gfx.setQ`（`senjin-gfx`）、`Gfx.perf`（自動で画質を下げる）。
  **今は全部止めている**（`PLAIN = true`、作者の指示 Ver 1.00）。戻すと背景の陰影も `lights_physical_pars_fragment` の差し替えで全体に効く。計画は docs/plan-graphics.md。
- `art/` … 手続き的モデリング（画像なし・頂点色）。`kit.js`＝道具（`ArtKit`：rbox・lathe・tube・blob・roof（寄棟 `hip`）・`builder`）、`nature.js`＝木・岩・植え込み（`ArtNature`）、`arch.js`＝建物・小物（`ArtArch`：`house`・`hipRoof`・`gate`・`torii`・`stall`・`bridge` など）、`ninja.js`＝キャラの服と村人・鷹（`ArtNinja`、鷹は `hawk({fold})`・羽ばたき `hawkFlap`）。方針は docs/art-direction.md。
  里では sato.js が `ctx.art`（`artPut`）で置き、`artBake()` が材質×64m区画ごとに1メッシュへまとめる。当たり判定は見えない箱（`{ghost:true}`、隠れ身用に材質だけ持つ）。天梯の浮島・天守は sora.js が ArtKit で作る。国・屋敷・敵はまだ旧来の見た目。
- `nuno.js` … 隠れ身の術の布（`Nuno.make`、布の物理）。壁の色を写す `wallShot`・体の形 `NUNO_B`・呼び出しは index.html。
- `ui.js` … 画面の部品（`window.UI`。気づかれた合図 `UI.sight` もここ）：墨の刷毛・判子の絵（SVG）、舞台の大きさ（`UI.fit`）、押した時の関数（`UI.f(fn)`）、部品（`screen`・`fuda`・`masu`・`inkan`・`sumib`・`kofuda`・`need`・`mat`・`shu`・`notice`）、武器の絵 `UI.wIcon(種類,{mei,bg})`。どの画面を出すかはメインスクリプト。
- `fonts/` … 同梱の日本語フォント（SIL OFL、`OFL.txt`）。ゲームで使う字だけに絞ってある。**画面に新しい漢字を足したら `python3 tools/fonts.py`**（足りない字を足して作り直す。`--check` で確かめるだけ）。元のフォントは `tools/.fontsrc/`（無ければ GitHub の google/fonts から取る）。
- `three.min.js` … three.js r128 を同梱（オフライン起動のため。差し替えない）。
- `sw.js` … オフライン用。ページ本体はネット優先で `cache:'no-store'`、それ以外はキャッシュ優先。扱うのはゲーム本体のファイルだけ（`docs/`・他サイト・Range付きは素通し）。
- `manifest.webmanifest`、アイコン類 … ホーム画面アプリ（全画面・横向き）。アイコンは作者の絵（元は docs/design/icon-src.png）を縮めただけの物。**作者の絵の色・形は勝手に直さない**（角を塗るなどで絵が変わる）。
- `godot/` … iOSアプリ化に向けたGodot 4.8版の土台（Web版とは別物。GitHub Pagesに関係しない）。決まり（Godotの版・プロジェクト設定・オートロード・Bundle ID com.nakamurag.senjin は変えない、GDScriptだけ）は godot/README.md。`test/update.pck` は差し替え確認用（Ver 0.02）。Web版の作業では読まない。
- `docs/` … 資料（一覧は docs/README.md）。`docs/concept-for-ai.md` は他のAIに相談するための説明で、仕様が大きく変わったら更新する。プレイ動画 `docs/media/gameplay.mp4` は `tools/record.py`（1/30秒ずつ時計を進めて撮る。台本はJSON）。
- `art/yuru-koga.js`・`art/yuru-kuno.js` … ゆるキャラの体（`window.Yuru.koga`／`.kuno`：点・色・骨の重み・表情。**作者が Blender で作ったモデル**。形と色は勝手に直さない）。元は tools/blender/yuru/ の `.blend`・`.glb`、変換は `python3 tools/blender/yuru/export.py`（新しいキャラは中の `LIST` に足す。骨と表情の名前は同じにしてもらう）。chars.js の `yuruBuild`・`yuruTune`（動きの手直し・表情・髪や鉢巻のなびき）、大きさなどキャラごとの数字は `YC`。絵を貼ったモデル（甲賀V3）は陰影なしでそのまま出し、場所の明るさは `NinjaRig.env`。
- `art/kuno-mesh.js` … 前のくノ一の体（作者が Meshy で作った原型）。**Ver 1.29 からゲームでは読み込まない**（docs/design/kuno-blender/rig.html だけが使う）。作り直しは tools/blender/meshy/（README.md に順番）。
- `tools/blender/kuno.py` … Blender（クラウドの `pip install bpy`）でくノ一の試作モデルを作り .glb を書き出す。見るページは docs/design/kuno-blender/（前の試作。ゲームには入れていない）。
- `tools/` … チェック用スクリプト（Playwright＋ヘッドレスChrome。`/usr/bin/google-chrome` がなければPlaywright同梱のChromium）。`No module named playwright` と出たら `pip install playwright`（ブラウザは入れ直さない）。

## 仕様（docs/spec.md）

今のゲームの仕様（操作・攻撃・武器・キャラの差・隠密・水・メインの進行・各ステージ・無間城・乱戦・画面・里・国・屋敷・旅・天梯・ビルド・見た目・メニュー・キャラの見た目とキャラデザの進め方）は **docs/spec.md**。
**必要な節だけ読む**（目次は `grep -n '^##' docs/spec.md`、節の中は `grep -n` で探す）。仕様を変えたら spec.md の該当の所を書き換える。

spec.md の中の、守る決まり：
- 新しい範囲攻撃は `clr(o,e)` を通す（壁・閉じた襖ごしに当てない）。
- 新しい画面の関数は `navW` で包む。844×390 と 568×320 で撮り、字が板からはみ出していないか確かめる。言い回しはポップにせず忍の言葉で。
- 今後のデバッグ用ボタンはメニューのデバッグに足す。
- 鷹の `HAWK_INF` は試作のあいだだけ true（本番は false＝約7秒・待ち15秒）。`save.lineUp`（施設の人を並べる）は作者が「もういい」と言ったら既定をオフに。
- 輪郭線は細い物・半透明・加算・揺れものに付けない。
- 屋敷は本当の迷路にしない（部屋どうしをよくつなぎ、同じ形の部屋を並べない）。天梯の島の並びは決まった1つ。無間城は毎回ちがう並び・天井裏なし。乱戦の敵は虫・小さい敵なし、空の敵を半分以上。
- キャラの顔：目の光は両目とも同じ側、キラキラ目にしない、口布の上端に線や部品を付けない、男性はつり目にせず太い眉で鋭さを出す。新しいキャラデザは案を見せて選んでもらってから 3D（chars.js）に入れる。

## 体験版（Ver 1.21〜、今は切ってある）

- Ver 1.23 から `index.html` の `DEMO=false`（作者の指示でデバッグモード）。`true` に戻すと体験版：一 霞野・二 赤柵の谷だけ、デバッグ・fps・旧い遊び・無間城・乱戦は隠れ、タイトル右下の版の表示を5回たたくとデバッグが開く（`senjin-dbg`）。仕様は docs/spec.md の「体験版」。

## はまりどころ（守ること）

- CSSで `display` を指定した要素は `hidden` 属性が効かない → `[hidden]{display:none!important}` を消さない。
- タイトル画面は説明が増えるとボタンがはみ出す。ゲーム用に `touchmove` を止めているのでスクロールもできない。説明は「操作説明」ボタンの右パネル（`#howto`）へ。スクロール可能なのは `#howto` と `#menu .panel` と画面の `.scrl`（`#dlg .scrl`）だけ。
- `let`/`const` を宣言前に使うと起動しない（例：凧の紐 `kStr`、札箱の材質 `fbM` は `MSM` より前）。スクリプトは上から順に実行される前提で並べる。
- Service Worker は「ページ本体はネット優先・`no-store`」でないと、GitHub Pagesの10分キャッシュで更新が届かない。新しい版が入ったらタイトル画面のときだけ1回自動で再読み込みする。
- 画面は新しいのに部品（`kumo.js` など）が古い、という混ざりが起きうる（Ver 1.23 で城内に入れなかった原因）→ 部品は `?v=番号` で取り、`sw.js` は番号が同じ物だけ渡す。画面を fetch のたびに保存しない。`kumo.js` の `.bin` も `VQ` で同じ番号を付ける。消さない。
- Service Worker はゲーム本体のファイル以外（`docs/`・他サイト・Range付き）に触らない（動画が開けなくなる）。
- iOSは回転・復帰直後に古い画面の大きさを返す → `fitView` がキャンバスの実際の大きさに合わせる（resize・回転・pageshow・復帰・visualViewport のたびに数回＋0.4秒ごと）。
- ダブルタップで iOS が拡大・ページをずらす → `touchend` の2回目（350ms以内）の既定の動きを止め（ボタン・スクロールする所は除く）、`dblclick`・`gesture*` を止め、ずれたら `scrollTo(0,0)`。body は `position:fixed`。消さない。
- iPhoneのSafariは要素の全画面表示に非対応。全画面はホーム画面アプリで実現している。
- 地面の高さ `groundY(p)` は**物のすぐ上（1.5m）から下へ**探す（上から探すと天守の上の階・小屋の屋根に乗る）。焙烙玉・撒菱・投網・導火線・岩槍が使う。
- 押しっぱなしの扱い（投げの狙い・弓の狙い `aim.id`・スティック・長押し）は、離した合図を取りこぼすと固まる。指を全部離したとき（`touchend` で残りの指0）に必ず解く。狙い中にもう一度「投」を押すとその場で投げて解く（`aimEnd`）。メニュー「≡」は押した瞬間（`pointerdown`）に開く（`click` は別の指が触れていると来ないことがある）。
- タイトルの版の表示（`#ver`）は `env(safe-area-inset-*)` の内側に置く（ダイナミックアイランド・画面の角の丸み）。
- `frame()` の経過時間は**負にしない**（rAF の時刻が `last` より前になることがある）。

## 決まっていること・まだやらないこと

- **案はすべて docs/ideas.md に書き残す**（作者の指示）：作者の案・Claudeの案・思いつき・やめた案。新しい案が会話に出たらその回のうちに追記。やめた案は消さずに「やめた」へ移し理由を書く。作ったら ✅。
- 作者の方向性：**ビルドで極端に強くなる**のを楽しみの中心の一つに。ただし今はまだ極端に強くする要素は作らない。
- 言葉：効果つきの手裏剣・属性の刀などは**武器**。**装備**は防具・身につける物で、**一旦なし**。巻物棚（パズル）はやらない。
- **まだやらない（作者の指示待ち）**：装備。
- **メインの設計は docs/plan-core.md**（作者が方針と骨組みを決定、2026-12-14。詳細のたたき台は docs/core/）。今の国・天下絵図・屋敷の密命・腕試しの旅・天梯などのクエストはデバッグ扱いで、削除してこの設計で1から作る予定。日替わりの仕組みは入れない。
- 作者の返事待ちの案（くわしくは docs/README.md と ideas.md）：武器のドロップと育ち（plan-gear / plan-build）、続けたくなる仕組み（plan-motivation）、無限に遊べる設計（ideas.md 1k：遠征・乱世の格・天梯）、ワープを活かした戦闘（瞬身連斬・位置交換・変わり身）。

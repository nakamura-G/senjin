# docs の案内

開発の決まりはリポジトリ直下の `CLAUDE.md`、今の仕様は [spec.md](spec.md)。ここは資料の一覧と、それぞれの状態。

| ファイル | 中身 | 状態 |
|---|---|---|
| [spec.md](spec.md) | 今のゲームの仕様（CLAUDE.md から移した） | 仕様が変わったら書き換え |
| [changelog.md](changelog.md) | 版ごとの変更と理由（経緯・やめた形） | 新しい版のたびに追記 |
| [ideas.md](ideas.md) | すべての案の一覧（作者・Claude・思いつき・やめた案） | 案が出たらその回に追記 |
| [concept-for-ai.md](concept-for-ai.md) | 他のAIに相談するための説明書 | 仕様が大きく変わったら更新 |
| [plan-roguelite.md](plan-roguelite.md) | ローグライト化（地形の自動生成・旅・里） | ✅ Ver 0.20〜0.21 で実装。今は「腕試しの旅」 |
| [plan-gameplay.md](plan-gameplay.md) | 敵の種類・地ごとの目的の調査（Ver 0.23） | 一部は国（plan-main）で実装。残りは返事待ち |
| [plan-motivation.md](plan-motivation.md) | 長く続けたくなる仕組み（Ver 0.24） | 🟡 返事待ち |
| [plan-gear.md](plan-gear.md) | 武器とビルドで極端に強くなる（Ver 0.25） | 🟡 返事待ち。言葉は plan-build.md を優先 |
| [plan-build.md](plan-build.md) | 武器・装備・巻物・術符の全体像（Ver 0.26） | 巻物・術符は Ver 0.27 で実装。装備は一旦なし |
| [plan-main.md](plan-main.md) | メインの進行と忍者らしい任務 | ✅ Ver 0.30〜0.38 で実装（国・天下絵図） |
| [plan-core.md](plan-core.md) | **メイン設計**：成長し続け、何度でも挑戦したくなる忍者アクション（2026-12-14）。骨組みの決定・全体の絵・作る順番 | 🟡 方針と骨組みは作者決定。中身はたたき台 |
| [core/](core/) | メイン設計の詳細：world（遠征・領地・霞野）／growth（位・移動の技・里の再建）／loot（武器・巻物・忍具の案）／enemies（敵・備え）／endless（無間城など） | 🟡 たたき台。忍具は作者が選ぶ |
| [plan-ui.md](plan-ui.md) | UIの作り直し：スプラトゥーン レイダースと任天堂のUIの分析、閃迅での形（2026-12-14） | 🟡 返事待ち（コスト制・見た目の方向・見本） |
| [plan-stage.md](plan-stage.md) | 道筋のあるステージ：レイダースのステージの分析と、覚えた動きごとのステージ（霞野・赤柵の谷・鬼灯の湖）（2026-12-15） | ✅ Ver 0.76 で3つ、Ver 0.77 で空の「天狗の峰」・抜け穴・古地図の試練（城下の作り直しは次） |
| [plan-yashiki.md](plan-yashiki.md) | 屋敷の調査とゲームへの置き換え | ✅ Ver 0.41 で実装 |
| [plan-graphics.md](plan-graphics.md) | グラフィックの大幅な向上（調査と改修計画、Ver 0.43後） | 第1段は ✅ Ver 0.44。残り（水・地形・顔・術）は 🟡 |
| [art-direction.md](art-direction.md) | 見た目の全面刷新（形のデザイン）の方針と3案。3Dの案は [concept3d/](concept3d/) | 🟡 作者の返事待ち |
| [design/mugen.html](design/mugen.html) | 無間城の中の構造図（区画の積み重なり・1フロアの設計図と断面図・組み立て方）（2026-12-15） | 🟡 たたき台。作者の返事待ち |
| [design/mugen-shiro.html](design/mugen-shiro.html)・[二](design/mugen-shiro2.html)・[三](design/mugen-shiro3.html) | 無間城・城の層の間取り3つ（城の階／大広間の階／奥の院の階）。データは design/mugen-floor-shiro*.js（2026-12-16） | ✅ Ver 0.83 でゲームに入れた |
| design/ | キャラデザの一覧（`tools/design/make_sheet.py` で作る） | 決定稿あり |
| media/ | プレイ動画（`tools/record.py` で撮る） | |

plan-*.md は「その時点のたたき台」。中の「返事待ち」は書いた時点のもので、今の状態は上の表と ideas.md を見る。

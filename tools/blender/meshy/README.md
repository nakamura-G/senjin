# くノ一（Meshy の原型 → ゲームの体）

作者が Meshy AI で作った原型（.blend、約68MB・リポジトリには入れない）に、作者のイラストから色を塗り、
chars.js の関節で動かせる形にして `art/kuno-mesh.js` を書き出す道具。作業フォルダ（どこでもよい）で順に実行する。

| 順 | ファイル | すること | 入力 → 出力 |
|---|---|---|---|
| 0 | `0_prep.py` | Blender（`pip install bpy`）で読み、5万面ほどに減らし、向きと大きさ（身長1.77m・正面+Z）をそろえる | 原型.blend → k50.npz |
| 1 | `1_front.py` | 正面から描いた深さ（見えるかどうかの判定用）と、合わせ用の格子つきの絵 | k50.npz, ref.png → zbuf.npz（ref.png は ref.jpg を png にした物＝作者のイラスト） |
| 2 | `2_paint.py` | 原型の正面の画素をイラストへ合わせ（目印21点の薄板スプライン）、色を7つの区分（髪・肌・赤・布・縄・革・草鞋）に分けて塗る。見えない所は面に沿って近い色。部位ごとの決まり（肌になれる所、背中の赤など）で直す | → k50c.npz |
| 3 | `3_landmarks.py` | 関節の位置（肩・肘・手首・股・膝・足首など） | → lm.npy |
| 4 | `4_skin.py` | 骨ごとの重み（骨の線分への距離＋部位の制限＋なめらかに） | → skin.npz |
| 5 | `5_face.py` | イラストの顔から目・口を切り出し、眉は描き直して、顔に貼る絵（透明つき） | ref.png → facetex.png |
| 6 | `6_export.py` | 全部を数字の列にして `art/kuno-mesh.js`（頭の向きの直し `yaw`・`pit` もここ） | → art/kuno-mesh.js |

`../npz2glb.py` は途中の形を .glb にして docs/design/kuno-blender/ の見るページで確かめる時に使う（`?m=ファイル&nofit`）。
動きの確認は docs/design/kuno-blender/rig.html（ゲームと同じ `NinjaRig.build('kuno')`）。

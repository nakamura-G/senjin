# くノ一（Meshy の色つき原型 → ゲームの体）

作者が Meshy AI で作った色つきの原型（.blend、約100MB・リポジトリには入れない）を減らし、
chars.js の関節で動かせる形（骨の重み）にして `art/kuno-mesh.js` を書き出す道具。作業フォルダで順に実行する。

| 順 | ファイル | すること | 入力 → 出力 |
|---|---|---|---|
| 0 | `0_prep.py` | Blender（`pip install bpy`）で読み、**顔（頭の前の箱の中）は元のまま**、体と髪は1/10に減らす（2回に分けて）。体の向き（引数の角度で回す、今は22°）と大きさ（身長1.77m・正面+Z）をそろえる。色の絵を tex_Image_0.png などに書き出す | `python 0_prep.py 原型.blend tf.npz 0.1 22`（Blender の python で） |
| 1 | `1_view.py` | 絵の色で正面・横などから描く（関節の位置を目で拾う用） | `t50.npz out.png 0,90,180,-90` |
| 2 | `2_landmarks.py` | 関節の位置（肩・肘・手首・股・膝・足首など。正面の絵の格子から拾った数字が中に書いてある） | `t50.npz lm.npy` |
| 3 | `3_skin.py` | 骨ごとの重み（骨の線分への距離＋部位の制限＋なめらかに）。頭は顎まで（高さ1.43より上）頭の骨だけ | `t50.npz lm.npy skin.npz` |
| 4 | `4_export.py` | 絵の継ぎ目で点を分け、全部を数字の列にして `art/kuno-mesh.js`（色の絵2048・凹凸の絵1024）。頭の向きの直し（横 `yaw`・下 `pit`、原型は頭が少し横と下を向いている） | `tf.npz skin.npz tex_Image_0.png 0.25 0.2` |

減らす割合（0_prep.py の3つめの引数）は原型の細かさで変える：約100MBの原型は `0.1`、約5.5万面の軽い原型（2026-12-21 の .blend、約17MB。Ver 1.19 で使った物）は `0.6`。
同じ立ち方の原型なら、角度 22° と 2_landmarks.py の数字はそのまま使える。色と凹凸の絵（tex_Image_0.png・tex_Image_2.png）は .blend の中の絵を取り出して作業フォルダに置く。Windows では `python -X utf8` で動かす。

動きの確認は docs/design/kuno-blender/rig.html（ゲームと同じ `NinjaRig.build('kuno')`。`?yaw=&pit=` で頭の向きを試せる）。

# 閃迅 Godot版（土台）

iPhoneアプリ化の手順書「閃迅 Godot版 iPhoneアプリ化 手順書」に沿って作った土台のプロジェクト。

## 固定した値（次にMacを使うまで変えない）

| 項目 | 値 |
| --- | --- |
| Godot | 4.8-stable（標準版・.NETではない） |
| アプリ名 | 閃迅 |
| Bundle ID | com.nakamurag.senjin |
| 画面の向き | 横（センサーで左右回転） |
| レンダラー | Mobile |
| 最初に開くシーン | res://main.tscn |
| オートロード | Boot（res://Boot.gd）だけ |
| アイコン | res://icon.png（1024×1024。nakamura-G/senjin の docs/design/icon-src.png を縮めただけ。色・形は変えない） |
| Team ID | （Macで調べて記入：          ） |

## 更新の仕組み

- `Boot.gd` が起動時に `user://update.pck` を読み込み、中身を上書きする。
- 画面左上に `Ver` と `update.pck: yes/no` が出るので、差し替えが効いたか目で確かめられる。
- 版を上げるときは `main.gd` の `VERSION` を変えてから update.pck を書き出す。

## update.pck の書き出し

Godotの「プロジェクト」→「エクスポート」→ iOS を選び「PCK/ZIPのエクスポート」→ `build/update.pck`。

コマンドの場合：

```
Godot_v4.8-stable_win64.exe --headless --path . --export-pack "iOS" build/update.pck
```

## テスト用の update.pck

`test/update.pck` は表示だけ `Ver 0.02` にした物。Macで土台のアプリ（Ver 0.01）をiPhoneに入れたあと、これを入れて表示が 0.02 に変われば差し替えの仕組みが動いている（手順書 3-11）。

## 守ること

- Godotのバージョン、プロジェクト設定、オートロードの一覧、Bundle ID は変えない。
- 常駐させたい仕組みはオートロードにせず、main.tscn の子ノードにする。
- C# は使わない（GDScriptだけ）。

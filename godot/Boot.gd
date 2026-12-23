extends Node
## 起動時に user://update.pck があれば読み込み、ゲームの中身を上書きする（手順書 2-4）。
## このファイルとオートロードの一覧は、Macで土台のアプリを作ったあとは変えられない。

const UPDATE_PATH := "user://update.pck"

## update.pck を読み込めたら true（タイトル画面の表示に使う）
var update_loaded := false

func _init() -> void:
	if FileAccess.file_exists(UPDATE_PATH):
		update_loaded = ProjectSettings.load_resource_pack(UPDATE_PATH)
		print("update.pck 読み込み: ", update_loaded)

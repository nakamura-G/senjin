extends Node3D
## 閃迅 Godot版・土台の確認用シーン。
## Macでの動作確認（手順書 3-10）と、中身の差し替えテスト（3-11）に使う。
## 本番のゲームは今後このシーンを作り替えていく（ファイル名 res://main.tscn は変えない）。

## 画面の左上に出す版。update.pck を作るたびに上げる。
const VERSION := "0.01"

const SAVE_PATH := "user://save.json"

var taps := 0
var info: Label
var box: MeshInstance3D

func _ready() -> void:
	_load_save()
	_build_world()
	_build_ui()
	_refresh()

func _process(delta: float) -> void:
	box.rotate_y(delta * 0.8)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch and event.pressed:
		taps += 1
		_save()
		_refresh()

func _build_world() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.55, 0.68, 0.82)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.6, 0.65, 0.75)
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.glow_enabled = true
	env.environment = e
	add_child(env)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -30, 0)
	sun.shadow_enabled = true
	add_child(sun)

	var cam := Camera3D.new()
	cam.position = Vector3(0, 2.2, 5)
	cam.look_at_from_position(cam.position, Vector3(0, 0.8, 0))
	add_child(cam)

	var ground := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(30, 30)
	ground.mesh = pm
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.36, 0.42, 0.3)
	ground.material_override = gm
	add_child(ground)

	box = MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(1.2, 1.2, 1.2)
	box.mesh = bm
	box.position = Vector3(0, 1.0, 0)
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.75, 0.12, 0.12)
	box.material_override = m
	add_child(box)

func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	info = Label.new()
	info.position = Vector2(24, 20)
	info.add_theme_font_size_override("font_size", 30)
	info.add_theme_color_override("font_outline_color", Color.BLACK)
	info.add_theme_constant_override("outline_size", 6)
	layer.add_child(info)

func _refresh() -> void:
	var pck := "update.pck: yes" if Boot.update_loaded else "update.pck: no"
	info.text = "SENJIN  Ver %s\n%s\nTap count (saved): %d" % [VERSION, pck, taps]

func _save() -> void:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"taps": taps}))

func _load_save() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null:
		return
	var data = JSON.parse_string(f.get_as_text())
	if typeof(data) == TYPE_DICTIONARY:
		taps = int(data.get("taps", 0))

extends Node3D

const ICE = Color("00e5ff")
const GOLD = Color("ffb800")
const PINK = Color("ff3d91")
const VIOLET = Color("994bff")
const INK = Color("171529")
var ultra := false
var hero := CharacterBody3D.new()
var suit := Node3D.new()
var camera := Camera3D.new()
var stats := Label.new()
var axes_label := Label.new()
var clock := 0.0
var bridge: Object
var materials := {}
var cover: Array[Node3D] = []

func material(color: Color, lit: bool) -> StandardMaterial3D:
	var key := color.to_html() + str(lit)
	if not materials.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		if ultra or not lit:
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		materials[key] = m
	return materials[key]

func block(parent: Node, pos: Vector3, size: Vector3, color: Color, lit := false, solid := false) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.material_override = material(color, lit)
	parent.add_child(visual)
	visual.position = pos
	if solid:
		var body := StaticBody3D.new()
		var collider := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collider.shape = shape
		body.add_child(collider)
		visual.add_child(body)
	return visual

func _ready() -> void:
	var config := ""
	if OS.has_feature("android") and Engine.has_singleton("KetickInput"):
		bridge = Engine.get_singleton("KetickInput")
		config = bridge.kartConfig()
		ultra = bridge.ultraLite()
	elif "--bowling" in OS.get_cmdline_user_args() or "--hunt" in OS.get_cmdline_user_args():
		config = JSON.stringify({"names":["Nova"],"game":"bowl3d" if "--bowling" in OS.get_cmdline_user_args() else "hunt3d"})
	elif "--kart" in OS.get_cmdline_user_args():
		config = '{"names":["Pilot"]}'
	ultra = ultra or "--ultra" in OS.get_cmdline_user_args()
	if ultra:
		# Android can ignore window-size flags. Render one 720p viewport and
		# stretch its output instead of allocating a native 4K 3D target.
		var window := get_window()
		window.content_scale_size = Vector2i(1280,720)
		window.content_scale_mode = Window.CONTENT_SCALE_MODE_VIEWPORT
		window.msaa_2d = Viewport.MSAA_DISABLED
		window.msaa_3d = Viewport.MSAA_DISABLED
		window.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
		Engine.max_fps = 30
	if not config.is_empty():
		set_physics_process(false)
		set_process(false)
		for unused in [hero,suit,camera,stats,axes_label]:
			unused.free()
		var opts = JSON.parse_string(config)
		if ultra:
			opts.ultra = true
			opts.lite = true
		if opts.get("game") in ["bowl3d","hunt3d"]:
			add_child(preload("res://club.gd").new(opts,bridge))
		else: add_child(preload("res://kart.gd").new(opts,bridge))
		return
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_color = Color("b0ccff")
	sun.light_energy = 1.6
	sun.shadow_enabled = false
	add_child(sun)
	sun.visible = not ultra
	var env := Environment.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("bca4ff")
	env.ambient_light_energy = 0.68
	camera.environment = env
	add_child(camera)
	camera.fov = 56
	build_arena()
	build_player()
	follow()
	var hud := CanvasLayer.new()
	add_child(hud)
	var title := Label.new()
	title.text = "  K   /   NEON ARENA     +     3D DEMO  "
	title.add_theme_color_override("font_color", ICE)
	title.add_theme_font_size_override("font_size", 21)
	title.position = Vector2(32, 26)
	hud.add_child(title)
	hud.add_child(stats)
	stats.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	stats.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	stats.position += Vector2(-36, 28)
	stats.add_theme_font_size_override("font_size", 16)
	var hint := Label.new()
	hud.add_child(hint)
	hint.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	hint.position = Vector2(42, 663)
	hint.text = "HOST    /    TOUCH STICK        •        BACK    /    LOBBY" if OS.has_feature("android") else "ARROWS    /    MOVE        •        ESC    /    EXIT"
	hud.add_child(axes_label)
	axes_label.position = Vector2(42,58)
	axes_label.add_theme_color_override("font_color",GOLD)
	for label in [title, stats, hint, axes_label]:
		label.add_theme_constant_override("outline_size", 6)
		label.add_theme_color_override("font_outline_color", Color("09090f"))
	if OS.has_feature("android"):
		if not Engine.has_singleton("KetickInput"):
			get_tree().quit(1)
			return
		bridge = Engine.get_singleton("KetickInput")
		bridge.arenaReady()

func build_arena() -> void:
	block(self, Vector3(0,-0.25,0), Vector3(32,0.5,32), Color("292249"), true, true)
	for i in range(-16,17,2):
		block(self, Vector3(i,0.005,0), Vector3(0.027,0.01,32), Color("51408e"))
		block(self, Vector3(0,0.005,i), Vector3(32,0.01,0.027), Color("51408e"))
	for side in [-1,1]:
		for axis in [Vector3.RIGHT, Vector3.BACK]:
			var p: Vector3 = axis * side * 16
			var size: Vector3 = Vector3(32,1,32) - axis*31.5
			block(self, p + Vector3.UP*0.5, size, INK, true, true)
			block(self, p + Vector3.UP, size + Vector3(0,-0.9,0), VIOLET)
		for z in [-11,-2,7]:
			var center := Vector3(side * (4 if z != -2 else 8), 0.85, z)
			var tint := ICE if side < 0 else PINK
			var crate := Node3D.new()
			add_child(crate)
			crate.position = center
			cover.append(crate)
			block(crate,Vector3.ZERO,Vector3(3,1.7,3),Color("453860"),true,true)
			for y in [-0.7,0.5]:
				block(crate,Vector3.UP*y,Vector3(3.02,0.09,3.02),tint)
			for x in [-1,1]:
				block(crate,Vector3(x,0,1.51),Vector3(0.16,0.66,0.04),tint).rotation.z = -0.5
		for z in range(-14,15,4):
			block(self,Vector3(1.3*side,0.02,z),Vector3(0.12,0.02,1.45),GOLD)
		# Twin illuminated pylons frame the far skyline.
		for i in range(3):
			var x: float = side*(6.2+i*2)
			block(self,Vector3(x,4,-16),Vector3(1,8,1),INK,true)
			block(self,Vector3(x,4,-15.48),Vector3(0.22,7,0.04),VIOLET)
	if ultra: return
	for i in range(-15,16):
		var height := 2 + (i*i*11+7*i+53)%7
		block(self,Vector3(i*3,height*0.5,-35),Vector3(2.8,height,4),Color("241447"))
		block(self,Vector3(i*3-1,height*0.5,-32.95),Vector3(0.06,height,0.1),Color("6635b1"))
	for i in range(15):
		var y := (i-7)*0.52
		block(self,Vector3(0,7.6+y,-23),Vector3(2*sqrt(16-y*y),0.28+0.023*i,0.1),PINK.lerp(GOLD,i/14.0))
	var sky := MultiMeshInstance3D.new()
	var stars := MultiMesh.new()
	stars.transform_format = MultiMesh.TRANSFORM_3D
	var tile := BoxMesh.new()
	tile.size = Vector3(0.075,0.075,0.075)
	tile.material = material(Color("b9a2ff"),false)
	stars.mesh = tile
	stars.instance_count = 170
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	for i in stars.instance_count:
		stars.set_instance_transform(i,Transform3D(Basis(),Vector3(rng.randf_range(-48,48),rng.randf_range(6,25),-48)))
	sky.multimesh = stars
	add_child(sky)
	var sign := Label3D.new()
	sign.text = "K E T I C K"
	sign.font_size = 130
	sign.pixel_size = 0.018
	sign.position = Vector3(0,2.45,-15.5)
	sign.modulate = ICE
	add_child(sign)

func build_player() -> void:
	add_child(hero)
	hero.position = Vector3(0,0.02,11)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.46
	capsule.height = 2.0
	collision.shape = capsule
	collision.position.y = 1
	hero.add_child(collision)
	hero.add_child(suit)
	var shell := Color("e5edff")
	block(suit,Vector3(0,1,0),Vector3(0.7,0.78,0.5),shell,true)
	block(suit,Vector3(0,1.72,0),Vector3(0.91,0.68,0.73),INK,true)
	block(suit,Vector3(0,1.75,0),Vector3(0.94,0.12,0.75),ICE)
	block(suit,Vector3(0,2,0),Vector3(0.86,0.18,0.7),shell,true)
	block(suit,Vector3(0,1,0.27),Vector3(0.54,0.58,0.22),INK,true)
	block(suit,Vector3(0,1,0.39),Vector3(0.26,0.22,0.05),GOLD)
	for side in [-1,1]:
		block(suit,Vector3(side*0.51,1.04,0),Vector3(0.25,0.6,0.4),VIOLET,true)
		block(suit,Vector3(side*0.51,0.7,0),Vector3(0.22,0.1,0.34),ICE)
		block(suit,Vector3(side*0.21,0.48,0),Vector3(0.32,0.36,0.4),INK,true)
		block(suit,Vector3(side*0.21,0.28,0),Vector3(0.28,0.09,0.35),ICE)
	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 0.71
	torus.outer_radius = 0.76
	torus.rings = 28
	torus.ring_segments = 6
	ring.mesh = torus
	ring.material_override = material(ICE,false)
	hero.add_child(ring)
	ring.position.y = 0.06

func follow() -> void:
	var target := hero.position + Vector3.UP*1.5
	var eye := hero.position + Vector3(0,4.4,7.2)
	# Hide foreground cover only. Collision remains active.
	for crate in cover:
		var offset := crate.position - hero.position
		crate.visible = not (abs(offset.x) < 2.1 and offset.z > 0 and offset.z < 4.9)
	camera.position = eye
	camera.look_at(target + Vector3(0,0.23,-2))

func drive(input: Vector2, delta: float) -> void:
	var direction := input.limit_length()
	hero.velocity = Vector3(direction.x,0,direction.y)*7
	hero.move_and_slide()
	if direction.length_squared() > 0.01:
		suit.rotation.y = lerp_angle(suit.rotation.y,atan2(-direction.x,-direction.y),min(1.0,delta*13))
	follow()

func unpack(value: int) -> Vector2:
	return Vector2.ZERO if value == 0 else Vector2((value >> 8)-100,(value & 255)-100)/100.0

func _physics_process(delta: float) -> void:
	var axes := unpack(bridge.readStick()) if bridge else Input.get_vector("ui_left","ui_right","ui_up","ui_down")
	drive(axes,delta)

func _process(delta: float) -> void:
	clock += delta
	suit.position.y = 0.06*sin(clock*3)
	if Engine.get_process_frames() % 15 == 0:
		axes_label.text = "INPUT    X %+.2f    Y %+.2f" % [hero.velocity.x/7,hero.velocity.z/7]
		stats.text = "%d FPS   /   %.1f ms   /   %d resources   /   %d draws" % [Engine.get_frames_per_second(),delta*1000,Performance.get_monitor(Performance.OBJECT_RESOURCE_COUNT),Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)]
	if Input.is_action_just_pressed("ui_cancel"):
		get_tree().quit()

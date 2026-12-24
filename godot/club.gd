extends Node3D
const Sports = preload("res://sports.gd")
const Hud = preload("res://club_hud.gd")
const PAINT = preload("res://race.gd").PAINT
const SKY = "00e5ff"
const GOLD = "ffbc23"
const PINK = "ff388a"
var sim: Sports
var bridge: Object
var ultra := false
var cam := Camera3D.new()
var hud := Hud.new()
var models := []
var ball: Node3D
var stage := Node3D.new()
var lite: bool
var reduced: bool
var mute: bool
var elapsed := 0.0
var mats := {}
var tone := AudioStreamPlayer.new()
var last := 0
var podium := false
var winners := []
var drag := Vector2.ZERO
var offline_demo := false

func _init(config: Dictionary, plugin: Object):
	sim = Sports.new(config.names,config.game=="bowl3d")
	bridge = plugin
	ultra = config.get("ultra",false)
	lite = config.get("lite",false)
	reduced = config.get("motion",false)
	mute = config.get("mute",false)

func part(parent: Node, pos: Vector3, dims: Vector3, tint: String, shape := "box") -> MeshInstance3D:
	var obj := MeshInstance3D.new()
	var mesh: PrimitiveMesh
	match shape:
		"orb":
			mesh = SphereMesh.new()
			mesh.radial_segments = 10 if ultra else 16
			mesh.rings = 5 if ultra else 8
		"cone","tube":
			mesh = CylinderMesh.new()
			mesh.top_radius = 0.0 if shape=="cone" else 0.5
			mesh.bottom_radius = 0.5
			mesh.height = 1
			mesh.radial_segments = 8 if ultra else 12
		_: mesh = BoxMesh.new()
	if not mats.has(tint):
		var m := StandardMaterial3D.new()
		m.albedo_color = Color(tint)
		m.roughness = 0.38
		if ultra or tint in [SKY,GOLD,PINK,"bb88ff","fff5be"]:
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mats[tint] = m
	obj.mesh = mesh
	obj.material_override = mats[tint]
	parent.add_child(obj)
	obj.position = pos
	obj.scale = dims
	return obj

func lane():
	for x in ([0] if ultra else [-6,0,6]):
		part(stage,Vector3(x,-0.18,-8),Vector3(5.8,0.3,26),"170f3c")
		for j in 9:
			part(stage,Vector3(x+(j-4)*0.44,-0.06,-8),Vector3(0.437,0.12,26),["714789","885597"][j%2] if x==0 else "302460")
		for side in [-1,1]:
			part(stage,Vector3(x+side*2.5,0,-8),Vector3(0.1,0.1,26),SKY if x==0 else PINK)
			for j in 7:
				part(stage,Vector3(x+side*2.76,0.02,-3*j),Vector3(0.16,0.06,1),GOLD)
	for i in range(-3,4):
		part(stage,Vector3(i*0.48,0.02,-7+abs(i)*0.45),Vector3(0.14,0.02,0.35),GOLD,"cone").rotation.x = -PI/2
	for i in (4 if lite else 7):
		var z := -21-i*1.6
		var w := 9.0-i*0.85
		for side in [-1,1]:
			part(stage,Vector3(side*w,3,z),Vector3(0.17,9,0.3),[SKY,PINK][i%2]).rotation.z = -side*0.25
		part(stage,Vector3(0,7.35,z),Vector3(2*w+2.3,0.18,0.3),[SKY,PINK][i%2])
	part(stage,Vector3(0,3,-32),Vector3(5,5,0.2),GOLD,"orb")
	for j in 10:
		var p := Node3D.new()
		stage.add_child(p)
		models.append(p)
		part(p,Vector3(0,0.41,0),Vector3(0.54,0.91,0.54),"fbfaff","orb")
		part(p,Vector3(0,0.85,0),Vector3(0.24,0.54,0.24),"fffaff","tube")
		for y in [0.86,0.96]: part(p,Vector3(0,y,0),Vector3(0.26,0.06,0.26),PINK,"tube")
		part(p,Vector3(0,1.16,0),Vector3(0.36,0.42,0.36),"ffffff","orb")
	ball = part(stage,Vector3.ZERO,Vector3.ONE*0.78,SKY,"orb")
	for x in [-0.1,0.1]:
		part(ball,Vector3(x,0.39,0.28),Vector3.ONE*0.12,"070d29","orb")
	part(ball,Vector3(0,0.24,0.422),Vector3.ONE*0.14,"070d29","orb")

func ghost(parent: Node, i: int) -> Node3D:
	var g := Node3D.new()
	parent.add_child(g)
	var tint: String = ["b3fff6","ffc8ed","ccbcff"][i%3]
	part(g,Vector3(0,0.1,0),Vector3(1.28,1.43,1.1),tint,"orb")
	part(g,Vector3(0,-0.24,0),Vector3(1.26,0.56,1.08),tint,"tube")
	for j in [-1,0,1]:
		part(g,Vector3(j*0.39,-0.48,0.14),Vector3(0.48,0.48,0.8),tint,"orb")
	for s in [-1,1]:
		part(g,Vector3(s*0.23,0.2,0.52),Vector3(0.18,0.32,0.1),"120b2c","orb")
		part(g,Vector3(s*0.23,0.26,0.57),Vector3.ONE*0.06,"fff5be","orb")
		part(g,Vector3(s*0.39,-0.01,0.43),Vector3(0.18,0.08,0.08),PINK,"orb")
		part(g,Vector3(s*0.67,-0.12,0),Vector3(0.48,0.3,0.4),tint,"orb").rotation.z = s*0.6
	part(g,Vector3(0,-0.06,0.55),Vector3(0.13,0.12,0.08),"231345","orb")
	if i%3==1:
		part(g,Vector3(0,0.77,0),Vector3(1,0.1,1),"41215c","tube")
		part(g,Vector3(0,1.04,0),Vector3(0.74,0.65,0.74),"48245e","cone").rotation.z = -0.25
	if i%3==2: part(g,Vector3(0,0.94,0),Vector3(0.9,0.06,0.9),GOLD,"tube")
	return g

func manor():
	part(stage,Vector3(6,4,-7),Vector3(3.6,3.6,0.35),"fff5be","orb")
	for i in (18 if lite else 70):
		part(stage,Vector3(sin(i*23.4)*11,cos(i*12.9)*5,-8),Vector3.ONE*0.04,"bb88ff")
	part(stage,Vector3(0,-5,-3),Vector3(30,1.8,9),"283060")
	for j in range(-2,3):
		var x := j*3.0
		var h := 6.0-absi(j)*1.17
		part(stage,Vector3(x,h/2-4,-4),Vector3(3,h,2),"41235d")
		part(stage,Vector3(x,h-2.55,-4),Vector3(4.9,3.2,4),"633385","cone")
		part(stage,Vector3(x,h-4,-4),Vector3(3.2,0.13,2.4),"bb88ff")
		for s in [-1,1]:
			for k in (2 if h>4 else 1):
				var y := h-5.25-k*1.65
				part(stage,Vector3(x+s*0.78,y,-2.95),Vector3(0.62,1.14,0.16),GOLD)
				part(stage,Vector3(x+s*0.78,y,-2.82),Vector3(0.08,1.2,0.08),"300d44")
				part(stage,Vector3(x+s*0.78,y,-2.82),Vector3(0.68,0.08,0.08),"300d44")
	part(stage,Vector3(0,-3,-2.7),Vector3(1.45,2.9,0.44),"26142f")
	for s in [-1,1]:
		for i in 6:
			part(stage,Vector3(s*(5.6+i),-2.8,-1),Vector3(2.8,4+2*sin(i),2),"191139","cone")
	for i in 6: models.append(ghost(stage,i))

func _ready():
	add_child(stage)
	add_child(cam)
	cam.current = true
	var sun := DirectionalLight3D.new()
	sun.shadow_enabled = false
	add_child(sun)
	sun.visible = not ultra
	sun.rotation_degrees = Vector3(-38,-32,0)
	sun.light_energy = 1.5
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("221449" if sim.bowling else "26144a")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("dccaff")
	env.ambient_light_energy = 0.54
	cam.environment = env
	if sim.bowling:
		lane()
	else:
		cam.projection = Camera3D.PROJECTION_ORTHOGONAL
		cam.size = 12
		cam.position = Vector3(0,0,12)
		manor()
	var canvas := CanvasLayer.new()
	add_child(canvas)
	canvas.add_child(hud)
	hud.game = self
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(tone)
	refresh()
	if bridge: bridge.arenaReady()

func beep(freq: float):
	if mute: return
	var wave := AudioStreamWAV.new()
	wave.format = AudioStreamWAV.FORMAT_8_BITS
	wave.mix_rate = 12000
	var data := PackedByteArray()
	data.resize(2048)
	for i in data.size():
		data[i] = int(sin(TAU*i*freq/12000)*(1-i/2048.0)*42)&255
	wave.data = data
	tone.stream = wave
	tone.play()

func results():
	podium = true
	stage.visible = false
	cam.projection = Camera3D.PROJECTION_PERSPECTIVE
	cam.position = Vector3(0,4,11)
	cam.look_at(Vector3(0,2,0))
	for i in (0 if ultra else (12 if lite else 50)):
		var light := part(self,Vector3(10*sin(i*44.0),3+4*cos(i*1.65),-4),Vector3(0.06,0.18,0.08),[SKY,PINK,GOLD][i%3])
		light.rotation.z = i*0.7
	for i in range(-5,6):
		part(self,Vector3(i*1.5,0,-1),Vector3(0.025,0.04,14),"bb88ff")
		part(self,Vector3(0,0,i*1.5),Vector3(16,0.04,0.025),"bb88ff")
	winners = range(sim.names.size())
	winners.sort_custom(func(a,b): return sim.scores[a]>sim.scores[b] or (sim.scores[a]==sim.scores[b] and a<b))
	for i in mini(3,winners.size()):
		var x: float = [0,-3,3][i]
		var y := 2.6-i*0.6
		var hue: String = [GOLD,SKY,PINK][i]
		part(self,Vector3(x,y/2,0),Vector3(2.9,y,2),"533281")
		part(self,Vector3(x,y,0),Vector3(2.95,0.14,2.1),hue)
		if sim.bowling:
			var trophy := ball.duplicate()
			add_child(trophy)
			trophy.position = Vector3(x,y+0.8,0)
			trophy.rotation = Vector3.ZERO
			trophy.scale = Vector3.ONE*1.5
			var paint := StandardMaterial3D.new()
			paint.albedo_color = Color(PAINT[winners[i]])
			trophy.material_override = paint
		else: ghost(self,i).position = Vector3(x,y+0.86,0)
	beep(880)

func refresh():
	if sim.complete:
		if not podium: results()
	elif sim.bowling:
		var d := clampf(sim.ball.y,0,13) if sim.rolling and not reduced else 0.0
		cam.position = Vector3(0,3.5,5-d*0.68)
		cam.look_at(Vector3(0,0,-6-d*0.85))
		ball.position = Vector3(sim.ball.x,0.39,-sim.ball.y) if sim.rolling else Vector3(0,0.39,0)
		ball.rotation.x = -sim.ball.y/0.39
		var color: String = PAINT[sim.turn]
		if not mats.has(color):
			var m := StandardMaterial3D.new()
			m.albedo_color = Color(color)
			mats[color] = m
		ball.material_override = mats[color]
		for i in 10:
			var p = sim.pins[i]
			models[i].visible = not p.get("counted",false)
			models[i].position = Vector3(p.pos.x,0.2*p.fall,-p.pos.y)
			models[i].rotation.x = -p.fall*PI/2
	else:
		for i in models.size():
			var g = models[i]
			g.visible = i<sim.ghosts.size() and sim.ghosts[i].sleep==0
			if g.visible:
				var v: Vector2 = sim.ghosts[i].pos
				g.position = Vector3(v.x*0.08,-v.y*0.045,0)
				if not reduced: g.rotation.z = 0.15*sin(sim.ticks*0.06+i)
	if last!=sim.sound and not podium:
		last = sim.sound
		beep(180 if sim.bowling else (720 if sim.flash else 330))
	hud.queue_redraw()

func _process(dt):
	if podium: elapsed += dt
	refresh()

func _physics_process(_dt):
	if offline_demo or sim.complete: return
	if bridge:
		for i in sim.names.size():
			var v: int = bridge.readAction(i)
			sim.online[i] = v>0
			if v>0: sim.input(i,v>>17,((v>>8)&255)-100,(v&255)-100,(v&65536)!=0)
	sim.step()
	if bridge and (sim.ticks%6==0 or sim.complete): bridge.raceUpdate(sim.snapshot())

func _input(e):
	if bridge or offline_demo: return
	if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:
		if e.pressed: drag = e.position
		elif sim.bowling and drag.y-e.position.y>30:
			sim.input(0,sim.epoch,clampi(roundi((e.position.x-drag.x)/2),-100,100),clampi(roundi((drag.y-e.position.y)/3),10,100),true)
	if not sim.bowling and (e is InputEventMouseButton or e is InputEventMouseMotion):
		sim.input(0,sim.epoch,roundi((e.position.x-640)/4.8),roundi((e.position.y-360)/2.7),e is InputEventMouseButton and e.pressed)

func _unhandled_key_input(e):
	if e.pressed and (e.keycode==KEY_ESCAPE or (podium and e.keycode in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE])): get_tree().quit()

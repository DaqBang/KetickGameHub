extends Node3D

const Race = preload("res://race.gd")
const Hud = preload("res://race_hud.gd")
const CYAN = Color("00e5ff")
const PINK = Color("ff2986")
const LIME = Color("ffce39")
const NIGHT = Color("120f2a")
var race: Race
var bridge: Object
var low := false
var ultra := false
var cam := Camera3D.new()
var models := []
var target := -1
var frame := 0
var podium := false
var hud: Control
var building := true
var batches := {}
var shapes := {}
var mats := {}
var test_feed := false

func _init(config: Dictionary, plugin: Object):
	race = Race.new(config.names)
	bridge = plugin
	ultra = config.get("ultra",false)
	low = config.get("lite",false)

func paint(color: Color, lit := false) -> StandardMaterial3D:
	var key := color.to_html()+str(lit)
	if not mats.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		if ultra or not lit: m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		mats[key] = m
	return mats[key]

func part(parent: Node, pos: Vector3, size: Vector3, color: Color, lit := false, wheel := false) -> MeshInstance3D:
	var v := MeshInstance3D.new()
	var key := str(size)+str(wheel)
	if not shapes.has(key):
		if wheel:
			var tube := CylinderMesh.new()
			tube.radial_segments = 8 if ultra else 12
			tube.top_radius = size.x
			tube.bottom_radius = size.x
			tube.height = size.y
			shapes[key] = tube
		else:
			var box := BoxMesh.new()
			box.size = size
			shapes[key] = box
	v.mesh = shapes[key]
	v.material_override = paint(color,lit)
	parent.add_child(v)
	v.position = pos
	if building:
		var id := key+color.to_html()+str(lit)
		if not batches.has(id): batches[id] = []
		batches[id].append(v)
	return v

func bake_scenery():
	# Combine repeated static geometry without coupling independently moving karts.
	for group in batches.values():
		if group.size()<3: continue
		var multi := MultiMesh.new()
		multi.transform_format = MultiMesh.TRANSFORM_3D
		multi.mesh = group[0].mesh
		multi.instance_count = group.size()
		var visual := MultiMeshInstance3D.new()
		visual.multimesh = multi
		visual.material_override = group[0].material_override
		add_child(visual)
		for i in group.size():
			multi.set_instance_transform(i,group[i].global_transform)
			group[i].queue_free()
	batches.clear()

func place(s: float, lane := 0.0) -> Node3D:
	var node := Node3D.new()
	add_child(node)
	node.position = race.point(s,lane)
	node.look_at(node.position+race.tangent(s))
	return node

func text3(parent: Node3D, value: String, pos: Vector3, color: Color, scale_px: float):
	var label := Label3D.new()
	label.text = value
	label.position = pos
	label.font_size = 68
	label.modulate = color
	label.outline_size = 9
	label.pixel_size = scale_px
	parent.add_child(label)

# A single strip per surface, independent of track length.
func ribbon(left: float, right: float, y: float, color: Color, height := 0.0):
	var mesh := ImmediateMesh.new()
	mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP,paint(color))
	for i in 385:
		var s := i*race.length/384
		mesh.surface_add_vertex(race.point(s,left)+Vector3.UP*y)
		mesh.surface_add_vertex(race.point(s,right)+Vector3.UP*(y+height))
	mesh.surface_end()
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	add_child(visual)

func circuit():
	ribbon(-8.2,8.2,0,Color("302d51"))
	for side in [-1,1]:
		var hue := CYAN if side<0 else PINK
		ribbon(side*7.2,side*8.2,0.016,Color("644fb4"))
		ribbon(side*6.9,side*7.05,0.022,hue)
		ribbon(side*8.2,side*8.2,0,NIGHT,0.83)
		ribbon(side*8.2,side*8.2,0.75,hue,0.13)
		ribbon(side*8.1,side*8.35,0.88,hue)
		ribbon(side*8.2,side*8.2,-2.4,Color("181435"),2.4)
		ribbon(side*2.9,side*3.0,0.018,Color("615a91"))
		for i in 48:
			var s := race.length*i/48
			var rail := place(s)
			part(rail,Vector3(side*7.56,0.04,0),Vector3(0.86,0.045,2.3),Color("eeebff"))
			if i%2==0:
				part(rail,Vector3(side*8.55,2,0),Vector3(0.24,4,0.24),NIGHT)
				part(rail,Vector3(side*8.55,4,0),Vector3(0.3,1.9,0.3),hue)
			if side==1:
				part(rail,Vector3(0,0.04,0),Vector3(0.12,0.03,2.5),Color("dcdfff"))
	for i in Race.GATES:
		var arch := place(race.length*i/Race.GATES)
		var hue := LIME if i==0 else CYAN
		for side in [-1,1]:
			part(arch,Vector3(side*8,3.2,0),Vector3(0.65,6.4,0.8),NIGHT)
			part(arch,Vector3(side*7.8,3.2,0.43),Vector3(0.18,6.4,0.1),hue)
			part(arch,Vector3(side*7.1,5.7,0),Vector3(0.55,3,0.7),PINK).rotation.z = -side*0.85
		part(arch,Vector3(0,6.75,0),Vector3(16.7,1.6,0.9),NIGHT)
		part(arch,Vector3(0,5.95,0),Vector3(16.7,0.11,1.0),hue)
		text3(arch,"K E T I C K    /    K A R T" if i==0 else "GATE    %02d" % i,Vector3(0,6.74,0.47),hue,0.017)
		for j in 4:
			for side in [-1,1]:
				part(arch,Vector3(side*(5.6+j*0.62),6.75,0.5),Vector3(0.3,1,0.08),hue).rotation.z = -0.45
	var line := place(0)
	for i in 28:
		for j in 2:
			part(line,Vector3((i-13.5)*0.5,0.055,j*0.5),Vector3(0.5,0.05,0.5),Color.WHITE if (i+j)%2==0 else NIGHT)
	for k in race.cars:
		var grid := place(k.s,k.lane)
		part(grid,Vector3(0,0.065,1.58),Vector3(2.8,0.04,0.12),Color(Race.PAINT[k.slot]))
		for side in [-1,1]:
			part(grid,Vector3(side*1.35,0.065,1.26),Vector3(0.1,0.04,0.7),Color.WHITE)

func city():
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var mat := ProceduralSkyMaterial.new()
	mat.sky_top_color = Color("0b0828")
	mat.sky_horizon_color = Color("fe507d")
	mat.sky_curve = 0.2
	mat.ground_horizon_color = Color("fe507d")
	mat.ground_bottom_color = Color("160c3f")
	sky.sky_material = mat
	if ultra:
		env.background_mode = Environment.BG_COLOR
		env.background_color = Color("351554")
	else:
		env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("ccc6ff")
	env.ambient_light_energy = 0.78
	cam.environment = env
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-54,-35,0)
	sun.light_energy = 1.28
	sun.shadow_enabled = false
	add_child(sun)
	sun.visible = not ultra
	part(self,Vector3(55,-8,0),Vector3(500,1,500),Color("1c133c"))
	var rng := RandomNumberGenerator.new()
	rng.seed = 130
	for i in (14 if ultra else (42 if low else 92)):
		var ang := TAU*i/(14 if ultra else (42 if low else 92))
		var p := Vector3(55+cos(ang)*141,-8,sin(ang)*141)
		var h := rng.randf_range(13,56)
		var width := rng.randf_range(6,17)
		var shade := Color("302254") if i%2 else Color("1e1742")
		part(self,p+Vector3.UP*h/2,Vector3(width,h,width),shade)
		part(self,p+Vector3.UP*h,Vector3(width+0.1,0.6,width+0.1),Color("9658fc") if i%3 else PINK)
		if not low:
			for j in 3:
				part(self,p+Vector3.UP*(h-2-j*1.5),Vector3(width+0.12,0.36,width+0.12),Color("6542a9"))
	for i in 27:
		var y := (i-13)*2.1
		part(self,Vector3(-21,43+y,-184),Vector3(2*sqrt(860-y*y),1.1+i*0.04,0.3),PINK.lerp(LIME,i/26.0))

func vehicle(slot: int) -> Node3D:
	var body := Node3D.new()
	add_child(body)
	var c := Color(Race.PAINT[slot])
	var tire := Color("0d0c1c")
	part(body,Vector3(0,0.085,0),Vector3(1.85,0.04,2.6),Color("15132b"),false,true).scale = Vector3(0.55,1,0.83)
	part(body,Vector3(0,0.35,0),Vector3(1.6,0.34,2.65),tire,true)
	part(body,Vector3(0,0.54,0.1),Vector3(1.5,0.32,2.28),c,true)
	part(body,Vector3(0,0.74,-0.76),Vector3(1.1,0.16,1.06),c,true).rotation.x = -0.19
	part(body,Vector3(0,0.8,0.26),Vector3(0.86,0.56,0.78),tire,true)
	part(body,Vector3(0,1.16,0.14),Vector3(0.48,0.66,0.64),Color("eeefff"),true,true)
	part(body,Vector3(0,1.22,0.14),Vector3(0.49,0.26,0.64),tire,false,true)
	part(body,Vector3(0,1.36,0.14),Vector3(0.5,0.065,0.64),c,false,true)
	part(body,Vector3(0,1.02,1.09),Vector3(1.93,0.15,0.41),c,true)
	part(body,Vector3(0,0.57,1.36),Vector3(1.14,0.11,0.03),Color("ff394b"))
	for side in [-1,1]:
		for z in [-0.83,0.84]:
			part(body,Vector3(side*0.86,0.405,z),Vector3(0.37,0.4,0),tire,true,true).rotation.z = PI/2
			part(body,Vector3(side*1.07,0.405,z),Vector3(0.20,0.03,0),c,false,true).rotation.z = PI/2
		part(body,Vector3(side*0.55,0.81,1.09),Vector3(0.12,0.36,0.18),tire)
		part(body,Vector3(side*0.55,0.33,1.42),Vector3(0.22,0.14,0.2),CYAN)
		part(body,Vector3(side*0.48,0.5,-1.34),Vector3(0.39,0.12,0.08),Color.WHITE)
	text3(body,"%02d"%(slot+1),Vector3(0,0.8,1.34),Color.WHITE,0.0045)
	return body

func _ready():
	cam.fov = 68
	add_child(cam)
	city()
	circuit()
	bake_scenery()
	building = false
	for k in race.cars: models.append(vehicle(k.slot))
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Hud.new()
	hud.game = self
	layer.add_child(hud)
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	update_view()
	if bridge: bridge.arenaReady()

func _unhandled_key_input(event: InputEvent):
	if not event.pressed or event.echo: return
	match event.keycode:
		KEY_LEFT, KEY_RIGHT, KEY_Q, KEY_E:
			if bridge or event.keycode in [KEY_Q,KEY_E]:
				target = wrapi(target+(1 if event.keycode in [KEY_RIGHT,KEY_E] else -1),-1,race.cars.size())
		KEY_ENTER, KEY_KP_ENTER, KEY_SPACE:
			if podium: get_tree().quit()
			else: target = -1
		KEY_ESCAPE: get_tree().quit()

func focus() -> Race.Kart:
	if target>=0:
		if race.cars[target].finish<0: return race.cars[target]
		target = -1
	for k in race.order:
		if k.finish<0 and k.online: return k
	return race.order[0]

func _physics_process(_delta):
	if test_feed or race.complete: return
	if bridge:
		for k in race.cars:
			var sample: int = bridge.readKart(k.slot)
			race.control(k.slot,((sample>>2)-101)/100.0 if sample else 0.0,(sample&3)-1 if sample else 0,sample!=0)
	else:
		race.control(0,Input.get_axis("ui_left","ui_right"),int(Input.is_action_pressed("ui_up"))-int(Input.is_action_pressed("ui_down")))
	race.step()
	frame += 1
	if bridge and (frame%12==0 or race.complete):
		bridge.raceUpdate(race.snapshot())

func _process(_delta):
	if not test_feed: update_view()

func update_view():
	if race.complete:
		if not podium: celebrate()
		return
	for k in race.cars:
		var model: Node3D = models[k.slot]
		model.visible = k.finish<0
		model.position = race.point(k.s,k.lane)
		model.look_at(model.position+race.tangent(k.s).rotated(Vector3.DOWN,k.yaw))
	var driver := focus()
	var s := driver.s
	var lateral := driver.lane
	if race.time < -3:
		var a := smoothstep(-5,-3,race.time)
		cam.position = race.point(s-24+16*a,4*(1-a))+Vector3.UP*(12-8*a)
		cam.look_at(race.point(s-3+7*a)+Vector3.UP)
	else:
		cam.position = race.point(s-7.6,lateral*0.84)+Vector3.UP*4.2
		cam.look_at(race.point(s+6.2,lateral*0.67)+Vector3.UP*0.92)
	hud.queue_redraw()

func celebrate():
	podium = true
	for v in models: v.hide()
	var stage := place(-6)
	var winners := 0
	for i in mini(3,race.order.size()):
		var k: Race.Kart = race.order[i]
		if k.finish<0: break
		winners += 1
		var x: float = [0,-3.7,3.7][i]
		var y := 3.0-0.65*k.rank
		var tint := Color(Race.PAINT[k.slot])
		part(stage,Vector3(x,y/2,0),Vector3(3.45,y,3.6),NIGHT)
		part(stage,Vector3(x,y,0),Vector3(3.45,0.14,3.6),tint)
		text3(stage,"#%d"%k.rank,Vector3(x,y*0.47,1.86),tint,0.014)
		var v: Node3D = models[k.slot]
		v.show()
		v.position = stage.to_global(Vector3(x,y+0.08,0))
		v.rotation.y = stage.rotation.y+PI+0.32
		text3(stage,k.driver,Vector3(x,y+2.04,0),Color.WHITE,0.006)
	var rng := RandomNumberGenerator.new()
	rng.seed = 13
	if winners and not low:
		for i in 90:
			part(stage,Vector3(rng.randf_range(-7,7),rng.randf_range(0,6),-2),Vector3(0.09,0.23,0.03),Color(Race.PAINT[i%8])).rotation.z = float(i)
	cam.position = stage.to_global(Vector3(0,5.5,10))
	cam.look_at(stage.to_global(Vector3(0,2.1,0)))
	hud.queue_redraw()

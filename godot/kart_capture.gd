extends SceneTree
const Kart = preload("res://kart.gd")
var scene
func _initialize():
	call_deferred("run")

func snap(name: String):
	scene.update_view()
	await process_frame
	await RenderingServer.frame_post_draw
	var image := root.get_texture().get_image()
	assert(image.save_png("user://"+name+".png")==OK)
	print(name," draws ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)," nodes ",get_node_count())

func simulate(until: float):
	var r = scene.race
	while r.time<until and not r.complete:
		for k in r.cars:
			r.control(k.slot,clampf(-k.yaw*3.4-(k.lane-(k.slot%2*4-2))*0.12,-1,1),1)
		r.step()

func run():
	scene = Kart.new({"names":["Asha","Kai","Mika","Rafi","Luna","Zara","Leo","Noor"]},null)
	scene.test_feed = true
	root.add_child(scene)
	simulate(-4.8)
	await snap("grid")
	simulate(6.5)
	await snap("race")
	scene.target = 7
	simulate(18.4)
	await snap("multiplayer")
	scene.target = -1
	simulate(43.32)
	await snap("finish")
	simulate(48)
	await snap("podium")
	quit()

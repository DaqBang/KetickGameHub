extends SceneTree
# Developer-only cover art captured from the original scenes.
func _initialize():
	call_deferred("run")

func run():
	for id in ["kart3d","bowl3d","hunt3d"]:
		var config := {"names":["A","B","C","D","E","F","G","H"],"game":id,"mute":true}
		var scene
		if id=="kart3d":
			scene = preload("res://kart.gd").new(config,null)
			scene.test_feed = true
		else:
			scene = preload("res://club.gd").new(config,null)
			scene.offline_demo = true
		root.add_child(scene)
		scene.hud.hide()
		if id=="kart3d":
			scene.race.time = -3
			scene.update_view()
		elif id=="bowl3d":
			scene.cam.position = Vector3(0,1.8,-11)
			scene.cam.look_at(Vector3(0,0.65,-15))
			scene.set_process(false)
		else:
			scene.models[0].position = Vector3(1,0,0)
			scene.models[0].scale = Vector3.ONE*4.2
			scene.models[1].position = Vector3(-4,0,0)
			scene.models[1].scale = Vector3.ONE*2.4
			scene.set_process(false)
		await process_frame
		await RenderingServer.frame_post_draw
		assert(root.get_texture().get_image().save_webp("user://"+id+".webp",true,0.85)==OK)
		scene.queue_free()
		await process_frame
	quit()

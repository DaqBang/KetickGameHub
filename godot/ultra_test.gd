extends SceneTree
func _initialize():
	call_deferred("check")

func check():
	var arena = load("res://arena.tscn").instantiate()
	root.add_child(arena)
	await physics_frame
	assert(arena.ultra and Engine.max_fps==30 and Engine.physics_ticks_per_second==60)
	assert(root.content_scale_mode==Window.CONTENT_SCALE_MODE_VIEWPORT)
	assert(root.content_scale_size==Vector2i(1280,720))
	assert(root.msaa_2d==Viewport.MSAA_DISABLED and root.msaa_3d==Viewport.MSAA_DISABLED)
	if OS.get_cmdline_user_args().size()>1:
		var scene = arena.get_child(0)
		assert(scene.ultra)
		if "--kart" in OS.get_cmdline_user_args(): assert(scene.low)
		else: assert(scene.lite)
	arena.queue_free()
	await process_frame
	print("PASS Ultra Lite ",OS.get_cmdline_user_args())
	quit()

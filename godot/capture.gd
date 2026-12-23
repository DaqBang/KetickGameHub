extends SceneTree

func _initialize():
	call_deferred("capture")

func capture():
	change_scene_to_file("res://arena.tscn")
	await create_timer(1.5).timeout
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("user://entry.png")
	Input.action_press("ui_up")
	await create_timer(0.95).timeout
	Input.action_release("ui_up")
	Input.action_press("ui_left")
	await create_timer(0.36).timeout
	Input.action_release("ui_left")
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("user://move.png")
	quit()

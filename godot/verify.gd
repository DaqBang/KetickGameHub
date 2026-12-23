extends SceneTree

func _initialize():
	call_deferred("verify")

func verify():
	var scene := load("res://arena.tscn") as PackedScene
	var args := OS.get_cmdline_user_args()
	for cycle in 12:
		var arena = scene.instantiate()
		root.add_child(arena)
		arena.set_physics_process(false)
		await physics_frame
		var spawn: Vector3 = arena.hero.position
		if args.size() == 2:
			arena.drive(arena.unpack(int(args[0])), 1.0/60)
			await physics_frame
			var moved: Vector3 = arena.hero.position
			assert(moved.x > spawn.x)
			arena.drive(arena.unpack(int(args[1])), 1.0/60)
			assert(arena.hero.position.is_equal_approx(moved))
			arena.queue_free()
			await process_frame
			print("PASS Smart Controller movement and release")
			quit()
			return
		assert(arena.unpack(0) == Vector2.ZERO)
		assert(arena.unpack(100 << 8) == Vector2.UP)
		assert(arena.unpack((200 << 8) + 100) == Vector2.RIGHT)
		for step in 8:
			arena.drive(arena.unpack(100 << 8), 1.0/60)
			await physics_frame
		assert(arena.hero.position.z < spawn.z - 0.5)
		var held: Vector3 = arena.hero.position
		arena.drive(Vector2.ZERO, 1.0/60)
		assert(held.is_equal_approx(arena.hero.position))
		arena.hero.position = Vector3(4,0.02,9.1)
		for step in 5:
			arena.drive(Vector2.UP,1.0/60)
			await physics_frame
		assert(arena.hero.position.z > 8.9)
		arena.queue_free()
		await process_frame
		assert(not is_instance_valid(arena))
	print("PASS Godot 12 arena cycles, stick, neutral, collision and disposal")
	quit()

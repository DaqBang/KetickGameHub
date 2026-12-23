extends SceneTree
const Race = preload("res://race.gd")

class LocalBridge extends RefCounted:
	var ready := false
	var updates := 0
	var active := true
	func arenaReady(): ready = true
	func readKart(slot: int) -> int:
		return ((101+slot*10)<<2)+2 if active else 0
	func raceUpdate(rows: String):
		assert(JSON.parse_string(rows).rows.size()==8)
		updates+=1

func _initialize():
	call_deferred("run")

func run():
	var names := ["Asha","Kai","Mika","Rafi","Luna","Zara","Leo","Noor"]
	for n in range(1,9):
		var r = Race.new(names.slice(0,n))
		for k in r.cars:
			r.control(k.slot,0,1)
		for tick in 200:
			r.step()
		assert(r.cars[0].speed==0)
		for tick in 7200:
			if tick==720 and n==1: print("SNAP ",r.snapshot())
			for k in r.cars:
				# Deterministic drivers use only the steering and pedal interface.
				r.control(k.slot,clampf(-k.yaw*3.4-(k.lane-(k.slot%2*4-2))*0.12,-1,1),1)
			r.step()
			if r.complete: break
		assert(r.complete)
		for k in r.cars:
			assert(k.finish>0 and k.next==37 and k.splits.size()==3)
		assert(r.order.front().rank==1)
		print(n," racers finished at ",r.time)
	var r = Race.new(names.slice(0,2))
	var a = r.cars[0]
	var b = r.cars[1]
	r.time = 0
	r.control(0,0.6,1)
	for i in 30: r.step()
	assert(a.speed>5 and a.yaw>0.05)
	r.control(0,0,-1)
	for i in 30: r.step()
	assert(a.speed==0)
	a.lane = b.lane
	a.s = b.s
	r.bump(a,b)
	assert(a.hits>0 and abs(a.lane-b.lane)>=1.9)
	a.lane = 40
	r.step()
	assert(a.lane==0 and a.speed==0)
	r.advance(a,r.length)
	assert(a.next==1 and not a.splits)
	a.s = r.length/12+0.1
	r.advance(a,a.s-0.2)
	assert(a.next==1)
	a.yaw = PI
	for i in 130: r.step()
	assert(a.yaw==0 and a.s==0)
	a.finish=42000
	b.finish=42000
	r.rank_all()
	assert(a.rank==1 and b.rank==1)
	b.finish=41000
	r.rank_all()
	assert(a.rank==2 and b.rank==1)
	var before := get_node_count()
	for cycle in 6:
		var link := LocalBridge.new()
		var scene = preload("res://kart.gd").new({"names":names,"lite":cycle%2==0},link)
		root.add_child(scene)
		scene.set_physics_process(false)
		assert(link.ready)
		scene.race.time = 0.0
		for tick in 40: scene._physics_process(Race.DT)
		assert(scene.race.cars[7].steer==0.7 and scene.race.cars[0].speed>0 and link.updates==3)
		scene.target = 7
		assert(scene.focus().slot==7)
		scene.race.cars[7].finish = 667
		assert(scene.focus().slot!=7 and scene.target==-1)
		scene.race.cars[7].finish = -1
		link.active=false
		for tick in 40: scene._physics_process(Race.DT)
		assert(scene.race.cars[7].speed==0 and not scene.race.cars[0].online)
		scene.queue_free()
		await process_frame
		await process_frame
		assert(get_node_count()==before)
	print("PASS Kart 1-8 physics, lap gates, recovery, finish and ties")
	quit()

extends SceneTree
const S = preload("res://sports.gd")
const Club = preload("res://club.gd")
var names = ["Asha","Nova","Kai","Luna","Oz","Iris","Ray","Pip"]
var capture := "--capture" in OS.get_cmdline_user_args()

func _initialize():
	call_deferred("run")

func snap(game, file):
	game.refresh()
	await process_frame
	await RenderingServer.frame_post_draw
	assert(root.get_texture().get_image().save_png("user://"+file+".png")==OK)
	print(file," draws ",Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)," nodes ",get_node_count())

func final_frames():
	# Check the roll scheduler as well as the standalone score calculation.
	for case in [[[10,10,10],30],[[10,7,3],20],[[6,4,10],20],[[4,5],9]]:
		var match_state = S.new(["P"],true)
		for roll in 18: match_state.record(0)
		assert(match_state.stage==10 and not match_state.complete)
		for knocked in case[0]:
			assert(not match_state.complete)
			var left = knocked
			for pin in match_state.pins:
				if pin.up and left>0:
					pin.up = false
					left -= 1
			assert(left==0)
			match_state.record(knocked)
		assert(match_state.complete and match_state.scores[0]==case[1])
	var perfect = S.new(["P"],true)
	for i in 12:
		for pin in perfect.pins: pin.up=false
		perfect.record(10)
	assert(perfect.complete and perfect.scores[0]==300)

func run():
	final_frames()
	assert(S.total([10,10,10,10,10,10,10,10,10,10,10,10])==300)
	assert(S.total([5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5])==150)
	assert(S.total([10,6,4,5,2])==42)
	assert(S.total([0,0])==0)
	var b := S.new(names.slice(0,2),true)
	b.countdown = 0
	b.input(1,1,0,100,true)
	b.input(0,2,0,100,true)
	b.input(0,1,0,101,true)
	assert(not b.rolling)
	b.input(0,1,100,100,true)
	b.input(0,1,0,100,true)
	while b.rolling: b.step()
	assert(b.gutter and b.cards[0]==[0])
	b.online[0] = false
	for i in 700: b.step()
	assert(b.turn==1 and b.epoch==3)
	b.online[0] = true
	b.input(0,1,0,100,true)
	assert(not b.rolling)
	var h := S.new(["A"],false)
	h.countdown = 0
	h.input(0,1,100,100,true)
	assert(h.captures==0)
	for i in 1800: h.step()
	assert(h.complete and not h.won)
	for lane in [true,false]:
		for n in range(1,9):
			var before := get_node_count()
			var game = Club.new({"game":"bowl3d" if lane else "hunt3d","names":names.slice(0,n),"lite":n%2==1,"motion":n<4,"mute":true},null)
			game.offline_demo = true
			root.add_child(game)
			var s = game.sim
			var file := "bowling" if lane else "hunt"
			var shown := false
			var active := 0
			for tick in 90000:
				if s.complete: break
				if not s.countdown:
					if lane:
						if not s.rolling: s.input(s.turn,s.epoch,(s.turn*31+s.stage*17)%125-62,95,true)
					else:
						for i in n:
							var g = s.ghosts[i%s.ghosts.size()]
							s.input(i,s.epoch,roundi(g.pos.x),roundi(g.pos.y),false)
						if tick%36==0:
							var g = s.ghosts[active%s.ghosts.size()]
							var old = s.shots[active%n]
							var epoch = s.epoch
							for j in 2: s.input(active%n,epoch,roundi(g.pos.x),roundi(g.pos.y),true)
							assert(s.shots[active%n]==old+1)
							active+=1
				s.step()
				if capture and n==8 and not shown and ((lane and s.stage==3 and s.rolling==65) or (not lane and s.stage==2 and s.captures==3 and s.countdown==0)):
					shown = true
					await snap(game,file)
			assert(s.complete and s.stage==(10 if lane else 3))
			if lane:
				for i in n: assert(s.scores[i]>0 and s.scores[i]<=300 and s.cards[i].size()<=21)
			else: assert(s.won and s.scores.reduce(func(a,c):return a+c)==(5+n)*100+(7+n)*200+(9+n)*300)
			if n==8:
				print(file," ",s.scores)
				if capture:
					game.elapsed = 2
					await snap(game,file+"-results")
			game.refresh()
			game.queue_free()
			await process_frame
			await process_frame
			assert(get_node_count()==before)
	print("PASS Sports 1-8, turns, collisions, scoring, waves, expiry and 16 cycles")
	quit()

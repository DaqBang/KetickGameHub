extends Control
var game
var font := ThemeDB.fallback_font
const INK = Color("0c0924eb")
const SKY = Color("00e5ff")
const GOLD = Color("ffce39")

func label(x: float,y: float,value: String,size: int,color := Color.WHITE,width := 0.0):
	var pos := Vector2(x,y)
	var align := HORIZONTAL_ALIGNMENT_CENTER if width>0 else HORIZONTAL_ALIGNMENT_LEFT
	draw_string_outline(font,pos,value,align,width if width>0 else -1.0,size,5,Color("080517cc"))
	draw_string(font,pos,value,align,width if width>0 else -1.0,size,color)

func panel(x: int,y: int,w: int,h: int,tint: Color):
	var p := PackedVector2Array([Vector2(x+12,y),Vector2(x+w,y),Vector2(x+w-12,y+h),Vector2(x,y+h)])
	draw_colored_polygon(p,INK)
	draw_line(p[0],p[1],tint,3,true)

func stamp(sec: float) -> String:
	var ms := roundi(sec*1000)
	return "%02d:%02d.%03d"%[ms/60000,ms/1000%60,ms%1000]

func _draw():
	var r = game.race
	var k = game.focus()
	var hue := Color(r.PAINT[k.slot])
	if game.podium:
		panel(283,24,714,74,GOLD)
		label(0,72,"TIME TRIAL" if r.cars.size()==1 else "SKYLINE   /   RESULTS",35,GOLD,1280)
		panel(38,525,1204,154,GOLD)
		for i in r.order.size():
			var racer = r.order[i]
			var x := 70+int(i/4)*590
			var y: int = 560+i%4*32
			label(x,y,"#%d   %s"%[racer.rank,racer.driver.left(12)],20,Color(r.PAINT[racer.slot]))
			label(x+250,y,stamp(racer.finish/1000.0) if racer.finish>=0 else "DNF",20)
			if racer.splits: label(x+377,y,"BEST "+stamp(racer.splits.min()),16,GOLD)
		label(0,706,"OK   /   RETURN TO PARTY PLAY",16,Color.WHITE,1280)
		return
	panel(32,26,275,85,hue)
	label(58,57,"KETICK  /  KART  3D",19,hue)
	label(58,93,"LAP   %d / 3"%mini(3,k.splits.size()+1),29)
	panel(967,26,280,85,SKY)
	label(994,56,"LAP   "+stamp(maxf(0,r.time-k.lap_start)),22)
	label(994,90,"BEST  "+(stamp(k.splits.min()) if k.splits else "--:--.---"),20,GOLD)
	panel(32,135,216,40+32*r.cars.size(),SKY)
	label(53,164,"TIME TRIAL" if r.cars.size()==1 else "LIVE  /  STANDINGS",15,SKY)
	for i in r.order.size():
		var racer = r.order[i]
		var tint := Color(r.PAINT[racer.slot])
		var y: int = 195+i*32
		if racer==k: draw_rect(Rect2(47,y-21,182,28),Color(tint,0.3))
		label(56,y,str(racer.rank),18,tint)
		label(84,y,racer.driver.left(9),16)
		label(191,y,"FIN" if racer.finish>=0 else ("•" if racer.online else "—"),16,tint)
	var origin := Vector2(1124,241)
	draw_circle(origin,107,INK)
	var map := PackedVector2Array()
	for j in 65:
		var v: Vector3 = r.centre(r.length*j/64)
		map.append(origin+Vector2(v.x-57,v.z)*0.97)
	draw_polyline(map,Color("ae8aff"),6,true)
	for racer in r.cars:
		var v: Vector3 = r.point(racer.s,racer.lane)
		var pos := origin+Vector2(v.x-57,v.z)*0.97
		draw_circle(pos,7 if racer==k else 5,Color(r.PAINT[racer.slot]))
		if racer==k: draw_arc(pos,10,0,TAU,20,Color.WHITE,2)
	panel(34,614,387,73,hue)
	label(56,644,("LEADER" if game.target<0 else "CAM %02d"%(k.slot+1))+"   /   "+k.driver.left(12),20,hue)
	label(56,672,"<  >  Camera     OK  Auto     Back  Lobby" if game.bridge else "Q / E  Camera     Enter  Auto     Esc  Exit",15)
	panel(965,605,281,82,hue)
	label(991,657,"%03d"%roundi(k.speed*3.6),42)
	label(1087,655,"KM/H",18,hue)
	draw_rect(Rect2(991,668,218*k.speed/32,6),hue)
	if r.time < -3:
		panel(340,112,600,104,GOLD)
		label(0,160,"SKYLINE CIRCUIT",42,GOLD,1280)
		label(0,195,"NIGHT SERIES    /    03 LAPS    /    12 GATES",18,Color.WHITE,1280)
	elif r.time < 0.85:
		label(0,235,str(ceili(-r.time)) if r.time<0 else "GO!",88,GOLD,1280)
	elif k.wrong>0.2:
		label(0,154,"WRONG WAY",38,GOLD,1280)
	elif r.deadline<360:
		label(0,85,"FINISH WINDOW    %ds"%ceili(r.deadline-r.time),20,GOLD,1280)

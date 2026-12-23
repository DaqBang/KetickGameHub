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

func _draw():
	var r = game.sim
	var lane: bool = r.bowling
	var title := "MOTION BOWLING" if lane else "GHOST HUNTER 3D"
	if game.podium:
		var offset := 0 if game.reduced else int(60*exp(-game.elapsed*5))
		panel(280,28,720,88,GOLD)
		label(0,58,title,20,SKY,1280)
		label(0,98,"FINAL SCORES" if lane else ("MANSION CLEARED" if r.won else "TIME UP"),34,GOLD,1280)
		for j in game.winners.size():
			var i: int = game.winners[j]
			var rank: int = 1
			for n in r.scores:
				if n>r.scores[i]: rank+=1
			if j<3:
				label([540,390,690][j],357+j*33,"#%d  "%rank+r.names[i].left(8),20,Color(game.PAINT[i]),200)
			var x: int = 132+(j%4)*256
			var y := 503+int(j/4)*64+offset
			panel(x,y,251,58,Color(game.PAINT[i]))
			label(x+16,y+37,"%d   "%rank+r.names[i].left(9),19)
			label(x+170,y+37,str(r.scores[i]),22,GOLD)
		label(0,677,"OK   /   RETURN TO PARTY PLAY",18,SKY,1280)
		return
	panel(26,22,348,70,SKY)
	label(47,48,"K E T I C K    /    NEON CLUB",15,SKY)
	label(47,78,title,26)
	panel(925,22,330,70,GOLD)
	label(948,64,("FRAME   %02d / 10" if lane else "WAVE   %02d / 03")%r.stage,22,GOLD)
	label(1170,64,"%02ds"%ceili(r.time_left/60.0),23)
	for i in r.names.size():
		var c := Color(game.PAINT[i])
		var y: int = 126+i*56
		panel(16,y,190 if lane else 143,48,c)
		label(31,y+29,("› " if lane and i==r.turn else "")+r.names[i].left(7),16,c if r.online[i] else Color.GRAY)
		label(143 if lane else 102,y+30,str(r.scores[i]),18)
		if not lane and r.online[i]:
			var v: Vector2 = Vector2(640,360)+r.aim[i]*Vector2(4.8,2.7)
			draw_arc(v,20+r.cooldown[i],0,TAU,32,c,3,true)
			draw_circle(v,3,c)
			label(v.x+18,v.y-13,str(i+1),15,c)
	panel(397,28,486,57,SKY)
	label(397,65,("UP   /   "+r.names[r.turn].left(12) if lane else "TEAM   /   %02d OF %02d"%[r.captures,r.goal]),24,Color(game.PAINT[r.turn]) if lane else SKY,486)
	if lane:
		panel(986,142,266,105,GOLD)
		label(1010,174,"BALL   %d"% (1+r.frame.size()),18,GOLD)
		label(1010,214,"STANDING   %d"%r.pins.filter(func(p): return p.up).size(),24)
	if r.flash>0: label(0,206,r.notice,36,GOLD,1280)
	elif r.countdown>0: label(0,355,str(ceili(r.countdown/60.0)),80,GOLD,1280)
	panel(201,650,878,49,SKY)
	label(201,682,"Hold phone securely  /  Controlled swings only  /  Never throw the device" if lane else "AIM  +  FIRE    /    Capture the team quota before time runs out",20,Color.WHITE,878)

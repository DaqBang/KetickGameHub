extends RefCounted

# Fixed 60 Hz simulation. The only external inputs are signed axes and an action edge.
const DT = 1.0/60
var bowling: bool
var names: Array
var scores := []
var cards := []
var turn := 0
var epoch := 1
var stage := 1
var countdown := 180
var ticks := 0
var complete := false
var won := false
var time_left := 0
var online := []
var aim := []
var cooldown := []
var shots := []
var ghosts := []
var captures := 0
var goal := 0
var pins := []
var ball := Vector2.ZERO
var velocity := Vector2.ZERO
var rolling := 0
var gutter := false
var notice := ""
var flash := 0
var sound := 0

func _init(players: Array, lane: bool):
	assert(players.size() in range(1,9))
	names = players
	bowling = lane
	for i in names.size():
		cards.append([])
		scores.append(0)
		aim.append(Vector2.ZERO)
		cooldown.append(0)
		online.append(true)
		shots.append(0)
	if bowling:
		rack()
	else:
		wave()

# A resolved frame has its bonus balls available, including any tenth-frame fill.
static func total(rolls: Array) -> int:
	var result := 0
	var i := 0
	for f in 10:
		if i>=rolls.size(): break
		var strike: bool = rolls[i]==10
		if not strike and i+1>=rolls.size(): break
		var bonus: bool = strike or rolls[i]+rolls[i+1]==10
		if bonus and i+2>=rolls.size(): break
		result += rolls[i]+rolls[i+1]+(rolls[i+2] if bonus else 0)
		i += 1 if strike else 2
	return result

func rack():
	pins.clear()
	for row in 4:
		for col in row+1:
			pins.append({"pos":Vector2((col-row*0.5)*0.75,15+row*0.68),"v":Vector2.ZERO,"up":true,"fall":0.0})
	time_left = 30*60

var frame := []
func record(n: int):
	var rolls: Array = cards[turn]
	rolls.append(n)
	frame.append(n)
	scores[turn] = total(rolls)
	var clear: bool = pins.all(func(p): return not p.up)
	notice = "STRIKE" if n==10 else ("SPARE" if clear else ("GUTTER" if gutter else "%d PINS"%n))
	flash = 65
	sound += 1
	var end_frame: bool = n==10 or frame.size()==2
	if stage==10:
		end_frame = frame.size()==3 or (frame.size()==2 and frame[0]+frame[1]<10)
	if end_frame:
		frame = []
		turn = (turn+1)%names.size()
		if turn==0:
			if stage==10:
				complete = true
				return
			stage += 1
	if end_frame or clear: rack()
	time_left = 30*60
	epoch += 1
	countdown = 75

func launch(x: int, power: int):
	ball = Vector2.ZERO
	var speed := 6.0+power*0.09
	velocity = Vector2(x*0.0019,1)*speed
	rolling = 1
	gutter = false
	for p in pins:
		p.fall = 0.0 if p.up else 1.0
	sound += 1

func scatter():
	rolling += 1
	ball += velocity*DT
	if abs(ball.x)>1.94:
		gutter = true
		velocity.x = 0
		ball.x = signf(ball.x)*2.17
	for p in pins:
		if not p.up:
			p.fall = minf(1,p.fall+DT*4)
			p.pos += p.v*DT
			p.v *= 0.958
			continue
		var diff: Vector2 = p.pos-ball
		if not gutter and diff.length()<0.59:
			p.up = false
			p.v = (diff.normalized()+velocity.normalized())*velocity.length()*0.48
			velocity.x -= p.v.x*0.11
			sound += 1
			continue
		for q in pins:
			if q.up or q.v.length_squared()<2: continue
			diff = p.pos-q.pos
			if diff.length()<0.54 and diff.dot(q.v)>0:
				p.up = false
				p.v = (diff.normalized()+q.v.normalized())*q.v.length()*0.42
				q.v *= 0.58
				break
	if ball.y>26 or rolling>270:
		rolling = 0
		var down := 0
		for p in pins:
			if not p.up and not p.get("counted",false):
				p.counted = true
				down += 1
			p.v = Vector2.ZERO
		record(down)

func wave():
	ghosts.clear()
	goal = 3+stage*2+names.size()
	captures = 0
	countdown = 180
	time_left = 60*30
	for i in range(3+stage):
		ghosts.append({"pos":Vector2.ZERO,"sleep":0,"kind":i%3})
	move_ghosts()

func move_ghosts():
	for i in ghosts.size():
		var g = ghosts[i]
		var t := ticks*DT*(0.55+stage*0.24)+i*2.4
		g.pos = Vector2(81*sin(t*(1+i*0.09)),72*cos(t*(1.35+g.kind*0.32)+i))
		if g.sleep>0: g.sleep -= 1

func input(slot: int, revision: int, x: int, y: int, fire: bool):
	if complete or countdown>0 or slot<0 or slot>=names.size() or not online[slot] or revision!=epoch or abs(x)>100 or abs(y)>100: return
	if bowling:
		if turn==slot and rolling==0 and fire and y>=10: launch(x,y)
		return
	aim[slot] = Vector2(x,y)
	if not fire or cooldown[slot]>0: return
	cooldown[slot] = 15
	shots[slot] += 1
	sound += 1
	for g in ghosts:
		var delta: Vector2 = g.pos-aim[slot]
		if g.sleep>0 or Vector2(delta.x*1.78,delta.y).length()>21-stage: continue
		g.sleep = 60
		captures += 1
		scores[slot] += stage*100
		notice = "%s   +%d"%[names[slot],stage*100]
		flash = 30
		if captures==goal:
			if stage==3:
				complete = true
				won = true
			else:
				stage += 1
				epoch += 1
				wave()
		return

func step():
	if complete: return
	ticks += 1
	if flash>0: flash -= 1
	for i in names.size():
		if cooldown[i]>0: cooldown[i] -= 1
	if countdown>0:
		countdown -= 1
		return
	if bowling and rolling:
		scatter()
		return
	time_left -= 1
	if bowling:
		if not online[turn]: time_left = mini(time_left,600)
		if time_left<=0:
			gutter = false
			record(0)
			notice = "TURN EXPIRED"
	else:
		move_ghosts()
		if time_left<=0: complete = true

func snapshot() -> String:
	var rows := []
	for i in names.size():
		rows.append([scores[i],stage,turn if bowling else captures,epoch,ceili(time_left/60.0),int(rolling>0) if bowling else goal])
	return JSON.stringify({"rows":rows,"done":complete,"count":ceili(countdown/60.0)})

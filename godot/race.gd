extends RefCounted

# All distances are metres along the baked centre line. World position is derived,
# never supplied by a client. An unwrapped cursor keeps reverse crossings harmless.
const GATES = 12
const LAPS = 3
const EDGE = 7.0
const DT = 1.0/60
const PAINT = ["00e5ff","ff346e","ffb800","8a54ff","47fa8a","ff6728","ef58ff","ebf4ff"]
var curve := Curve3D.new()
var length: float
var cars := []
var order := []
var time := -5.0
var deadline := 360.0
var complete := false

class Kart:
	var slot: int
	var driver: String
	var s: float
	var lane: float
	var yaw := 0.0
	var speed := 0.0
	var steer := 0.0
	var pedal := 0
	var next := 1
	var lap_start := 0.0
	var splits: Array[float] = []
	var finish := -1
	var rank := 1
	var wrong := 0.0
	var hits := 0
	var online := true

func _init(names: Array):
	assert(names.size() in range(1,9))
	curve.bake_interval = 0.4
	for i in 257:
		var a := TAU*i/256
		# Skyline Circuit: sweeping hairpin, elevated back straight and a double bend.
		curve.add_point(Vector3(59*(1-cos(a))+10*sin(3*a)*sin(a), 3.5*(1-cos(2*a)), -79*sin(a)+8*sin(3*a)))
	length = curve.get_baked_length()
	for i in names.size():
		var k := Kart.new()
		k.driver = str(names[i]).left(14)
		k.slot = i
		k.s = -3.0 - 4.2*floori(i/2.0) - (i%2)*0.7
		k.lane = 0 if names.size()==1 else (-2.05 if i%2==0 else 2.05)
		cars.append(k)
	order = cars.duplicate()
	rank_all()

func centre(s: float) -> Vector3:
	return curve.sample_baked(fposmod(s,length))

func tangent(s: float) -> Vector3:
	var v := centre(s+1.6)-centre(s-1.6)
	return Vector3(v.x,0,v.z).normalized()

func point(s: float, lane := 0.0) -> Vector3:
	return centre(s)+tangent(s).cross(Vector3.UP)*lane

func control(slot: int, steer: float, pedal: int, online := true):
	if slot<0 or slot>=cars.size() or not is_finite(steer) or abs(steer)>1 or abs(pedal)>1:
		return
	var k: Kart = cars[slot]
	k.online = online
	k.steer = steer if online else 0.0
	k.pedal = pedal if online else 0

func recover(k: Kart):
	k.s = length*(k.next-1)/GATES
	k.speed = 0
	k.lane = 0
	k.yaw = 0
	k.wrong = 0
	k.hits += 1

func advance(k: Kart, target: float):
	var line := length*k.next/GATES
	if not is_finite(target) or abs(target-k.s)>0.7 or abs(k.lane)>EDGE or k.s>=line:
		recover(k)
		return
	if k.s < line and target >= line:
		if k.next%GATES==0:
			var crossing := time - DT*(target-line)/(target-k.s)
			k.splits.append(crossing-k.lap_start)
			k.lap_start = crossing
			if k.splits.size()==LAPS:
				k.finish = roundi(crossing*1000)
				deadline = minf(deadline,time+45)
				k.speed = 0
		k.next += 1
	k.s = target

func integrate(k: Kart):
	if k.finish>=0:
		return
	if not is_finite(k.s+k.lane+k.yaw+k.speed) or abs(k.lane)>EDGE:
		recover(k)
		return
	var accel := 14.0 if k.pedal>0 else (-27.0 if k.pedal<0 or not k.online else -5.0)
	k.speed = clampf(k.speed+accel*DT,0,32)
	var distance := k.speed*DT
	var delta_s := distance*cos(k.yaw)
	var turn := tangent(k.s).signed_angle_to(tangent(k.s+delta_s),Vector3.DOWN)
	k.yaw = wrapf(k.yaw + k.steer*2.05*DT*minf(1,k.speed/5)-turn*0.65,-PI,PI)
	if abs(k.steer)<0.07 and abs(k.yaw)<0.8:
		k.yaw = move_toward(k.yaw,0.0,0.32*DT)
	k.lane += distance*sin(k.yaw)
	if abs(k.lane)>EDGE:
		k.lane = signf(k.lane)*(EDGE-0.15)
		k.yaw = -signf(k.lane)*0.24
		k.speed *= 0.58
		k.hits += 1
	k.wrong = k.wrong+DT if abs(k.yaw)>PI/2 else 0.0
	if k.wrong>2.0 or k.s < (k.next-1)*length/GATES-20:
		recover(k)
		return
	advance(k,k.s+delta_s)

func bump(a: Kart,b: Kart):
	if a.finish>=0 or b.finish>=0 or not a.online or not b.online:
		return
	var gap := wrapf(a.s-b.s,-length/2,length/2)
	if abs(gap)>=2.6 or abs(a.lane-b.lane)>=1.9:
		return
	# Resolve sideways only. Contact can never award forward progress.
	var side := 1.0 if a.lane>=b.lane else -1.0
	var mid := clampf((a.lane+b.lane)*0.5,-EDGE+1,EDGE-1)
	a.lane = mid+side
	b.lane = mid-side
	var rear: Kart = a if gap<0 else b
	rear.speed *= 0.82
	a.hits += 1
	b.hits += 1

func ahead(a: Kart,b: Kart) -> bool:
	if a.finish>=0 or b.finish>=0:
		return a.finish>=0 and (b.finish<0 or a.finish<b.finish)
	return a.s>b.s

func rank_all():
	order.sort_custom(func(a,b): return ahead(a,b) or (not ahead(b,a) and a.slot<b.slot))
	for i in order.size():
		var k: Kart = order[i]
		k.rank = i+1 if i==0 or ahead(order[i-1],k) else order[i-1].rank

func step():
	if complete:
		return
	time += DT
	if time<0:
		return
	for k in cars:
		integrate(k)
	for i in cars.size():
		for j in range(i):
			bump(cars[i],cars[j])
	rank_all()
	complete = time>=deadline or order.back().finish>=0

func snapshot() -> String:
	var rows := []
	for k in cars:
		rows.append([k.rank,mini(3,k.splits.size()+1),maxi(0,roundi((time-k.lap_start)*1000)),k.finish,k.hits,k.splits.min() if k.splits else 0])
	return JSON.stringify({"rows":rows,"done":complete,"count":maxi(0,ceili(-time))})

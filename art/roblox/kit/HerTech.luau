-- Her movement tech (lane movement-tech, specs/movement/tech.md): the strafes, turned and reversed from her own Walk and
-- Run so they follow them, and the dash set on the sim's dash curve. Same pose convention as HerLoco.
local K = require(script.Parent.HerIK)
local L = require(script.Parent.HerLoco)
local T = {}

-- 3x3 matrices in rows (HerIK's): a product, and a transpose.
local function mul(a, b)
	local o = {}
	for i = 0, 2 do for j = 0, 2 do
		o[i * 3 + j + 1] = a[i * 3 + 1] * b[j + 1] + a[i * 3 + 2] * b[3 + j + 1] + a[i * 3 + 3] * b[6 + j + 1]
	end end
	return o
end
local function T3(a) return { a[1], a[4], a[7], a[2], a[5], a[8], a[3], a[6], a[9] } end

-- A deep copy of a pose or a key table.
local function copy(v)
	if type(v) ~= "table" then return v end
	local o = {}
	for k, x in pairs(v) do o[k] = copy(x) end
	return o
end

-- Her torso's centre (between the hip joints and the neck) and her hip-to-head-centre length, for a pose's torso.
local function torso(pose)
	local hip = K.scale(K.add(K.fk(pose, "LeftUpperLeg"), K.fk(pose, "RightUpperLeg")), 0.5)
	local neck, Rh = K.fk(pose, "Head")
	local head = K.add(neck, K.app(Rh, { 0, 0.5, 0 }))
	return K.scale(K.add(hip, neck), 0.5), K.len(K.sub(head, hip))
end

-- A turn about +Y, and a vector turned by it.
local function yawM(deg) return K.euler({ 0, deg, 0 }) end
local function rotY(v, deg) return K.app(yawM(deg), v) end

-- A gait's pose turned sideways: the feet's ground path 90 degrees, the hips 60 into the travel and brought up `lift`
-- degrees, the chest and head facing forward again, the legs re-solved so the planted foot still holds.
-- `shuffle` (the jog, round 3: "like a jumping jack") makes a side-shuffle of it: each foot's reach along the travel
-- from her hips times `reach` (its stride with it, `T.stride`), and the hips' and feet's rise over their lowest times
-- `hop`, so the stance is as before and the flight lower.
local function turned(base, sign, lift, shuffle)
	local turn, back = 90 * sign, 60 * sign
	local low
	if shuffle then
		low = { root = math.huge, Left = math.huge, Right = math.huge }
		for i = 0, 59 do
			local b = base(shuffle.len * i / 60)
			low.root = math.min(low.root, b.LowerTorso[5] or 0)
			for _, sd in { "Left", "Right" } do low[sd] = math.min(low[sd], K.fk(b, sd .. "Foot")[2]) end
		end
	end
	return function(t)
		local b = base(t)
		local legs = {}
		local r = b.LowerTorso
		for _, sd in { "Left", "Right" } do
			local A, Rf = K.fk(b, sd .. "Foot")
			local N = K.fk(b, sd .. "LowerLeg")
			local S = K.fk(b, sd .. "UpperLeg")
			-- The knee's pole from the gait's own foot (a shuffled foot can pass under the knee and flip the leg).
			legs[sd] = { A, Rf, { N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 } }
			if shuffle then
				legs[sd][1] = { A[1], low[sd] + shuffle.hop * (A[2] - low[sd]), (r[6] or 0) + shuffle.reach * (A[3] - (r[6] or 0)) }
			end
		end
		local p = copy(b)
		p.missLeft, p.missRight = nil, nil
		p.LowerTorso[1] = (p.LowerTorso[1] or 0) + (lift or 0)
		if shuffle then p.LowerTorso[5] = low.root + shuffle.hop * ((p.LowerTorso[5] or 0) - low.root) end
		p.LowerTorso[2] = (p.LowerTorso[2] or 0) + 60 * sign
		local sh = rotY({ p.LowerTorso[4] or 0, 0, p.LowerTorso[6] or 0 }, turn)
		p.LowerTorso[4], p.LowerTorso[6] = sh[1], sh[3]
		p.UpperTorso[2] = (p.UpperTorso[2] or 0) - 45 * sign
		p.Head[2] = (p.Head[2] or 0) - 15 * sign
		for _, sd in { "Left", "Right" } do
			local g = legs[sd]
			K.leg(p, sd, rotY(g[1], turn), mul(yawM(back), g[2]), rotY(g[3], turn))
		end
		return p
	end
end

-- The strafe fix, a layer over `turned` (round 2, David: "strafe feels a lil off and weird maybe beause of the head
-- placement is a bit unnatuiral and the arm swings"), so it survives a re-derive from new gaits. Turning the hips
-- carries the gait's forward chest lean round into a sideways tilt and the head with it. So: the chest takes the gait's
-- own chest turn, yawed only CHEST_YAW into the travel; the head takes the gait's own head turn (level, facing the
-- lock's forward). A gait leaning far forward (the jog, 56 degrees) is brought up `lift` degrees, hips and chest,
-- and its head (25 to 32 down) `headLift`.
-- The arms (round 4, David: "have the arm swin normally like normal jogging and walking  just sligthly angled like 45
-- instead of strght forward or backward"): each arm is the gait's own (its swing counter to the legs, its elbow), its
-- swing plane yawed SWING_YAW into the travel and carried up `armLift` of the chest's `lift` (all of it put the jog's
-- forward pump at her chin once the chest was upright).
-- Round 5 (David: "make the jog arm movement slightly less erratic"): the jog's arm snaps through its swing and holds
-- at the ends, which read as jerky turned 45 degrees, so the jog strafe's arms are the gait's averaged over `smooth`
-- seconds either side (a box filter: the snap spread out, the swing about a tenth smaller).
local CHEST_YAW, SWING_YAW = 12, 45
local HANG = { walk = { lift = 0, headLift = 0 }, jog = { lift = 40, armLift = 20, headLift = 22, reach = 0.58, hop = 0.5, smooth = 0.06, len = L.clips.Jog.len } }
-- A rotation made square again (its Y, the bone's line, kept).
local function square(m)
	local x, y = { m[1], m[4], m[7] }, K.unit({ m[2], m[5], m[8] })
	x = K.unit(K.sub(x, K.scale(y, x[1] * y[1] + x[2] * y[2] + x[3] * y[3])))
	local z = { x[2] * y[3] - x[3] * y[2], x[3] * y[1] - x[1] * y[3], x[1] * y[2] - x[2] * y[1] }
	return { x[1], y[1], z[1], x[2], y[2], z[2], x[3], y[3], z[3] }
end
-- An arm of a looping gait at `t`: the upper arm's world turn and the elbow's and hand's angles, averaged over `win`
-- seconds either side (7 samples) when `win` is set.
local function armAt(base, len, t, sd, win)
	local b = base(t)
	if not win then return select(2, K.fk(b, sd .. "UpperArm")), copy(b[sd .. "LowerArm"]), copy(b[sd .. "Hand"]) end
	local M, lo, hd = { 0, 0, 0, 0, 0, 0, 0, 0, 0 }, { 0, 0, 0 }, { 0, 0, 0 }
	for i = -3, 3 do
		local q = base((t + win * i / 3) % len)
		local R = select(2, K.fk(q, sd .. "UpperArm"))
		for k = 1, 9 do M[k] += R[k] / 7 end
		for k = 1, 3 do lo[k] += (q[sd .. "LowerArm"][k] or 0) / 7; hd[k] += (q[sd .. "Hand"][k] or 0) / 7 end
	end
	return square(M), lo, hd
end
local function strafeFix(strafe, base, sign, arms)
	return function(t)
		local p, b = strafe(t), base(t)
		local Rlt = select(2, K.fk(p, "LowerTorso"))
		local Rsc = mul(K.euler(p.Spine or {}), K.euler(p.Chest or {}))
		local lift = K.euler({ arms.lift, 0, 0 })
		local ut = K.angles(mul(mul(T3(Rlt), mul(yawM(CHEST_YAW * sign), mul(lift, select(2, K.fk(b, "Chest"))))), T3(Rsc)))
		p.UpperTorso = { ut[1], ut[2], ut[3] }
		local Rch = select(2, K.fk(p, "Chest"))
		p.Head = K.angles(mul(T3(Rch), mul(K.euler({ arms.headLift, 0, 0 }), select(2, K.fk(b, "Head")))))
		for _, sd in { "Left", "Right" } do
			local Rcl = select(2, K.fk(p, sd .. "Clavicle"))
			local Rua, lo, hd = armAt(base, arms.len, t, sd, arms.smooth)
			p[sd .. "UpperArm"] = K.angles(mul(T3(Rcl), mul(yawM(SWING_YAW * sign), mul(K.euler({ arms.armLift or arms.lift, 0, 0 }), Rua))))
			p[sd .. "LowerArm"], p[sd .. "Hand"] = lo, hd
		end
		return p
	end
end

-- A turn's yaw about +Y (yawM's sign), from where it sends her forward (+Z).
local function yawOf(R) local f = K.app(R, { 0, 0, 1 }); return math.deg(math.atan2(f[1], f[3])) end

-- A gait played backwards in time (she travels backwards), the chest brought up by `lean` degrees and the legs
-- re-solved to where the watched pose's feet were.
-- The shoulders (round 4, David: "walk back needs to move shoulders more like right shoulder bit forward adn left, same
-- with runnign back, the shoulder needs to move naturally"): the chest yaws a further `twist` times her hips' own yaw
-- (the gait's, so it follows the stride, the shoulder opposite the leading leg forward); the head keeps its facing.
-- `arms` (round 5, David: "jogging back arm movement too much , and arms swinging too mich, make it the same arm
-- movement as jogging forward"): the arms keep the gait's own swing in the world, turned with the extra twist, carried
-- up `lift` degrees of the chest's uprighting (the jog's 56 degree lean brought to about 10), swung `amp` times as
-- far about their mean (the uprighted chest otherwise lifts the pump to her face) and opened `out` degrees from her sides
-- (so the smaller swing still clears her waist).
local function swingAbout(R, M, amp)
	local D = mul(R, T3(M))
	local a = math.acos(math.clamp((D[1] + D[5] + D[9] - 1) / 2, -1, 1))
	if a < 1e-6 then return M end
	local u = K.unit({ D[8] - D[6], D[3] - D[7], D[4] - D[2] })
	return mul(K.about(u, a * amp), M)
end
local function reversed(base, len, lean, twist, arms)
	local mean = {}
	if arms then
		for _, sd in { "Left", "Right" } do
			local M = { 0, 0, 0, 0, 0, 0, 0, 0, 0 }
			for i = 0, 29 do
				local R = select(2, K.fk(base(len * i / 30), sd .. "UpperArm"))
				for k = 1, 9 do M[k] += R[k] / 30 end
			end
			mean[sd] = square(M)
		end
	end
	return function(t)
		local b = base(len - t)
		local legs = {}
		for _, sd in { "Left", "Right" } do
			local A, Rf = K.fk(b, sd .. "Foot")
			local N = K.fk(b, sd .. "LowerLeg")
			local S = K.fk(b, sd .. "UpperLeg")
			legs[sd] = { A, Rf, { N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 } }
		end
		local p = copy(b)
		p.missLeft, p.missRight = nil, nil
		p.UpperTorso[1] = (p.UpperTorso[1] or 0) + lean
		p.Head[1] = (p.Head[1] or 0) - lean
		p.LowerTorso[1] = (p.LowerTorso[1] or 0) * 0.4
		p.Head[1] = p.Head[1] - ((b.LowerTorso[1] or 0) - p.LowerTorso[1])
		local Rlt = select(2, K.fk(p, "LowerTorso"))
		local Rch, Rhd = select(2, K.fk(p, "Chest")), select(2, K.fk(p, "Head"))
		local Rsc = mul(K.euler(p.Spine or {}), K.euler(p.Chest or {}))
		local ut = K.angles(mul(mul(T3(Rlt), mul(yawM(twist * yawOf(Rlt)), Rch)), T3(Rsc)))
		p.UpperTorso = { ut[1], ut[2], ut[3] }
		p.Head = K.angles(mul(T3(select(2, K.fk(p, "Chest"))), Rhd))
		if arms then
			for _, sd in { "Left", "Right" } do
				local Rcl = select(2, K.fk(p, sd .. "Clavicle"))
				local Rua = swingAbout(select(2, K.fk(b, sd .. "UpperArm")), mean[sd], arms.amp)
				local out = K.euler({ 0, 0, (sd == "Left" and -1 or 1) * (arms.out or 0) })
				p[sd .. "UpperArm"] = K.angles(mul(T3(Rcl), mul(yawM(twist * yawOf(Rlt)), mul(K.euler({ arms.lift, 0, 0 }), mul(out, Rua)))))
			end
		end
		for _, sd in { "Left", "Right" } do
			local g = legs[sd]
			K.leg(p, sd, g[1], g[2], g[3])
		end
		return p
	end
end

-- A dash pose from one key: the torso angles, then the root dropped so the lower foot sits `lift` over standing, then
-- the feet and fists put on their marks from the torso's centre (in D units).
local function dashPose(k)
	local pose = {
		LowerTorso = { k.tilt, k.yaw or 0, k.roll or 0, 0, 0, 0 },
		UpperTorso = { k.lean, 0, k.chestRoll or 0 },
		Head = { k.headPitch or -(k.tilt + k.lean) - 10, k.headYaw or 0, k.headRoll or 0 },
	}
	local T0, D = torso(pose)
	local yl = T0[2] - k.feet.Left.down * D
	local yr = T0[2] - k.feet.Right.down * D
	pose.LowerTorso[5] = K.ANKLE + k.lift - math.min(yl, yr)
	local C = { T0[1], T0[2] + pose.LowerTorso[5], T0[3] }
	local at = function(m) return { m.lat * D, C[2] - m.down * D, C[3] + m.back * D } end
	for _, sd in { "Left", "Right" } do
		local f = k.feet[sd]
		K.leg(pose, sd, at(f), K.euler({ f.pitch, 0, 0 }), f.pole)
	end
	local Rch = select(2, K.fk(pose, "Chest"))
	for _, sd in { "Left", "Right" } do
		K.reach(pose, sd, at(k.hands[sd]), Rch, k.hands[sd].pole)
	end
	return pose
end

-- A key with every field it reads, the head pitch defaulted to level.
local function norm(k)
	local o = copy(k)
	if o.headPitch == nil then o.headPitch = -(o.tilt + o.lean) - 10 end
	return o
end
-- Every number in a between a and b (the two keys share their fields).
local function mix(a, b, u)
	local o = {}
	for k, x in pairs(a) do
		local y = b[k]
		if type(x) == "table" then o[k] = mix(x, y or {}, u) else o[k] = x + ((y or x) - x) * u end
	end
	return o
end

-- The finish turn written nearest `prev` (either of the two Euler forms, each angle moved by whole turns), so a
-- settle never swings a joint the long way round.
local function near3(q, prev)
	local best, bd
	for _, c in { { q[1] or 0, q[2] or 0, q[3] or 0 }, { (q[1] or 0) + 180, 180 - (q[2] or 0), (q[3] or 0) + 180 } } do
		for k = 1, 3 do c[k] = c[k] + 360 * math.floor(((prev[k] or 0) - c[k]) / 360 + 0.5) end
		local d = math.abs(c[1] - (prev[1] or 0)) + math.abs(c[2] - (prev[2] or 0)) + math.abs(c[3] - (prev[3] or 0))
		if not bd or d < bd then best, bd = c, d end
	end
	return { best[1], best[2], best[3], q[4], q[5], q[6] }
end

-- The dash clip: keys at frames 0, 2, 8 and 12, then a settle into `finish` by frame 16 (30 fps).
local function dashClip(keys, finish)
	local last = norm(keys[#keys].k)
	return { loop = false, len = 16 / 30, step = 1 / 60, steady = true, lagK = 0, fn = function(t)
		local f = t * 30
		if f <= 12 then
			local a, b = keys[1], keys[2]
			for i = 2, #keys do
				if f <= keys[i].frame then a, b = keys[i - 1], keys[i] break end
			end
			local u = (f - a.frame) / (b.frame - a.frame)
			u = u * u * (3 - 2 * u)
			return dashPose(mix(norm(a.k), norm(b.k), u))
		end
		local s = math.clamp((f - 12) / 4, 0, 1)
		s = s * s * (3 - 2 * s)
		local a, o = dashPose(last), {}
		for joint, p in pairs(a) do
			if type(p) == "table" then
				local q = finish[joint] and near3(finish[joint], p) or {}
				local r = {}
				for j = 1, math.max(#p, #q) do r[j] = (p[j] or 0) + ((q[j] or 0) - (p[j] or 0)) * s end
				o[joint] = r
			end
		end
		for joint, q in pairs(finish) do
			if type(q) == "table" and not o[joint] then
				local r = {}
				for j = 1, #q do r[j] = q[j] * s end
				o[joint] = r
			end
		end
		return o
	end }
end

-- A key mirrored left to right (the side angles and the yaw the other way, the two sides swapped).
local function mirror(k)
	local o = copy(k)
	o.roll, o.chestRoll, o.yaw, o.headRoll, o.headYaw = -o.roll, -o.chestRoll, -o.yaw, -o.headRoll, -o.headYaw
	o.feet = { Left = o.feet.Right, Right = o.feet.Left }
	o.hands = { Left = o.hands.Right, Right = o.hands.Left }
	for _, side in pairs(o.feet) do side.lat = -side.lat; side.pole = { -side.pole[1], side.pole[2], side.pole[3] } end
	for _, side in pairs(o.hands) do side.lat = -side.lat; side.pole = { -side.pole[1], side.pole[2], side.pole[3] } end
	return o
end

-- The dash's key sets (frames 30 fps; the feet and fists in D units from her torso's centre, `back` behind her,
-- `down` below it, `lat` her right; the poles are world directions).
-- Standing, her torso's centre is 1.52 D over the ankle and the hips 0.39 D under it; a leg reaches 1.14 D.
local function over(k, o)
	local r = copy(k)
	for name, v in pairs(o) do
		if type(v) == "table" and type(r[name]) == "table" then r[name] = over(r[name], v) else r[name] = copy(v) end
	end
	return r
end
-- A key in short: torso {tilt, lean, roll, chestRoll, yaw, headRoll, headYaw}, lift, feet {lat, back, down, pitch, pole} and
-- hands {lat, back, down, pole}, each Left then Right.
local function key(t, lift, fl, fr, hl, hr)
	local f = function(a) return { lat = a[1], back = a[2], down = a[3], pitch = a[4], pole = a[5] } end
	local h = function(a) return { lat = a[1], back = a[2], down = a[3], pole = a[4] } end
	return { tilt = t[1], lean = t[2], roll = t[3] or 0, chestRoll = t[4] or 0, yaw = t[5] or 0, headRoll = t[6] or 0, headYaw = t[7] or 0, lift = lift,
		feet = { Left = f(fl), Right = f(fr) }, hands = { Left = h(hl), Right = h(hr) } }
end

-- Forward (TSB's): pitched about 60 degrees over, the hips at about two thirds of standing, the lead foot skimming
-- under them, the trailing leg stretched back and up with the toes pointed, the arms swept back along her sides.
local DASH_F0 = key({ -20, -14 }, 0, { -0.16, 0.0, 1.3, 0, { 0, 0.3, -1 } }, { 0.16, 0.6, 1.2, -30, { 0, -0.6, -1 } },
	{ -0.45, 0.2, 0.3, { 0, -1, 0.5 } }, { 0.45, 0.2, 0.3, { 0, -1, 0.5 } })
local DASH_F2 = key({ -46, -30 }, 0.3, { -0.16, 0.2, 0.85, 0, { 0, -0.2, -1 } }, { 0.16, 1.33, 0.66, -60, { 0, -1, 0.3 } },
	{ -0.5, 0.55, -0.05, { 0, -1, 0.5 } }, { 0.5, 0.55, -0.05, { 0, -1, 0.5 } })
DASH_F2.headPitch = 38
local DASH_F8 = over(DASH_F2, { tilt = -48, hands = { Left = { back = 0.6 }, Right = { back = 0.6 } } })
local DASH_F12 = key({ -30, -20 }, 0.05, { -0.16, -0.2, 1.2, 0, { 0, 0.3, -1 } }, { 0.16, 0.8, 0.95, -40, { 0, -1, -0.3 } },
	{ -0.42, 0.2, 0.25, { 0, -1, 0.5 } }, { 0.42, 0.2, 0.25, { 0, -1, 0.5 } })
DASH_F12.headPitch = 34
local DASH_KEYS = { { frame = 0, k = DASH_F0 }, { frame = 2, k = DASH_F2 }, { frame = 8, k = DASH_F8 }, { frame = 12, k = DASH_F12 } }

-- Back: a low hop backwards, the chest over the knees braced against it, the feet out in front skimming heel first,
-- the arms forward.
local BACK_F0 = key({ 0, -8 }, 0, { -0.16, -0.1, 1.45, 0, { 0, 0.3, -1 } }, { 0.16, 0.05, 1.45, 0, { 0, 0.3, -1 } },
	{ -0.42, -0.2, 0.45, { -0.5, -1, 0 } }, { 0.42, -0.2, 0.45, { 0.5, -1, 0 } })
local BACK_F2 = key({ 6, -28 }, 0.3, { -0.16, -0.45, 1.32, 20, { 0, 0.3, -1 } }, { 0.16, -0.6, 1.27, 25, { 0, 0.3, -1 } },
	{ -0.4, -0.48, 0.38, { -0.5, -1, 0 } }, { 0.4, -0.48, 0.38, { 0.5, -1, 0 } })
local BACK_F8 = over(BACK_F2, { lean = -30, lift = 0.25 })
local BACK_F12 = key({ 0, -10 }, 0, { -0.16, -0.25, 1.38, 0, { 0, 0.3, -1 } }, { 0.16, 0.05, 1.4, 0, { 0, 0.3, -1 } },
	{ -0.42, -0.3, 0.4, { -0.5, -1, 0 } }, { 0.42, -0.3, 0.4, { 0.5, -1, 0 } })
local BACK_KEYS = { { frame = 0, k = BACK_F0 }, { frame = 2, k = BACK_F2 }, { frame = 8, k = BACK_F8 }, { frame = 12, k = BACK_F12 } }

-- Left, a sharp lateral bound (#24's side dash, kept compact; round 2 after David's "these side dashes look a lil goofy"):
-- leaning about 20 degrees into the travel, the trailing leg pushing long off the ground then tucking under her, the
-- lead leg reaching out bent and landing first, the arms bent close as guards, the head counter-rolled level and
-- glancing into the dash. Right is its mirror.
local LEFT_F0 = key({ -8, -6, 8, 2, 0, -10, 4 }, 0, { -0.3, 0, 1.36, 0, { -0.4, 0.3, -1 } }, { 0.36, 0, 1.36, 0, { 0.4, 0.3, -1 } },
	{ -0.36, -0.3, 0.2, { -0.7, -0.7, 0.1 } }, { 0.25, -0.35, 0.2, { 0.7, -0.7, 0.1 } })
local LEFT_F2 = key({ -10, -4, 34, 4, 0, -34, 10 }, 0.02, { -0.3, -0.1, 0.78, 0, { -1, 0.5, -0.4 } }, { 0.8, 0.08, 1.18, -30, { 0.4, 0.2, -1 } },
	{ -0.35, -0.35, -0.12, { -0.8, -0.5, 0 } }, { 0.0, -0.42, 0.15, { 1, -0.5, 0 } })
local LEFT_F8 = key({ -12, -6, 28, 4, 0, -28, 10 }, 0.32, { -0.26, -0.1, 0.92, 0, { -0.5, 0.4, -1 } }, { 0.24, 0.14, 0.86, -35, { 0.1, 0.4, -1 } },
	{ -0.35, -0.35, -0.08, { -0.8, -0.5, 0 } }, { 0.02, -0.42, 0.15, { 1, -0.5, 0 } })
local LEFT_F12 = key({ -12, -8, 10, 2, 0, -12, 4 }, 0, { -0.42, -0.02, 1.25, 0, { -0.6, 0.3, -1 } }, { 0.28, 0.08, 1.2, -15, { 0.3, 0.3, -1 } },
	{ -0.4, -0.28, 0.25, { -0.7, -0.8, 0.1 } }, { 0.22, -0.32, 0.28, { 0.7, -0.8, 0.1 } })
local LEFT_KEYS = { { frame = 0, k = LEFT_F0 }, { frame = 2, k = LEFT_F2 }, { frame = 8, k = LEFT_F8 }, { frame = 12, k = LEFT_F12 } }
local RIGHT_KEYS = {}
for i, key in ipairs(LEFT_KEYS) do RIGHT_KEYS[i] = { frame = key.frame, k = mirror(key.k) } end

-- The slide's ground pose: hips rolled back, chest lying back, the lead leg out in front with its heel skimming, the
-- other foot by the lead knee, the trailing hand on the ground behind her, the other arm forward and up. `sh` (0 to 1
-- over the loop) adds the ride: a slow sway and a fast chatter off the ground (round 2, David: "make it feel more
-- impactfcul"). `drop` (0 to 1) is the impact: the hips slammed lower and the chest thrown forward over the legs.
local function slidePose(sh, drop)
	drop = drop or 0
	local pose = {
		LowerTorso = { 30, -6, 0, 0, 0, 0 },
		UpperTorso = { 16 - 24 * drop, 0, 0 },
		Head = { -36 + 18 * drop, 0, 0 },
	}
	if sh then
		local w = 2 * math.pi * sh
		pose.LowerTorso[3] = 1.2 * math.sin(w * 3 + 1) + 1.1 * math.sin(w * 12)
		pose.UpperTorso[3] = 0.8 * math.sin(w * 15 + 2)
	end
	local T0, D = torso(pose)
	local h1, h2 = K.fk(pose, "LeftUpperLeg")[2], K.fk(pose, "RightUpperLeg")[2]
	pose.LowerTorso[5] = K.ground + 0.62 - 0.12 * drop - math.min(h1, h2)
	if sh then pose.LowerTorso[5] = pose.LowerTorso[5] + 0.015 * math.sin(2 * math.pi * sh * 15) end
	local C = { T0[1], T0[2] + pose.LowerTorso[5], T0[3] }
	K.leg(pose, "Left", { -0.12 * D, K.ground + 0.42, C[3] - 1.05 * D }, K.euler({ 25, 0, 0 }), { 0, 1, -0.3 })
	K.leg(pose, "Right", { 0.05 * D, K.ground + 0.55, C[3] - 0.45 * D }, K.euler({ 5, 0, -40 }), { 0.5, 1, -0.4 })
	local Rch = select(2, K.fk(pose, "Chest"))
	K.reach(pose, "Right", { 0.62 * D, K.ground + 0.14, C[3] + 0.55 * D }, mul(Rch, K.euler({ -60, 0, 0 })), { 0.6, 0.2, 1 })
	K.reach(pose, "Left", { -0.5 * D, C[2] + 0.1 * D, C[3] - 0.55 * D }, Rch, { -0.5, -1, 0 })
	return pose
end

-- A joint turn part way from a to b along the shortest path (nil when the two are opposite turns).
local function turnTo(a, b, s)
	local R1, R2 = K.euler(a), K.euler(b)
	local d = K.mul(T3(R1), R2)
	local ang = math.acos(math.clamp((d[1] + d[5] + d[9] - 1) / 2, -1, 1))
	if ang < 1e-6 then return { a[1] or 0, a[2] or 0, a[3] or 0 } end
	local ax = { d[8] - d[6], d[3] - d[7], d[4] - d[2] }
	local l = math.sqrt(ax[1] ^ 2 + ax[2] ^ 2 + ax[3] ^ 2)
	if l < 1e-6 then return nil end
	return K.angles(K.mul(R1, K.about({ ax[1] / l, ax[2] / l, ax[3] / l }, ang * s)))
end

-- Every joint turned part way from a to b along the shortest path (missing joints as zeros), translations lerped.
local function blend(a, b, s)
	local o = {}
	for joint, p in pairs(a) do
		if type(p) == "table" then
			local q = b[joint] and near3(b[joint], p) or {}
			local r = turnTo(p, q, s) or {}
			if not r[1] then for j = 1, 3 do r[j] = (p[j] or 0) + ((q[j] or 0) - (p[j] or 0)) * s end end
			for j = 4, math.max(#p, #q) do r[j] = (p[j] or 0) + ((q[j] or 0) - (p[j] or 0)) * s end
			o[joint] = r
		end
	end
	for joint, q in pairs(b) do
		if type(q) == "table" and not o[joint] then
			local r = turnTo({ 0, 0, 0 }, q, s) or {}
			if not r[1] then for j = 1, 3 do r[j] = (q[j] or 0) * s end end
			for j = 4, #q do r[j] = q[j] * s end
			o[joint] = r
		end
	end
	return o
end

-- An ankle never below FLOOR over the ground: a blend that drops the root faster than a leg folds re-solves that leg
-- to the same spot raised, its knee kept where it pointed.
local FLOOR = 0.14
local function aboveGround(pose)
	for _, sd in { "Left", "Right" } do
		local A, Rf = K.fk(pose, sd .. "Foot")
		if A[2] < K.ground + FLOOR then
			local N, S = K.fk(pose, sd .. "LowerLeg"), K.fk(pose, sd .. "UpperLeg")
			K.leg(pose, sd, { A[1], K.ground + FLOOR, A[3] }, Rf, { N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 })
		end
	end
	return pose
end

-- A clip between joint-table keys: smoothstep from each key to the next, kept above the ground.
local function keysClip(len, keys)
	return { loop = false, len = len, step = 1 / 60, steady = true, lagK = 0, fn = function(t)
		local i = 1
		while i < #keys and keys[i + 1][1] < t do i += 1 end
		local a, b = keys[math.min(i, #keys - 1)], keys[math.min(i + 1, #keys)]
		local u = math.clamp((t - a[1]) / (b[1] - a[1]), 0, 1)
		u = u * u * (3 - 2 * u)
		return aboveGround(blend(a[2], b[2], u))
	end }
end

-- The slide and crouch poses: S0 at rest on the ground, P the push off it, C the crouch, J the bonk's jolt.
local S0 = slidePose(0)
local SLAM = slidePose(nil, 1)
-- The slam out of a pose: the arms only halfway from it to the slide's, so they travel evenly through the entry
-- instead of whipping to the ground by the slam.
local ARMS = { "LeftClavicle", "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightClavicle", "RightUpperArm", "RightLowerArm", "RightHand" }
local function slamFrom(a)
	local o, m = copy(SLAM), blend(a, S0, 0.5)
	for _, j in ARMS do o[j] = m[j] end
	return o
end
local P = dashPose(key({ 0, -14 }, 0, { -0.16, -0.5, 1.15, 10, { 0, 0.3, -1 } }, { 0.16, 0.1, 1.1, 0, { 0, 0.3, -1 } },
	{ -0.45, -0.4, 0.2, { -0.5, -1, 0 } }, { 0.6, 0.35, 0.55, { 0.6, 0.2, 1 } }))
local C = dashPose(key({ -16, -14 }, 0, { -0.22, -0.15, 1.05, 0, { -0.3, 0.3, -1 } }, { 0.22, 0.2, 1.05, 0, { 0.3, 0.3, -1 } },
	{ -0.4, -0.35, 0.45, { -0.3, -1, 0 } }, { 0.4, -0.3, 0.45, { 0.3, -1, 0 } }))
local BONK = copy(S0)
BONK.UpperTorso[1] = BONK.UpperTorso[1] + 22
BONK.Head[1] = BONK.Head[1] + 14
BONK.LeftUpperArm[1] = BONK.LeftUpperArm[1] + 50
BONK.RightUpperArm[1] = BONK.RightUpperArm[1] + 50
BONK.LowerTorso[5] = BONK.LowerTorso[5] + 0.3

-- The crouch's legs, kept put while the idle breathes and the root moves.
local C_LEGS = {}
for _, sd in { "Left", "Right" } do
	local A, Rf = K.fk(C, sd .. "Foot")
	local N, S = K.fk(C, sd .. "LowerLeg"), K.fk(C, sd .. "UpperLeg")
	C_LEGS[sd] = { A, Rf, { N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 } }
end
local function crouchIdle(t)
	local p = copy(C)
	local b = math.sin(2 * math.pi * t / 2)
	p.UpperTorso[1] = (p.UpperTorso[1] or 0) + 2 * b
	p.LowerTorso[5] = (p.LowerTorso[5] or 0) + 0.03 * b
	for _, sd in { "Left", "Right" } do
		local g = C_LEGS[sd]
		K.leg(p, sd, g[1], g[2], g[3])
	end
	return p
end

-- The walk crouched: its steps shortened and its foot lift reduced, the root lower, the body folded over them.
local function crouchWalk(t)
	local b = L.clips.Walk.fn(t)
	local legs = {}
	for _, sd in { "Left", "Right" } do
		local A, Rf = K.fk(b, sd .. "Foot")
		local N, S = K.fk(b, sd .. "LowerLeg"), K.fk(b, sd .. "UpperLeg")
		legs[sd] = { { 0.6 * A[1], K.ANKLE + 0.8 * (A[2] - K.ANKLE), 0.6 * A[3] }, Rf,
			{ N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 } }
	end
	local p = copy(b)
	p.missLeft, p.missRight = nil, nil
	p.LowerTorso[1] = (p.LowerTorso[1] or 0) - 12
	p.LowerTorso[5] = (p.LowerTorso[5] or 0) - 0.75
	p.UpperTorso[1] = (p.UpperTorso[1] or 0) - 10
	p.Head[1] = (p.Head[1] or 0) + 22
	for _, sd in { "Left", "Right" } do
		local g = legs[sd]
		K.leg(p, sd, g[1], g[2], g[3])
	end
	return p
end

-- The clips: the two gaits turned into the four strafes, the two back-pedals, and the four dashes.
local W, J = L.clips.Walk.len, L.clips.Jog.len
T.clips = {
	StrafeL = { loop = true, len = W, step = 1 / 60, steady = true, fn = strafeFix(turned(L.clips.Walk.fn, 1, HANG.walk.lift), L.clips.Walk.fn, 1, HANG.walk) },
	StrafeR = { loop = true, len = W, step = 1 / 60, steady = true, fn = strafeFix(turned(L.clips.Walk.fn, -1, HANG.walk.lift), L.clips.Walk.fn, -1, HANG.walk) },
	StrafeJogL = { loop = true, len = J, step = 1 / 60, steady = true, fn = strafeFix(turned(L.clips.Jog.fn, 1, HANG.jog.lift, { len = J, reach = HANG.jog.reach, hop = HANG.jog.hop }), L.clips.Jog.fn, 1, HANG.jog) },
	StrafeJogR = { loop = true, len = J, step = 1 / 60, steady = true, fn = strafeFix(turned(L.clips.Jog.fn, -1, HANG.jog.lift, { len = J, reach = HANG.jog.reach, hop = HANG.jog.hop }), L.clips.Jog.fn, -1, HANG.jog) },
	WalkBack = { loop = true, len = W, step = 1 / 60, steady = true, fn = reversed(L.clips.Walk.fn, W, 8, 1.2) },
	JogBack = { loop = true, len = J, step = 1 / 60, steady = true, fn = reversed(L.clips.Jog.fn, J, 13, 0.47, { lift = 20, amp = 0.7, out = 8 }) },
	Dash = dashClip(DASH_KEYS, L.clips.Run.fn(0)),
	DashB = dashClip(BACK_KEYS, L.NEUTRAL),
	DashL = dashClip(LEFT_KEYS, L.NEUTRAL),
	DashR = dashClip(RIGHT_KEYS, L.NEUTRAL),
	Slide = { loop = true, len = 1.2, step = 1 / 60, steady = true, fn = function(t) return slidePose(t / 1.2) end },
	SlideIn = keysClip(0.27, { { 0, L.clips.Run.fn(0) }, { 0.13, slamFrom(L.clips.Run.fn(0)) }, { 0.27, S0 } }),
	SlideUp = keysClip(0.267, { { 0, S0 }, { 0.08, P }, { 0.267, L.clips.Run.fn(0) } }),
	SlideStand = keysClip(0.333, { { 0, S0 }, { 0.333, C } }),
	SlideJump = keysClip(0.167, { { 0, S0 }, { 0.167, L.clips.Air.keys[1][2] } }),
	SlideBonk = keysClip(0.5, { { 0, S0 }, { 0.08, BONK }, { 0.25, C }, { 0.5, L.NEUTRAL } }),
	CrouchIdle = { loop = true, len = 2, step = 1 / 60, steady = true, fn = crouchIdle },
	CrouchWalk = { loop = true, len = L.clips.Walk.len, step = 1 / 60, steady = true, fn = crouchWalk },
}
T.clips.SlideInDash = keysClip(0.24, { { 0, T.clips.Dash.fn(8 / 30) }, { 0.11, slamFrom(T.clips.Dash.fn(8 / 30)) }, { 0.24, S0 } })
T.stride = { CrouchWalk = L.stride.Walk * 0.6, StrafeJogL = L.stride.Jog * HANG.jog.reach, StrafeJogR = L.stride.Jog * HANG.jog.reach }

return T

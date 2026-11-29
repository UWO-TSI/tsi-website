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

-- A gait's pose turned sideways: the feet's ground path 90 degrees, the hips 60 into the travel, the chest and head
-- facing forward again, the legs re-solved so the planted foot still holds.
local function turned(base, sign)
	local turn, back = 90 * sign, 60 * sign
	return function(t)
		local b = base(t)
		local legs = {}
		for _, sd in { "Left", "Right" } do
			local A, Rf = K.fk(b, sd .. "Foot")
			local N = K.fk(b, sd .. "LowerLeg")
			local S = K.fk(b, sd .. "UpperLeg")
			legs[sd] = { A, Rf, { N[1] - (S[1] + A[1]) / 2, N[2] - (S[2] + A[2]) / 2, N[3] - (S[3] + A[3]) / 2 } }
		end
		local p = copy(b)
		p.missLeft, p.missRight = nil, nil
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

-- A gait played backwards in time (she travels backwards), the chest brought up by `lean` degrees and the legs
-- re-solved to where the watched pose's feet were.
local function reversed(base, len, lean)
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
		Head = { k.headPitch or -(k.tilt + k.lean) - 10, 0, k.headRoll or 0 },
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
	o.roll, o.chestRoll, o.yaw, o.headRoll = -o.roll, -o.chestRoll, -o.yaw, -o.headRoll
	o.feet = { Left = o.feet.Right, Right = o.feet.Left }
	o.hands = { Left = o.hands.Right, Right = o.hands.Left }
	for _, side in pairs(o.feet) do side.lat = -side.lat; side.pole = { -side.pole[1], side.pole[2], side.pole[3] } end
	for _, side in pairs(o.hands) do side.lat = -side.lat; side.pole = { -side.pole[1], side.pole[2], side.pole[3] } end
	return o
end

-- The dash's key sets (frames 30 fps; the feet and fists in D units from her torso's centre, `back` behind her,
-- `down` below it, `lat` her right; the poles are world directions).
local DASH_F0 = {
	tilt = -18, lean = -16, roll = 0, chestRoll = 0, yaw = 0, headRoll = 0, lift = 0,
	feet = {
		Left = { lat = -0.16, back = -0.3, down = 0.7, pitch = 0, pole = { 0, 0.3, -1 } },
		Right = { lat = 0.16, back = 0.5, down = 0.6, pitch = -30, pole = { 0, -0.6, -1 } },
	},
	hands = {
		Left = { lat = -0.45, back = 0.4, down = 0.2, pole = { 0, -1, 0.5 } },
		Right = { lat = 0.45, back = 0.4, down = 0.2, pole = { 0, -1, 0.5 } },
	},
}
local DASH_F2 = { tilt = -32, lean = -30, lift = 0.15,
	feet = {
		Left = { lat = -0.16, back = -0.15, down = 0.62, pitch = 0, pole = { 0, -0.5, -1 } },
		Right = { lat = 0.16, back = 1.0, down = 0.4, pitch = -50, pole = { 0, -1, -0.2 } },
	},
	hands = {
		Left = { lat = -0.42, back = 0.6, down = 0.05, pole = { 0, -1, 0.5 } },
		Right = { lat = 0.42, back = 0.6, down = 0.05, pole = { 0, -1, 0.5 } },
	},
}
local function over(k, o)
	local r = copy(k)
	for name, v in pairs(o) do
		if type(v) == "table" and type(r[name]) == "table" then r[name] = over(r[name], v) else r[name] = copy(v) end
	end
	return r
end
local DASH_F8 = over(DASH_F2, { tilt = -34, hands = { Left = { back = 0.6 }, Right = { back = 0.6 } } })
local DASH_F12 = over(DASH_F0, { tilt = -24, lean = -22, lift = 0.05,
	feet = {
		Left = { lat = -0.16, back = -0.4, down = 0.72, pitch = 0, pole = { 0, 0.3, -1 } },
		Right = { lat = 0.16, back = 0.5, down = 0.5, pitch = -30, pole = { 0, -1, -0.4 } },
	},
	hands = {
		Left = { lat = -0.45, back = 0.1, down = 0.2, pole = { 0, -1, 0.5 } },
		Right = { lat = 0.45, back = 0.1, down = 0.2, pole = { 0, -1, 0.5 } },
	},
})
local DASH_KEYS = { { frame = 0, k = DASH_F0 }, { frame = 2, k = DASH_F2 }, { frame = 8, k = DASH_F8 }, { frame = 12, k = DASH_F12 } }

local BACK_F0 = {
	tilt = 0, lean = -10, roll = 0, chestRoll = 0, yaw = 0, headRoll = 0, lift = 0,
	feet = {
		Left = { lat = -0.16, back = -0.3, down = 0.72, pitch = 0, pole = { 0, 0.3, -1 } },
		Right = { lat = 0.16, back = 0, down = 0.72, pitch = 0, pole = { 0, 0.3, -1 } },
	},
	hands = {
		Left = { lat = -0.45, back = -0.4, down = 0.25, pole = { 0, -1, 0 } },
		Right = { lat = 0.45, back = -0.4, down = 0.25, pole = { 0, -1, 0 } },
	},
}
local BACK_F2 = { tilt = 4, lean = -22, lift = 0.1,
	feet = {
		Left = { lat = -0.14, back = -0.55, down = 0.66, pitch = 15, pole = { 0, 0.6, -1 } },
		Right = { lat = 0.14, back = -0.25, down = 0.7, pitch = 10, pole = { 0, 0.6, -1 } },
	},
	hands = {
		Left = { lat = -0.45, back = -0.65, down = 0.05, pole = { 0, -1, 0 } },
		Right = { lat = 0.45, back = -0.65, down = 0.05, pole = { 0, -1, 0 } },
	},
}
local BACK_F8 = over(BACK_F2, { lean = -24 })
local BACK_F12 = over(BACK_F0, { tilt = 0, lean = -12, lift = 0,
	feet = {
		Left = { lat = -0.16, back = -0.35, down = 1.44, pitch = 0, pole = { 0, 0.3, -1 } },
		Right = { lat = 0.16, back = 0.05, down = 1.44, pitch = 0, pole = { 0, 0.3, -1 } },
	},
	hands = {
		Left = { lat = -0.45, back = -0.4, down = 0.25, pole = { 0, -1, 0 } },
		Right = { lat = 0.45, back = -0.4, down = 0.25, pole = { 0, -1, 0 } },
	},
})
local BACK_KEYS = { { frame = 0, k = BACK_F0 }, { frame = 2, k = BACK_F2 }, { frame = 8, k = BACK_F8 }, { frame = 12, k = BACK_F12 } }

local LEFT_F0 = {
	tilt = -6, lean = -4, roll = 12, chestRoll = 6, yaw = 4, headRoll = -12, lift = 0,
	feet = {
		Left = { lat = -0.6, back = 0, down = 0.7, pitch = 0, pole = { -1, 0.2, -0.6 } },
		Right = { lat = 0.2, back = 0, down = 0.66, pitch = 0, pole = { 0.3, 0, -1 } },
	},
	hands = {
		Left = { lat = -0.7, back = 0, down = -0.2, pole = { -0.3, -1, 0.3 } },
		Right = { lat = 0, back = -0.3, down = 0.2, pole = { 0.6, -1, 0 } },
	},
}
local LEFT_F2 = { tilt = -10, lean = -8, roll = 28, chestRoll = 12, yaw = 10, headRoll = -30, lift = 0.12,
	feet = {
		Left = { lat = -1.0, back = -0.1, down = 0.62, pitch = 0, pole = { -1, 0.2, -0.6 } },
		Right = { lat = 0.05, back = 0.15, down = 0.45, pitch = -40, pole = { 0.3, 0, -1 } },
	},
	hands = {
		Left = { lat = -1.0, back = 0.05, down = -0.55, pole = { -0.3, -1, 0.3 } },
		Right = { lat = -0.15, back = -0.45, down = 0.1, pole = { 0.6, -1, 0 } },
	},
}
local LEFT_F8 = over(LEFT_F2, { roll = 31 })
local LEFT_F12 = over(LEFT_F0, { tilt = -6, lean = -4, roll = 8, chestRoll = 4, yaw = 4, headRoll = -8, lift = 0,
	feet = {
		Left = { lat = -0.45, back = 0, down = 1.48, pitch = 0, pole = { -1, 0.2, -0.6 } },
		Right = { lat = 0.2, back = 0, down = 1.48, pitch = 0, pole = { 0.3, 0, -1 } },
	},
	hands = {
		Left = { lat = -0.8, back = 0, down = 0.25, pole = { -0.3, -1, 0.3 } },
		Right = { lat = 0.3, back = -0.2, down = 0.3, pole = { 0.6, -1, 0 } },
	},
})
local LEFT_KEYS = { { frame = 0, k = LEFT_F0 }, { frame = 2, k = LEFT_F2 }, { frame = 8, k = LEFT_F8 }, { frame = 12, k = LEFT_F12 } }
local RIGHT_KEYS = {}
for i, key in ipairs(LEFT_KEYS) do RIGHT_KEYS[i] = { frame = key.frame, k = mirror(key.k) } end

-- The clips: the two gaits turned into the four strafes, the two back-pedals, and the four dashes.
local W, J, R = L.clips.Walk.len, L.clips.Jog.len, L.clips.Run.len
T.clips = {
	StrafeL = { loop = true, len = W, step = 1 / 60, steady = true, fn = turned(L.clips.Walk.fn, 1) },
	StrafeR = { loop = true, len = W, step = 1 / 60, steady = true, fn = turned(L.clips.Walk.fn, -1) },
	StrafeJogL = { loop = true, len = J, step = 1 / 60, steady = true, fn = turned(L.clips.Jog.fn, 1) },
	StrafeJogR = { loop = true, len = J, step = 1 / 60, steady = true, fn = turned(L.clips.Jog.fn, -1) },
	StrafeRunL = { loop = true, len = R, step = 1 / 60, steady = true, fn = turned(L.clips.Run.fn, 1) },
	StrafeRunR = { loop = true, len = R, step = 1 / 60, steady = true, fn = turned(L.clips.Run.fn, -1) },
	WalkBack = { loop = true, len = W, step = 1 / 60, steady = true, fn = reversed(L.clips.Walk.fn, W, 8) },
	JogBack = { loop = true, len = J, step = 1 / 60, steady = true, fn = reversed(L.clips.Jog.fn, J, 13) },
	RunBack = { loop = true, len = R, step = 1 / 60, steady = true, fn = reversed(L.clips.Run.fn, R, 30) },
	Dash = dashClip(DASH_KEYS, L.clips.Run.fn(0)),
	DashB = dashClip(BACK_KEYS, L.NEUTRAL),
	DashL = dashClip(LEFT_KEYS, L.NEUTRAL),
	DashR = dashClip(RIGHT_KEYS, L.NEUTRAL),
}

return T

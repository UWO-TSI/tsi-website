-- Her body's kinematics for authoring (lane body-2m, page 6), ReplicatedStorage.HerIK in Studio: forward kinematics over
-- a pose table (HerLoco's convention), the joints' rest offsets from HerRig (generated from her clip file), and the
-- solves the clips need:
--   hold(pose, grip, at, dir, opts): her right hand on a tool's grip at `at`, the tool's working end along `dir` (both
--     in her root's frame, studs), the arm reaching there (two-bone IK) and the wrist turned about the tool's axis to the
--     most relaxed hand; with opts.left = studs along the tool, her left hand on the handle there too (page 5 marks:
--     "two hand on shovel", "two hands"). A tool's grip turns it in her hand (Character.tsx USE_GRIPS), so the hand's
--     orientation decides where the tool points: HerRig.toolAxis is the tool's working end in her right hand's frame.
--   reach(pose, side, at, handRot, pole): one arm's hand (its socket: the fist's grip point) to a point.
--   ground: the floor's height under her root (studs; her hip is 2.9546 studs up).
-- Matrices are 3x3 tables in rows (CFrame's R00..R22), vectors 3-tables, angles in degrees. Pure Luau, so the local
-- export (art/roblox/kit/local) runs it as Studio does.
local R = require(script.Parent.HerRig)
local K = {}

local rad, deg, sin, cos = math.rad, math.deg, math.sin, math.cos
local function mul(a, b)
	local o = {}
	for i = 0, 2 do for j = 0, 2 do
		o[i * 3 + j + 1] = a[i * 3 + 1] * b[j + 1] + a[i * 3 + 2] * b[3 + j + 1] + a[i * 3 + 3] * b[6 + j + 1]
	end end
	return o
end
local function T(a) return { a[1], a[4], a[7], a[2], a[5], a[8], a[3], a[6], a[9] } end
local function app(m, v) return { m[1] * v[1] + m[2] * v[2] + m[3] * v[3], m[4] * v[1] + m[5] * v[2] + m[6] * v[3], m[7] * v[1] + m[8] * v[2] + m[9] * v[3] } end
local function add(a, b) return { a[1] + b[1], a[2] + b[2], a[3] + b[3] } end
local function sub(a, b) return { a[1] - b[1], a[2] - b[2], a[3] - b[3] } end
local function scale(a, k) return { a[1] * k, a[2] * k, a[3] * k } end
local function dot(a, b) return a[1] * b[1] + a[2] * b[2] + a[3] * b[3] end
local function cross(a, b) return { a[2] * b[3] - a[3] * b[2], a[3] * b[1] - a[1] * b[3], a[1] * b[2] - a[2] * b[1] } end
local function len(a) return math.sqrt(dot(a, a)) end
local function unit(a) local l = len(a); return l > 1e-9 and scale(a, 1 / l) or { 0, 1, 0 } end
K.add, K.sub, K.scale, K.unit, K.len, K.app, K.mul = add, sub, scale, unit, len, app, mul

-- Rx(x) Ry(y) Rz(z), CFrame.Angles' order; and back.
local function euler(r)
	local x, y, z = rad(r[1] or 0), rad(r[2] or 0), rad(r[3] or 0)
	local cx, sx, cy, sy, cz, sz = cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)
	return mul(mul({ 1, 0, 0, 0, cx, -sx, 0, sx, cx }, { cy, 0, sy, 0, 1, 0, -sy, 0, cy }), { cz, -sz, 0, sz, cz, 0, 0, 0, 1 })
end
local function angles(m)
	return { deg(math.atan2(-m[6], m[9])), deg(math.asin(math.clamp(m[3], -1, 1))), deg(math.atan2(-m[2], m[1])) }
end
-- The turn about the unit axis `u` by `a` radians (Rodrigues), and the shortest turn taking unit `a` onto unit `b`.
local function about(u, a)
	local c, s, t = cos(a), sin(a), 1 - cos(a)
	local x, y, z = u[1], u[2], u[3]
	return { t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c }
end
local function arc(a, b)
	local c = dot(a, b)
	local ax = cross(a, b)
	if len(ax) < 1e-8 then
		if c > 0 then return { 1, 0, 0, 0, 1, 0, 0, 0, 1 } end
		local p = math.abs(a[1]) < 0.9 and { 1, 0, 0 } or { 0, 1, 0 }
		return about(unit(cross(a, p)), math.pi)
	end
	return about(unit(ax), math.atan2(len(ax), c))
end
local function turned(m) return math.acos(math.clamp((m[1] + m[5] + m[9] - 1) / 2, -1, 1)) end -- how far a turn turns
K.euler, K.angles, K.about, K.arc = euler, angles, about, arc

local PARENT = {
	UpperTorso = "LowerTorso", Spine = "UpperTorso", Chest = "Spine", Head = "Chest",
	RightClavicle = "Chest", RightUpperArm = "RightClavicle", RightLowerArm = "RightUpperArm", RightHand = "RightLowerArm",
	LeftClavicle = "Chest", LeftUpperArm = "LeftClavicle", LeftLowerArm = "LeftUpperArm", LeftHand = "LeftLowerArm",
	RightUpperLeg = "LowerTorso", RightLowerLeg = "RightUpperLeg", RightFoot = "RightLowerLeg",
	LeftUpperLeg = "LowerTorso", LeftLowerLeg = "LeftUpperLeg", LeftFoot = "LeftLowerLeg",
}
K.ground = -2.9546

-- Where a joint is and how it's turned in her root's frame, for this pose (only the joints a pose keys turn).
function K.fk(pose, joint)
	if joint == "LowerTorso" then
		local p = pose.LowerTorso or {}
		return { p[4] or 0, p[5] or 0, p[6] or 0 }, euler(p)
	end
	local pp, pr = K.fk(pose, PARENT[joint])
	return add(pp, app(pr, R.offset[joint])), mul(pr, euler(pose[joint] or {}))
end

-- Two bones from joint S (its parent turned Rp, its rest bones oa then ob) so the end reaches W, the middle joint
-- displaced toward `pole`. Each bone is set by a whole frame, its direction and its hinge (the elbow's or the knee's
-- axis, `hinge` in the bone's own frame: +X for the elbow, -X for the knee), so the solve has no singular pose: an arm
-- swung straight up stays put instead of flipping (a shortest swing from rest would turn about any axis there).
-- Returns the two bones' joint turns (local) and the lower bone's world turn.
local function cols(a, b, c) return { a[1], b[1], c[1], a[2], b[2], c[2], a[3], b[3], c[3] } end
local function frame(dir, hinge) -- columns: the bone's direction, its hinge made square to it, and their cross
	local u = unit(dir)
	local h = unit(sub(hinge, scale(u, dot(hinge, u))))
	return cols(u, h, cross(u, h))
end
local function twoBone(Rp, S, oa, ob, W, pole, hinge)
	local a, b = len(oa), len(ob)
	local SW = sub(W, S)
	local d = math.clamp(len(SW), math.abs(a - b) + 1e-3, a + b - 1e-3)
	local u = unit(SW)
	local v = unit(sub(pole, scale(u, dot(pole, u))))
	local ca = (a * a + d * d - b * b) / (2 * a * d)
	local E = add(S, add(scale(u, a * ca), scale(v, a * math.sqrt(math.max(0, 1 - ca * ca)))))
	local Wd = add(S, scale(u, d))
	local hw = unit(cross(v, u)) -- the hinge in the world: the middle joint bends out toward the pole
	local hl = { hinge, 0, 0 }
	local Ru = mul(frame(sub(E, S), hw), T(frame(oa, hl)))
	local Rl = mul(frame(sub(Wd, E), hw), T(frame(ob, hl)))
	return angles(mul(T(Rp), Ru)), angles(mul(T(Ru), Rl)), Rl
end

-- One arm (`side` "Right"/"Left") so its hand's socket (the fist's grip point) is at `at` with the hand turned `hand`
-- (a world turn); `pole` is where the elbow points (world direction). Writes the arm's three joints into the pose.
function K.reach(pose, side, at, hand, pole)
	local sock = side == "Right" and R.socketR or R.socketL
	local W = sub(at, app(hand, sock.at)) -- the wrist
	local S = K.fk(pose, side .. "UpperArm")
	local Rcl = select(2, K.fk(pose, side .. "Clavicle"))
	local ua, la, Rfa = twoBone(Rcl, S, R.offset[side .. "LowerArm"], R.offset[side .. "Hand"], W, pole, 1)
	pose[side .. "UpperArm"], pose[side .. "LowerArm"], pose[side .. "Hand"] = ua, la, angles(mul(T(Rfa), hand))
	-- How far the fist fell short (studs; not a joint, so the clip builder skips it): the authoring checks keep it ~0.
	local hp, hr = K.fk(pose, side .. "Hand")
	pose["miss" .. side] = len(sub(add(hp, app(hr, sock.at)), at))
	return pose
end

-- One leg so its ankle (the Foot joint) is at `at` with the foot turned `foot` (a world turn), the knee toward `pole`.
function K.leg(pose, side, at, foot, pole)
	local S = K.fk(pose, side .. "UpperLeg")
	local Rlt = select(2, K.fk(pose, "LowerTorso"))
	local ul, ll, Rshin = twoBone(Rlt, S, R.offset[side .. "LowerLeg"], R.offset[side .. "Foot"], at, pole or { 0, 0, -1 }, -1)
	pose[side .. "UpperLeg"], pose[side .. "LowerLeg"], pose[side .. "Foot"] = ul, ll, angles(mul(T(Rshin), foot))
	pose["miss" .. side .. "Foot"] = len(sub(K.fk(pose, side .. "Foot"), at))
	return pose
end
-- Her leg's reach, hip to ankle (studs), and the ankle's height over the floor standing.
K.LEG = len(R.offset.RightLowerLeg) + len(R.offset.RightFoot)
K.ANKLE = -2.4446 -- her rest ankle under the hip (0.51 studs over the floor)

-- The hand turn putting a tool's working end along `dir`, turned about that axis to the most relaxed wrist for this arm
-- reaching `at` (tried every 15 degrees round the axis). With `memo` (a table kept across a clip's frames), the turn
-- also stays near the last frame's, so the wrist never flips to another twist between frames. `from`: how far a hand
-- turn is from the last frame's (radians), 0 without one.
local function from(h, last) return last and turned(mul(T(last), h)) or 0 end
local FACE_STEP = math.rad(9) -- the most a tool rolls toward its face in a frame (1/60 s)
local function toolHand(pose, side, axisHand, at, dir, pole, memo, faceHand, face)
	local Rch = select(2, K.fk(pose, "Chest"))
	local base = mul(arc(unit(app(Rch, axisHand)), dir), Rch)
	if face then
		-- Turned about the tool's axis so its face (HerRig.toolFace) looks along `face`, square to the axis: the pickaxe's
		-- point and the shovel's scoop where the beat wants them, whatever that does to the wrist.
		-- With `memo`, carried on from the last frame's hand by the least turn, then rolled toward the face at most
		-- FACE_STEP a frame: no spin where the face lies near the tool's axis (its roll is ill-defined there).
		local from = base
		if memo and memo[side] then from = mul(arc(unit(app(memo[side], axisHand)), dir), memo[side]) end
		local f0 = app(from, faceHand)
		local a = sub(f0, scale(dir, dot(f0, dir)))
		local b = sub(face, scale(dir, dot(face, dir)))
		local roll = math.atan2(dot(cross(a, b), dir), dot(a, b))
		if memo and memo[side] then roll = math.clamp(roll, -FACE_STEP, FACE_STEP) end
		local h = mul(about(dir, roll), from)
		if memo then memo[side] = h end
		return h
	end
	local best, bestTurn
	for i = 0, 23 do
		local h = mul(about(dir, i * math.pi / 12), base)
		local p = {}
		for k, v in pairs(pose) do p[k] = v end
		K.reach(p, side, at, h, pole)
		local tw = turned(euler(p[side .. "Hand"])) + 0.5 * turned(euler(p[side .. "LowerArm"])) + (memo and 3 * from(h, memo[side]) or 0)
		if not bestTurn or tw < bestTurn then best, bestTurn = h, tw end
	end
	if memo then memo[side] = best end
	return best
end

-- The right hand on a tool's grip (HerRig.toolAxis[grip]) at `at`, its working end along `dir`; opts.left: the left
-- hand on the handle that many studs along it (negative: toward the butt), opts.pole / opts.poleL: the elbows' way,
-- opts.face: where the tool's face looks (else the wrist's most relaxed turn decides it).
function K.hold(pose, grip, at, dir, opts)
	opts = opts or {}
	dir = unit(dir)
	local poleR = opts.pole or { 0.6, -1, 0.4 }
	local hand = toolHand(pose, "Right", R.toolAxis[grip], at, dir, poleR, opts.memo, R.toolFace[grip], opts.face and unit(opts.face))
	K.reach(pose, "Right", at, hand, poleR)
	if opts.left then
		local atL = add(at, scale(dir, opts.left))
		local poleL = opts.poleL or { -0.6, -1, 0.4 }
		-- The left fist round the same handle: its turn the relaxed one about the tool's axis, its knuckles the right's.
		local Rch = select(2, K.fk(pose, "Chest"))
		local base = mul(arc(unit(app(Rch, { 0, -1, 0 })), dir), Rch)
		local best, bestTurn
		for i = 0, 23 do
			local h = mul(about(dir, i * math.pi / 12), base)
			local p = {}
			for k, v in pairs(pose) do p[k] = v end
			K.reach(p, "Left", atL, h, poleL)
			local tw = turned(euler(p.LeftHand)) + 0.5 * turned(euler(p.LeftLowerArm)) + (opts.memo and 3 * from(h, opts.memo.Left) or 0)
			if not bestTurn or tw < bestTurn then best, bestTurn = h, tw end
		end
		if opts.memo then opts.memo.Left = best end
		K.reach(pose, "Left", atL, best, poleL)
	end
	return pose
end

-- A hand (its socket) to `at` with its fingers along `fingers` (a world direction; the hand's own -Y), wrist relaxed.
function K.handTo(pose, side, at, fingers, pole)
	local h = toolHand(pose, side, { 0, -1, 0 }, at, unit(fingers), pole)
	return K.reach(pose, side, at, h, pole)
end

-- Where a tool's working end is (studs from the grip, model units times the socket's scale): the world's socket scale
-- is CHARACTER_SCALE 1.3 x her HELD_GROW 1.7 (ModelBody), in studs of 0.33693 m.
K.SOCKET = 1.3 * 1.7 / 0.33693
return K

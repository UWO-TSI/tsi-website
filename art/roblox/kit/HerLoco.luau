-- Her locomotion (lane body-2m, page 3; David 2026-11-28: "use roblox studio to start making proper body movement and
-- animations", "animations could be smoother, run through roblox studio for all animations"). In Studio it is
-- ReplicatedStorage.HerLoco, merged into BodyAnims.clips and built onto her own imported body (Workspace.BodyClips.Her2m).
-- Same pose convention as BodyAnims: joint -> {pitch, yaw, roll, x, y, z}, degrees and studs, +X her right, +Y up,
-- -Z forward. Pitch + swings a hanging limb forward (the knee bends with LowerLeg pitch -, the toes lift with Foot +);
-- UpperTorso and Head pitch - lean and nod forward; arm roll + is out to her right (left -); LowerTorso yaw + turns her
-- right hip forward, roll + lifts her right hip.
--
-- The cycles are curves, not keys: each channel is a smooth periodic spline through a few control points (no stop at
-- any of them), so there is nothing to pop. The game's contacts (character_catalog.json) put the left foot down at
-- phase 0 and the right at 0.5 in Walk and Run, so the left leg leads. A foot is authored by where it points in the
-- world (flat through the stance), and its joint angle is what is left after the thigh and the knee. Her rest pose is
-- an A (the upper arms 23.5 degrees out), so her arms hang with a roll of about -15 (right; left +15), just clear of
-- her hips.
local L = {}

-- A smooth curve through {phase, value} points (cubic Hermite, Catmull-Rom tangents), periodic over [0, 1) or held at
-- the ends. Points are in phase order; a periodic curve wraps from the last back to the first.
function L.curve(pts, p, periodic)
	local n = #pts
	local function P(i) -- the i-th point, unrolled past the ends (periodic) or held there
		if periodic then
			local q = pts[(i - 1) % n + 1]
			return q[1] + math.floor((i - 1) / n), q[2]
		end
		local q = pts[math.clamp(i, 1, n)]
		return q[1], q[2]
	end
	if periodic then
		p = (p - pts[1][1]) % 1 + pts[1][1]
	else
		if p <= pts[1][1] then return pts[1][2] end
		if p >= pts[n][1] then return pts[n][2] end
	end
	local i = 1
	while (P(i + 1)) <= p do i += 1 end
	local x0, v0 = P(i)
	local x1, v1 = P(i + 1)
	local xa, va = P(i - 1)
	local xb, vb = P(i + 2)
	-- Catmull-Rom tangents; a one-shot starts and ends at rest.
	local m0 = (not periodic and i == 1) and 0 or (v1 - va) / (x1 - xa)
	local m1 = (not periodic and i + 1 == n) and 0 or (vb - v0) / (xb - x0)
	local h = x1 - x0
	local u = (p - x0) / h
	local u2, u3 = u * u, u * u * u
	return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * h * m1
end
local curve = L.curve
local function wave(cycles, p, phase) return math.sin(2 * math.pi * (cycles * p + (phase or 0))) end
local function cosw(cycles, p, phase) return math.cos(2 * math.pi * (cycles * p + (phase or 0))) end

-- Her legs in studs (thigh: hip to knee, shin: knee to ankle; art/characters/r15/export_studio_dl.py, 0.33693 m a
-- stud). `planted`: how far her root drops so the straighter leg's foot stays on the ground (a soft max of the two legs'
-- reach, so it has no corners; it floats her at most 0.02 studs).
local THIGH, SHIN = 1.282, 1.191
local function reach(hip, knee) return THIGH * math.cos(math.rad(hip)) + SHIN * math.cos(math.rad(hip + knee)) end
local function softmax(a, b, k) k = k or 0.03; local m = math.max(a, b); return m + k * math.log(math.exp((a - m) / k) + math.exp((b - m) / k)) end
local function planted(lh, lk, rh, rk) return softmax(reach(lh, lk), reach(rh, rk)) - THIGH - SHIN end
L.planted = planted

-- The gaits (page 3 marks, David 2026-11-28: the run "more exxagerated, like body center of gravity lower, bedning
-- forward, the legs have longer stride when making contact ... when extending the leg its slow but when making contact
-- with the grodi the leg goes fast, big arm strides"; "walking speed should match the actual speed"). Each foot is
-- placed and her legs reach it (HerIK.leg): through a stance the foot slides back under her at one steady speed, so
-- played at the rate the game's ground speed asks for (`L.stride`: metres a second at rate 1, ModelBody) it stays put on
-- the ground. Through the swing it follows a path with its own timing: the heel kicked up, the leg reaching out slowly,
-- then struck down and back fast into the next contact. Her root rides as high as the planted leg allows, less a
-- crouch, or bounds over it in a run's flight. The game's walk is 7.4 u/s, three and a half times her height a second:
-- matched without sliding at a natural cadence (about four steps a second), that is a light jog with a flight between
-- the steps, so the walk is one.
local K = require(script.Parent.HerIK)
local function smoothstep(a, b, x) local u = math.clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) end
local function softmin(a, b, k) return -softmax(-a, -b, k) end
local TOE, HEEL = 0.8, 0.3 -- the ankle's distance from the toe's tip and from the heel (studs)

-- A foot through the cycle (contact at q = 0): {forward of the hip, height of the ankle over standing, the foot's pitch}.
local function footAt(G, q)
	if q < G.beta then
		local u = q / G.beta
		local pitch = G.strike * (1 - smoothstep(0, 0.22, u)) + G.toeOff * smoothstep(0.55, 1, u)
		local lift = pitch > 0 and HEEL * math.sin(math.rad(pitch)) or TOE * math.sin(math.rad(-pitch))
		return G.F - (G.F + G.B) * u, lift, pitch, true
	end
	local s = (q - G.beta) / (1 - G.beta)
	local fwd = curve(G.swingFwd, s, false) * (G.F + G.B) - G.B
	return fwd, curve(G.swingUp, s, false), curve(G.swingPitch, s, false), false
end

local function gait(G)
	L.stride = L.stride or {}
	return function(p)
		local pose = {}
		local swing = cosw(1, p) -- 1 with the left leg forward, -1 with the right
		local side = wave(1, p) -- + through the left stance
		local yaw, roll = -G.twist * swing, -G.drop * side
		-- The feet, and how high the root may ride over the planted ones.
		local feet, bound = {}, nil
		for _, leg in { { "Left", p, -1 }, { "Right", (p + 0.5) % 1, 1 } } do
			local fwd, lift, pitch, planted = footAt(G, leg[2])
			feet[leg[1]] = { leg[3] * G.width, K.ANKLE + lift, -fwd, pitch }
			-- The planted foot holds her root down to where the leg reaches it; the landing foot starts to over the last
			-- fifth of its swing (else the hips ride high to the contact and drop on it, a squat on every step).
			local w = planted and 1 or smoothstep(0.8, 1, leg[2])
			if w > 0 then
				local hip = K.app(K.euler({ G.tilt, yaw, roll }), { leg[3] * 0.39, 0, 0.0073 })
				local dx, dz = leg[3] * G.width - hip[1], -fwd - hip[3]
				local b = K.ANKLE + lift - hip[2] + math.sqrt(math.max(0, (0.985 * K.LEG) ^ 2 - dx * dx - dz * dz)) + (1 - w)
				bound = bound and softmin(bound, b, 0.04) or b
			end
		end
		local y = bound and bound - G.crouch * (0.5 + 0.5 * cosw(2, p, -G.sink)) or 0
		if G.bob then y = bound and softmin(curve(G.bob, p, true), y, 0.05) or curve(G.bob, p, true) end
		pose.LowerTorso = { G.tilt, yaw, roll, -G.shift * side, y, 0 }
		for _, sd in { "Left", "Right" } do
			local f = feet[sd]
			K.leg(pose, sd, { f[1], f[2], f[3] }, K.euler({ f[4], 0, 0 }), { sd == "Left" and -0.15 or 0.15, 0, -1 })
		end
		-- The body over them: the chest turned against the hips, leaning in, the head level and looking ahead.
		pose.UpperTorso = { G.lean + G.leanBob * cosw(2, p, -0.1), -G.counter * yaw, -0.8 * roll }
		pose.Head = { G.nod - G.leanBob * 0.8 * cosw(2, p, -0.16) - G.tilt - G.lean, (G.counter - 1) * yaw * 0.9, 0.3 * roll }
		-- The arms swinging against the legs from the shoulder, the forearms trailing a little, the fists loose.
		local arm, lag = G.armSwing * swing, cosw(1, p, -0.06)
		pose.RightUpperArm = { G.armFwd + arm, -4, G.armOut + G.armBreathe * side }
		pose.LeftUpperArm = { G.armFwd - arm, 4, -G.armOut + G.armBreathe * side }
		pose.RightLowerArm = { G.elbow + G.elbowSwing * lag, 0, 0 }
		pose.LeftLowerArm = { G.elbow - G.elbowSwing * lag, 0, 0 }
		pose.RightHand = { G.wrist + 4 * lag, 6, 0 }
		pose.LeftHand = { G.wrist - 4 * lag, -6, 0 }
		return pose
	end
end
-- Metres her root travels a second at rate 1 over a planted foot: the game plays the clip at speed / this.
local function strideOf(G, len) return (G.F + G.B) / (G.beta * len) * 0.33693 end

-- The walk (the game's 7.4 u/s, three and a half times her height a second): a light, upright jog with a flight
-- between the steps, the feet planted (about four steps a second at 7.4). Lane movement: the hips carried higher than
-- the draft's (it read as a squat), the cadence slower and the flight longer, the forearms up and swinging (page 2
-- walk note: "character doesnt have their hands up").
local WALK_G = {
	beta = 0.225, F = 1.4, B = 1.9, width = 0.36, strike = 10, toeOff = -28,
	swingFwd = { { 0, 0 }, { 0.3, 0.28 }, { 0.75, 1.02 }, { 1, 1 } },
	swingUp = { { 0, 0.3756 }, { 0.3, 0.68 }, { 0.7, 0.4 }, { 1, 0.0521 } },
	swingPitch = { { 0, -28 }, { 0.4, -6 }, { 0.8, 8 }, { 1, 10 } },
	crouch = 0.04, sink = 0.08,
	bob = { { 0, -0.14 }, { 0.12, -0.22 }, { 0.25, -0.08 }, { 0.38, 0.04 }, { 0.5, -0.14 }, { 0.62, -0.22 }, { 0.75, -0.08 }, { 0.88, 0.04 } },
	twist = 7, drop = 3, shift = 0.05, counter = 1.6, tilt = -3,
	lean = -5, leanBob = 1.2, nod = -2,
	armSwing = 32, armFwd = 8, armOut = -10, armBreathe = 1.5, elbow = 70, elbowSwing = 14, wrist = 2,
}
local WALK = gait(WALK_G)

-- The run, 1:1 to David's reference (lane movement; David 2026-11-28: "make the movement system 1:1 to the reference for
-- running"; numbers in specs/movement/target-breakdown.md). The reference is pose to pose at 30 fps: a 16-frame cycle
-- (0.533 s) of two 8-frame steps, each a 2-frame swap (the contact: the planted leg whips down and back, the other
-- whips forward, the arms swap with them) and a held split through the flight. Its block rig's limbs are as long as its
-- torso and hers are half as long again, so the same limb angles gave her a tall, wide leap (coordinator 2026-11-28).
-- Instead each foot and fist is put where the reference's is, measured in its side view from its torso's centre in
-- units of its hip-to-head length (D), on her own torso and D, and her knees and elbows bend to reach there: low hips,
-- the front foot out at ground height, the back foot kicked up level with her hip, the fists out front and up behind.
-- The left foot is down at frame 0 and the right at 8 (catalogue: left at phase 0, right at 0.5).
local RUN_N, RUN_TILT, RUN_LEAN = 16, -24, -30 -- frames a cycle; the hips' tilt and the chest's lean on it (her
-- hip-to-head line then leans 42 degrees on screen, the reference's)
-- One foot by its own frame, {back, down} from her torso's centre in D (the reference's averaged over both holds):
-- 0 down on the ground in front; 2 to 8 kicked up behind; 9 tucked under her as it whips through; 10 to 15 out in front.
local RUN_FOOT_X = { -0.67, -0.2, 0.96, 1, 1.01, 1.01, 1.01, 1, 0.98, 0.2, -0.55, -0.59, -0.62, -0.64, -0.65, -0.66 }
local RUN_FOOT_Y = { 0.73, 0.73, 0.25, 0.21, 0.2, 0.2, 0.2, 0.21, 0.23, 0.3, 0.67, 0.69, 0.7, 0.71, 0.72, 0.73 }
-- One fist by the opposite leg's frame (an arm swings forward with the other leg): out in front at chest height through
-- that leg's reach (10 to 0), up behind at head height through its trail (2 to 8), passing low by her side on the swaps.
local RUN_HAND_X = { -0.71, 0.4, 1.02, 1.05, 1.05, 1.05, 1.05, 1.05, 1.04, -0.4, -0.68, -0.73, -0.73, -0.73, -0.73, -0.72 }
local RUN_HAND_Y = { 0.11, 0.12, -0.31, -0.34, -0.34, -0.34, -0.32, -0.22, -0.12, 0.1, 0.13, 0.11, 0.11, 0.11, 0.11, 0.11 }
-- The root over each step: lowest at the contact, highest just after the push-off (studs, by the frame of the step).
local RUN_BOB = { 0, 0.05, 0.13, 0.15, 0.13, 0.09, 0.05, 0.01 }
-- The chest easing up a little toward the end of each flight, as the reference's does (degrees, by the frame of the step).
local RUN_EASE = { 0, 0, 0, 0, 0, 1, 2.5, 4 }
-- Which leg is in front: +1 the left (frames 10 to 16), -1 the right (2 to 8), switching on the swaps.
local RUN_SIDE = { 1, 0, -1, -1, -1, -1, -1, -1, -1, 0, 1, 1, 1, 1, 1, 1 }
local function frames(tbl, f) -- the table at frame f (fractional, wrapping), straight between frames
	local i = math.floor(f) % RUN_N
	local u = f - math.floor(f)
	return tbl[i + 1] + (tbl[(i + 1) % RUN_N + 1] - tbl[i + 1]) * u
end
local RUN_PLANT = 1.5 -- the foot planted from frame 0 to here, swept back with the ground
local RUN_SPEED = 12 -- m/s at rate 1: 16 frames in 0.533 s, the game's sprint
local SOLE = 0.3 -- her ankle over the sole of her foot (studs): the reference's foot is the end of its leg block
-- Her torso's centre (between the hip joints and the neck) and her hip-to-head-centre length, for a pose's torso.
local function torso(pose)
	local hip = K.scale(K.add(K.fk(pose, "LeftUpperLeg"), K.fk(pose, "RightUpperLeg")), 0.5)
	local neck, Rh = K.fk(pose, "Head")
	local head = K.add(neck, K.app(Rh, { 0, 0.5, 0 }))
	return K.scale(K.add(hip, neck), 0.5), K.len(K.sub(head, hip))
end
-- The reference's two steps are not even: its swaps (the smear frames) come 9 frames apart and then 7. Her cycle is
-- authored even (swaps at 1 and 9) and played through this warp so they land on its frames (1 and 10); RUN_STEP_A = 8
-- plays it even.
local RUN_STEP_A = 9
local function warp(r)
	local x = (r - 1) % RUN_N -- frames since the left foot's swap
	if x < RUN_STEP_A then return (1 + x * 8 / RUN_STEP_A) % RUN_N end
	return (9 + (x - RUN_STEP_A) * 8 / (RUN_N - RUN_STEP_A)) % RUN_N
end
local function run(p)
	local c = warp(p * RUN_N)
	local pose = {}
	local side = frames(RUN_SIDE, c)
	local yaw = -8 * side
	local step = c % 8
	local bob = RUN_BOB[math.floor(step) + 1] + (RUN_BOB[(math.floor(step) + 1) % 8 + 1] - RUN_BOB[math.floor(step) + 1]) * (step - math.floor(step))
	pose.LowerTorso = { RUN_TILT, yaw, -2 * side, 0, 0, 0 }
	local ease = RUN_EASE[math.floor(step) + 1] + (RUN_EASE[(math.floor(step) + 1) % 8 + 1] - RUN_EASE[math.floor(step) + 1]) * (step - math.floor(step))
	pose.UpperTorso = { RUN_LEAN + ease, 1.4 * -yaw, 0 }
	pose.Head = { -(RUN_TILT + RUN_LEAN) - 14, 0.6 * yaw, 0 }
	-- Her root: low enough that the foot coming down at frame 0 is on the ground, and bobbing over the step.
	local T0, D = torso(pose)
	local y = K.ANKLE - SOLE - (T0[2] - RUN_FOOT_Y[1] * D) + bob
	pose.LowerTorso[5] = y
	local T = { T0[1], T0[2] + y, T0[3] }
	local at = function(lat, x, yy) return { lat, T[2] - yy * D, T[3] + x * D } end
	for _, leg in { { "Left", c, -1 }, { "Right", (c + 8) % RUN_N, 1 } } do
		local sd, f = leg[1], leg[2]
		local foot = at(0.36 * leg[3], frames(RUN_FOOT_X, f), frames(RUN_FOOT_Y, f))
		foot[2] += SOLE
		local pitch = f >= 2 and f <= 8.5 and -50 or (f > 8.5 and f < 10 and -30 or 0) -- the toes pointed while it trails
		-- Through the contact the foot is planted: down where it reached, swept back along the ground with her speed.
		if f < RUN_PLANT then
			local z0 = T[3] + RUN_FOOT_X[1] * D
			foot = { 0.36 * leg[3], K.ANKLE, z0 + RUN_SPEED * (f / 30) / 0.33693 }
			pitch = 0
		end
		-- The knee: forward and up for the leg in front and through the swing, down for the leg kicked up behind.
		local pole = (f >= 2 and f <= 8.5) and { 0, -1, -0.4 } or { 0, 0.3, -1 }
		K.leg(pose, sd, foot, K.euler({ pitch, 0, 0 }), pole)
	end
	local Rch = select(2, K.fk(pose, "Chest"))
	for _, arm in { { "Right", c, 0.62 }, { "Left", (c + 8) % RUN_N, -0.62 } } do
		local f = arm[2]
		local hand = at(arm[3], frames(RUN_HAND_X, f), frames(RUN_HAND_Y, f))
		local back = f >= 1.5 and f <= 8.5
		K.reach(pose, arm[1], hand, Rch, back and { 0, -1, 0.4 } or { 0, -1, 0.6 })
	end
	return pose
end
-- `run` above is page 1's run (16 frames at 12 m/s): RunStart and RunStopL/R are still authored on it (paused; lane
-- next step re-fits them to the sprint and the jog). The clip Run is now `sprint` below.

-- The sprint (page 1 round 2; David 2026-11-28: "body too low for this model, make the waist higher, and i need the
-- stride to look like strides its too fast, so maybe when legs extend it slows down a bit"; "if i dash and combine
-- movements i want the long strides"). The reference's run mimicked on her body, not copied: the same lean, arms and
-- quick 2-frame swap, but her legs are half as long again as the block rig's, so they are placed from her hip in studs
-- (not from her torso in D): her hips ride at about two thirds of standing, and a stride is a long, held split. 20 frames
-- a cycle (0.667 s, 3 steps a second at 16 m/s, the speed a dash carries), each step a 2-frame swap and an 8-frame
-- flight: the legs ease out into the split over 3 frames and hold it, the front foot sinking to the next contact.
local SPRINT_N = 20
local SPRINT_SPEED = 16 -- m/s at rate 1 (the game plays it at speed / this)
local SPRINT_PLANT = 1.5 -- frames the foot is down from its contact, swept back with the ground
-- One foot (its ankle) by its own frame: {frame, forward of the hip, down from the hip} in studs. 0 the contact (the
-- ankle on the ground: the hips 1.44 + 0.51 = 1.95 studs up), 0 to 2 swept back and kicked up, 4 to 10 held up behind
-- by the hip, 10 to 12 whipped through under her, 12 to 15 reaching out in front, 15 to 20 sinking to the contact.
local SPRINT_FOOT = { { 0, 1.75, 1.44 }, { 2, -1.25, 0.78 }, { 3.2, -1.9, 0.3 }, { 4.5, -2.12, 0.1 }, { 7, -2.2, 0.06 },
	{ 10, -2.15, 0.14 }, { 11, 0.6, 0.62 }, { 12, 1.5, 0.86 }, { 13.4, 2.0, 0.98 }, { 15, 2.12, 1.06 }, { 17.5, 2.05, 1.22 }, { 19.2, 1.86, 1.3 } }
-- The root over each step (studs, by the frame of the step): lowest at the contact, highest just after the push-off.
local SPRINT_BOB = { { 0, 0 }, { 1.5, 0.06 }, { 3.5, 0.17 }, { 5, 0.17 }, { 8, 0.07 } }
-- Page 1's 16-frame tables (the arms, the chest's ease, which leg leads) read on the sprint's 20 frames: the swaps (0 to
-- 2, 10 to 12) at the same pace, the holds stretched from 6 frames to 8.
local function to16(f)
	f %= SPRINT_N
	if f < 2 then return f end
	if f < 10 then return 2 + (f - 2) * 6 / 8 end
	if f < 12 then return 8 + (f - 10) end
	return 10 + (f - 12) * 6 / 8
end
local function keyed(keys, f, col) -- a {frame, ...} table's column at frame f, a smooth loop over SPRINT_N
	local pts = {}
	for i, k in keys do pts[i] = { k[1] / SPRINT_N, k[col] } end
	return curve(pts, (f % SPRINT_N) / SPRINT_N, true)
end
local function sprint(p)
	local f = p * SPRINT_N
	local c = to16(f)
	local pose = {}
	local side = frames(RUN_SIDE, c)
	local yaw = -8 * side
	local step = c % 8
	local ease = RUN_EASE[math.floor(step) + 1] + (RUN_EASE[(math.floor(step) + 1) % 8 + 1] - RUN_EASE[math.floor(step) + 1]) * (step - math.floor(step))
	pose.LowerTorso = { RUN_TILT, yaw, -2 * side, 0, 0, 0 }
	pose.UpperTorso = { RUN_LEAN + ease, 1.4 * -yaw, 0 }
	pose.Head = { -(RUN_TILT + RUN_LEAN) - 14, 0.6 * yaw, 0 }
	local bobPts = {}
	for i, k in SPRINT_BOB do bobPts[i] = { k[1] / 10, k[2] } end
	local hipY = K.ANKLE + SPRINT_FOOT[1][3] + curve(bobPts, (f % 10) / 10, true)
	pose.LowerTorso[5] = hipY
	for _, leg in { { "Left", f, -1 }, { "Right", (f + 10) % SPRINT_N, 1 } } do
		local sd, g = leg[1], leg[2]
		local foot
		if g < SPRINT_PLANT then -- planted: where it came down, carried back with the ground
			foot = { 0.36 * leg[3], K.ANKLE, -SPRINT_FOOT[1][2] + SPRINT_SPEED * (g / 30) / 0.33693 }
		else
			foot = { 0.36 * leg[3], hipY - keyed(SPRINT_FOOT, g, 3), -keyed(SPRINT_FOOT, g, 2) }
			-- leaving the ground: the plant's end eased into the swing over the next half frame
			if g < SPRINT_PLANT + 0.5 then
				local u = smoothstep(SPRINT_PLANT, SPRINT_PLANT + 0.5, g)
				local z0 = -SPRINT_FOOT[1][2] + SPRINT_SPEED * (SPRINT_PLANT / 30) / 0.33693
				foot = { foot[1], K.ANKLE + (foot[2] - K.ANKLE) * u, z0 + (foot[3] - z0) * u }
			end
		end
		local back = g >= SPRINT_PLANT and g <= 10.5
		local pitch = back and g >= 2.5 and -50 or (g > 10.5 and g < 12 and -30 or 0) -- the toes pointed while it trails
		K.leg(pose, sd, foot, K.euler({ pitch, 0, 0 }), back and { 0, -1, 0.4 } or { 0, 0.3, -1 })
	end
	-- The fists where page 1's were (from her torso's centre in D: they ride with her chest, which did not change).
	local T, D = torso(pose)
	local at = function(lat, x, yy) return { lat, T[2] - yy * D, T[3] + x * D } end
	local Rch = select(2, K.fk(pose, "Chest"))
	for _, arm in { { "Right", c, 0.62 }, { "Left", (c + 8) % RUN_N, -0.62 } } do
		local h = arm[2]
		K.reach(pose, arm[1], at(arm[3], frames(RUN_HAND_X, h), frames(RUN_HAND_Y, h)), Rch, (h >= 1.5 and h <= 8.5) and { 0, -1, 0.4 } or { 0, -1, 0.6 })
	end
	return pose
end
L.SPRINT_LEN = SPRINT_N / 30

-- The jog (page 1 round 2; David: "i want a slow jog and a sprint, based on character speed, like if i just hold shift,
-- it goest to jog effect"): Shift's 12 m/s, a light, springy run and nothing held: upright (her body 14 degrees in),
-- the hips high, the knees low, the forearms up and swinging short. At 12 m/s on her legs every gait has a flight, so
-- the jog reads slow by what it does not do: no split, no lean, no held pose.
local JOG_LEN = 0.56 -- 3.6 steps a second at 12 m/s
local JOG_G = {
	beta = 0.172, F = 1.5, B = 1.9, width = 0.34, strike = 8, toeOff = -30,
	swingFwd = { { 0, 0 }, { 0.3, 0.22 }, { 0.72, 1.04 }, { 1, 1 } },
	swingUp = { { 0, 0.42 }, { 0.32, 1.25 }, { 0.7, 0.62 }, { 1, 0.06 } },
	swingPitch = { { 0, -30 }, { 0.4, -14 }, { 0.8, 6 }, { 1, 8 } },
	crouch = 0.05, sink = 0.08,
	bob = { { 0, -0.3 }, { 0.1, -0.36 }, { 0.25, -0.12 }, { 0.4, 0.02 }, { 0.5, -0.3 }, { 0.6, -0.36 }, { 0.75, -0.12 }, { 0.9, 0.02 } },
	twist = 9, drop = 3, shift = 0.05, counter = 1.5, tilt = -8,
	lean = -11, leanBob = 1.5, nod = 2,
	armSwing = 36, armFwd = 10, armOut = -11, armBreathe = 1.5, elbow = 82, elbowSwing = 12, wrist = 2,
}
local JOG = gait(JOG_G)

-- Each gait's ground speed at rate 1 (m/s): the game plays it at speed / this, so a planted foot holds the ground.
L.stride = { Walk = strideOf(WALK_G, 1), Jog = strideOf(JOG_G, JOG_LEN), Run = SPRINT_SPEED }

-- Standing: one slow breath over the loop, her weight drifting from foot to foot, the head easing round a little, the
-- arms hanging loose and swaying with the breath.
local IDLE_T = 4
local function idle(t)
	local p = t / IDLE_T
	local breath, weight, look = wave(1, p), wave(1, p, 0.15), wave(1, p, 0.4) + 0.35 * wave(2, p, 0.1)
	return {
		LowerTorso = { 0, 1.2 * weight, -1.4 * weight, -0.035 * weight, planted(1, -3 - 2.5 * (1 - weight), 1, -3 - 2.5 * (1 + weight)), 0 },
		LeftUpperLeg = { 1, -1.2 * weight, 1.4 * weight - 1.5 }, RightUpperLeg = { 1, -1.2 * weight, 1.4 * weight + 1.5 },
		LeftLowerLeg = { -3 - 2.5 * (1 - weight), 0, 0 }, RightLowerLeg = { -3 - 2.5 * (1 + weight), 0, 0 },
		LeftFoot = { 2 + 1.2 * (1 - weight), 0, 0 }, RightFoot = { 2 + 1.2 * (1 + weight), 0, 0 },
		UpperTorso = { 1.3 * breath, -1.2 * weight, 1.1 * weight },
		Head = { -1.5 - 0.8 * wave(1, p, -0.08), 4 * look, -0.6 * weight },
		RightUpperArm = { 3 + 1.2 * breath, -4, -15 + 1.2 * breath }, LeftUpperArm = { 3 + 1.2 * wave(1, p, -0.03), 4, 15 - 1.2 * breath },
		RightLowerArm = { 12 + 2 * wave(1, p, -0.08), 0, 0 }, LeftLowerArm = { 12 + 2 * wave(1, p, -0.11), 0, 0 },
		RightHand = { 6, 8, 0 }, LeftHand = { 6, -8, 0 },
	}
end
L.NEUTRAL = idle(0)

-- The sprint start (lane movement): from standing into the run over the game's sprint build (web/lib/game/movement/
-- sim.ts MOVE_TUNING: walkSpeed 7.4, groundResponse 12, sprintSpeed 12, sprintBuild 0.9; keep these in step). Her body
-- travels as the game moves her (`startX`), so a planted foot is pinned to the ground until it lifts. Each step is the
-- run's own swap and hold, growing from a short first step: a push-off with her weight thrown forward and down, the
-- lean a little past the run's on the first step, the arms pumping. Touchdowns at frames 6 (left), 13, 20, 29 and 36;
-- from frame 20 it is the run itself, and frame 36 is Run's first frame, where the game hands over.
local START_N = 36
local function startX(t) -- metres travelled t s after the press, the sprint held from standing (sim.ts)
	local W, a = 7.4, (12 - 7.4) / 0.9
	local t1 = math.log(50) / 12 -- the speed reaches 0.98 of a walk: from here the sprint builds
	if t <= t1 then return W * (t - (1 - math.exp(-12 * t)) / 12) end
	local x1, v1 = W * (t1 - (1 - math.exp(-12 * t1)) / 12), 0.98 * W
	local u = math.min(t - t1, (12 - v1) / a)
	return x1 + v1 * u + 0.5 * a * u * u + 12 * (t - t1 - u)
end
L.startX = startX
-- The left foot's frame of the run's cycle by start frame (the right foot is 8 on): touchdowns where it passes 16 and 32
-- (and 0 and 8 for the right), then Run's own warp from frame 21.
local START_KF = { { 0, 8 }, { 6, 16 }, { 13, 24 }, { 21, 33 }, { 30, 41 }, { 36, 41 + 48 / 7 } }
local function piece(keys, f)
	if f <= keys[1][1] then return keys[1][2] end
	for i = 2, #keys do
		if f <= keys[i][1] then
			local a, b = keys[i - 1], keys[i]
			return a[2] + (b[2] - a[2]) * (f - a[1]) / (b[1] - a[1])
		end
	end
	return keys[#keys][2]
end
-- How far each part has come from standing (0) to the run (1): the legs' reach, the hips' drop, the lean, the arms.
local S_LEG = { { 0, 0 }, { 6, 0.35 }, { 13, 0.62 }, { 20, 0.88 }, { 27, 1 } }
local S_HIP = { { 0, 0 }, { 3, 0.22 }, { 6, 0.55 }, { 10, 0.8 }, { 16, 0.95 }, { 20, 1 } }
local S_LEAN = { { 0, 0 }, { 2, 0.6 }, { 4, 1.05 }, { 6, 1.15 }, { 11, 1.04 }, { 18, 1 } }
local S_ARM = { { 0, 0 }, { 3, 0.6 }, { 6, 0.72 }, { 13, 0.88 }, { 20, 1 } }
-- Each foot's plants: {touchdown, lift-off} in frames. The right foot pushes off from where it stood; from frame 20 they
-- are Run's own (down to its frame 1.5, then snapped up behind).
local START_PLANT = { Left = { { -1, 0.5 }, { 6, 9 }, { 20.11, 21.56 } }, Right = { { -1, 3.5 }, { 13, 15.5 }, { 28.875, 30.44 } } }
local START_CLEAR = 0.6 -- a swinging foot's lift off the ground (studs) while her steps are still short
local STAND_HAND = { 0.85, -0.1, 0.56 } -- her standing fist {out, back, down} from her torso's centre, in D
local function startBody(f) -- the torso, hips and head at start frame f, and its torso centre and D
	local C = piece(START_KF, f)
	local c = C % RUN_N
	local sl, sh = curve(S_LEAN, f, false), curve(S_HIP, f, false)
	local side = frames(RUN_SIDE, c) * curve(S_LEG, f, false)
	local ease = f >= 20 and (function() local st = c % 8; return RUN_EASE[math.floor(st) + 1] + (RUN_EASE[(math.floor(st) + 1) % 8 + 1] - RUN_EASE[math.floor(st) + 1]) * (st - math.floor(st)) end)() or 0
	local pose = { LowerTorso = { RUN_TILT * sl, -8 * side, -2 * side, 0, 0, 0 }, UpperTorso = { RUN_LEAN * sl + ease, 8 * 1.4 * side, 0 },
		Head = { -(RUN_TILT + RUN_LEAN) * sl - 14 * math.min(sl, 1), -0.6 * 8 * side, 0 } }
	local T0, D = torso(pose)
	local st = c % 8
	local bob = RUN_BOB[math.floor(st) + 1] + (RUN_BOB[(math.floor(st) + 1) % 8 + 1] - RUN_BOB[math.floor(st) + 1]) * (st - math.floor(st))
	local yRun = K.ANKLE - SOLE - (T0[2] - RUN_FOOT_Y[1] * D) + bob
	local y = L.NEUTRAL.LowerTorso[5] + (yRun - L.NEUTRAL.LowerTorso[5]) * sh
	pose.LowerTorso[5] = y
	return pose, { T0[1], T0[2] + y, T0[3] }, D, C, sh
end
-- One foot's ankle (the run's table, scaled toward under her by how far the legs have come) and its toe pitch.
local function startFoot(f, sd)
	local _, T, D, C = startBody(f)
	local c = (C + (sd == "Right" and 8 or 0)) % RUN_N
	local s = curve(S_LEG, f, false)
	local lat = (sd == "Right" and 1 or -1) * (0.5 + (0.36 - 0.5) * s)
	local h = s * (RUN_FOOT_Y[1] - frames(RUN_FOOT_Y, c)) * D
	-- the swing's clearance while the steps are short: up and over between lift-off and the next touchdown
	local plants = START_PLANT[sd]
	for i = 1, #plants - 1 do
		local lo, td = plants[i][2], plants[i + 1][1]
		if f > lo and f < td then h += START_CLEAR * (1 - s) * math.sin(math.pi * (f - lo) / (td - lo)) end
	end
	local pitch = (c >= 2 and c <= 8.5) and -50 * s or (c > 8.5 and c < 10 and -30 * s or 0)
	return { lat, K.ANKLE + h, T[3] + s * frames(RUN_FOOT_X, c) * D }, pitch, c
end
local function startPin(f, sd) -- a planted foot: where it came down, carried back with the ground
	for _, pl in START_PLANT[sd] do
		local td, lo = pl[1], pl[2]
		if f >= td and f <= lo then
			local at = startFoot(math.max(td, 0), sd)
			at[2] = K.ANKLE
			at[3] += (startX(f / 30) - startX(math.max(td, 0) / 30)) / 0.33693
			return at
		end
	end
	return nil
end
local function start(t)
	local f = math.min(t * 30, START_N)
	local pose, T, D, C = startBody(f)
	for _, sd in { "Left", "Right" } do
		local at, pitch, c = startFoot(f, sd)
		local pin = startPin(f, sd)
		if pin then at, pitch = pin, 0
		else
			-- just lifted: eased from where it left the ground onto its swing (over half a frame from 20, as Run snaps)
			for _, pl in START_PLANT[sd] do
				local lo = pl[2]
				local ease = lo > 20 and 0.5 or 1.5
				if f > lo and f < lo + ease then
					local from = startPin(lo, sd)
					local k = smoothstep(0, ease, f - lo)
					at = K.add(from, K.scale(K.sub(at, from), k))
				end
			end
		end
		local pole = (c >= 2 and c <= 8.5) and { 0, -1, -0.4 } or { 0, 0.3, -1 }
		K.leg(pose, sd, at, K.euler({ pitch, 0, 0 }), pole)
	end
	local Rch = select(2, K.fk(pose, "Chest"))
	local sa = curve(S_ARM, f, false)
	for _, arm in { { "Right", C % RUN_N, 1 }, { "Left", (C + 8) % RUN_N, -1 } } do
		local c = arm[2]
		local x = STAND_HAND[2] + (frames(RUN_HAND_X, c) - STAND_HAND[2]) * sa
		local yy = STAND_HAND[3] + (frames(RUN_HAND_Y, c) - STAND_HAND[3]) * sa
		local lat = arm[3] * (STAND_HAND[1] + (0.62 - STAND_HAND[1]) * sa)
		local hand = { lat, T[2] - yy * D, T[3] + x * D }
		local back = c >= 1.5 and c <= 8.5
		K.reach(pose, arm[1], hand, Rch, back and { 0, -1, 0.4 } or { 0, -1, 0.6 })
	end
	return pose
end
L.START_LEN = START_N / 30

-- The stop (lane movement): letting go at a run, the game glides her out (sim.ts stopResponse 7.5: the speed falls
-- by e^-7.5t, 1.6 m from 12 m/s; `stopX`). The foot in front strikes out ahead and brakes, her body pitches up and
-- rocks back over it, the back foot swings through and catches beside it as she rocks forward, and she settles to
-- standing (Idle's first frame) by frame 20, when the game is down to Idle. RunStopL brakes on the left foot
-- (the run's left-in-front hold, frame 12); RunStopR is its mirror. A gripping foot is pinned to the ground.
local STOP_N = 20
local function stopX(t) return 12 / 7.5 * (1 - math.exp(-7.5 * t)) end -- metres travelled t s after letting go at 12 m/s
-- {frame, value} keys (smooth through them): the lean of the hips and the chest, the root's height, how far the arms
-- have come back to hanging.
local STOP_TILT = { { 0, RUN_TILT }, { 2, -17 }, { 4, 0 }, { 5, 3 }, { 8, -6 }, { 12, -2 }, { 16, 0 } }
local STOP_LEAN = { { 0, RUN_LEAN }, { 2, -22 }, { 4, 0 }, { 5, 6 }, { 8, -9 }, { 12, -4 }, { 16, 0 } }
local STOP_Y = { { 1.5, -1.75 }, { 4, -1.6 }, { 6, -1.35 }, { 8, -1.05 }, { 12, -0.45 }, { 16, -0.08 }, { 20, 0.016 } }
-- The fists {back, down} from the torso's centre in D, after the run's frame 0: thrown forward for balance on the brake.
local STOP_FRONT = { { 4, -0.6, -0.05 }, { 8, -0.35, 0.3 }, { 12, -0.1, 0.5 }, { 18, -0.1, 0.56 } } -- the arm that was in front
local STOP_BACK = { { 4, -0.2, 0.3 }, { 8, -0.1, 0.42 }, { 12, 0, 0.52 }, { 18, -0.1, 0.56 } } -- the arm that was up behind
local function stopPose(t, mirror)
	local f = math.min(t * 30, STOP_N)
	local B, C = mirror and "Right" or "Left", mirror and "Left" or "Right" -- the braking foot, the catching foot
	local sgn = mirror and -1 or 1
	local c0 = mirror and 4 or 12 -- the run's frame it leaves from
	local k0 = smoothstep(0, 4, f) -- off the run's frame 0 pose
	local function key(keys, i, fallback) -- a curve through {frame, ...} keys' column i, from the run's value at frame 0
		local pts = { { 0, fallback } }
		for _, k in keys do table.insert(pts, { k[1], k[i] }) end
		return curve(pts, f, false)
	end
	local run0 = run(((c0 - 1) * 9 / 8 + 1) / RUN_N) -- the run's pose at that frame (unwarped)
	local side = sgn * (1 - k0)
	local pose = { LowerTorso = { key(STOP_TILT, 2, RUN_TILT), -8 * side, -2 * side, 0, 0, 0 }, UpperTorso = { key(STOP_LEAN, 2, RUN_LEAN), 8 * 1.4 * side, 0 } }
	pose.Head = { -(pose.LowerTorso[1] + pose.UpperTorso[1]) - 14 * (1 - k0), -0.6 * 8 * side, 0 }
	local T0, D = torso(pose)
	pose.LowerTorso[5] = key(STOP_Y, 2, run0.LowerTorso[5])
	local T = { T0[1], T0[2] + pose.LowerTorso[5], T0[3] }
	local x = stopX(f / 30)
	local function ground(zEnd) return zEnd - (stopX(STOP_N / 30) - x) / 0.33693 end -- a planted foot's z, by where it ends
	local stand = { Left = K.fk(L.NEUTRAL, "LeftFoot"), Right = K.fk(L.NEUTRAL, "RightFoot") }
	local runFoot = function(sd) return K.fk(run0, sd .. "Foot") end
	-- The braking foot strikes 2.3 studs ahead of her root at 1.5, heel first, and scrapes along the ground with her (the game's
	-- glide-out carries her 0.64 m in the next 4 frames, more than a planted leg can take) until it grips at 7, 1 stud
	-- ahead; from there it is planted and ends where it stands at Idle.
	local Bstand = stand[B]
	local zGrip = ground(Bstand[3]) -- planted from 7: where it is, by where it ends
	local at, pitch
	if f < 1.5 then
		local a, b = runFoot(B), { Bstand[1], K.ANKLE, -2.3 }
		at = K.add(a, K.scale(K.sub(b, a), smoothstep(0, 1.5, f))); pitch = 15 * smoothstep(0, 1.5, f)
	elseif f < 7 then
		local u = smoothstep(1.5, 7, f)
		at = { Bstand[1], K.ANKLE, -2.3 + (zGrip - -2.3) * u }; pitch = 15 - 13 * u
	else
		at = { Bstand[1], K.ANKLE, zGrip }; pitch = 2 * (1 - smoothstep(7, 12, f))
	end
	K.leg(pose, B, at, K.euler({ pitch, 0, 0 }), { 0, 0.3, -1 })
	-- The catching foot: from kicked up behind, swung through under her, down beside the other at 8 and planted to the end.
	local Cstand = stand[C]
	local zC = ground(Cstand[3])
	if f < 8 then
		local a = runFoot(C)
		local u = smoothstep(0, 8, f)
		at = { a[1] + (Cstand[1] - a[1]) * u, K.ANKLE + (a[2] - K.ANKLE) * (1 - u) + 0.8 * math.sin(math.pi * f / 8) * (1 - u), a[3] + (zC - a[3]) * u }
		pitch = -50 * (1 - u)
	else
		at = { Cstand[1], K.ANKLE, zC }; pitch = 0
	end
	K.leg(pose, C, at, K.euler({ pitch, 0, 0 }), f < 5 and { 0, -1, -0.4 } or { 0, 0.3, -1 })
	-- The fists: from the run's, thrown forward on the brake, then down to hanging.
	local Rch = select(2, K.fk(pose, "Chest"))
	local fr, bk = mirror and "Left" or "Right", mirror and "Right" or "Left"
	for _, arm in { { fr, STOP_FRONT, c0 }, { bk, STOP_BACK, (c0 + 8) % RUN_N } } do
		local lat = (arm[1] == "Right" and 1 or -1)
		local x0, y0 = frames(RUN_HAND_X, arm[3]), frames(RUN_HAND_Y, arm[3])
		local hx, hy = key(arm[2], 2, x0), key(arm[2], 3, y0)
		local wl = key({ { 3, 0.7 }, { 18, STAND_HAND[1] } }, 2, 0.62)
		K.reach(pose, arm[1], { lat * wl, T[2] - hy * D, T[3] + hx * D }, Rch, f < 3 and arm[2] == STOP_BACK and { 0, -1, 0.4 } or { 0, -1, 0.6 })
	end
	-- The last frames settle onto Idle's first.
	local w = smoothstep(16, 20, f)
	if w > 0 then
		for j, v in L.NEUTRAL do
			local p = pose[j]
			if p and type(v) == "table" then for i = 1, 6 do p[i] = (p[i] or 0) + ((v[i] or 0) - (p[i] or 0)) * w end end
		end
	end
	return pose
end
L.STOP_LEN = STOP_N / 30
L.stopX = stopX

-- The skid (turning back at speed, sim.ts skid: up to 0.4 s): braced against her slide, one foot out ahead and both
-- feet scraping, her body thrown back, the arms out; a small shudder through it. Loops while the skid lasts.
local function skid(t)
	local p = t / 0.4
	local sh = 0.03 * wave(3, p)
	local pose = { LowerTorso = { 6, -15, -4, 0, -1.25 + sh, 0 }, UpperTorso = { 8 + 1.5 * wave(3, p, 0.25), 10, 0 }, Head = { -18, 6, 0 } }
	local T, D = torso(pose) -- the root's height is already in the pose
	K.leg(pose, "Left", { -0.45, K.ANKLE, T[3] - 0.95 * D }, K.euler({ 22, 0, 0 }), { 0, 0.3, -1 })
	K.leg(pose, "Right", { 0.5, K.ANKLE, T[3] + 0.2 * D }, K.euler({ 0, 0, 0 }), { 0, 0.3, -1 })
	local Rch = select(2, K.fk(pose, "Chest"))
	K.reach(pose, "Right", { 0.95, T[2] - 0.15 * D, T[3] - 0.55 * D }, Rch, { 0, -1, 0.6 })
	K.reach(pose, "Left", { -1.0, T[2] - 0.1 * D, T[3] + 0.45 * D }, Rch, { 0, -1, 0.4 })
	return pose
end

local function with(base, over)
	local p = {}
	for k, v in pairs(base) do p[k] = v end
	for k, v in pairs(over or {}) do p[k] = v end
	return p
end
local function arms(pitch, roll, elbow, wrist)
	return { RightUpperArm = { pitch, -4, roll }, LeftUpperArm = { pitch, 4, -roll },
		RightLowerArm = { elbow, 0, 0 }, LeftLowerArm = { elbow, 0, 0 }, RightHand = { wrist or 0, 6, 0 }, LeftHand = { wrist or 0, -6, 0 } }
end
local function legs(lh, lk, lf, rh, rk, rf, y, torso, head) -- y "planted": both feet on the ground
	return { LowerTorso = { 0, 0, 0, 0, y == "planted" and planted(lh, lk, rh, rk) or y or 0, 0 },
		LeftUpperLeg = { lh, 0, -2 }, RightUpperLeg = { rh, 0, 2 }, LeftLowerLeg = { lk, 0, 0 }, RightLowerLeg = { rk, 0, 0 },
		LeftFoot = { lf, 0, 0 }, RightFoot = { rf, 0, 0 }, UpperTorso = { torso or 0, 0, 0 }, Head = { head or 0, 0, 0 } }
end
local function both(a, b) return with(a, b) end

-- In the air (posed by vertical speed: Air's phase): 0 the take-off, stretched long, the arms swung up; 0.5 the apex,
-- the knees tucked (the left higher), the arms opening out; 1 reaching for the ground, the legs down and a little
-- bent, the arms out for balance, the head looking down.
local TAKEOFF = both(legs(-4, -8, -28, -10, -16, -30, 0.05, 3, 5), arms(58, 0, 30, -6))
local APEX = both(legs(58, -84, 10, 36, -62, 4, 0.12, -7, -2), arms(26, 28, 38, 0))
local REACH = both(legs(24, -30, 4, 12, -22, 2, 0, -5, -7), arms(12, 34, 26, 6))

-- Landing: the knees take her weight and she rises back to standing.
local function absorb(depth)
	return both(legs(34 * depth, -50 * depth, 16 * depth, 30 * depth, -46 * depth, 16 * depth, "planted", -12 * depth, 9 * depth),
		arms(26 * depth, -8 + 10 * depth, 30 + 10 * depth, 4))
end
-- The jump's wind-up (lane movement page 2, David's page 3 mark: "more exaggerated jump with deeper windup"; the draft's,
-- body2m-movement-draft eefe04aaa): a deep crouch (both knees well bent), chest down over them, arms swung right back.
local WINDUP = both(legs(62, -92, 30, 56, -86, 30, "planted", -26, 16), arms(-38, -10, 24, -10))
-- Two poses mixed joint by joint (w 0 is a, 1 is b).
local function mix(a, b, w)
	local p = {}
	for k, va in pairs(a) do
		local vb = b[k] or va
		local v = {}
		for i = 1, math.max(#va, #vb) do v[i] = (va[i] or 0) + ((vb[i] or 0) - (va[i] or 0)) * w end
		p[k] = v
	end
	for k, vb in pairs(b) do if not p[k] then p[k] = vb end end
	return p
end
-- The double jump's flip (FlameMagicMoveset's double jump, re-authored: its animation ids don't load): from the take-off
-- stretch she tucks tight, knees to chest and hands on her shins, and turns one full forward flip about her middle
-- (0.45 studs over her hips), opening into Air's reach as she comes round. 0.5 s; the spin eases in and out.
local TUCK = both(legs(112, -138, 22, 104, -132, 22, 0, -24, -18), arms(70, 12, 96, 10))
local FLIP_LEN, FLIP_MID = 0.5, 0.45
local function flip(t)
	local u = t / FLIP_LEN
	local spin = smoothstep(0.04, 0.86, u)
	local tuck = math.sin(math.pi * math.clamp((u - 0.02) / 0.9, 0, 1))
	local p = u < 0.5 and mix(TAKEOFF, TUCK, tuck) or mix(APEX, TUCK, tuck)
	local pitch = -360 * spin
	local c = { 0, FLIP_MID, 0 }
	local at = K.sub(c, K.app(K.euler({ pitch, 0, 0 }), c))
	p.LowerTorso = { pitch, 0, 0, at[1], at[2], at[3] }
	return p
end

L.clips = {
	Idle = { loop = true, len = IDLE_T, fn = idle },
	Walk = { loop = true, len = 1.0, step = 1 / 60, fn = function(t) return WALK(t / 1.0) end },
	-- Pose to pose with every limb solved to its mark: no follow-through lag on any joint (`steady`).
	Run = { loop = true, len = L.SPRINT_LEN, step = 1 / 60, steady = true, fn = function(t) return sprint(t / L.SPRINT_LEN) end },
	Jog = { loop = true, len = JOG_LEN, step = 1 / 60, fn = function(t) return JOG(t / JOG_LEN) end },
	RunStopL = { loop = false, len = L.STOP_LEN, step = 1 / 60, steady = true, lagK = 0, fn = function(t) return stopPose(t, false) end },
	RunStopR = { loop = false, len = L.STOP_LEN, step = 1 / 60, steady = true, lagK = 0, fn = function(t) return stopPose(t, true) end },
	Skid = { loop = true, len = 0.4, step = 1 / 60, steady = true, fn = skid },
	RunStart = { loop = false, len = L.START_LEN, step = 1 / 60, steady = true, lagK = 0, fn = start },
	-- The take-off (the game jumps the moment you press): from a quick dip straight into Air's first pose.
	-- The take-off (page 3 mark: "more exaggerated jump with deeper windup"): from a deep crouch, arms swung back, chest
	-- over the knees, springing into Air's first pose (the game holds the crouch a beat on the ground: its anticipation).
	Jump = { loop = false, smooth = true, lagK = 0.3, keys = { { 0, WINDUP }, { 0.133, TAKEOFF } } },
	-- Jumping at a sprint (page 3 mark: "when running really fast and jumping high theres a jump animation where the
	-- character has their hands up and waves a bit to show that theyre juping high and going fast"; the draft's): her arms
	-- thrown up in a V, the hands waving, her legs split in a running leap, leaning into it, looking up and ahead.
	AirFast = { loop = true, len = 0.8, fn = function(t)
		local p = t / 0.8
		local wv, b = wave(2, p), wave(1, p)
		return both(legs(48 + 4 * b, -70, 18, -22 - 4 * b, -40, -30, 0, -8, 14), {
			RightUpperArm = { 150 + 6 * wv, -4, -32 + 4 * b }, LeftUpperArm = { 150 - 6 * wv, 4, 32 - 4 * b },
			RightLowerArm = { 22, 0, 22 * wv }, LeftLowerArm = { 22, 0, 22 * wv },
			RightHand = { -10, 6, 14 * wave(2, p, -0.08) }, LeftHand = { -10, -6, 14 * wave(2, p, -0.08) },
		})
	end },
	AirFlip = { loop = false, len = FLIP_LEN, step = 1 / 60, steady = true, lagK = 0, fn = flip },
	Air = { loop = false, smooth = true, scrub = true, keys = { { 0, TAKEOFF }, { 0.5, APEX }, { 1.0, REACH } } },
	-- A long fall: reaching down, the arms up and out treading the air, the legs paddling slowly.
	Fall = { loop = true, len = 0.6, fn = function(t)
		local p = t / 0.6
		local a, b = wave(1, p), wave(1, p, 0.25)
		return both(legs(18 + 8 * a, -28 - 10 * b, 6, 12 - 8 * a, -22 + 10 * b, 4, 0, -4, -8),
			{ RightUpperArm = { 20 + 8 * b, -4, 48 + 8 * a }, LeftUpperArm = { 20 - 8 * b, 4, -48 + 8 * a },
				RightLowerArm = { 30 + 6 * a, 0, 0 }, LeftLowerArm = { 30 - 6 * a, 0, 0 }, RightHand = { 0, 6, 0 }, LeftHand = { 0, -6, 0 } })
	end },
	Land = { loop = false, smooth = true, lagK = 0.5, keys = { { 0, REACH }, { 0.09, absorb(1) }, { 0.267, L.NEUTRAL } } },
	LandHeavy = { loop = false, smooth = true, keys = { { 0, REACH }, { 0.1, absorb(1.6) }, { 0.24, absorb(1.45) }, { 0.533, L.NEUTRAL } } },
	-- Carrying a tool (the shovel, pickaxe, net, hammer: laid over her right arm while she moves). Page 2 tools note (David
	-- 2026-11-28, "even bigger by 10%"): at 1.54x the shovel's blade scraped the ground, so the forearm is carried
	-- higher (the elbow 42 degrees, the stand-in's 25), tipping the tool up by 17 degrees, the blade still a little down
	-- and clear of the ground (55 held it out level like a lance), the hand unchanged in
	-- it so every tool's grip (Character.tsx HELD_GRIPS) still fits. The arm rocks gently with her step.
	HoldTool = { loop = true, len = 2, fn = function(t)
		local w, wl = wave(1, t / 2), wave(1, t / 2, -0.06)
		return { RightUpperArm = { 12 + 2.5 * w, 17, -13 - 1.5 * w }, RightLowerArm = { 42 + 4 * wl, 7, -14 }, RightHand = { 0, 0, 0 } }
	end },
}

return L

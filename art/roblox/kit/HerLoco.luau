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
-- matched without sliding at a natural cadence (about four and a half steps a second), that is a light jog with a
-- flight between the steps, so the walk is one.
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
			if planted then
				local hip = K.app(K.euler({ G.tilt, yaw, roll }), { leg[3] * 0.39, 0, 0.0073 })
				local dx, dz = leg[3] * G.width - hip[1], -fwd - hip[3]
				local b = K.ANKLE + lift - hip[2] + math.sqrt(math.max(0, (0.985 * K.LEG) ^ 2 - dx * dx - dz * dz))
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

-- The walk (the game's 7.4 u/s): a light jog, upright, a flight between the steps.
local WALK_G = {
	beta = 0.29, F = 1.4, B = 1.5, width = 0.36, strike = 10, toeOff = -28,
	swingFwd = { { 0, 0 }, { 0.3, 0.28 }, { 0.75, 1.02 }, { 1, 1 } },
	swingUp = { { 0, 0.3756 }, { 0.3, 0.9 }, { 0.7, 0.45 }, { 1, 0.0521 } },
	swingPitch = { { 0, -28 }, { 0.4, -6 }, { 0.8, 8 }, { 1, 10 } },
	crouch = 0.12, sink = 0.08,
	bob = { { 0, -0.3 }, { 0.12, -0.42 }, { 0.29, -0.2 }, { 0.4, -0.06 }, { 0.5, -0.3 }, { 0.62, -0.42 }, { 0.79, -0.2 }, { 0.9, -0.06 } },
	twist = 6, drop = 3, shift = 0.05, counter = 1.6, tilt = -3,
	lean = -4, leanBob = 1.2, nod = -3,
	armSwing = 26, armFwd = 6, armOut = -10, armBreathe = 1.5, elbow = 58, elbowSwing = 14, wrist = 2,
}
local WALK = gait(WALK_G)

-- The run, 1:1 to David's reference (David 2026-11-28: "reference this video and make the movement system 1:1 to the
-- reference for running"; the vault's TSI Game/References/Movement/hovark-run-and-fight.mp4, 0 to 2.5 s, side on, 30 fps):
-- read frame by frame, a stride is 8 frames (a cycle 16, 0.53 s): the foot strikes in one frame, the legs scissor
-- through the contact in two, and then hold a wide split through the flight for the other five, the front thigh level
-- and the back leg stretched out behind, while the arms, bent a little and pumping nearly level, swap front and back on
-- the same beats. The whole body leans about 37 degrees into it (the hips 15, the chest 22 more), the hips low. Her R15
-- matches the silhouette and the timing; the knees and elbows bend only a little more than the reference's straight
-- blocks. Each leg's beats are per its own phase (its foot down at q = 0); angles are in the world (from straight down:
-- + forward), the joints' own worked out from the lean. The right arm runs on the left leg's phase and the left arm on
-- the right's (an arm swings forward with the opposite leg).
local RUN_TILT, RUN_LEAN = -15, -22
-- The planted part of the stride: the foot down 0.55 studs ahead of the hip, swept back to 1.6 behind by toe-off.
local RUN_PLANT, RUN_F, RUN_B = 0.125, 0.55, 1.6
local RUN_LEG = { -- q, hip, knee, foot (world)
	{ 0, 37.5, -52, 4 }, { 0.0625, 11, -57, -8 }, { 0.125, -32.5, -24, -34 }, { 0.25, -46, -16, -40 }, { 0.4375, -44, -22, -38 },
	{ 0.5, -10, -66, -22 }, { 0.5625, 38, -80, -10 }, { 0.625, 76, -56, 0 }, { 0.75, 84, -40, 6 }, { 0.9375, 76, -30, 6 },
}
local RUN_ARM = { -- q of the opposite leg, arm (world, + forward), elbow
	{ 0, 40, 32 }, { 0.0625, -24, 30 }, { 0.125, -72, 26 }, { 0.25, -84, 24 }, { 0.4375, -80, 26 },
	{ 0.5, -30, 36 }, { 0.5625, 40, 36 }, { 0.625, 80, 30 }, { 0.75, 90, 28 }, { 0.9375, 86, 28 },
}
local function sched(tbl, col, q)
	local pts = {}
	for _, r in ipairs(tbl) do table.insert(pts, { r[1], r[col] }) end
	return curve(pts, q, true)
end
local function run(p)
	local pose = {}
	local swing = cosw(1, p)
	local yaw = -8 * swing
	local lean = RUN_TILT + RUN_LEAN
	-- The hips ride low over the contacts and rise a little through the flight.
	pose.LowerTorso = { RUN_TILT, yaw, -2 * wave(1, p), 0, -0.34 + 0.16 * (0.5 - 0.5 * cosw(2, p)), 0 }
	for _, leg in { { "Left", p, -1 }, { "Right", (p + 0.5) % 1, 1 } } do
		local sd, q = leg[1], leg[2]
		local hip, knee, foot = sched(RUN_LEG, 2, q), sched(RUN_LEG, 3, q), sched(RUN_LEG, 4, q)
		pose[sd .. "UpperLeg"] = { hip - RUN_TILT, -yaw, 3 * leg[3] }
		pose[sd .. "LowerLeg"] = { knee, 0, 0 }
		pose[sd .. "Foot"] = { foot - hip - knee, 0, 0 }
		-- Through the contact the foot is planted: it sweeps back along the ground under her (HerIK.leg), and eases back
		-- onto the beats just after toe-off.
		if q < RUN_PLANT + 0.035 then
			local u = math.min(q, RUN_PLANT) / RUN_PLANT
			local lift = foot < 0 and 0.8 * math.sin(math.rad(-foot)) or 0.3 * math.sin(math.rad(foot))
			local ik = { LowerTorso = pose.LowerTorso }
			K.leg(ik, sd, { 0.36 * leg[3], K.ANKLE + lift, -(RUN_F - (RUN_F + RUN_B) * u) }, K.euler({ foot, 0, 0 }), { 0.1 * leg[3], 0, -1 })
			local w = q <= RUN_PLANT and 1 or 1 - (q - RUN_PLANT) / 0.035
			for _, j in { "UpperLeg", "LowerLeg", "Foot" } do
				local a, b = pose[sd .. j], ik[sd .. j]
				pose[sd .. j] = { a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, a[3] + (b[3] - a[3]) * w }
			end
		end
	end
	for _, arm in { { "Right", p, -8 }, { "Left", (p + 0.5) % 1, 8 } } do
		local q = arm[2]
		pose[arm[1] .. "UpperArm"] = { sched(RUN_ARM, 2, q) - lean, 0, arm[3] }
		pose[arm[1] .. "LowerArm"] = { sched(RUN_ARM, 3, q), 0, 0 }
		pose[arm[1] .. "Hand"] = { -6, arm[1] == "Right" and 6 or -6, 0 }
	end
	pose.UpperTorso = { RUN_LEAN + 1.5 * cosw(2, p, -0.05), 1.4 * -yaw, 0 }
	pose.Head = { -lean - 6 - 1.5 * cosw(2, p, -0.1), 0.6 * yaw, 0 }
	return pose
end
L.runPose = run

-- The run's ground speed at rate 1: how fast her planted foot sweeps back under her through its contact, so the game
-- plays it at speed / this and the foot holds the ground.
L.stride = { Walk = strideOf(WALK_G, 1), Run = (RUN_F + RUN_B) / RUN_PLANT * 0.33693 }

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
-- The jump's wind-up: a deep crouch (both knees well bent), chest down over them, arms swung right back.
local WINDUP = both(legs(62, -92, 30, 56, -86, 30, "planted", -26, 16), arms(-38, -10, 24, -10))

L.clips = {
	Idle = { loop = true, len = IDLE_T, fn = idle },
	Walk = { loop = true, len = 1.0, step = 1 / 60, fn = function(t) return WALK(t / 1.0) end },
	Run = { loop = true, len = 1.0, step = 1 / 60, fn = function(t) return run(t / 1.0) end },
	-- The take-off (the game jumps the moment you press): from a quick dip straight into Air's first pose.
	-- The take-off (page 3 mark: "more exaggerated jump with deeper windup"): from a deep crouch, arms swung back, chest
	-- over the knees, springing into Air's first pose (the game holds the crouch a beat on the ground: its anticipation).
	Jump = { loop = false, smooth = true, lagK = 0.3, keys = { { 0, WINDUP }, { 0.133, TAKEOFF } } },
	-- Jumping at a sprint (page 3 mark: "when running really fast and jumping high theres a jump animation where the
	-- character has their hands up and waves a bit to show that theyre juping high and going fast"): her arms thrown up
	-- in a V, the hands waving, her legs split in a running leap, leaning into it, looking up and ahead.
	AirFast = { loop = true, len = 0.8, fn = function(t)
		local p = t / 0.8
		local wv, b = wave(2, p), wave(1, p)
		return both(legs(48 + 4 * b, -70, 18, -22 - 4 * b, -40, -30, 0, -8, 14), {
			RightUpperArm = { 150 + 6 * wv, -4, -32 + 4 * b }, LeftUpperArm = { 150 - 6 * wv, 4, 32 - 4 * b },
			RightLowerArm = { 22, 0, 22 * wv }, LeftLowerArm = { 22, 0, 22 * wv },
			RightHand = { -10, 6, 14 * wave(2, p, -0.08) }, LeftHand = { -10, -6, 14 * wave(2, p, -0.08) },
		})
	end },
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

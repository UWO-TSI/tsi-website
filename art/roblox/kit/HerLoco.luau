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

-- One leg through a gait cycle, its foot coming down at p = 0: {hip, knee, foot} pitches (degrees, joint space).
local function leg(G, p)
	local hip, knee = curve(G.hip, p, true), curve(G.knee, p, true)
	return hip, knee, curve(G.foot, p, true) - hip - knee
end

-- A gait: legs, pelvis, chest, head and arms as functions of the cycle's phase (the left foot down at 0).
local function gait(G)
	return function(p)
		local lh, lk, lf = leg(G, p)
		local rh, rk, rf = leg(G, (p + 0.5) % 1)
		local swing = cosw(1, p)                       -- 1 with the left leg forward, -1 with the right
		local side = wave(1, p)                        -- + through the left stance
		local yaw, roll = -G.twist * swing, -G.drop * side
		local arm = G.armSwing * swing                 -- the right arm forward with the left leg
		local lag = cosw(1, p, -0.06)                  -- the forearms trail the upper arms
		return {
			-- Walking, her root rides on the planted leg; running, it bounds above it (a flight between the steps).
			LowerTorso = { G.tilt or 0, yaw, roll, -G.shift * side, G.bob and softmax(curve(G.bob, p, true), planted(lh, lk, rh, rk)) or planted(lh, lk, rh, rk), 0 },
			LeftUpperLeg = { lh, -yaw, -roll - 1.5 }, RightUpperLeg = { rh, -yaw, -roll + 1.5 },
			LeftLowerLeg = { lk, 0, 0 }, RightLowerLeg = { rk, 0, 0 },
			LeftFoot = { lf, 0, 0 }, RightFoot = { rf, 0, 0 },
			UpperTorso = { G.lean + G.leanBob * cosw(2, p, -0.1), -G.counter * yaw, -0.8 * roll },
			Head = { G.nod - G.leanBob * 0.8 * cosw(2, p, -0.16), (G.counter - 1) * yaw * 0.9, 0.3 * roll },
			RightUpperArm = { G.armFwd + arm, -4, G.armOut + G.armBreathe * side },
			LeftUpperArm = { G.armFwd - arm, 4, -G.armOut + G.armBreathe * side },
			RightLowerArm = { G.elbow + G.elbowSwing * lag, 0, 0 },
			LeftLowerArm = { G.elbow - G.elbowSwing * lag, 0, 0 },
			RightHand = { G.wrist + 4 * lag, 6, 0 }, LeftHand = { G.wrist - 4 * lag, -6, 0 },
		}
	end
end

-- The walk: an easy, upright stride. Contact (the heel, toes up) at 0, flat by 0.1, the push off the toes at 0.6, the
-- knee folding through the swing, the thigh reaching forward again. The body is lowest as each foot comes down.
local WALK = gait({
	hip = { { 0, 24 }, { 0.15, 15 }, { 0.3, 3 }, { 0.5, -10 }, { 0.6, -12 }, { 0.7, -2 }, { 0.85, 22 }, { 0.93, 27 } },
	knee = { { 0, -4 }, { 0.12, -16 }, { 0.3, -6 }, { 0.5, -9 }, { 0.62, -38 }, { 0.72, -58 }, { 0.85, -26 }, { 0.95, -5 } },
	foot = { { 0, 14 }, { 0.1, 0 }, { 0.45, -2 }, { 0.55, -14 }, { 0.63, -30 }, { 0.72, -14 }, { 0.85, 4 }, { 0.95, 12 } },
	twist = 5, drop = 2.5, shift = 0.05, counter = 1.6,
	lean = -3, leanBob = 0.8, nod = 3,
	armSwing = 17, armFwd = 3, armOut = -12, armBreathe = 1.5, elbow = 20, elbowSwing = 9, wrist = 4,
})

-- The run: leaning in, a flight between the steps, the knee high and tucked through the swing, the arms bent and pumping.
local RUN = gait({
	hip = { { 0, 32 }, { 0.1, 22 }, { 0.25, -10 }, { 0.35, -22 }, { 0.45, -8 }, { 0.6, 30 }, { 0.75, 50 }, { 0.9, 42 } },
	knee = { { 0, -18 }, { 0.1, -46 }, { 0.25, -18 }, { 0.35, -32 }, { 0.5, -95 }, { 0.62, -115 }, { 0.78, -70 }, { 0.92, -25 } },
	foot = { { 0, 6 }, { 0.1, -2 }, { 0.25, -18 }, { 0.35, -40 }, { 0.5, -25 }, { 0.7, 0 }, { 0.85, 8 }, { 0.95, 8 } },
	bob = { { 0.1, -0.4 }, { 0.35, 0.04 }, { 0.6, -0.4 }, { 0.85, 0.04 } },
	twist = 9, drop = 3, shift = 0.04, counter = 1.45, tilt = 0,
	lean = -12, leanBob = 1.5, nod = 9,
	armSwing = 36, armFwd = 8, armOut = -9, armBreathe = 2, elbow = 82, elbowSwing = 12, wrist = -6,
})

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

L.clips = {
	Idle = { loop = true, len = IDLE_T, fn = idle },
	Walk = { loop = true, len = 1.0, fn = function(t) return WALK(t / 1.0) end },
	Run = { loop = true, len = 0.6, fn = function(t) return RUN(t / 0.6) end },
	-- The take-off (the game jumps the moment you press): from a quick dip straight into Air's first pose.
	Jump = { loop = false, smooth = true, lagK = 0.3, keys = { { 0, absorb(0.35) }, { 0.133, TAKEOFF } } },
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

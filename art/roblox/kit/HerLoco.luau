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

-- Her legs in studs (thigh: hip to knee, shin: knee to ankle; art/characters/r15/export_studio_dl.py, 0.33693 m a
-- stud). `planted`: how far her root drops so the straighter leg's foot stays on the ground (a soft max of the two legs'
-- reach, so it has no corners; it floats her at most 0.02 studs).
local THIGH, SHIN = 1.282, 1.191
local function reach(hip, knee) return THIGH * math.cos(math.rad(hip)) + SHIN * math.cos(math.rad(hip + knee)) end
local function softmax(a, b, k) k = k or 0.03; local m = math.max(a, b); return m + k * math.log(math.exp((a - m) / k) + math.exp((b - m) / k)) end
local function planted(lh, lk, rh, rk) return softmax(reach(lh, lk), reach(rh, rk)) - THIGH - SHIN end
L.planted = planted

-- The walk and the jog are Raiden's walk and run retargeted onto her (HerRaiden; David's page 2 marks, 2026-11-29: "raiden
-- walk is good but make the cahracter chest and head a little less down", "raiden run slowed down should be jog"). The
-- sprint (`sprint` below) is ours.
local K = require(script.Parent.HerIK)
local R = require(script.Parent.HerRaiden)
local function smoothstep(a, b, x) local u = math.clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) end
local WALK_LEN, WALK = R.loop("walk", R.G.walk)
local JOG_LEN, JOG = R.loop("run", R.G.run)

-- Page 1's run tables (lane movement, 1:1 to David's reference by frame: specs/movement/target-breakdown.md), read by
-- the sprint on its 20 frames (`to16`): a 16-frame cycle of two 8-frame steps, each a 2-frame swap and a held split.
-- The fists and lean are measured from the reference's torso centre in units of its hip-to-head length (D).
local RUN_N, RUN_TILT, RUN_LEAN = 16, -24, -30 -- frames a cycle; the hips' tilt and the chest's lean on it
-- One fist by the opposite leg's frame (an arm swings forward with the other leg): out in front at chest height through
-- that leg's reach (10 to 0), up behind at head height through its trail (2 to 8), passing low by her side on the swaps.
local RUN_HAND_X = { -0.71, 0.4, 1.02, 1.05, 1.05, 1.05, 1.05, 1.05, 1.04, -0.4, -0.68, -0.73, -0.73, -0.73, -0.73, -0.72 }
local RUN_HAND_Y = { 0.11, 0.12, -0.31, -0.34, -0.34, -0.34, -0.32, -0.22, -0.12, 0.1, 0.13, 0.11, 0.11, 0.11, 0.11, 0.11 }
-- The chest easing up a little toward the end of each flight, as the reference's does (degrees, by the frame of the step).
local RUN_EASE = { 0, 0, 0, 0, 0, 1, 2.5, 4 }
-- Which leg is in front: +1 the left (frames 10 to 16), -1 the right (2 to 8), switching on the swaps.
local RUN_SIDE = { 1, 0, -1, -1, -1, -1, -1, -1, -1, 0, 1, 1, 1, 1, 1, 1 }
local function frames(tbl, f) -- the table at frame f (fractional, wrapping), straight between frames
	local i = math.floor(f) % RUN_N
	local u = f - math.floor(f)
	return tbl[i + 1] + (tbl[(i + 1) % RUN_N + 1] - tbl[i + 1]) * u
end
-- Her torso's centre (between the hip joints and the neck) and her hip-to-head-centre length, for a pose's torso.
local function torso(pose)
	local hip = K.scale(K.add(K.fk(pose, "LeftUpperLeg"), K.fk(pose, "RightUpperLeg")), 0.5)
	local neck, Rh = K.fk(pose, "Head")
	local head = K.add(neck, K.app(Rh, { 0, 0.5, 0 }))
	return K.scale(K.add(hip, neck), 0.5), K.len(K.sub(head, hip))
end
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
		-- The elbow back, down and a little out: never along the arm as the fist passes low by her side on the swap (a
		-- pole straight down flipped the forearm there).
		K.reach(pose, arm[1], at(arm[3], frames(RUN_HAND_X, h), frames(RUN_HAND_Y, h)), Rch, { arm[3] * 0.5, -0.6, 0.8 })
	end
	return pose
end
L.SPRINT_LEN = SPRINT_N / 30

-- Each gait's ground speed at rate 1 (m/s: her planted foot's median speed through its contact): the game plays it at
-- speed / this, so a planted foot holds the ground.
L.stride = { Walk = 1.46, Jog = 7.5, Run = SPRINT_SPEED }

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
		if type(va) ~= "table" then continue end
		local vb = b[k] or va
		local v = {}
		for i = 1, math.max(#va, #vb) do v[i] = (va[i] or 0) + ((vb[i] or 0) - (va[i] or 0)) * w end
		p[k] = v
	end
	for k, vb in pairs(b) do if not p[k] and type(vb) == "table" then p[k] = vb end end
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

-- Her gait speeds in the game (m/s; ModelBody MODEL_BODY_GAIT and the sim's groundResponse, sprintBuild and
-- stopResponse: keep these in step). The start and the stop are authored on them.
local GAIT = { walk = 1.92, jog = 5.65, response = 12, build = 0.9, stop = 7.5 }
L.GAIT = GAIT
local JOG_CYCLE = L.stride.Jog * JOG_LEN -- metres a jog cycle carries her (two steps)
-- The jog's contacts (phase): each foot down from its touchdown to its lift-off (the left at 0, the right at 0.48).
local JOG_DOWN = { Left = 0, Right = 0.48 }
local JOG_STANCE = 0.16
local function jogAt(q) return JOG((q % 1) * JOG_LEN) end -- the jog's pose at phase q

-- The sprint start (page 3; coordinator 2026-11-29: "Re-fit RunStart and RunStop to the new jog and sprint, so start
-- -> jog -> sprint -> stop flows with no pop"): Shift held from standing, into the jog over the game's build (up to her
-- walk at groundResponse, then to Shift's jog over sprintBuild; `startX`). Her body eases from standing into the jog
-- (joint by joint, `mix`) while the jog's cadence rises from 0.55 of its own and its steps grow as long as the travel
-- asks. A foot is pinned to the ground from its touchdown to its lift-off, so it never slides: the right foot steps
-- out first and the left pushes off from where it stood. Frame 36 is Jog's first, where the game hands over.
local START_N = 36
local START_T = START_N / 30
local function startX(t) -- metres travelled t s after the press, Shift held from standing (sim.ts on her body)
	local W, J, k = GAIT.walk, GAIT.jog, GAIT.response
	local a, t1 = (J - W) / GAIT.build, math.log(50) / k -- the speed reaches 0.98 of a walk at t1: the build starts
	if t <= t1 then return W * (t - (1 - math.exp(-k * t)) / k) end
	local x1, v1 = W * (t1 - (1 - math.exp(-k * t1)) / k), 0.98 * W
	local u = math.min(t - t1, (J - v1) / a)
	return x1 + v1 * u + 0.5 * a * u * u + J * (t - t1 - u)
end
L.startX = startX
local function startV(t) return (startX(t + 1e-3) - startX(math.max(0, t - 1e-3))) / (t + 1e-3 - math.max(0, t - 1e-3)) end
-- The jog's phase t s in: from START_PHASE0, the cadence rising smoothly from START_CAD of the jog's own to all of it,
-- ending on 2 (the left foot down: Jog's frame 0).
local START_CAD = 0.55
local PR = GAIT.jog / L.stride.Jog / JOG_LEN -- the jog's cycles a second at her jog speed
local START_PHASE0 = 2 - PR * START_T * (START_CAD + (1 - START_CAD) / 2)
local function startPhase(t)
	local u = math.clamp(t / START_T, 0, 1)
	return START_PHASE0 + PR * (START_CAD * t + (1 - START_CAD) * START_T * (u ^ 3 - u ^ 4 / 2))
end
local function startTime(q) -- when the phase reaches q (bisection)
	local lo, hi = 0, START_T
	for _ = 1, 40 do local m = (lo + hi) / 2; if startPhase(m) < q then lo = m else hi = m end end
	return (lo + hi) / 2
end
-- How far from standing (0) to the jog (1): w the body, s the steps' length (the travel a cycle over the jog's).
local function startW(t) return smoothstep(0, START_T * 0.8, t) end
local function startS(t)
	local u = math.clamp(t / START_T, 0, 1)
	local cyc = startV(t) / (PR * (START_CAD + (1 - START_CAD) * u * u * (3 - 2 * u)))
	return math.min(1, cyc / JOG_CYCLE) + (1 - math.min(1, cyc / JOG_CYCLE)) * smoothstep(0.7, 1, u)
end
-- The jog's feet averaged over its cycle (her root's frame): the steps scale about this as they grow.
local JOG_FEET = (function()
	local z = 0
	for i = 0, 23 do z += K.fk(jogAt(i / 24), "LeftFoot")[3] end
	return z / 24
end)()
local function startSwing(t, sd) -- a foot's ankle and turn (degrees, world) where its scaled jog path puts it at t
	local q = startPhase(t)
	local w, s = startW(t), startS(t)
	local fj, Rj = K.fk(jogAt(q), sd .. "Foot")
	local fs, Rs = K.fk(L.NEUTRAL, sd .. "Foot")
	local zc = fs[3] + (JOG_FEET - fs[3]) * w
	local aj, as = K.angles(Rj), K.angles(Rs)
	local turn = { as[1] + (aj[1] - as[1]) * s, as[2] + (aj[2] - as[2]) * s, as[3] + (aj[3] - as[3]) * s }
	return { fs[1] + (fj[1] - fs[1]) * w, fs[2] + (fj[2] - fs[2]) * s, zc + (fj[3] - JOG_FEET) * s }, turn
end
-- Each foot's plants {touchdown, lift-off} in the jog's phase: both stand at the press; the right lifts straight away,
-- the left only once the right is down (0.6).
local START_PLANT = { Left = { { START_PHASE0 - 1, 0.6 }, { 1, 1 + JOG_STANCE }, { 2, 2 + JOG_STANCE } },
	Right = { { START_PHASE0 - 1, START_PHASE0 }, { 0.48, 0.48 + JOG_STANCE }, { 1.48, 1.48 + JOG_STANCE }, { 2.48, 2.48 + JOG_STANCE } } }
local function startFoot(t, sd)
	local q = startPhase(t)
	for _, pl in START_PLANT[sd] do
		local td, lo = pl[1], pl[2]
		local t0 = td <= START_PHASE0 and 0 or startTime(td)
		if q >= td and q <= lo then -- planted: where it came down, carried back with the ground
			local at, pitch = startSwing(t0, sd)
			at[3] += (startX(t) - startX(t0)) / 0.33693
			return at, pitch
		end
		local t1 = lo <= START_PHASE0 and 0 or startTime(lo)
		if q > lo and t < t1 + 0.07 then -- just lifted: eased from where it left the ground onto its path
			local from = startSwing(t0, sd)
			from[3] += (startX(t1) - startX(t0)) / 0.33693
			local at, pitch = startSwing(t, sd)
			return K.add(from, K.scale(K.sub(at, from), smoothstep(0, 0.07, t - t1))), pitch
		end
	end
	return startSwing(t, sd)
end
-- Where a leg's knee points in a pose (world): off the line from its hip to its ankle.
local function kneeOf(p, sd)
	local hip, knee, ankle = K.fk(p, sd .. "UpperLeg"), K.fk(p, sd .. "LowerLeg"), K.fk(p, sd .. "Foot")
	return K.sub(knee, K.scale(K.add(hip, ankle), 0.5))
end
local function start(t)
	t = math.min(t, START_T)
	local jog, w = jogAt(startPhase(t)), startW(t)
	local pose = mix(L.NEUTRAL, jog, w)
	for _, sd in { "Left", "Right" } do
		local at, pitch = startFoot(t, sd)
		-- the knee as the jog has it (forward, or down behind on a leg kicked up), from standing's forward
		local pole = K.add(K.scale({ 0, 0.3, -1 }, 1 - w), K.scale(K.unit(kneeOf(jog, sd)), w))
		K.leg(pose, sd, at, K.euler(pitch), pole)
	end
	return pose
end
L.START_LEN = START_T

-- The stop (lane movement; approved on page 1 round 2, David: "make the animation continuous when sprinting"): letting
-- go at the jog, the game glides her out (sim.ts stopResponse 7.5: the speed falls by e^-7.5t, 0.75 m from 5.65 m/s;
-- `stopX`). The foot in front strikes out ahead and brakes, her body pitches up and rocks back over it, the back foot
-- swings through and catches beside it as she rocks forward, and she settles to standing (Idle's first frame) by frame
-- 20. Its first frames are the jog carrying on from the foot's contact, easing into the brake by frame 5, so it picks
-- up the jog with no pop (from the sprint the game blends over 0.19 s). RunStopL brakes on the left foot (the jog
-- reaching for its left contact); RunStopR on the right. A gripping foot is pinned to the ground.
local STOP_N = 20
local function stopX(t) return GAIT.jog / GAIT.stop * (1 - math.exp(-GAIT.stop * t)) end -- metres t s after letting go
-- {frame, value} keys (smooth through them): the lean of the hips and the chest, the root's height.
local STOP_TILT = { { 2, -17 }, { 4, 0 }, { 5, 3 }, { 8, -6 }, { 12, -2 }, { 16, 0 } }
local STOP_LEAN = { { 2, -22 }, { 4, 0 }, { 5, 6 }, { 8, -9 }, { 12, -4 }, { 16, 0 } }
local STOP_Y = { { 1.5, -1.75 }, { 4, -1.6 }, { 6, -1.35 }, { 8, -1.05 }, { 12, -0.45 }, { 16, -0.08 }, { 20, 0.016 } }
-- The fists {back, down} from the torso's centre in D: thrown forward for balance on the brake.
local STOP_FRONT = { { 4, -0.6, -0.05 }, { 8, -0.35, 0.3 }, { 12, -0.1, 0.5 }, { 18, -0.1, 0.56 } } -- the arm that was in front
local STOP_BACK = { { 4, -0.2, 0.3 }, { 8, -0.1, 0.42 }, { 12, 0, 0.52 }, { 18, -0.1, 0.56 } } -- the arm that was up behind
local STAND_HAND = { 0.85, -0.1, 0.56 } -- her standing fist {out, back, down} from her torso's centre, in D
local STOP_FROM = { Left = JOG_DOWN.Left - 0.06, Right = JOG_DOWN.Right - 0.06 } -- the jog's phase it leaves from
local function stopBody(f, mirror)
	local B, C = mirror and "Right" or "Left", mirror and "Left" or "Right" -- the braking foot, the catching foot
	local j0 = jogAt(STOP_FROM[B])
	local k0 = smoothstep(0, 4, f)
	local function key(keys, i, from) -- a curve through {frame, ...} keys' column i, from the jog's value at frame 0
		local pts = { { 0, from } }
		for _, k in keys do table.insert(pts, { k[1], k[i] }) end
		return L.curve(pts, f, false)
	end
	local sgn = mirror and -1 or 1
	local side = sgn * (1 - k0)
	local pose = { LowerTorso = { key(STOP_TILT, 2, j0.LowerTorso[1]), -8 * side, -2 * side, 0, 0, 0 }, UpperTorso = { key(STOP_LEAN, 2, 0), 8 * 1.4 * side, 0 } }
	pose.Head = { -(pose.LowerTorso[1] + pose.UpperTorso[1]) - 14 * (1 - k0), -0.6 * 8 * side, 0 }
	local T0, D = torso(pose)
	pose.LowerTorso[5] = key(STOP_Y, 2, j0.LowerTorso[5])
	local T = { T0[1], T0[2] + pose.LowerTorso[5], T0[3] }
	local x = stopX(f / 30)
	local function ground(zEnd) return zEnd - (stopX(STOP_N / 30) - x) / 0.33693 end -- a planted foot's z, by where it ends
	local stand = { Left = K.fk(L.NEUTRAL, "LeftFoot"), Right = K.fk(L.NEUTRAL, "RightFoot") }
	-- The braking foot strikes 2.3 studs ahead of her root at 1.5, heel first, and scrapes along the ground with her
	-- until it grips at 7, then it is planted and ends where it stands at Idle.
	local Bstand = stand[B]
	local zGrip = ground(Bstand[3])
	local at, pitch
	if f < 1.5 then
		local a, b = K.fk(j0, B .. "Foot"), { Bstand[1], K.ANKLE, -2.3 }
		at = K.add(a, K.scale(K.sub(b, a), smoothstep(0, 1.5, f))); pitch = 15 * smoothstep(0, 1.5, f)
	elseif f < 7 then
		local u = smoothstep(1.5, 7, f)
		at = { Bstand[1], K.ANKLE, -2.3 + (zGrip - -2.3) * u }; pitch = 15 - 13 * u
	else
		at = { Bstand[1], K.ANKLE, zGrip }; pitch = 2 * (1 - smoothstep(7, 12, f))
	end
	local kb = K.unit(kneeOf(j0, B))
	K.leg(pose, B, at, K.euler({ pitch, 0, 0 }), K.add(K.scale(kb, 1 - smoothstep(0, 3, f)), K.scale({ 0, 0.3, -1 }, smoothstep(0, 3, f))))
	-- The catching foot: from where the jog left it, swung through under her, down beside the other at 8 and planted.
	local Cstand = stand[C]
	local zC = ground(Cstand[3])
	if f < 8 then
		local a = K.fk(j0, C .. "Foot")
		local u = smoothstep(0, 8, f)
		at = { a[1] + (Cstand[1] - a[1]) * u, K.ANKLE + (a[2] - K.ANKLE) * (1 - u) + 0.8 * math.sin(math.pi * f / 8) * (1 - u), a[3] + (zC - a[3]) * u }
		pitch = -50 * (1 - u)
	else
		at = { Cstand[1], K.ANKLE, zC }; pitch = 0
	end
	local kj = K.unit(kneeOf(j0, C)) -- the knee from where the jog had it, turning forward as the foot comes through
	K.leg(pose, C, at, K.euler({ pitch, 0, 0 }), K.add(K.scale(kj, 1 - smoothstep(2, 7, f)), K.scale({ 0, 0.3, -1 }, smoothstep(2, 7, f))))
	-- The fists: thrown forward on the brake, then down to hanging.
	local Rch = select(2, K.fk(pose, "Chest"))
	for _, arm in { { B == "Left" and "Right" or "Left", STOP_FRONT }, { B, STOP_BACK } } do
		local lat = (arm[1] == "Right" and 1 or -1)
		local hx, hy = key(arm[2], 2, arm[2][1][2]), key(arm[2], 3, arm[2][1][3])
		local wl = key({ { 3, 0.7 }, { 18, STAND_HAND[1] } }, 2, 0.62)
		K.reach(pose, arm[1], { lat * wl, T[2] - hy * D, T[3] + hx * D }, Rch, f < 3 and arm[2] == STOP_BACK and { 0, -1, 0.4 } or { 0, -1, 0.6 })
	end
	-- The last frames settle onto Idle's first.
	local w = smoothstep(16, 20, f)
	if w > 0 then pose = mix(pose, L.NEUTRAL, w) end
	return pose
end
local function stopPose(t, mirror)
	local f = math.min(t * 30, STOP_N)
	local B = mirror and "Right" or "Left"
	local k = smoothstep(0, 5, f)
	local body = stopBody(f, mirror)
	if k >= 1 then return body end
	-- The jog carrying on over the first frames (its phase by the travel), the brake laid over it.
	return mix(jogAt(STOP_FROM[B] + stopX(f / 30) / JOG_CYCLE), body, k)
end
L.STOP_LEN = STOP_N / 30
L.stopX = stopX

-- The landing roll (page 4; David's roll-3 mark: "needs to be completely remade properly look and research what normally
-- human anatomy looks like dyuring jump roll and find reference videos to use"). A parkour shoulder roll keyed on real
-- references (lane file, "Roll references"): Endless Reference's forward roll (side view, 25 fps) for the poses and
-- their order, the parkour tutorials (StormFreerun, Ryan Doyle) for the drop entry. Off a fall at speed: the forefeet
-- take the landing and the knees fold deep as the chest comes over them (0 to 0.13 s); both arms reach ahead and down,
-- the right leading, the left leg pushing back long, the head turned and bent to the left, out of the way (0.23 s); the hands meet the ground and the
-- elbows give (0.28 s) as the back leg drives her hips up and over; she rolls over the outside of the right forearm and
-- across her back on the diagonal to the left hip, legs tucked (0.34 to 0.5 s), the body turned 56 degrees about its
-- front so the right shoulder to left hip line is what rolls; she comes up on the left shin folded under her and the
-- right foot planted (0.6 to 0.74 s) and rises into a low run (0.9 s). Ground contact every frame: the lowest of her
-- skin's points (ROLL_SURF, measured on her body) rests on the floor, the head never among them; and the clip carries
-- her back against her own travel (`ROLL_V`) so whatever touches the ground stays where it touched. 0.9 s is the time
-- her body takes to roll the distance her landing speed carries her (shorter, and her contact skated).
local ROLL_LEN = 0.9
local ROLL_V = 5.3 / 0.33693 -- studs a second: her speed through the roll (her jog's off a ledge; rollSpeed 5 at least)
local ROLL_A = 0
L.ROLL_V, L.ROLL_A = ROLL_V, ROLL_A
local ROLL_SURF = { -- {joint, point in its frame}: her skin's extremes in 26 directions per bone (studs, +Z her back),
	-- measured on her body's rest pose in Blender (r15_dl_girl_g15_h115.glb)
	{ "Head", { -0.38, 0.30, -0.61 } }, { "Head", { -0.75, 0.47, -0.07 } }, { "Head", { -0.12, -0.03, 0.17 } }, { "Head", { -0.51, 0.63, -0.58 } }, { "Head", { -0.80, 0.59, -0.05 } }, { "Head", { -0.50, 0.80, 0.45 } }, { "Head", { -0.44, 1.21, -0.54 } }, { "Head", { -0.56, 1.31, -0.07 } }, { "Head", { -0.47, 1.24, 0.35 } }, { "Head", { -0.00, 0.14, -0.61 } }, { "Head", { -0.00, -0.09, -0.06 } }, { "Head", { -0.00, -0.04, 0.19 } }, { "Head", { 0.26, 0.45, -0.71 } }, { "Head", { -0.00, 0.81, 0.60 } }, { "Head", { -0.00, 1.30, -0.61 } }, { "Head", { -0.00, 1.50, -0.07 } }, { "Head", { -0.00, 1.32, 0.45 } }, { "Head", { 0.38, 0.30, -0.61 } }, { "Head", { 0.75, 0.47, -0.07 } }, { "Head", { 0.12, -0.03, 0.17 } }, { "Head", { 0.51, 0.63, -0.58 } }, { "Head", { 0.80, 0.59, -0.05 } }, { "Head", { 0.50, 0.80, 0.45 } }, { "Head", { 0.44, 1.21, -0.54 } }, { "Head", { 0.56, 1.31, -0.07 } }, { "Head", { 0.47, 1.24, 0.35 } },
	{ "UpperTorso", { -0.40, 0.07, -0.31 } }, { "UpperTorso", { -0.44, 0.04, -0.05 } }, { "UpperTorso", { -0.36, 0.15, 0.38 } }, { "UpperTorso", { -0.51, 0.16, 0.07 } }, { "UpperTorso", { -0.43, 1.04, 0.42 } }, { "UpperTorso", { -0.28, 1.23, -0.14 } }, { "UpperTorso", { -0.42, 1.29, 0.30 } }, { "UpperTorso", { -0.38, 1.29, 0.41 } }, { "UpperTorso", { -0.00, 0.03, -0.39 } }, { "UpperTorso", { -0.00, -0.08, -0.07 } }, { "UpperTorso", { -0.28, 0.06, 0.35 } }, { "UpperTorso", { -0.00, 0.93, -0.41 } }, { "UpperTorso", { -0.00, 1.11, 0.52 } }, { "UpperTorso", { -0.00, 1.15, -0.34 } }, { "UpperTorso", { -0.00, 1.50, 0.20 } }, { "UpperTorso", { -0.00, 1.45, 0.40 } }, { "UpperTorso", { 0.40, 0.07, -0.31 } }, { "UpperTorso", { 0.44, 0.04, -0.05 } }, { "UpperTorso", { 0.36, 0.15, 0.38 } }, { "UpperTorso", { 0.51, 0.16, 0.07 } }, { "UpperTorso", { 0.43, 1.04, 0.42 } }, { "UpperTorso", { 0.28, 1.23, -0.14 } }, { "UpperTorso", { 0.42, 1.29, 0.30 } }, { "UpperTorso", { 0.38, 1.29, 0.41 } },
	{ "LowerTorso", { -0.55, -0.06, -0.42 } }, { "LowerTorso", { -0.54, -0.13, -0.02 } }, { "LowerTorso", { -0.53, -0.05, 0.30 } }, { "LowerTorso", { -0.67, 0.05, 0.00 } }, { "LowerTorso", { -0.52, 0.09, 0.41 } }, { "LowerTorso", { -0.35, 0.39, -0.38 } }, { "LowerTorso", { -0.47, 0.47, 0.11 } }, { "LowerTorso", { -0.47, 0.34, 0.39 } }, { "LowerTorso", { 0.00, -0.27, -0.44 } }, { "LowerTorso", { -0.16, -0.30, -0.16 } }, { "LowerTorso", { -0.11, -0.21, 0.33 } }, { "LowerTorso", { -0.00, 0.04, -0.51 } }, { "LowerTorso", { 0.25, 0.10, 0.50 } }, { "LowerTorso", { -0.00, 0.43, -0.37 } }, { "LowerTorso", { -0.00, 0.60, 0.08 } }, { "LowerTorso", { -0.21, 0.53, 0.32 } }, { "LowerTorso", { 0.55, -0.06, -0.42 } }, { "LowerTorso", { 0.54, -0.13, -0.02 } }, { "LowerTorso", { 0.53, -0.05, 0.30 } }, { "LowerTorso", { 0.67, 0.05, 0.00 } }, { "LowerTorso", { 0.52, 0.09, 0.41 } }, { "LowerTorso", { 0.35, 0.39, -0.38 } }, { "LowerTorso", { 0.47, 0.47, 0.11 } }, { "LowerTorso", { 0.47, 0.34, 0.39 } },
	{ "RightUpperArm", { 0.26, -0.89, -0.21 } }, { "RightUpperArm", { 0.20, -0.91, -0.09 } }, { "RightUpperArm", { 0.26, -0.91, 0.16 } }, { "RightUpperArm", { -0.07, -0.09, -0.14 } }, { "RightUpperArm", { -0.15, -0.13, 0.07 } }, { "RightUpperArm", { -0.10, -0.13, 0.19 } }, { "RightUpperArm", { -0.03, 0.03, -0.13 } }, { "RightUpperArm", { -0.08, 0.02, 0.08 } }, { "RightUpperArm", { -0.02, 0.03, 0.19 } }, { "RightUpperArm", { 0.37, -0.87, -0.23 } }, { "RightUpperArm", { 0.31, -0.97, 0.03 } }, { "RightUpperArm", { 0.37, -0.90, 0.25 } }, { "RightUpperArm", { -0.02, 0.07, 0.09 } }, { "RightUpperArm", { 0.48, -0.90, -0.14 } }, { "RightUpperArm", { 0.54, -0.90, 0.07 } }, { "RightUpperArm", { 0.51, -0.87, 0.21 } }, { "RightUpperArm", { 0.49, -0.85, -0.17 } }, { "RightUpperArm", { 0.58, -0.84, -0.06 } }, { "RightUpperArm", { 0.15, 0.00, -0.08 } }, { "RightUpperArm", { 0.18, 0.02, 0.09 } },
	{ "LeftUpperArm", { -0.48, -0.90, -0.14 } }, { "LeftUpperArm", { -0.54, -0.90, 0.07 } }, { "LeftUpperArm", { -0.51, -0.87, 0.21 } }, { "LeftUpperArm", { -0.49, -0.85, -0.17 } }, { "LeftUpperArm", { -0.58, -0.84, -0.06 } }, { "LeftUpperArm", { -0.15, 0.00, -0.08 } }, { "LeftUpperArm", { -0.18, 0.02, 0.09 } }, { "LeftUpperArm", { -0.37, -0.87, -0.23 } }, { "LeftUpperArm", { -0.31, -0.97, 0.03 } }, { "LeftUpperArm", { -0.37, -0.90, 0.25 } }, { "LeftUpperArm", { 0.03, 0.03, -0.13 } }, { "LeftUpperArm", { 0.02, 0.07, 0.09 } }, { "LeftUpperArm", { 0.02, 0.03, 0.19 } }, { "LeftUpperArm", { -0.26, -0.89, -0.21 } }, { "LeftUpperArm", { -0.20, -0.91, -0.09 } }, { "LeftUpperArm", { -0.26, -0.91, 0.16 } }, { "LeftUpperArm", { 0.07, -0.09, -0.14 } }, { "LeftUpperArm", { 0.15, -0.13, 0.07 } }, { "LeftUpperArm", { 0.10, -0.13, 0.19 } }, { "LeftUpperArm", { 0.08, 0.02, 0.08 } },
	{ "RightLowerArm", { 0.20, -0.67, -0.31 } }, { "RightLowerArm", { 0.14, -0.71, -0.13 } }, { "RightLowerArm", { 0.24, -0.71, 0.20 } }, { "RightLowerArm", { -0.12, -0.04, -0.21 } }, { "RightLowerArm", { -0.17, -0.06, -0.09 } }, { "RightLowerArm", { -0.11, -0.07, 0.16 } }, { "RightLowerArm", { -0.15, -0.00, -0.07 } }, { "RightLowerArm", { -0.09, -0.01, 0.13 } }, { "RightLowerArm", { 0.29, -0.63, -0.36 } }, { "RightLowerArm", { 0.29, -0.77, -0.01 } }, { "RightLowerArm", { 0.16, -0.37, 0.25 } }, { "RightLowerArm", { -0.01, 0.03, -0.19 } }, { "RightLowerArm", { 0.10, 0.06, -0.03 } }, { "RightLowerArm", { -0.01, 0.00, 0.20 } }, { "RightLowerArm", { 0.42, -0.59, -0.34 } }, { "RightLowerArm", { 0.48, -0.67, -0.01 } }, { "RightLowerArm", { 0.44, -0.65, 0.18 } }, { "RightLowerArm", { 0.50, -0.61, 0.01 } }, { "RightLowerArm", { 0.12, 0.01, -0.17 } }, { "RightLowerArm", { 0.20, 0.02, -0.06 } }, { "RightLowerArm", { 0.13, -0.02, 0.21 } },
	{ "LeftLowerArm", { -0.42, -0.59, -0.34 } }, { "LeftLowerArm", { -0.48, -0.67, -0.01 } }, { "LeftLowerArm", { -0.44, -0.65, 0.18 } }, { "LeftLowerArm", { -0.50, -0.61, 0.01 } }, { "LeftLowerArm", { -0.12, 0.01, -0.17 } }, { "LeftLowerArm", { -0.20, 0.02, -0.06 } }, { "LeftLowerArm", { -0.13, -0.02, 0.21 } }, { "LeftLowerArm", { -0.29, -0.63, -0.36 } }, { "LeftLowerArm", { -0.29, -0.77, -0.01 } }, { "LeftLowerArm", { -0.24, -0.71, 0.20 } }, { "LeftLowerArm", { -0.16, -0.37, 0.25 } }, { "LeftLowerArm", { 0.01, 0.03, -0.19 } }, { "LeftLowerArm", { -0.10, 0.06, -0.03 } }, { "LeftLowerArm", { 0.01, 0.00, 0.20 } }, { "LeftLowerArm", { -0.20, -0.67, -0.31 } }, { "LeftLowerArm", { -0.14, -0.71, -0.13 } }, { "LeftLowerArm", { 0.12, -0.04, -0.21 } }, { "LeftLowerArm", { 0.17, -0.06, -0.09 } }, { "LeftLowerArm", { 0.11, -0.07, 0.16 } }, { "LeftLowerArm", { 0.15, -0.00, -0.07 } }, { "LeftLowerArm", { 0.09, -0.01, 0.13 } },
	{ "RightHand", { -0.02, -0.41, -0.36 } }, { "RightHand", { 0.20, -0.65, -0.19 } }, { "RightHand", { 0.24, -0.59, 0.17 } }, { "RightHand", { -0.05, -0.35, -0.38 } }, { "RightHand", { -0.17, -0.10, -0.04 } }, { "RightHand", { -0.08, -0.10, 0.25 } }, { "RightHand", { -0.12, -0.01, -0.14 } }, { "RightHand", { -0.12, 0.01, -0.01 } }, { "RightHand", { -0.09, -0.04, 0.21 } }, { "RightHand", { 0.24, -0.66, -0.21 } }, { "RightHand", { 0.24, -0.68, 0.05 } }, { "RightHand", { 0.31, -0.66, 0.13 } }, { "RightHand", { -0.01, -0.35, -0.41 } }, { "RightHand", { 0.11, -0.18, 0.29 } }, { "RightHand", { 0.07, -0.01, -0.22 } }, { "RightHand", { 0.03, 0.05, -0.03 } }, { "RightHand", { -0.02, -0.02, 0.23 } }, { "RightHand", { 0.31, -0.58, -0.27 } }, { "RightHand", { 0.37, -0.66, 0.05 } }, { "RightHand", { 0.36, -0.64, 0.11 } }, { "RightHand", { 0.41, -0.45, -0.02 } }, { "RightHand", { 0.37, -0.46, 0.19 } }, { "RightHand", { 0.11, -0.10, -0.30 } }, { "RightHand", { 0.15, -0.00, -0.08 } }, { "RightHand", { 0.20, -0.15, 0.24 } },
	{ "LeftHand", { -0.31, -0.58, -0.27 } }, { "LeftHand", { -0.37, -0.66, 0.05 } }, { "LeftHand", { -0.36, -0.64, 0.11 } }, { "LeftHand", { -0.41, -0.45, -0.02 } }, { "LeftHand", { -0.37, -0.46, 0.19 } }, { "LeftHand", { -0.11, -0.10, -0.30 } }, { "LeftHand", { -0.15, -0.00, -0.08 } }, { "LeftHand", { -0.20, -0.15, 0.24 } }, { "LeftHand", { -0.24, -0.66, -0.21 } }, { "LeftHand", { -0.24, -0.68, 0.05 } }, { "LeftHand", { -0.31, -0.66, 0.13 } }, { "LeftHand", { 0.01, -0.35, -0.41 } }, { "LeftHand", { -0.11, -0.18, 0.29 } }, { "LeftHand", { -0.07, -0.01, -0.22 } }, { "LeftHand", { -0.03, 0.05, -0.03 } }, { "LeftHand", { 0.02, -0.02, 0.23 } }, { "LeftHand", { 0.02, -0.41, -0.36 } }, { "LeftHand", { -0.20, -0.65, -0.19 } }, { "LeftHand", { -0.24, -0.59, 0.17 } }, { "LeftHand", { 0.05, -0.35, -0.38 } }, { "LeftHand", { 0.17, -0.10, -0.04 } }, { "LeftHand", { 0.08, -0.10, 0.25 } }, { "LeftHand", { 0.12, -0.01, -0.14 } }, { "LeftHand", { 0.12, 0.01, -0.01 } }, { "LeftHand", { 0.09, -0.04, 0.21 } },
	{ "RightUpperLeg", { -0.17, -1.34, -0.49 } }, { "RightUpperLeg", { -0.36, -1.33, -0.02 } }, { "RightUpperLeg", { -0.31, -1.32, 0.15 } }, { "RightUpperLeg", { -0.26, -0.45, -0.50 } }, { "RightUpperLeg", { -0.39, -0.27, -0.22 } }, { "RightUpperLeg", { -0.33, -0.23, 0.34 } }, { "RightUpperLeg", { -0.15, -0.09, -0.49 } }, { "RightUpperLeg", { -0.31, -0.09, -0.01 } }, { "RightUpperLeg", { -0.13, -0.04, 0.37 } }, { "RightUpperLeg", { -0.06, -1.33, -0.51 } }, { "RightUpperLeg", { -0.05, -1.41, -0.31 } }, { "RightUpperLeg", { -0.04, -1.30, 0.29 } }, { "RightUpperLeg", { -0.03, -0.64, -0.58 } }, { "RightUpperLeg", { -0.09, -0.12, 0.45 } }, { "RightUpperLeg", { 0.14, -0.03, -0.43 } }, { "RightUpperLeg", { 0.15, 0.10, 0.15 } }, { "RightUpperLeg", { 0.11, 0.06, 0.41 } }, { "RightUpperLeg", { 0.07, -1.33, -0.49 } }, { "RightUpperLeg", { 0.24, -1.31, -0.04 } }, { "RightUpperLeg", { 0.13, -1.30, 0.24 } }, { "RightUpperLeg", { 0.20, -0.63, -0.48 } }, { "RightUpperLeg", { 0.32, -0.35, -0.04 } }, { "RightUpperLeg", { 0.26, 0.05, -0.01 } },
	{ "LeftUpperLeg", { -0.07, -1.33, -0.49 } }, { "LeftUpperLeg", { -0.24, -1.31, -0.04 } }, { "LeftUpperLeg", { -0.13, -1.30, 0.24 } }, { "LeftUpperLeg", { -0.20, -0.63, -0.48 } }, { "LeftUpperLeg", { -0.32, -0.35, -0.04 } }, { "LeftUpperLeg", { -0.11, 0.06, 0.41 } }, { "LeftUpperLeg", { -0.14, -0.03, -0.43 } }, { "LeftUpperLeg", { -0.26, 0.05, -0.01 } }, { "LeftUpperLeg", { 0.06, -1.33, -0.51 } }, { "LeftUpperLeg", { 0.05, -1.41, -0.31 } }, { "LeftUpperLeg", { 0.04, -1.30, 0.29 } }, { "LeftUpperLeg", { 0.03, -0.64, -0.58 } }, { "LeftUpperLeg", { 0.09, -0.12, 0.45 } }, { "LeftUpperLeg", { -0.15, 0.10, 0.15 } }, { "LeftUpperLeg", { 0.17, -1.34, -0.49 } }, { "LeftUpperLeg", { 0.36, -1.33, -0.02 } }, { "LeftUpperLeg", { 0.31, -1.32, 0.15 } }, { "LeftUpperLeg", { 0.26, -0.45, -0.50 } }, { "LeftUpperLeg", { 0.39, -0.27, -0.22 } }, { "LeftUpperLeg", { 0.33, -0.23, 0.34 } }, { "LeftUpperLeg", { 0.15, -0.09, -0.49 } }, { "LeftUpperLeg", { 0.31, -0.09, -0.01 } }, { "LeftUpperLeg", { 0.13, -0.04, 0.37 } },
	{ "RightLowerLeg", { -0.16, -1.30, -0.42 } }, { "RightLowerLeg", { -0.21, -1.37, 0.08 } }, { "RightLowerLeg", { -0.18, -1.30, 0.56 } }, { "RightLowerLeg", { -0.31, -0.06, 0.08 } }, { "RightLowerLeg", { -0.18, -0.82, 0.56 } }, { "RightLowerLeg", { -0.12, -0.06, -0.39 } }, { "RightLowerLeg", { -0.27, -0.00, 0.07 } }, { "RightLowerLeg", { -0.15, -0.02, 0.36 } }, { "RightLowerLeg", { 0.11, -1.38, -0.45 } }, { "RightLowerLeg", { 0.11, -1.44, -0.16 } }, { "RightLowerLeg", { 0.06, -1.37, 0.56 } }, { "RightLowerLeg", { 0.11, -1.31, -0.51 } }, { "RightLowerLeg", { 0.07, -0.80, 0.66 } }, { "RightLowerLeg", { -0.00, -0.06, -0.41 } }, { "RightLowerLeg", { 0.10, 0.09, 0.20 } }, { "RightLowerLeg", { 0.01, -0.01, 0.40 } }, { "RightLowerLeg", { 0.34, -1.37, -0.37 } }, { "RightLowerLeg", { 0.41, -1.37, 0.10 } }, { "RightLowerLeg", { 0.32, -1.30, 0.57 } }, { "RightLowerLeg", { 0.37, -1.30, -0.41 } }, { "RightLowerLeg", { 0.48, -1.07, 0.13 } }, { "RightLowerLeg", { 0.33, -0.80, 0.57 } }, { "RightLowerLeg", { 0.13, -0.06, -0.38 } }, { "RightLowerLeg", { 0.26, 0.03, 0.06 } }, { "RightLowerLeg", { 0.25, -0.12, 0.42 } },
	{ "LeftLowerLeg", { -0.34, -1.37, -0.37 } }, { "LeftLowerLeg", { -0.41, -1.37, 0.10 } }, { "LeftLowerLeg", { -0.32, -1.30, 0.57 } }, { "LeftLowerLeg", { -0.37, -1.30, -0.41 } }, { "LeftLowerLeg", { -0.48, -1.07, 0.13 } }, { "LeftLowerLeg", { -0.33, -0.80, 0.57 } }, { "LeftLowerLeg", { -0.13, -0.06, -0.38 } }, { "LeftLowerLeg", { -0.26, 0.03, 0.06 } }, { "LeftLowerLeg", { -0.25, -0.12, 0.42 } }, { "LeftLowerLeg", { -0.11, -1.38, -0.45 } }, { "LeftLowerLeg", { -0.11, -1.44, -0.16 } }, { "LeftLowerLeg", { -0.06, -1.37, 0.56 } }, { "LeftLowerLeg", { -0.11, -1.31, -0.51 } }, { "LeftLowerLeg", { -0.07, -0.80, 0.66 } }, { "LeftLowerLeg", { 0.00, -0.06, -0.41 } }, { "LeftLowerLeg", { -0.10, 0.09, 0.20 } }, { "LeftLowerLeg", { -0.01, -0.01, 0.40 } }, { "LeftLowerLeg", { 0.16, -1.30, -0.42 } }, { "LeftLowerLeg", { 0.21, -1.37, 0.08 } }, { "LeftLowerLeg", { 0.18, -1.30, 0.56 } }, { "LeftLowerLeg", { 0.31, -0.06, 0.08 } }, { "LeftLowerLeg", { 0.18, -0.82, 0.56 } }, { "LeftLowerLeg", { 0.12, -0.06, -0.39 } }, { "LeftLowerLeg", { 0.27, -0.00, 0.07 } }, { "LeftLowerLeg", { 0.15, -0.02, 0.36 } },
	{ "RightFoot", { -0.28, -0.45, -0.68 } }, { "RightFoot", { -0.32, -0.48, -0.30 } }, { "RightFoot", { -0.27, -0.45, 0.43 } }, { "RightFoot", { -0.35, -0.45, -0.30 } }, { "RightFoot", { -0.28, -0.27, 0.44 } }, { "RightFoot", { -0.28, -0.27, -0.62 } }, { "RightFoot", { -0.32, -0.11, 0.01 } }, { "RightFoot", { -0.24, -0.11, 0.42 } }, { "RightFoot", { 0.01, -0.48, -0.78 } }, { "RightFoot", { -0.26, -0.48, -0.66 } }, { "RightFoot", { -0.04, -0.45, 0.54 } }, { "RightFoot", { 0.01, -0.45, -0.80 } }, { "RightFoot", { 0.01, -0.27, -0.75 } }, { "RightFoot", { 0.00, 0.02, 0.02 } }, { "RightFoot", { -0.04, -0.11, 0.48 } }, { "RightFoot", { 0.27, -0.45, -0.68 } }, { "RightFoot", { 0.31, -0.48, -0.29 } }, { "RightFoot", { 0.23, -0.45, 0.44 } }, { "RightFoot", { 0.35, -0.27, -0.26 } }, { "RightFoot", { 0.27, -0.27, -0.62 } }, { "RightFoot", { 0.33, -0.11, 0.03 } }, { "RightFoot", { 0.19, -0.11, 0.43 } },
	{ "LeftFoot", { -0.27, -0.45, -0.68 } }, { "LeftFoot", { -0.31, -0.48, -0.29 } }, { "LeftFoot", { -0.23, -0.45, 0.44 } }, { "LeftFoot", { -0.35, -0.27, -0.26 } }, { "LeftFoot", { -0.27, -0.27, -0.62 } }, { "LeftFoot", { -0.33, -0.11, 0.03 } }, { "LeftFoot", { -0.19, -0.11, 0.43 } }, { "LeftFoot", { -0.01, -0.48, -0.78 } }, { "LeftFoot", { -0.30, -0.48, -0.02 } }, { "LeftFoot", { 0.04, -0.45, 0.54 } }, { "LeftFoot", { -0.01, -0.45, -0.80 } }, { "LeftFoot", { -0.01, -0.27, -0.75 } }, { "LeftFoot", { -0.00, 0.02, 0.02 } }, { "LeftFoot", { 0.04, -0.11, 0.48 } }, { "LeftFoot", { 0.28, -0.45, -0.68 } }, { "LeftFoot", { 0.32, -0.48, -0.30 } }, { "LeftFoot", { 0.27, -0.45, 0.43 } }, { "LeftFoot", { 0.35, -0.45, -0.30 } }, { "LeftFoot", { 0.28, -0.27, 0.44 } }, { "LeftFoot", { 0.28, -0.27, -0.62 } }, { "LeftFoot", { 0.32, -0.11, 0.01 } }, { "LeftFoot", { 0.24, -0.11, 0.42 } },
}
L.ROLL_SURF = ROLL_SURF
local function surf(p, i) local s = ROLL_SURF[i]; local at, R = K.fk(p, s[1]); return K.add(at, K.app(R, s[2])) end
L.surf = surf
local function lowest(p) -- the lowest surface point: its height and which
	local lo, at = math.huge, 0
	for i = 1, #ROLL_SURF do local y = surf(p, i)[2]; if y < lo then lo, at = y, i end end
	return lo, at
end
-- The key poses (u: the clip's phase). Arms keyed one by one: {pitch, yaw, roll} upper arm, elbow, as `arms`.
local function rollArm(side, pitch, roll, elbow, yaw)
	local s = side == "Right" and 1 or -1
	return { [side .. "UpperArm"] = { pitch, -4 * s + (yaw or 0) * s, roll * s }, [side .. "LowerArm"] = { elbow, 0, 0 }, [side .. "Hand"] = { 0, 6 * s, 0 } }
end
local function rollPose(lg, ra, la, chest, head)
	local p = with(with(lg, ra), la)
	p.UpperTorso = chest; p.Head = head
	return p
end
local ROLL_KEYS = {
	-- landing: the forefeet down under her, knees taking it, chest coming forward, arms going out ahead
	{ 0, rollPose(legs(30, -40, 10, 22, -34, 8, 0), rollArm("Right", 40, 20, 30), rollArm("Left", 30, 22, 34), { -12, 0, 0 }, { -10, 0, 0 }) },
	-- the fold: a deep squat over the feet, chest well over the knees, both arms reaching down ahead (the right further)
	{ 0.14, rollPose(legs(100, -122, 34, 92, -116, 30, 0), rollArm("Right", 112, 6, 18), rollArm("Left", 96, 2, 30), { -38, 8, -4 }, { -22, 22, 0 }) },
	-- the reach: hands to the ground ahead, the head turned left and tucked, the left leg pushing back long
	{ 0.26, rollPose(legs(-24, -18, 30, 104, -126, 30, 0), rollArm("Right", 138, 12, 34), rollArm("Left", 124, 6, 46), { -40, 12, -10 }, { -24, 24, 56 }) },
	-- the arms give: elbows folding as the right shoulder goes down between the hands
	{ 0.31, rollPose(legs(-8, -36, 24, 98, -122, 28, 0), rollArm("Right", 96, 10, 108), rollArm("Left", 92, 8, 104), { -40, 12, -10 }, { -24, 24, 58 }) },
	-- the shoulder: hips driven up and over, legs folding up behind, the right arm sweeping through along the roll
	{ 0.38, rollPose(legs(40, -96, 20, 76, -104, 24, 0), rollArm("Right", 150, 70, 130), rollArm("Left", 140, 60, 126), { -44, 12, -10 }, { -26, 24, 58 }) },
	-- the back: tucked tight, knees to chest, rolling along the diagonal
	{ 0.52, rollPose(legs(118, -142, 22, 108, -136, 22, 0), rollArm("Right", 74, 26, 92), rollArm("Left", 70, 20, 96), { -26, 4, 0 }, { -40, 16, 20 }) },
	-- the hip: sitting up out of it, the left leg folding under, the right foot coming down in front, the left hand back
	{ 0.66, rollPose(legs(96, -156, -30, 104, -124, 16, 0), rollArm("Right", 64, 24, 50), rollArm("Left", 20, 30, 40), { -30, -4, 4 }, { -18, 0, 0 }) },
	-- up: the left shin under her, the right foot planted, leaning over it to drive up, arms forward
	{ 0.82, rollPose(legs(8, -116, -34, 92, -108, 8, 0), rollArm("Right", 30, 18, 50), rollArm("Left", 52, 16, 44), { -34, 0, 2 }, { -6, 0, 0 }) },
	-- a low run: up off the right foot, the left knee coming through
	{ 1, rollPose(legs(64, -84, 10, 6, -40, -6, 0), rollArm("Right", 44, 14, 70), rollArm("Left", -30, 16, 46), { -22, 0, 0 }, { 2, 0, 0 }) },
}
-- The root's turn through it (degrees, by u): pitch the forward roll, roll the diagonal (the right shoulder over the
-- left hip), a little yaw leading with the right side.
L.ROLL_KEYS = ROLL_KEYS
local ROLL_PITCH = { { 0, 0 }, { 0.14, -22 }, { 0.26, -62 }, { 0.31, -96 }, { 0.38, -140 }, { 0.52, -230 }, { 0.66, -300 }, { 0.82, -346 }, { 1, -360 } }
local ROLL_TILT = { { 0, 0 }, { 0.2, 24 }, { 0.32, 56 }, { 0.48, 52 }, { 0.62, 34 }, { 0.76, 14 }, { 0.9, 0 }, { 1, 0 } }
local ROLL_YAW = { { 0, 0 }, { 0.22, 14 }, { 0.5, 12 }, { 0.8, 0 }, { 1, 0 } }
L.ROLL_PITCH = ROLL_PITCH
local function rollKeyed(u) -- the keyed pose, its root turned by the schedules
	local p = {}
	for name, v0 in pairs(ROLL_KEYS[1][2]) do
		local v = {}
		for c = 1, #v0 do
			local pts = {}
			for k, key in ROLL_KEYS do pts[k] = { key[1], key[2][name][c] or 0 } end
			v[c] = curve(pts, u, false)
		end
		p[name] = v
	end
	p.LowerTorso = { curve(ROLL_PITCH, u, false), curve(ROLL_YAW, u, false), curve(ROLL_TILT, u, false), 0, 0, 0 }
	return p
end
local function rollRaw(u) -- the pose on the ground (its lowest point on the floor), before carrying it back against her travel
	local p = rollKeyed(u)
	p.LowerTorso[5] = K.ground - lowest(p)
	return p
end
-- Carried back: while a point is the one on the ground it stays put in the world (her root travels ROLL_V forward,
-- -Z), so the clip's root slides by what that point's motion misses; the slide left at the end is spread back out
-- over the clip so she finishes on her root.
local ROLL_DT = 1 / 240
local ROLL_BACK = (function()
	local off, out, prevAt, prevZ = 0, { 0 }, nil, nil
	local n = math.floor(ROLL_LEN / ROLL_DT + 0.5)
	for i = 0, n do
		local p = rollRaw(i / n)
		local _, at = lowest(p)
		local z = surf(p, at)[3]
		if i > 0 then
			local dz = at == prevAt and (z - prevZ) or (z - surf(rollRaw((i - 1) / n), at)[3])
			off += math.max(0, ROLL_V - ROLL_A * i * ROLL_DT) * ROLL_DT - dz
			out[i + 1] = off
		end
		prevAt, prevZ = at, z
	end
	L.ROLL_SLIDE = off
	L.ROLL_RAW = table.clone(out)
	for i = 0, n do out[i + 1] -= off * smoothstep(0, 1, i / n) end
	return out
end)()
L.ROLL_BACK = ROLL_BACK
local function roll(t)
	local u = math.clamp(t / ROLL_LEN, 0, 1)
	local p = rollRaw(u)
	local f = u * (#ROLL_BACK - 1)
	local i = math.floor(f)
	local a, b = ROLL_BACK[i + 1], ROLL_BACK[math.min(i + 2, #ROLL_BACK)]
	p.LowerTorso[6] = a + (b - a) * (f - i)
	return p
end
L.ROLL_LEN = ROLL_LEN

L.clips = {
	Idle = { loop = true, len = IDLE_T, fn = idle },
	Walk = { loop = true, len = WALK_LEN, step = 1 / 60, fn = WALK },
	-- Pose to pose with every limb solved to its mark: no follow-through lag on any joint (`steady`).
	Run = { loop = true, len = L.SPRINT_LEN, step = 1 / 60, steady = true, fn = function(t) return sprint(t / L.SPRINT_LEN) end },
	Jog = { loop = true, len = JOG_LEN, step = 1 / 60, fn = JOG },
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
	Roll = { loop = false, len = ROLL_LEN, step = 1 / 60, steady = true, lagK = 0, fn = roll },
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

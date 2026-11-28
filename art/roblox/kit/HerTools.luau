-- Her holds and tools (lane body-2m, pages 5 and 6): the shovel and pickaxe carried over her shoulder, digging,
-- striking a rock, the net, hammering at the bench, picking things up and foraging on her knees, shaking a tree, holding
-- a snack and eating it. In Studio it is ReplicatedStorage.HerTools, merged into BodyAnims.clips beside HerLoco and
-- HerFish, built onto her own body (Workspace.BodyClips.Her2m). Same pose convention as HerLoco.
--
-- Page 5 marks (David 2026-11-28): the shovel "two hand on shovel, shove in ground and pick up the dirt and throw it",
-- carried "over shoulder"; the pickaxe "two hand on pickaxe and swing, swing animation should be elastic, meaning the
-- swing itself is fast but the charge before is slow"; the net "two hands"; picking up "actually go on your knees ...
-- give it a little pause". So the tools are placed, not posed: each beat says where her right hand holds the grip and
-- where the tool's working end goes, and HerIK solves her arms (two-bone), turns the wrist about the tool's axis to the
-- most relaxed hand, and puts her left fist on the handle (HerIK.hold). A tool's own clip turns it in her hand to that
-- clip's grip (Character.tsx USE_GRIPS); HerRig.toolAxis says which way that points the tool. One-shots start and end
-- in her idle's first pose; the beats sit on the catalogue's `hits`, a slow wind before each and a fast strike into it.
local Loco = require(script.Parent.HerLoco)
local Fish = require(script.Parent.HerFish)
local K = require(script.Parent.HerIK)
local aim, stance = Fish.aim, Fish.stance
local T = {}
local G = K.ground

local function M(r) return CFrame.new(0, 0, 0, table.unpack(r)) end
local function with(base, over)
	local p = {}
	for k, v in pairs(base) do p[k] = v end
	for k, v in pairs(over or {}) do p[k] = v end
	return p
end
local function wave(cycles, p, phase) return math.sin(2 * math.pi * (cycles * p + (phase or 0))) end
local N = Loco.NEUTRAL
-- A pose: legs from `stance`, the rest laid over, the right hand solved to `target` (when given).
local function pose(legs, over, target)
	local p = with(legs, over)
	p.RightHand = p.RightHand or { 0, 0, 0 }
	return target and aim(p, M(target)) or p
end

-- A body pose and a tool held in it: the right hand on the grip at `at`, the working end at `tip` (studs from the grip:
-- `reach`), the left hand `left` studs along the handle (negative: toward the butt).
local function tool(body, grip, at, tip, left, opts)
	local p = with(body, {})
	opts = opts or {}
	opts.left = left
	return K.hold(p, grip, at, K.sub(tip, at), opts)
end
-- Her body for a beat: the root dropped `drop` studs and turned (`yaw`, `tilt` its pitch: - leans the hips in), shifted
-- `x` over her feet; the feet planted flat on the floor where they stand (`lz`, `rz`: forward -, back +), her legs
-- reaching them (HerIK.leg), so nothing floats or sinks.
local function body(drop, yaw, x, ut, head, lz, rz, tilt)
	local p = { LowerTorso = { tilt or 0, yaw or 0, 0, x or 0, -drop, 0 }, UpperTorso = ut, Head = head }
	K.leg(p, "Left", { -0.42, K.ANKLE, lz or -0.05 }, K.euler({ 0, 0, 0 }), { -0.15, 0, -1 })
	K.leg(p, "Right", { 0.42, K.ANKLE, rz or 0.05 }, K.euler({ 0, 0, 0 }), { 0.15, 0, -1 })
	return p
end

-- A tool clip's beats, held through: between the first and last beats the body's numbers, the hand's place and the
-- tool's end are each carried on one smooth curve through the beats, and the pose solved again every 1/30 s, so both
-- hands stay on the handle all the way (a curve between solved poses would let them drift off it). Before the first
-- beat and after the last, her idle's pose blends in and out.
local function B(drop, yaw, x, ut, head, lz, rz, tilt) return { drop, yaw or 0, x or 0, ut[1], ut[2], ut[3], head[1], head[2], head[3], lz or -0.05, rz or 0.05, tilt or 0 } end
local function track(list)
	local beats, keys = {}, { list[1] }
	for i = 2, #list - 1 do table.insert(beats, list[i]) end
	local function at(field, k, t)
		local pts = {}
		for _, b in ipairs(beats) do table.insert(pts, { b[1], field(b)[k] }) end
		return Loco.curve(pts, t, false)
	end
	local t0, t1 = beats[1][1], beats[#beats][1]
	-- Every 1/30 s, and every beat exactly (the contact lands on its pose).
	local times = {}
	local n = math.max(1, math.floor((t1 - t0) * 30 + 0.5))
	for i = 0, n do table.insert(times, t0 + (t1 - t0) * i / n) end
	for _, b in ipairs(beats) do
		local close = false
		for _, t in ipairs(times) do if math.abs(t - b[1]) < 0.012 then close = true end end
		if not close then table.insert(times, b[1]) end
	end
	table.sort(times)
	for _, t in ipairs(times) do
		local bv = {}
		for k = 1, 12 do bv[k] = at(function(b) return b[2] end, k, t) end
		local pAt, pTip = {}, {}
		for k = 1, 3 do pAt[k] = at(function(b) return b[4] end, k, t); pTip[k] = at(function(b) return b[5] end, k, t) end
		local left = at(function(b) return { b[6] } end, 1, t)
		local near = beats[1]
		for _, b in ipairs(beats) do if math.abs(b[1] - t) < math.abs(near[1] - t) then near = b end end
		local pose = body(bv[1], bv[2], bv[3], { bv[4], bv[5], bv[6] }, { bv[7], bv[8], bv[9] }, bv[10], bv[11], bv[12])
		table.insert(keys, { t, tool(pose, near[3], pAt, pTip, left, near[7] and table.clone(near[7]) or nil) })
	end
	table.insert(keys, list[#list])
	return keys
end

-- The shovel and the pickaxe carried over her right shoulder (laid over her right arm while she moves, as HoldTool
-- is): the hand in front of her chest, the handle over the shoulder, the blade or head behind her back.
local function shoulder(t)
	local w = wave(1, t / 2)
	local p = { UpperTorso = { 0, 0, 0 } }
	return K.hold(p, "shovelHold", { 0.62, 0.78 + 0.04 * w, -0.62 }, { -0.12, 1, 0.62 + 0.03 * w }, { pole = { 1, -0.6, 0.2 } })
end

-- Digging (hit 0.42: the blade goes in at 0.55 s). Both hands on the handle (the left low, toward the blade): lifted and
-- aimed, slowly; shoved down into the ground with her weight, fast; levered back; the dirt lifted out on the blade; flung
-- off to her left; and back.
local DIG = track({
	{ 0, N },
	{ 0.3, B(0.25, 6, 0, { -14, 10, 0 }, { -10, 0, 0 }, -0.45, 0.25), "shovelDig", { 0.32, 0.55, -1.0 }, { 0.2, G + 1.0, -3.6 }, 0.55 },
	{ 0.44, B(0.2, 6, 0, { -10, 10, 0 }, { -8, 0, 0 }, -0.45, 0.25), "shovelDig", { 0.32, 0.8, -0.95 }, { 0.2, G + 1.35, -3.6 }, 0.55 },
	{ 0.546, B(0.6, 6, -0.04, { -30, 8, 0 }, { -6, 0, 0 }, -0.6, 0.35, -6), "shovelDig", { 0.3, 0.05, -1.25 }, { 0.2, G - 0.35, -3.0 }, 0.55 },
	{ 0.7, B(0.5, 6, 0, { -22, 4, 0 }, { -10, 0, 0 }, -0.6, 0.35, -4), "shovelDig", { 0.32, -0.1, -0.75 }, { 0.2, G - 0.3, -3.0 }, 0.55 },
	{ 0.86, B(0.3, 8, 0, { -14, 10, 0 }, { -10, 0, 0 }, -0.5, 0.3), "shovelDig", { 0.32, 0.45, -0.85 }, { 0.15, G + 0.9, -3.3 }, 0.55 },
	{ 1.02, B(0.15, 18, -0.03, { -4, 26, 0 }, { -4, 20, 0 }, -0.4, 0.2), "shovelDig", { 0.15, 1.0, -0.85 }, { -2.3, G + 2.5, -2.2 }, 0.55 },
	{ 1.3, N },
})

local LIFT = { pole = { 1, 0.2, 0.6 }, poleL = { -1, 0.2, 0.6 } }
local STRIKE = track({
	{ 0, N },
	{ 0.36, B(0.1, 0, 0, { 9, 0, 0 }, { 6, 0, 0 }, -0.35, 0.3), "shovelStrike", { 0.12, 2.35, 0.3 }, { 0.2, 1.25, 2.85 }, -0.4, LIFT },
	{ 0.45, B(0.12, 0, 0, { 12, 0, 0 }, { 8, 0, 0 }, -0.35, 0.3), "shovelStrike", { 0.12, 2.42, 0.38 }, { 0.2, 0.85, 2.95 }, -0.4, LIFT },
	{ 0.521, B(0.55, 0, 0, { -26, 2, 0 }, { -8, 0, 0 }, -0.5, 0.35, -6), "shovelStrike", { 0.2, 0.25, -1.35 }, { 0.15, G + 0.3, -3.6 }, -0.4 },
	{ 0.6, B(0.45, 0, 0, { -20, 2, 0 }, { -8, 0, 0 }, -0.5, 0.35, -4), "shovelStrike", { 0.2, 0.5, -1.25 }, { 0.15, G + 0.95, -3.5 }, -0.4 },
	{ 0.82, B(0.25, 0, 0, { -8, 0, 0 }, { -8, 0, 0 }, -0.45, 0.3), "shovelStrike", { 0.3, 0.6, -0.9 }, { 0.15, G + 0.8, -3.1 }, -0.4 },
	{ 1.133, N },
})

local NET = track({
	{ 0, N },
	{ 0.32, B(0.15, -12, 0.05, { 6, -16, 0 }, { -6, 12, 0 }, -0.2, 0.35), "netUse", { 0.6, 1.8, 0.15 }, { 1.6, 4.4, 3.2 }, 0.7, { pole = { 1, -0.3, 0.3 }, poleL = { -1, -0.6, 0.2 } } },
	{ 0.42, B(0.15, -14, 0.06, { 8, -18, 0 }, { -6, 14, 0 }, -0.2, 0.35), "netUse", { 0.6, 1.9, 0.3 }, { 1.5, 4.3, 3.5 }, 0.7, { pole = { 1, -0.3, 0.3 }, poleL = { -1, -0.6, 0.2 } } },
	{ 0.528, B(0.6, 8, -0.04, { -26, 10, 0 }, { -10, 0, 0 }, -1.0, 0.55, -6), "netUse", { 0.3, 0.3, -1.25 }, { 0.0, G + 0.2, -4.7 }, 0.7 },
	{ 0.75, B(0.7, 8, -0.04, { -28, 8, 0 }, { -12, 0, 0 }, -1.0, 0.55, -8), "netUse", { 0.3, 0.1, -1.2 }, { 0.0, G + 0.15, -4.5 }, 0.7 },
	{ 1.1, N },
})

-- On her knees (page 5 mark: "actually go on your knees to pick it up and give it a little pause"): down onto her right
-- knee, the left foot planted ahead, the root low; the right hand and the left (on her left knee) placed.
local KNEEL_Y = G + 1.3
local function kneel(lean, head, right, rightFingers, extra)
	local p = { LowerTorso = { -14, 4, 0, 0, KNEEL_Y, 0 }, UpperTorso = { lean, 0, 0 }, Head = head }
	K.leg(p, "Left", { -0.42, K.ANKLE, -1.15 }, K.euler({ 0, 0, 0 }), { -0.1, 0.4, -1 })
	K.leg(p, "Right", { 0.42, G + 0.42, 1.0 }, K.euler({ -62, 0, 0 }), { 0.1, -1, -0.6 })
	local knee = K.fk(p, "LeftLowerLeg")
	K.handTo(p, "Left", K.add(knee, { 0.05, 0.25, -0.05 }), { 0.1, -1, -0.4 }, { -1, 0, 0.4 })
	K.handTo(p, "Right", right, rightFingers, { 0.8, -0.2, 0.6 })
	if extra then extra(p) end
	return p
end
-- Coming up from the knees: a crouch over both feet.
local RISE = body(0.75, 2, 0, { -16, 2, 0 }, { -10, 0, 0 }, -0.2, 0.15, -8)
RISE.RightUpperArm, RISE.RightLowerArm, RISE.LeftUpperArm, RISE.LeftLowerArm = { 30, 0, -12 }, { 70, 0, 0 }, { 24, 0, 14 }, { 40, 0, 0 }

-- Picking something up (hit 0.40: the grasp at 0.76 s): down onto her knee, slowly; reaching to the ground; the grasp;
-- a pause looking at it held up in front; and up again.
local PICKUP = {
	{ 0, N },
	{ 0.52, kneel(-38, { -18, 0, 0 }, { 0.3, G + 0.62, -1.2 }, { 0, -1, -0.4 }) },
	{ 0.76, kneel(-42, { -20, 0, 0 }, { 0.28, G + 0.42, -1.2 }, { 0, -1, -0.3 }) },
	{ 0.98, kneel(-34, { -14, 0, 0 }, { 0.3, G + 0.6, -1.2 }, { 0, -1, -0.5 }) },
	{ 1.3, kneel(-8, { -18, -6, 0 }, { 0.32, 0.75, -1.0 }, { 0, -0.2, -1 }) },
	{ 1.6, RISE },
	{ 1.9, N },
}
-- Foraging (hit 0.45: the pluck at 0.95 s): down onto her knee by the flower, a small tug, then a pause with it at her
-- nose, and up.
local FORAGE = {
	{ 0, N },
	{ 0.6, kneel(-38, { -18, 0, 0 }, { 0.3, G + 0.62, -1.2 }, { 0, -1, -0.4 }) },
	{ 0.86, kneel(-42, { -20, 0, 0 }, { 0.28, G + 0.42, -1.25 }, { 0, -1, -0.3 }) },
	{ 0.95, kneel(-39, { -18, 0, 0 }, { 0.28, G + 0.62, -1.22 }, { 0, -1, -0.3 }) },
	{ 1.25, kneel(-6, { -22, 0, 6 }, { 0.12, 1.45, -0.62 }, { 0, 0.4, -1 }) },
	{ 1.55, kneel(-6, { -20, 4, 8 }, { 0.12, 1.45, -0.6 }, { 0, 0.4, -1 }) },
	{ 1.82, RISE },
	{ 2.1, N },
}

-- Hammering at the workbench (hits 0.24, 0.40, 0.56): leaning over it, the left hand holding the work, three blows of
-- the hammer, then a step back to look.
local BENCH = stance(6, -10, 4, -8, 4, 0)
local function hammer(up)
	return pose(BENCH, {
		UpperTorso = { -12, 6, 0 }, Head = { -18, -4, 0 },
		RightUpperArm = up and { 96, 0, -14 } or { 56, 0, -10 }, RightLowerArm = up and { 112, 0, 0 } or { 50, 0, 0 },
		LeftUpperArm = { 50, 0, 22 }, LeftLowerArm = { 62, 0, 0 }, LeftHand = { -10, -10, 0 },
	}, up and { -0.7313, -0.6820, 0.0066, 0.4849, -0.5131, 0.7083, -0.4796, 0.5212, 0.7059 }
		or { -0.2245, 0.0817, 0.9710, 0.9582, 0.2000, 0.2047, -0.1775, 0.9764, -0.1232 })
end
local CRAFT = {
	{ 0, N }, { 0.45, hammer(true) }, { 0.624, hammer(false) }, { 0.84, hammer(true) }, { 1.04, hammer(false) },
	{ 1.25, hammer(true) }, { 1.456, hammer(false) },
	{ 1.9, pose(stance(2, -4, 0, -4, 4, 0), {
		UpperTorso = { -2, 4, 0 }, Head = { -12, 6, 4 },
		RightUpperArm = { 38, 0, -12 }, RightLowerArm = { 70, 0, 0 },
		LeftUpperArm = { 20, 0, 6 }, LeftLowerArm = { 30, 0, 0 }, LeftHand = { 0, 0, 0 },
	}, { 0.0080, 0.3857, 0.9226, 0.9135, 0.3726, -0.1637, -0.4069, 0.8440, -0.3494 }) },
	{ 2.6, N },
}

-- Shaking a tree (hits 0.26, 0.46, 0.66): both hands on the trunk in front, rocking it three times with her whole
-- body, looking up into the branches.
local function shake(pull)
	local k = pull and 1 or 0
	return pose(stance(8 + 6 * (1 - k), -14, 2 + 6 * k, -10 - 6 * k, 0, 0), {
		UpperTorso = { -10 + 14 * k, 0, 0 }, Head = { 14 - 4 * k, 0, 0 },
		RightUpperArm = { 74 - 6 * k, 0, -22 }, LeftUpperArm = { 74 - 6 * k, 0, 22 },
		RightLowerArm = { 24 + 46 * k, 0, 0 }, LeftLowerArm = { 24 + 46 * k, 0, 0 },
		RightHand = { -20, 20, 0 }, LeftHand = { -20, -20, 0 },
	})
end
local SHAKE = {
	{ 0, N }, { 0.25, shake(false) }, { 0.39, shake(true) }, { 0.54, shake(false) }, { 0.69, shake(true) },
	{ 0.84, shake(false) }, { 0.99, shake(true) }, { 1.18, shake(false) }, { 1.5, N },
}

-- Holding a snack (or anything held in front) at her chest in both hands, a gentle sway.
local FRONT = { 0.3190, 0.6030, 0.7312, 0.5967, 0.4716, -0.6493, -0.7364, 0.6434, -0.2094 }
local function holdFront(t)
	local p = t / 2
	local w = wave(1, p)
	return pose({}, {
		RightUpperArm = { 38 + 2 * w, 0, -26 }, LeftUpperArm = { 38 + 2 * w, 0, 26 },
		RightLowerArm = { 76 + 3 * wave(1, p, -0.06), 0, 0 }, LeftLowerArm = { 76 + 3 * wave(1, p, -0.06), 0, 0 },
		LeftHand = { -10, -20, 0 },
	}, FRONT)
end

-- Eating it: up to her mouth, two happy bites with a nod, and down again.
local function bite(open)
	return pose(stance(2, -4, 2, -4, 0, 0), {
		UpperTorso = { 2, 0, 0 }, Head = open and { -6, 0, 0 } or { 2, 0, 3 },
		RightUpperArm = { 34, 0, -24 }, RightLowerArm = { 124, 0, 0 },
		LeftUpperArm = { 30, 0, 20 }, LeftLowerArm = { 96, 0, 0 }, LeftHand = { -10, -20, 0 },
	}, open and { -0.3847, 0.3041, 0.8715, 0.9224, 0.1608, 0.3511, -0.0334, 0.9390, -0.3424 }
		or { -0.4108, 0.2925, 0.8636, 0.9117, 0.1410, 0.3859, -0.0089, 0.9458, -0.3246 })
end
local EAT = {
	{ 0, with(N, holdFront(0)) }, { 0.36, bite(true) }, { 0.56, bite(false) }, { 0.8, bite(true) }, { 1.0, bite(false) },
	{ 1.24, with(N, holdFront(0)) }, { 1.6, N },
}

-- Basic fighting, 1:1 to David's reference (David 2026-11-28: "basic fighing as well use this as reference to be 1:1";
-- the vault's TSI Game/References/Movement/hovark-run-and-fight.mp4, 2.6 to 5.5 s, 30 fps). Read frame by frame: a boxing
-- guard, both fists at the chin; a punch snaps out to full extension in one frame (no wind-up), holds there three frames,
-- comes back to the guard in two, and the punches alternate. Her stance is a boxer's, the left foot forward; her chest
-- turns into each punch. The fists are placed and her arms reach them (HerIK).
local GUARD_R, GUARD_L = { 0.22, 1.55, -0.75 }, { -0.2, 1.6, -0.88 }
local UP, OUT = { 0, 0.8, -0.6 }, { 0, 0, -1 }
local function fight(yaw, r, l, rf, lf, bob)
	local p = body(0.3 + (bob or 0), yaw * 0.4, 0, { -6, yaw * 0.6, 0 }, { -4, -yaw, 0 }, -0.45, 0.35)
	K.handTo(p, "Right", r, rf or UP, { 0.5, -1, 0.2 })
	K.handTo(p, "Left", l, lf or UP, { -0.5, -1, 0.2 })
	return p
end
local GUARD = fight(0, GUARD_R, GUARD_L)
local JAB = fight(-12, GUARD_R, { -0.05, 1.32, -1.95 }, UP, OUT)
local CROSS = fight(16, { 0.08, 1.32, -1.95 }, GUARD_L, OUT, UP)
-- The one-two: each attack throws the left jab and the right straight on the reference's beats (1 frame out, 3 held,
-- 2 back), then eases out of the guard.
local F = 1 / 30
local ATTACK = {
	{ 0, GUARD }, { 1.5 * F, JAB }, { 4.5 * F, JAB }, { 6.5 * F, GUARD },
	{ 8 * F, GUARD }, { 9.5 * F, CROSS }, { 12.5 * F, CROSS }, { 14.5 * F, GUARD },
	{ 0.7, N },
}
-- The guard held between punches (the fists grip's idle, over her legs): a boxer's little bounce of the fists.
local function guardIdle(t)
	local p = t / 1.2
	local b = 0.04 * wave(2, p)
	local q = {}
	K.handTo(q, "Right", K.add(GUARD_R, { 0, b, 0 }), UP, { 0.5, -1, 0.2 })
	K.handTo(q, "Left", K.add(GUARD_L, { 0, b * 0.8, 0.02 * wave(1, p) }), UP, { -0.5, -1, 0.2 })
	return q
end

T.clips = {
	AttackMelee = { loop = false, steady = true, step = 1 / 60, keys = ATTACK },
	HoldIdle_Fists = { loop = true, len = 1.2, fn = guardIdle },
	HoldShoulder = { loop = true, len = 2, fn = shoulder },
	Dig = { loop = false, smooth = true, steady = true, keys = DIG },
	Net = { loop = false, smooth = true, steady = true, keys = NET },
	Strike = { loop = false, smooth = true, steady = true, keys = STRIKE },
	Craft = { loop = false, smooth = true, steady = true, keys = CRAFT },
	Pickup = { loop = false, smooth = true, steady = true, keys = PICKUP },
	Forage = { loop = false, smooth = true, steady = true, keys = FORAGE },
	Shake = { loop = false, smooth = true, keys = SHAKE },
	HoldFront = { loop = true, len = 2, fn = holdFront },
	Eat = { loop = false, smooth = true, steady = true, keys = EAT },
}

return T

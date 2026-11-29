-- Her holds and tools (lane body-2m, page 5): digging, the net, striking a rock, hammering at the bench, picking things
-- up, shaking a tree, foraging a flower, holding a snack and eating it. In Studio it is ReplicatedStorage.HerTools,
-- merged into BodyAnims.clips beside HerLoco and HerFish, built onto her own body (Workspace.BodyClips.Her2m).
-- Same pose convention as HerLoco.
--
-- A tool's own clip turns it to that clip's grip in her hand (Character.tsx USE_GRIPS: the blade into the ground, the
-- net's swing, the hammer's blows), so where the tool points is where her hand points: at each beat her right hand is
-- solved (HerFish.aim) to the hand orientation those grips were built on (the stand-in clips' hand at the same moment,
-- read with web/scripts/hand-aim.mjs). The contact beats sit on the catalogue's `hits`. One-shots start and end in her
-- idle's first pose, so they blend in and out of standing.
local Loco = require(script.Parent.HerLoco)
local Fish = require(script.Parent.HerFish)
local aim, stance = Fish.aim, Fish.stance
local T = {}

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

-- Digging (hit 0.42: the blade goes in at 0.55 s): both hands on the handle, lifting it, driving it down with her
-- weight, then a scoop tossed to the side.
local DIG = {
	{ 0, N },
	{ 0.3, pose(stance(6, -10, -2, -8, 6, 0), {
		UpperTorso = { 4, 8, 0 }, Head = { -10, -4, 0 },
		RightUpperArm = { 62, 0, -10 }, RightLowerArm = { 72, 0, 0 },
		LeftUpperArm = { 52, 0, 26 }, LeftLowerArm = { 58, 0, 0 }, LeftHand = { 0, -15, 0 },
	}, { 0.1592, 0.4645, 0.8711, 0.8464, -0.5185, 0.1218, 0.5082, 0.7179, -0.4757 }) },
	{ 0.546, pose(stance(24, -36, 10, -26, 6, 0), {
		UpperTorso = { -22, 6, 0 }, Head = { -14, -4, 0 },
		RightUpperArm = { 36, 0, -8 }, RightLowerArm = { 30, 0, 0 },
		LeftUpperArm = { 40, 0, 22 }, LeftLowerArm = { 28, 0, 0 }, LeftHand = { 0, -15, 0 },
	}, { 0.4794, 0.4615, 0.7464, 0.3123, 0.7052, -0.6366, -0.8201, 0.5383, 0.1939 }) },
	{ 0.8, pose(stance(10, -16, 2, -10, 10, 0.03), {
		UpperTorso = { -4, 18, 0 }, Head = { -8, -10, 0 },
		RightUpperArm = { 52, 0, -12 }, RightLowerArm = { 62, 0, 0 },
		LeftUpperArm = { 46, 0, 24 }, LeftLowerArm = { 54, 0, 0 }, LeftHand = { 0, -15, 0 },
	}, { 0.7391, 0.6440, 0.1977, 0.0206, 0.2717, -0.9622, -0.6733, 0.7151, 0.1876 }) },
	{ 1.3, N },
}

-- The net (hit 0.48: down at 0.53 s): swung up and back, the left arm out for balance, then brought down in front with
-- a lunge, held a beat, and back.
local NET = {
	{ 0, N },
	{ 0.3, pose(stance(2, -6, -6, -14, -8, 0.05), {
		UpperTorso = { 6, -12, 0 }, Head = { -6, 10, 0 },
		RightUpperArm = { 150, 0, -6 }, RightLowerArm = { 48, 0, 0 },
		LeftUpperArm = { 42, 0, -8 }, LeftLowerArm = { 20, 0, 0 }, LeftHand = { -6, 0, 0 },
	}, { -0.0187, 0.1205, 0.9925, 0.8989, -0.4327, 0.0694, 0.4378, 0.8935, -0.1002 }) },
	{ 0.528, pose(stance(28, -34, -10, -14, 8, -0.04), {
		UpperTorso = { -20, 10, 0 }, Head = { -16, -6, 0 },
		RightUpperArm = { 62, 0, -8 }, RightLowerArm = { 10, 0, 0 },
		LeftUpperArm = { 16, 0, -14 }, LeftLowerArm = { 30, 0, 0 }, LeftHand = { 0, 0, 0 },
	}, { -0.1260, 0.7594, 0.6383, 0.5218, 0.5979, -0.6085, -0.8437, 0.2564, -0.4716 }) },
	{ 0.75, pose(stance(24, -30, -8, -12, 8, -0.03), {
		UpperTorso = { -16, 8, 0 }, Head = { -18, -6, 0 },
		RightUpperArm = { 56, 0, -8 }, RightLowerArm = { 14, 0, 0 },
		LeftUpperArm = { 14, 0, -12 }, LeftLowerArm = { 34, 0, 0 }, LeftHand = { 0, 0, 0 },
	}, { -0.2315, 0.8355, 0.4984, 0.3711, 0.5494, -0.7486, -0.8993, 0.0116, -0.4372 }) },
	{ 1.1, N },
}

-- Striking a rock (hit 0.46: 0.52 s): the tool raised overhead in both hands, leaning back, then brought down hard with
-- the knees, a small recoil.
local STRIKE = {
	{ 0, N },
	{ 0.32, pose(stance(4, -8, 4, -8, 0, 0), {
		UpperTorso = { 8, 0, 0 }, Head = { -2, 0, 0 },
		RightUpperArm = { 150, 0, -10 }, RightLowerArm = { 62, 0, 0 },
		LeftUpperArm = { 140, 0, 18 }, LeftLowerArm = { 70, 0, 0 }, LeftHand = { 0, -10, 0 },
	}, { -0.4875, -0.8040, 0.3403, 0.8713, -0.4730, 0.1308, 0.0558, 0.3603, 0.9312 }) },
	{ 0.521, pose(stance(20, -26, 18, -24, 0, 0), {
		UpperTorso = { -18, 2, 0 }, Head = { -14, 0, 0 },
		RightUpperArm = { 50, 0, -10 }, RightLowerArm = { 12, 0, 0 },
		LeftUpperArm = { 46, 0, 22 }, LeftLowerArm = { 16, 0, 0 }, LeftHand = { 0, -10, 0 },
	}, { 0.2406, 0.3668, 0.8987, 0.6805, 0.5965, -0.4256, -0.6922, 0.7139, -0.1061 }) },
	{ 0.75, pose(stance(14, -18, 12, -16, 0, 0), {
		UpperTorso = { -10, 2, 0 }, Head = { -10, 0, 0 },
		RightUpperArm = { 60, 0, -10 }, RightLowerArm = { 26, 0, 0 },
		LeftUpperArm = { 54, 0, 22 }, LeftLowerArm = { 30, 0, 0 }, LeftHand = { 0, -10, 0 },
	}, { 0.2852, 0.5185, 0.8061, 0.5788, 0.5772, -0.5761, -0.7639, 0.6309, -0.1355 }) },
	{ 1.133, N },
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

-- Picking something up (hit 0.40): bending at the knees and hips, the right hand down to the ground, the left on her
-- knee; up again with it held in front to look at.
local PICKUP = {
	{ 0, N },
	{ 0.44, pose(stance(72, -100, 46, -76, 4, 0), {
		UpperTorso = { -30, 4, 0 }, Head = { -18, 0, 0 },
		RightUpperArm = { 44, 0, -8 }, RightLowerArm = { 10, 0, 0 }, RightHand = { -10, 0, 0 },
		LeftUpperArm = { 34, 0, 12 }, LeftLowerArm = { 44, 0, 0 }, LeftHand = { -20, 0, 0 },
	}) },
	{ 0.72, pose(stance(18, -26, 10, -18, 2, 0), {
		UpperTorso = { -8, 2, 0 }, Head = { -14, -6, 0 },
		RightUpperArm = { 48, 0, -18 }, RightLowerArm = { 86, 0, 0 }, RightHand = { -14, 0, 0 },
		LeftUpperArm = { 8, 0, 14 }, LeftLowerArm = { 18, 0, 0 }, LeftHand = { 0, 0, 0 },
	}) },
	{ 1.1, N },
}

-- Foraging (hit 0.45: the pluck at 0.59 s): down low by the flower, a small tug, then up with it to her nose.
local FORAGE = {
	{ 0, N },
	{ 0.46, pose(stance(76, -110, 50, -84, 4, 0), {
		UpperTorso = { -28, 4, 0 }, Head = { -20, 0, 0 },
		RightUpperArm = { 40, 0, -6 }, RightLowerArm = { 16, 0, 0 }, RightHand = { -14, 0, 0 },
		LeftUpperArm = { 30, 0, 12 }, LeftLowerArm = { 46, 0, 0 }, LeftHand = { -20, 0, 0 },
	}) },
	{ 0.6, pose(stance(72, -104, 48, -80, 4, 0), {
		UpperTorso = { -24, 4, 0 }, Head = { -18, 0, 0 },
		RightUpperArm = { 42, 0, -6 }, RightLowerArm = { 40, 0, 0 }, RightHand = { -24, 0, 0 },
		LeftUpperArm = { 30, 0, 12 }, LeftLowerArm = { 46, 0, 0 }, LeftHand = { -20, 0, 0 },
	}) },
	{ 0.92, pose(stance(10, -16, 6, -12, 2, 0), {
		UpperTorso = { -4, 2, 0 }, Head = { -10, -4, 6 },
		RightUpperArm = { 52, 0, -26 }, RightLowerArm = { 118, 0, 0 }, RightHand = { -10, 0, 0 },
		LeftUpperArm = { 6, 0, 14 }, LeftLowerArm = { 16, 0, 0 }, LeftHand = { 0, 0, 0 },
	}) },
	{ 1.3, N },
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

T.clips = {
	Dig = { loop = false, smooth = true, steady = true, keys = DIG },
	Net = { loop = false, smooth = true, steady = true, keys = NET },
	Strike = { loop = false, smooth = true, steady = true, keys = STRIKE },
	Craft = { loop = false, smooth = true, steady = true, keys = CRAFT },
	Pickup = { loop = false, smooth = true, keys = PICKUP },
	Forage = { loop = false, smooth = true, keys = FORAGE },
	Shake = { loop = false, smooth = true, keys = SHAKE },
	HoldFront = { loop = true, len = 2, fn = holdFront },
	Eat = { loop = false, smooth = true, steady = true, keys = EAT },
}

return T

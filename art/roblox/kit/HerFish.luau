-- Her fishing (lane body-2m, page 4; David 2026-11-28: "run through roblox studio for all animations"; page 2 pier note:
-- "i want them to hold the fish up liek two arms up and the fish floats above kinda thing, maybe only for epic and up
-- fish"). In Studio it is ReplicatedStorage.HerFish, merged into BodyAnims.clips beside HerLoco and built onto her own
-- body (Workspace.BodyClips.Her2m). Same pose convention as HerLoco (degrees, studs; +X her right, +Y up, -Z forward).
--
-- Started from ds/roblox-kit's FishingAnims (FishCast, FishHold, FishBite, FishReel, FishCatch, FishTrophy), re-posed
-- for her: her arms rest in an A, so a hanging arm rolls about -15 (right) / +15 (left).
--
-- The rod: while she fishes the game holds it in her right hand at one fixed grip (Character.tsx ROD_FISHING), so
-- where it points is where her hand points. Each key's right hand is solved (`aim`) so the hand's orientation, through
-- her whole chain, matches the one the game's rod moments were built on (the targets below: the stand-in clips' hand,
-- read off her clip file by web/scripts/hand-aim.mjs, in Roblox's frame), whatever her arm and body do. The left hand is free.
local Loco = require(script.Parent.HerLoco)
local F = {}

local rad, deg = math.rad, math.deg
local function rot(p) return CFrame.Angles(rad(p[1] or 0), rad(p[2] or 0), rad(p[3] or 0)) end
local function M(r) return CFrame.new(0, 0, 0, table.unpack(r)) end
-- The hand's orientation (relative to her root) at the game's rod moments.
local T = {
	hold = M({ 0.2396, 0.6692, 0.7034, 0.5811, 0.4816, -0.6561, -0.7778, 0.5660, -0.2734 }),   -- FishHold: 20 deg up over the water
	windup = M({ -0.0378, -0.5000, 0.8652, 0.4337, -0.7882, -0.4366, 0.9003, 0.3587, 0.2466 }), -- CastWindup 1: back over the shoulder
	swing = M({ 0.1128, -0.4735, 0.8736, 0.7840, -0.4977, -0.3710, 0.6104, 0.7268, 0.3150 }),  -- CastSwing 0.15: coming over the top
	release = M({ -0.2629, -0.2095, 0.9418, 0.9365, 0.1795, 0.3013, -0.2322, 0.9612, 0.1490 }), -- CastSwing 0.26: the bobber leaves
	follow = M({ 0.1803, 0.3798, 0.9073, 0.7873, 0.4972, -0.3646, -0.5896, 0.7801, -0.2093 }), -- CastSwing 0.4: following through
	yank = M({ 0.2933, 0.6400, 0.7102, 0.9462, -0.0883, -0.3112, -0.1365, 0.7633, -0.6315 }),   -- HookYank 0.14: snapped up
	reel = M({ 0.2002, 0.5463, 0.8133, 0.7827, 0.4102, -0.4682, -0.5894, 0.7303, -0.3454 }),    -- Reel: up, fighting
	carry = M({ 0.4656, 0.8587, -0.2139, 0.3218, -0.3894, -0.8630, -0.8244, 0.3331, -0.4576 }), -- HoldRod: carried while walking
}
F.targets = T

-- The right hand's joint rotation that puts the hand at `target` (tipped by `tip` degrees of world pitch: the rod's bob)
-- under this pose's LowerTorso, UpperTorso and right arm. Spine, Chest and the clavicle are never keyed (identity).
local function aim(pose, target, tip)
	local parent = rot(pose.LowerTorso or {}) * rot(pose.UpperTorso or {}) * rot(pose.RightUpperArm or {}) * rot(pose.RightLowerArm or {})
	local want = (tip and tip ~= 0) and CFrame.Angles(rad(tip), 0, 0) * target or target
	local x, y, z = (parent:Inverse() * want):ToEulerAnglesXYZ()
	pose.RightHand = { deg(x), deg(y), deg(z) }
	return pose
end
F.aim = aim

local function with(base, over)
	local p = {}
	for k, v in pairs(base) do p[k] = v end
	for k, v in pairs(over or {}) do p[k] = v end
	return p
end
local function wave(cycles, p, phase) return math.sin(2 * math.pi * (cycles * p + (phase or 0))) end

-- Her legs: hips, knees (feet laid flat), the root planted on the straighter leg, the pelvis turned `yaw` (the thighs
-- turned back so the feet still point ahead) and shifted `x` studs to her right.
local function stance(lh, lk, rh, rk, yaw, x, spread)
	spread = spread or 5
	return {
		LowerTorso = { 0, yaw or 0, 0, x or 0, Loco.planted(lh, lk, rh, rk), 0 },
		LeftUpperLeg = { lh, -(yaw or 0), -spread }, RightUpperLeg = { rh, -(yaw or 0), spread },
		LeftLowerLeg = { lk, 0, 0 }, RightLowerLeg = { rk, 0, 0 },
		LeftFoot = { -(lh + lk), 0, 0 }, RightFoot = { -(rh + rk), 0, 0 },
	}
end
F.stance = stance

-- Fishing: side on to the water a little, the right hand out in front at the waist with the rod, the left hand under
-- it on the butt, a soft lean in, watching the bobber.
local HOLD = with(stance(5, -9, -2, -6, 8, 0), {
	UpperTorso = { -5, 6, 0 }, Head = { -5, -12, 0 },
	RightUpperArm = { 28, 0, -6 }, RightLowerArm = { 62, 0, 0 },
	LeftUpperArm = { 36, 0, 24 }, LeftLowerArm = { 72, 0, 0 }, LeftHand = { 0, -10, 0 },
})
-- The wind-up's end: the weight back on her right foot, the chest turned away, the rod back over the right shoulder,
-- the left hand out toward where it will land.
local WOUND = with(stance(12, -6, -4, -16, -10, 0.07), {
	UpperTorso = { 6, -22, 2 }, Head = { -3, 24, 0 },
	RightUpperArm = { 150, 0, -2 }, RightLowerArm = { 82, 0, 0 },
	LeftUpperArm = { 68, 0, 6 }, LeftLowerArm = { 22, 0, 0 }, LeftHand = { -10, 0, 0 },
})
local HALF = with(stance(8, -8, -3, -11, -2, 0.035), {
	UpperTorso = { 1, -8, 1 }, Head = { -4, 6, 0 },
	RightUpperArm = { 92, 0, -4 }, RightLowerArm = { 76, 0, 0 },
	LeftUpperArm = { 52, 0, 14 }, LeftLowerArm = { 48, 0, 0 }, LeftHand = { -5, -5, 0 },
})
-- Over the top, the release (the bobber leaves at 0.26 s), the follow-through: the weight onto the left foot, the chest
-- coming round and over, the left arm pulled back to the hip.
local OVER = with(stance(6, -12, 2, -8, 2, 0.02), {
	UpperTorso = { -2, -4, 0 }, Head = { -4, 2, 0 },
	RightUpperArm = { 168, 0, -6 }, RightLowerArm = { 42, 0, 0 },
	LeftUpperArm = { 26, 0, -4 }, LeftLowerArm = { 52, 0, 0 }, LeftHand = { 0, 0, 0 },
})
local RELEASE = with(stance(2, -16, 8, -6, 10, -0.06), {
	UpperTorso = { -12, 16, 0 }, Head = { -6, -14, 0 },
	RightUpperArm = { 96, 0, -10 }, RightLowerArm = { 16, 0, 0 },
	LeftUpperArm = { 8, 0, -10 }, LeftLowerArm = { 40, 0, 0 }, LeftHand = { 0, 0, 0 },
})
local FOLLOW = with(stance(3, -14, 4, -7, 10, -0.05), {
	UpperTorso = { -13, 15, 0 }, Head = { -7, -14, 0 },
	RightUpperArm = { 58, 0, -8 }, RightLowerArm = { 34, 0, 0 },
	LeftUpperArm = { 18, 0, 10 }, LeftLowerArm = { 56, 0, 0 }, LeftHand = { 0, -5, 0 },
})
-- The bite: the rod snapped up and back, the weight dropping onto both knees, leaning away from the fish.
local YANK = with(stance(14, -20, 8, -16, 8, 0.03, 6), {
	UpperTorso = { 9, 10, 0 }, Head = { 4, -10, 0 },
	RightUpperArm = { 74, 0, -6 }, RightLowerArm = { 104, 0, 0 },
	LeftUpperArm = { 50, 0, 26 }, LeftLowerArm = { 92, 0, 0 }, LeftHand = { 0, -10, 0 },
})
-- Reeling: braced wide, leaning back against the line, the rod up, the left hand winding the reel.
local REEL = with(stance(12, -16, 4, -12, 8, 0, 7), {
	UpperTorso = { 5, 10, 0 }, Head = { -2, -12, 0 },
	RightUpperArm = { 38, 0, -6 }, RightLowerArm = { 80, 0, 0 },
	LeftUpperArm = { 34, 0, 24 }, LeftLowerArm = { 84, 0, 0 }, LeftHand = { 0, -10, 0 },
})
for _, p in { HOLD, WOUND, HALF, OVER, RELEASE, FOLLOW, YANK, REEL } do p.RightHand = { 0, 0, 0 } end
aim(HOLD, T.hold); aim(WOUND, T.windup); aim(OVER, T.swing)
aim(RELEASE, T.release); aim(FOLLOW, T.follow); aim(YANK, T.yank); aim(REEL, T.reel)
-- Half wound: the hand halfway between the hold's and the wind-up's (the keys round it carry it smoothly).
for k = 1, 3 do HALF.RightHand[k] = (HOLD.RightHand[k] + WOUND.RightHand[k]) / 2 end
F.HOLD, F.REEL = HOLD, REEL

-- A loop over a base pose: breathing in the chest, a slow sway of the weight, the rod bobbing (`tip` degrees).
local function alive(base, target, len, o)
	return function(t)
		local p = t / len
		local b, s = wave(1, p), wave(1, p, 0.2)
		local pose = with(base, {
			UpperTorso = { base.UpperTorso[1] + (o.breath or 1.2) * b, base.UpperTorso[2] + (o.twist or 1) * s, base.UpperTorso[3] },
			Head = { base.Head[1] - 0.6 * wave(1, p, -0.1), base.Head[2] + (o.look or 2) * wave(1, p, 0.35), base.Head[3] },
		})
		if o.arms then o.arms(pose, p) end
		return aim(pose, target, (o.tip or 1.5) * wave(o.tipCycles or 1, p, 0.1) + (o.jitter or 0) * wave(5, p, 0.3))
	end
end

-- Holding the catch up in both hands (below epic), side on to the camera (the game turns her to it): presented out in
-- front of her chest so her face shows over it, chin up, a happy bounce and a little sway.
local function holdUp(t)
	local p = t / 2
	local bob = 0.5 - 0.5 * math.cos(4 * math.pi * p)
	local s = stance(4, -6 - 6 * bob, 4, -6 - 6 * bob, 0, 0)
	return with(s, {
		UpperTorso = { 4 + 1.5 * wave(1, p), 4 * wave(1, p, 0.2), 2 * wave(1, p, 0.05) }, Head = { 9 - 2 * bob, 5 * wave(1, p, 0.3), 5 * wave(1, p, 0.1) },
		RightUpperArm = { 48 + 4 * bob, 0, -22 }, LeftUpperArm = { 48 + 4 * bob, 0, 22 },
		RightLowerArm = { 58 - 5 * bob, 0, 0 }, LeftLowerArm = { 58 - 5 * bob, 0, 0 },
		RightHand = { -8, 22, 0 }, LeftHand = { -8, -22, 0 },
	})
end

-- The catch's cheer (as its card closes; the emote wheel's too, 1.3 s, ending in her idle): a quick crouch, a hop with
-- both arms thrown up, landing soft, one more pump of the fists, settling.
local N = Loco.NEUTRAL
local function airLegs(y, lh, lk, rh, rk)
	return { LowerTorso = { 0, 0, 0, 0, y, 0 }, LeftUpperLeg = { lh, 0, -4 }, RightUpperLeg = { rh, 0, 4 },
		LeftLowerLeg = { lk, 0, 0 }, RightLowerLeg = { rk, 0, 0 }, LeftFoot = { -20, 0, 0 }, RightFoot = { -20, 0, 0 } }
end
local CHEER = {
	{ 0, N },
	{ 0.2, with(stance(34, -54, 30, -50, 0, 0), { UpperTorso = { -14, 0, 0 }, Head = { -6, 0, 0 },
		RightUpperArm = { -24, 0, -10 }, LeftUpperArm = { -24, 0, 10 }, RightLowerArm = { 30, 0, 0 }, LeftLowerArm = { 30, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 0.44, with(airLegs(0.55, 18, -36, 26, -48), { UpperTorso = { 8, 0, 0 }, Head = { 16, 0, 0 },
		RightUpperArm = { 160, 0, -36 }, LeftUpperArm = { 160, 0, 36 }, RightLowerArm = { 12, 0, 0 }, LeftLowerArm = { 12, 0, 0 }, RightHand = { -10, 0, 0 }, LeftHand = { -10, 0, 0 } }) },
	{ 0.64, with(stance(26, -42, 24, -40, 0, 0), { UpperTorso = { -6, 0, 0 }, Head = { 8, 0, 0 },
		RightUpperArm = { 150, 0, -30 }, LeftUpperArm = { 150, 0, 30 }, RightLowerArm = { 40, 0, 0 }, LeftLowerArm = { 40, 0, 0 }, RightHand = { -10, 0, 0 }, LeftHand = { -10, 0, 0 } }) },
	{ 0.86, with(stance(6, -10, 6, -10, 0, 0), { UpperTorso = { 4, 0, 0 }, Head = { 10, 0, 4 },
		RightUpperArm = { 128, 0, -18 }, LeftUpperArm = { 128, 0, 18 }, RightLowerArm = { 95, 0, 0 }, LeftLowerArm = { 95, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 1.3, N },
}
-- A fish lost (2 s, ending in her idle): a slump, the head dropping, a long sigh through the chest, a small shake of
-- the head, and gathering herself up again.
local SAD = {
	{ 0, N },
	{ 0.45, with(stance(6, -10, 6, -10, 0, 0), { UpperTorso = { -14, 0, 0 }, Head = { -26, 0, 0 },
		RightUpperArm = { 8, 0, -18 }, LeftUpperArm = { 8, 0, 18 }, RightLowerArm = { 6, 0, 0 }, LeftLowerArm = { 6, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 0.8, with(stance(4, -8, 4, -8, 0, 0), { UpperTorso = { -8, 0, 0 }, Head = { -20, 0, 0 },
		RightUpperArm = { 6, 0, -16 }, LeftUpperArm = { 6, 0, 16 }, RightLowerArm = { 8, 0, 0 }, LeftLowerArm = { 8, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 1.1, with(stance(7, -12, 7, -12, 0, 0), { UpperTorso = { -18, 0, 0 }, Head = { -30, -12, 0 },
		RightUpperArm = { 10, 0, -19 }, LeftUpperArm = { 10, 0, 19 }, RightLowerArm = { 4, 0, 0 }, LeftLowerArm = { 4, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 1.32, with(stance(7, -12, 7, -12, 0, 0), { UpperTorso = { -18, 0, 0 }, Head = { -30, 12, 0 },
		RightUpperArm = { 10, 0, -19 }, LeftUpperArm = { 10, 0, 19 }, RightLowerArm = { 4, 0, 0 }, LeftLowerArm = { 4, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 1.5, with(stance(6, -10, 6, -10, 0, 0), { UpperTorso = { -16, 0, 0 }, Head = { -28, 0, 0 },
		RightUpperArm = { 8, 0, -18 }, LeftUpperArm = { 8, 0, 18 }, RightLowerArm = { 6, 0, 0 }, LeftLowerArm = { 6, 0, 0 }, RightHand = { 0, 0, 0 }, LeftHand = { 0, 0, 0 } }) },
	{ 2.0, N },
}

-- The trophy (epic and up): both arms straight up under the fish floating over her head, chest out, looking up at it,
-- bouncing up onto her toes twice a loop, the arms pumping with each bounce (the forearms and hands trailing).
local function trophy(t)
	local p = t / 2
	local up = 0.5 - 0.5 * math.cos(4 * math.pi * p)
	local s = stance(1, -6 * (1 - up), 1, -6 * (1 - up), 0, 0, 4)
	s.LowerTorso[5] += 0.12 * up
	s.LeftFoot[1] -= 16 * up; s.RightFoot[1] -= 16 * up
	return with(s, {
		UpperTorso = { 8 + 2 * up, 2 * wave(1, p, 0.2), 0 }, Head = { 20 + 4 * up, 3 * wave(1, p, 0.3), 0 },
		RightUpperArm = { 166 + 6 * up, 0, -14 - 3 * up }, LeftUpperArm = { 166 + 6 * up, 0, 14 + 3 * up },
		RightLowerArm = { 16 - 8 * up, 0, 0 }, LeftLowerArm = { 16 - 8 * up, 0, 0 },
		RightHand = { -24, 10, 0 }, LeftHand = { -24, -10, 0 },
	})
end

-- Reeling against the fish (page 6 mark: "the body movement for reeling in should lean back more, and be more intense,
-- like it would lean back, if losing line, it would lean forward and try to reel it back in"). Her feet braced apart (the
-- left ahead), set by her legs' IK so they stay planted whatever her hips do. Reel, while the fish is in the bar: her
-- weight sunk back on her right foot and her whole body leaning back against the line, the rod held high, pumping (a
-- heave back as the rod lifts, a give forward as she winds) twice a loop. ReelLose, while it takes line: thrown forward
-- over her front foot, the rod lowered toward the water and her arms out after it, winding fast to win it back.
local K = require(script.Parent.HerIK)
local function braced(tilt, z, drop, ut, head)
	local p = { LowerTorso = { tilt, 8, 0, 0.02, -drop, z }, UpperTorso = ut, Head = head }
	K.leg(p, "Left", { -0.5, K.ANKLE, -0.62 }, K.euler({ 0, 0, 0 }), { -0.2, 0, -1 })
	K.leg(p, "Right", { 0.46, K.ANKLE, 0.5 }, K.euler({ 0, 0, 0 }), { 0.2, 0, -1 })
	return p
end
-- The rod arm (right) held as the reel's, and the left hand winding the handle: a circle under and ahead of the right
-- fist, `turns` a loop.
local function windAt(pose, p, turns, r)
	local hp, hr = K.fk(pose, "RightHand")
	local a = 2 * math.pi * turns * p
	local c = K.add(hp, K.app(hr, { -0.05, -0.32, -0.12 }))
	K.handTo(pose, "Left", K.add(c, { 0, r * math.sin(a), -r * math.cos(a) }), { 0.3, -0.2, -1 }, { -1, -0.6, 0.3 })
end
local function reelFn(lose)
	local len = lose and 0.6 or 0.9
	return function(t)
		local p = t / len
		local heave = wave(2, p)          -- the pump: + heaving back
		local tug = wave(5, p, 0.3)       -- the fish tugging
		local pose
		if lose then
			pose = braced(-6 + 2 * heave, -0.18 - 0.04 * heave, 0.42, { -16 + 3 * heave, 6, 2 * tug }, { -4, -10, 0 })
			pose.RightUpperArm, pose.RightLowerArm = { 58 + 4 * heave, 0, -8 }, { 40 - 4 * heave, 0, 0 }
		else
			pose = braced(10 + 3 * heave, 0.24 + 0.05 * heave, 0.4 - 0.03 * heave, { 16 + 4 * heave, 10, 1.5 * tug }, { -20 - 3 * heave, -12, 0 })
			pose.RightUpperArm, pose.RightLowerArm = { 30 + 8 * heave, 0, -6 }, { 92 + 6 * heave, 0, 0 }
		end
		pose.RightHand = { 0, 0, 0 }
		aim(pose, T.reel, (lose and -22 or 14) + (lose and 2 or 5) * heave + 1.5 * tug)
		windAt(pose, p, 2, 0.14)
		return pose
	end
end

F.clips = {
	FishHold = { loop = true, len = 2, fn = alive(HOLD, T.hold, 2, { tip = 1.5 }) },
	-- The fight: the rod tugging (the fish), the chest rocking with each turn of the reel.
	Reel = { loop = true, len = 0.9, fn = reelFn(false) },
	ReelLose = { loop = true, len = 0.6, fn = reelFn(true) },
	-- Carrying the rod while she walks (laid over her right arm).
	HoldRod = { loop = true, len = 2, fn = function(t)
		local w = wave(1, t / 2)
		return aim({ RightUpperArm = { 16 + 2 * w, 0, -10 }, RightLowerArm = { 70 + 3 * wave(1, t / 2, -0.06), 0, 0 } }, T.carry, 1.5 * w)
	end },
	-- Posed by the cast's power: 0 the hold, 1 wound right back.
	CastWindup = { loop = false, smooth = true, steady = true, scrub = true, keys = { { 0, HOLD }, { 0.5, HALF }, { 1, WOUND } } },
	CastSwing = { loop = false, smooth = true, steady = true, lagK = 0.4, keys = { { 0, WOUND }, { 0.14, OVER }, { 0.26, RELEASE }, { 0.42, FOLLOW }, { 0.8, HOLD } } },
	HookYank = { loop = false, smooth = true, steady = true, lagK = 0.4, keys = { { 0, HOLD }, { 0.14, YANK }, { 0.5, reelFn(false)(0) } } },
	-- The older one-shot cast (wind up and throw in one), ending in the hold.
	Fish = { loop = false, smooth = true, steady = true, keys = { { 0, HOLD }, { 0.5, WOUND }, { 0.66, OVER }, { 0.78, RELEASE }, { 0.95, FOLLOW }, { 1.4, HOLD } } },
	HoldUp = { loop = true, len = 2, fn = holdUp },
	Trophy = { loop = true, len = 2, fn = trophy },
	Cheer = { loop = false, smooth = true, keys = CHEER },
	Sad = { loop = false, smooth = true, keys = SAD },
}

return F

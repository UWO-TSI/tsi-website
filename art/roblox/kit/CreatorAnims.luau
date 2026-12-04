-- The reflection creator's clip and camera (lane creator-v2, page 1 marks, David 2026-11-28: "a crouch over water pose";
-- "rebuild this scene to keep it similar but fitting for this body"). In Studio it is ReplicatedStorage.CreatorAnims (a
-- ModuleScript); build(rig) makes the KeyframeSequences, saved in ServerStorage.RBX_ANIMSAVES.Creator, and
-- BodyAnims.toXml(seq) writes one as an .rbxmx for web/scripts/roblox-anim.mjs (art/characters/r15/studio/creator/).
-- Pose convention as BodyAnims: joint -> {pitch, yaw, roll} degrees (+ optional x, y, z studs) as the joint's Transform;
-- +X her right, +Y up, -Z forward. Pitch - leans an upright part forward, pitch + swings a hanging limb forward. Right arm
-- roll + is out to her right, left -. Root drops (LowerTorso y) are studs on the preview rig (hip 2.93 studs up).
local M = {}

local function with(base, over)
	local p = {}
	for k, v in pairs(base) do p[k] = v end
	for k, v in pairs(over or {}) do p[k] = v end
	return p
end

-- Kneeling at the gunwale, leaning out over it (David, page 2: "character holding the edge of the boat"; page 3: "the
-- leg is glitched through the boat, the hand should be placed downwards on the edge of the boat, slightly more body
-- showing maybe 25% of upper body"): both shins on the floor at the boat's Kneel point, leaning out from the hips with her
-- belly against the rail, both hands flat on the rail's top (palms down, fingers toward the water, about shoulder width
-- either side of her), elbows bent back at her sides, head and upper chest out over the water, her head bowed to look at
-- her reflection (page 3 v3: "make the head tilt down more slightly so its looking at teh reflection": 15 degrees more,
-- her face 55 to 58 degrees below level, within 10 to 20 degrees of the reflection camera).
-- Solved against both her builds' rigs and the boat's hull mesh (art/roblox/kit/local/crouch): legs at least 12 cm
-- inside the hull's inside wall, shins and toes on the floor within 2 mm, palms at least 0.89 down and on the rail within
-- 3 mm, about 22% of her torso's front past the rail as the reflection camera sees it. K15, K30, K45: the loop's breath
-- and head turns, each arm re-solved per key so her hands stay put (within 4 mm over every frame).
local KNEEL = {
	LowerTorso = { -17.9, 0, 0, 0, -0.99, -0.12 },
	RightUpperLeg = { 17.6, 0, -19.5 }, RightLowerLeg = { -83.6, 0, 0 }, RightFoot = { 78.4, 0, 0 },
	LeftUpperLeg = { 26.9, 0, 19.5 }, LeftLowerLeg = { -87.2, 0, 0 }, LeftFoot = { 89.7, 0, 0 },
	UpperTorso = { -33.3, 0, 0 }, Head = { -6.5, 0, 0 },
	RightUpperArm = { -24.3, 37.6, 8.6 }, LeftUpperArm = { -24.3, -37.6, -8.6 },
	RightLowerArm = { 108.1, 22.3, 0 }, LeftLowerArm = { 108.1, -22.3, 0 },
	RightHand = { -40.9, 39.9, 46.9 }, LeftHand = { -40.9, -39.9, -46.9 },
}
local K15 = {
	LowerTorso = { -17.9, 0, 0, 0, -0.99, -0.12 },
	RightUpperLeg = { 17.6, 0, -19.5 }, RightLowerLeg = { -83.6, 0, 0 }, RightFoot = { 78.4, 0, 0 },
	LeftUpperLeg = { 26.9, 0, 19.5 }, LeftLowerLeg = { -87.2, 0, 0 }, LeftFoot = { 89.7, 0, 0 },
	UpperTorso = { -32.5, 0, 0.8 }, Head = { -7.5, 4, 2.5 },
	RightUpperArm = { -24.3, 37.4, 9.2 }, LeftUpperArm = { -23.8, -37.9, -8.8 },
	RightLowerArm = { 106.7, 20.6, 0 }, LeftLowerArm = { 107.3, -21.9, 0 },
	RightHand = { -40, 39.6, 47.9 }, LeftHand = { -40.9, -40.4, -47.2 },
}
local K30 = {
	LowerTorso = { -17.9, 0, 0, 0, -0.99, -0.12 },
	RightUpperLeg = { 17.6, 0, -19.5 }, RightLowerLeg = { -83.6, 0, 0 }, RightFoot = { 78.4, 0, 0 },
	LeftUpperLeg = { 26.9, 0, 19.5 }, LeftLowerLeg = { -87.2, 0, 0 }, LeftFoot = { 89.7, 0, 0 },
	UpperTorso = { -32.9, 0, 0 }, Head = { -4.5, 0, 0 },
	RightUpperArm = { -24.3, 37.6, 8.9 }, LeftUpperArm = { -24.6, -37.9, -9.2 },
	RightLowerArm = { 107.6, 22.2, 0 }, LeftLowerArm = { 107.9, -21.4, 0 },
	RightHand = { -40.6, 39.5, 46.7 }, LeftHand = { -41.4, -40, -47.8 },
}
local K45 = {
	LowerTorso = { -17.9, 0, 0, 0, -0.99, -0.12 },
	RightUpperLeg = { 17.6, 0, -19.5 }, RightLowerLeg = { -83.6, 0, 0 }, RightFoot = { 78.4, 0, 0 },
	LeftUpperLeg = { 26.9, 0, 19.5 }, LeftLowerLeg = { -87.2, 0, 0 }, LeftFoot = { 89.7, 0, 0 },
	UpperTorso = { -32.5, 0, -0.8 }, Head = { -7.5, -4, -2.5 },
	RightUpperArm = { -24, 38.1, 8.9 }, LeftUpperArm = { -24.3, -37.2, -9.2 },
	RightLowerArm = { 107.4, 22.3, 0 }, LeftLowerArm = { 106.7, -20.6, 0 },
	RightHand = { -41.2, 39.8, 47.3 }, LeftHand = { -39.4, -39.8, -47.2 },
}

-- The loop (6 s): she breathes (the chest rising a little against the lean) and turns her head a touch either way as she
-- studies the face in the water. Her hands stay flat on the rail (the arms re-solved per key); she rides the boat's swell.
M.clips = {
	CreatorCrouch = { loop = true, keys = {
		{ 0, KNEEL },
		{ 1.5, K15 },
		{ 3, K30 },
		{ 4.5, K45 },
		{ 6.0, KNEEL },
	} },
}

-- The camera (metres, in her frame: the origin is where she kneels on the deck, she faces -x out over the side, +x is
-- inboard, +y up, +z toward the bow). `aboard` (from the start of the lean): your eyes looking up at Bram from the deck,
-- its position, the point it looks at, roll and vertical field of view (degrees). `over` (1.9 s later, eased): today's
-- reflection framing at her size. The camera orbits a point on her reflection, `aim` of the way from its face to its
-- chest, at `dist`, `azimuth` (radians) round from inboard toward the bow and `elevation` above the sea: out over the
-- water off the stern quarter, its up her body's up mirrored so the reflection reads upright.
-- web/components/game/arrival/ReflectionScene.tsx HER_SET carries these numbers.
M.camera = {
	aboard = { t = 0.0, pos = { 0.0, 0.62, 0.40 }, look = { 0.9, 1.25, -0.6 }, roll = -4.5, fov = 46 },
	over = { t = 1.9, aim = 0.2, dist = 4.0, azimuth = 3.7, elevation = 1.11, roll = 0, fov = 24 },
	-- The face categories (eyes, mouth, accents, head) ease in on her face's reflection, a little more from the front.
	face = { aim = 0, dist = 2.6, azimuth = 3.75, elevation = 1.02, roll = 0, fov = 24 },
}

local function addPose(keyframe, path, r)
	local parent = keyframe
	for _, name in ipairs(path) do
		local found = parent:FindFirstChild(name)
		if not found then
			found = Instance.new("Pose")
			found.Name = name
			found.Weight = 0
			found.Parent = parent
		end
		parent = found
	end
	parent.Weight = 1
	parent.CFrame = CFrame.new(r[4] or 0, r[5] or 0, r[6] or 0) * CFrame.Angles(math.rad(r[1]), math.rad(r[2]), math.rad(r[3]))
	parent.EasingStyle = Enum.PoseEasingStyle.CubicV2
	parent.EasingDirection = Enum.PoseEasingDirection.InOut
end

-- Keyed as authored (a slow loop needs no follow-through resampling), each key easing CubicV2 InOut into the next, so
-- the export stays small (about 2 KB of zstd base64). Every joint any key touches is keyed on every key.
function M.build(rig)
	local paths = require(script.Parent.FishingAnims).paths(rig)
	local out = {}
	for name, clip in pairs(M.clips) do
		local joints = {}
		for _, key in ipairs(clip.keys) do for joint in pairs(key[2]) do joints[joint] = true end end
		local ks = Instance.new("KeyframeSequence")
		ks.Name = name
		ks.Loop = clip.loop
		ks.Priority = Enum.AnimationPriority.Action
		for _, key in ipairs(clip.keys) do
			local kf = Instance.new("Keyframe")
			kf.Time = key[1]
			kf.Parent = ks
			for joint in pairs(joints) do
				if paths[joint] then addPose(kf, paths[joint], key[2][joint] or { 0, 0, 0 }) end
			end
		end
		out[name] = ks
	end
	return out
end

return M

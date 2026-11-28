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

-- Down on her right knee at the gunwale, the left foot planted with that knee up, leaning out over the side with both
-- hands on the gunwale's edge, head bowed over the water to see her reflection. The pelvis tips forward 12; the
-- legs are given against it (a thigh's world angle + 12).
local CROUCH = {
	LowerTorso = { -12, 0, 0, 0, -1.05, 0 },
	RightUpperLeg = { 25, 0, 4 }, RightLowerLeg = { -105, 0, 0 }, RightFoot = { 35, 0, 0 },
	LeftUpperLeg = { 95, -6, -8 }, LeftLowerLeg = { -95, 0, 0 }, LeftFoot = { 12, 0, 0 },
	UpperTorso = { -28, 0, 0 }, Head = { -32, 0, 0 },
	RightUpperArm = { 58, 0, 12 }, LeftUpperArm = { 58, 0, -12 },
	RightLowerArm = { 30, 0, 0 }, LeftLowerArm = { 30, 0, 0 },
	RightHand = { -35, 0, 0 }, LeftHand = { -35, 0, 0 },
}

-- The loop (6 s): she breathes, sways a little with the swell, and tips her head as she studies the face in the water.
M.clips = {
	CreatorCrouch = { loop = true, keys = {
		{ 0, CROUCH },
		{ 1.5, with(CROUCH, { UpperTorso = { -29, 0, 1.5 }, Head = { -33, 5, 3 }, LowerTorso = { -12, 0, 0.8, 0, -1.05, 0 } }) },
		{ 3.0, with(CROUCH, { UpperTorso = { -27, 0, 0 }, Head = { -30, 0, 0 } }) },
		{ 4.5, with(CROUCH, { UpperTorso = { -29, 0, -1.5 }, Head = { -34, -4, -3 }, LowerTorso = { -12, 0, -0.8, 0, -1.05, 0 } }) },
		{ 6.0, CROUCH },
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
	over = { t = 1.9, aim = 0.35, dist = 4.1, azimuth = 4.0, elevation = 1.02, roll = 0, fov = 24 },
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

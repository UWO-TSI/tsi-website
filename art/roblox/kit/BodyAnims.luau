-- Her body clips (lane body-2m phase 1): the seat, study, sleep, campfire and dance poses, the wave and the glide, for
-- the 2 m model body. In Studio it is ReplicatedStorage.BodyAnims (a ModuleScript); build(rig) makes the
-- KeyframeSequences, saved in ServerStorage.RBX_ANIMSAVES.Her for the Animation Editor, and toXml(seq) writes one as
-- an .rbxmx for web/scripts/roblox-anim.mjs.
-- Each pose is joint -> {pitch, yaw, roll} in degrees (+ optional x, y, z studs), as the joint's Transform, the same
-- convention as FishingAnims: +X her right, +Y up, -Z forward. Pitch + swings a hanging limb forward (and tips an
-- upright one back: UpperTorso and Head pitch - lean and nod forward). Right arm roll + is out to her right, left -.
-- Root drops (LowerTorso y) are in studs on the preview rig, whose hip is 2.93 studs up (convert with --hip 2.93).
local M = {}

local function with(base, over)
	local p = {}
	for k, v in pairs(base) do p[k] = v end
	for k, v in pairs(over or {}) do p[k] = v end
	return p
end

-- On a chair: thighs level, shins down, hands resting on the thighs.
local SEATED = {
	LowerTorso = { -3, 0, 0, 0, -1.27, 0 },
	LeftUpperLeg = { 90, 0, -5 }, RightUpperLeg = { 90, 0, 5 },
	LeftLowerLeg = { -86, 0, 0 }, RightLowerLeg = { -86, 0, 0 },
	LeftFoot = { -4, 0, 0 }, RightFoot = { -4, 0, 0 },
	UpperTorso = { 0, 0, 0 }, Head = { 0, 0, 0 },
	LeftUpperArm = { 28, 0, 6 }, RightUpperArm = { 28, 0, -6 },
	LeftLowerArm = { 38, 0, 0 }, RightLowerArm = { 38, 0, 0 },
	LeftHand = { -8, 0, 0 }, RightHand = { -8, 0, 0 },
}

-- At the desk: leaning in over the book, forearms on the table.
local STUDY = with(SEATED, {
	UpperTorso = { -13, 0, 0 }, Head = { -16, 0, 0 },
	LeftUpperArm = { 34, 0, 8 }, RightUpperArm = { 34, 0, -8 },
	LeftLowerArm = { 72, -10, 0 }, RightLowerArm = { 72, 10, 0 },
})

-- On the ground at the campfire: knees up, leaning in, both palms held out to the fire.
local WARM = {
	LowerTorso = { 0, 0, 0, 0, -2.5, 0 },
	LeftUpperLeg = { 120, 0, -8 }, RightUpperLeg = { 120, 0, 8 },
	LeftLowerLeg = { -67, 0, 0 }, RightLowerLeg = { -67, 0, 0 },
	LeftFoot = { -50, 0, 0 }, RightFoot = { -50, 0, 0 },
	UpperTorso = { -10, 0, 0 }, Head = { -6, 0, 0 },
	LeftUpperArm = { 62, 0, 10 }, RightUpperArm = { 62, 0, -10 },
	LeftLowerArm = { 28, 0, 0 }, RightLowerArm = { 28, 0, 0 },
	LeftHand = { -55, 12, 0 }, RightHand = { -55, -12, 0 },
}

-- Lying on her back (head toward her back), hands folded on her tummy, head turned on the pillow.
local SLEEP = {
	LowerTorso = { 90, 0, 0, 0, -2.35, 0 },
	LeftUpperLeg = { 6, 0, -3 }, RightUpperLeg = { 6, 0, 3 },
	LeftLowerLeg = { -10, 0, 0 }, RightLowerLeg = { -10, 0, 0 },
	LeftFoot = { 10, 0, 0 }, RightFoot = { 10, 0, 0 },
	UpperTorso = { 0, 0, 0 }, Head = { -8, 20, 0 },
	LeftUpperArm = { 25, -75, 0 }, RightUpperArm = { 25, 75, 0 },
	LeftLowerArm = { 90, 0, 0 }, RightLowerArm = { 90, 0, 0 },
}

-- The stomp: both arms thrown up in a V, chest out, head back; `lift` raises one knee.
local function stomp(lift, dip)
	local p = {
		LowerTorso = { 0, 0, 0, 0, -0.12 * dip, 0 },
		UpperTorso = { 6, 0, 0 }, Head = { 12, 0, 0 },
		RightUpperArm = { 10, 0, 148 - 8 * dip }, LeftUpperArm = { 10, 0, -148 + 8 * dip },
		RightLowerArm = { 12, 0, 0 }, LeftLowerArm = { 12, 0, 0 },
		LeftUpperLeg = { 0, 0, -3 }, RightUpperLeg = { 0, 0, 3 },
		LeftLowerLeg = { 0, 0, 0 }, RightLowerLeg = { 0, 0, 0 },
	}
	if lift then
		p[lift .. "UpperLeg"] = { 58, 0, lift == "Left" and -6 or 6 }
		p[lift .. "LowerLeg"] = { -78, 0, 0 }
		p.UpperTorso = { 6, 0, lift == "Left" and 4 or -4 }
	end
	return p
end

-- The wave: the right arm up and out, the forearm swinging side to side from the elbow.
local function wave(fore)
	return { RightUpperArm = { 12, 0, 100 }, RightLowerArm = { 0, 0, fore }, RightHand = { 0, 0, fore * 0.15 }, UpperTorso = { 0, 0, -3 }, Head = { 4, 0, 0 } }
end

-- Hanging under the leaf (page 1 redo, David 2026-11-28: "the posing and micro movements should make it feel more
-- natural"): the right hand up on the stem, the body a slow pendulum under it (the hips lead, the chest and head
-- follow), breathing, the left arm out for balance making small corrections, the legs trailing back with an easy
-- alternating flutter, toes pointed, and the head looking ahead and about. `t` in seconds over the 4 s loop.
local GLIDE_T = 4
local function glide(t)
	local function w(cycles, phase) return math.sin(2 * math.pi * (cycles * t / GLIDE_T + phase)) end
	local sway, breath = w(1, 0), w(2, 0.1)
	return {
		LowerTorso = { -6 + 1.5 * w(2, 0.35), 2 * w(1, 0.25), 3.5 * sway },
		UpperTorso = { 3 + 1.4 * breath, 0, -1.8 * w(1, -0.07) },
		Head = { -5 + 1.2 * w(2, 0.3), 7 * w(1, 0.55) + 2 * w(3, 0.1), -2 * w(1, -0.14) },
		RightUpperArm = { 2 * w(1, 0.25), 0, 166 - 2 * sway }, RightLowerArm = { 0, 0, 8 + 1.5 * breath }, RightHand = { 0, 0, 3 * sway },
		LeftUpperArm = { 16 + 4 * w(1, 0.1) + 1.5 * w(3, 0.4), 0, -74 + 5 * sway + 2.5 * w(3, 0.2) },
		LeftLowerArm = { 16 + 6 * w(1, 0.02), 0, 0 }, LeftHand = { 0, 0, -6 * w(1, -0.05) },
		LeftUpperLeg = { -12 + 7 * w(2, 0), 0, -4 + 1.5 * sway }, RightUpperLeg = { -9 + 7 * w(2, 0.5), 0, 4 + 1.5 * sway },
		LeftLowerLeg = { -30 - 9 * w(2, -0.08), 0, 0 }, RightLowerLeg = { -34 - 9 * w(2, 0.42), 0, 0 },
		LeftFoot = { 30 + 5 * w(2, -0.16), 0, 0 }, RightFoot = { 30 + 5 * w(2, 0.34), 0, 0 },
	}
end

-- Clips: keys are {time, pose, style}; style is the easing from that key to the next (CubicV2 InOut unless named).
M.clips = {
	Sit = { loop = true, breath = 1.2, keys = {
		{ 0, SEATED },
		{ 0.5, with(SEATED, { UpperTorso = { -1.5, 0, 0 }, Head = { -2, 3, 0 }, LeftLowerLeg = { -80, 0, 0 }, RightLowerLeg = { -92, 0, 0 } }) },
		{ 1.0, with(SEATED, { UpperTorso = { 1, 0, 0 } }) },
		{ 1.5, with(SEATED, { UpperTorso = { -1.5, 0, 0 }, Head = { -2, -3, 0 }, LeftLowerLeg = { -92, 0, 0 }, RightLowerLeg = { -80, 0, 0 } }) },
		{ 2.0, SEATED },
	} },
	Study = { loop = true, breath = 1.0, keys = (function()
		local keys = {}
		for i = 0, 8 do
			local t, w = i * 0.25, (i % 2 == 0) and 1 or -1
			local nod = (i == 4) and -6 or 0
			table.insert(keys, { t, with(STUDY, {
				RightLowerArm = { 72, 10 + 5 * w, 0 }, RightHand = { -6, 6 * w, 0 },
				Head = { -16 + nod, 0, 0 }, UpperTorso = { -13 + ((i % 4 == 0) and 0 or -1), 0, 0 },
			}) })
		end
		keys[#keys][2] = keys[1][2]
		return keys
	end)() },
	Sleep = { loop = true, breath = 1.6, keys = {
		{ 0, SLEEP },
		{ 1.5, with(SLEEP, { UpperTorso = { -2, 0, 0 }, Head = { -6, 20, 0 }, LeftUpperArm = { 28, -75, 0 }, RightUpperArm = { 28, 75, 0 } }) },
		{ 3.0, SLEEP },
	} },
	SitWarm = { loop = true, breath = 1.2, keys = {
		{ 0, WARM },
		{ 0.9, with(WARM, { UpperTorso = { -11.5, 0, 0 }, Head = { -8, 4, 0 } }) },
		{ 1.5, with(WARM, { LeftHand = { -55, 30, 0 }, RightHand = { -55, -30, 0 }, LeftUpperArm = { 64, 0, 4 }, RightUpperArm = { 64, 0, -4 } }) },
		{ 1.8, with(WARM, { LeftHand = { -55, -5, 0 }, RightHand = { -55, 5, 0 }, LeftUpperArm = { 64, 0, 14 }, RightUpperArm = { 64, 0, -14 } }) },
		{ 2.1, with(WARM, { LeftHand = { -55, 30, 0 }, RightHand = { -55, -30, 0 }, LeftUpperArm = { 64, 0, 4 }, RightUpperArm = { 64, 0, -4 } }) },
		{ 2.5, with(WARM, { UpperTorso = { -9, 0, 0 } }) },
		{ 3.0, WARM },
	} },
	DanceStomp = { loop = true, keys = {
		{ 0, stomp(nil, 1) }, { 0.25, stomp("Right", 0) }, { 0.5, stomp(nil, 1) }, { 0.75, stomp("Left", 0) },
		{ 1.0, stomp(nil, 1) }, { 1.25, stomp("Right", 0) }, { 1.5, stomp(nil, 1) }, { 1.75, stomp("Left", 0) },
		{ 2.0, stomp(nil, 1) },
	} },
	Glide = { loop = true, keys = (function()
		local keys = {}
		for i = 0, 16 do table.insert(keys, { i * GLIDE_T / 16, glide(i * GLIDE_T / 16) }) end
		return keys
	end)() },
}
-- The wave rises, swings three times and comes back down to the rest pose (ends neutral, like today's Wave).
local REST = { RightUpperArm = { 0, 0, 0 }, RightLowerArm = { 0, 0, 0 }, RightHand = { 0, 0, 0 }, UpperTorso = { 0, 0, 0 }, Head = { 0, 0, 0 } }
M.clips.Wave = { loop = false, keys = {
	{ 0, REST, "CubicV2Out" }, { 0.29, wave(70) }, { 0.46, wave(35) }, { 0.63, wave(85) }, { 0.8, wave(35) },
	{ 0.97, wave(85) }, { 1.14, wave(35) }, { 1.31, wave(70) }, { 1.6, REST },
} }

-- Her locomotion (page 3): HerLoco's curves and smooth keys.
local Loco = require(script.Parent.HerLoco)
for name, clip in pairs(Loco.clips) do M.clips[name] = clip end
-- Her fishing (page 4): HerFish, the rod moments re-posed on her with the hand solved to the rod's aim.
for name, clip in pairs(require(script.Parent.HerFish).clips) do M.clips[name] = clip end
-- Her holds and tools (page 5): HerTools, each tool's beat with the hand solved to its grip.
for name, clip in pairs(require(script.Parent.HerTools).clips) do M.clips[name] = clip end
-- Raiden's run, walk and idle on her (lane movement, page 2): HerRaiden, the R6 keys retargeted.
for name, clip in pairs(require(script.Parent.HerRaiden).clips) do M.clips[name] = clip end
-- Her movement tech (lane movement-tech): the strafes and the dash set.
for name, clip in pairs(require(script.Parent.HerTech).clips) do M.clips[name] = clip end

local function addPose(keyframe, path, r, style)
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
	parent.EasingStyle = style == "Linear" and Enum.PoseEasingStyle.Linear or Enum.PoseEasingStyle.CubicV2
	parent.EasingDirection = style == "CubicV2Out" and Enum.PoseEasingDirection.Out or Enum.PoseEasingDirection.InOut
end

-- Fluid motion (page 1 note, David 2026-11-28: "pose choices are good but needs to be more fluid and natural"): a
-- clip's keys are sampled every STEP s with follow-through, each joint trailing the one it hangs from by LAG s (the
-- forearm after the upper arm, the hand after it, the head after the chest, the shin and foot after the thigh), and a
-- looping pose breathes (`breath` degrees on the chest, one breath over the loop, the head easing against it). The
-- samples are keyed Linear: the easing is in the samples.
local STEP = 0.1
local LAG = {
	UpperTorso = 0.03, Head = 0.07, LeftLowerArm = 0.05, RightLowerArm = 0.05, LeftHand = 0.1, RightHand = 0.1,
	LeftLowerLeg = 0.04, RightLowerLeg = 0.04, LeftFoot = 0.08, RightFoot = 0.08,
}
local MAX_LAG = 0.1
local ZERO = { 0, 0, 0, 0, 0, 0 }
local function ease(u, style)
	if style == "CubicV2Out" then return u ^ 3 end -- a pose's Out is the slow start (roblox-anim.mjs)
	return u < 0.5 and 4 * u ^ 3 or 1 - (-2 * u + 2) ^ 3 / 2
end
-- One joint at time t: a curve clip's own pose; a smooth clip's keys joined by one smooth curve through them (no stop at
-- each key, HerLoco.curve); otherwise between the keys round it, eased by the earlier key's style.
local curve = Loco.curve
local function lenOf(clip) return clip.len or clip.keys[#clip.keys][1] end
-- The same turn as `r` (degrees, XYZ), written nearest to `prev`: either of the two Euler forms of a turn, each angle
-- moved by whole turns. Keys solved for a tool's aim can come out on the far form, and a curve between the two forms
-- of nearly the same turn swings the hand right round (page 5: "some of these the hands are glitching").
local function near(r, prev)
	local best, bd
	for _, c in { { r[1], r[2], r[3] }, { r[1] + 180, 180 - r[2], r[3] + 180 } } do
		for k = 1, 3 do c[k] = c[k] + 360 * math.floor((prev[k] - c[k]) / 360 + 0.5) end
		local d = math.abs(c[1] - prev[1]) + math.abs(c[2] - prev[2]) + math.abs(c[3] - prev[3])
		if not bd or d < bd then best, bd = c, d end
	end
	return { best[1], best[2], best[3], r[4], r[5], r[6] }
end
local function at(clip, joint, t)
	if clip.fn then return clip.fn(t)[joint] or ZERO end
	local keys = clip.keys
	if clip.smooth then
		clip.tracks = clip.tracks or {}
		local tr = clip.tracks[joint]
		if not tr then
			tr = {}
			local per = clip.loop and lenOf(clip) or 1 -- a loop's curve runs over its phase
			local vals, prev = {}, nil
			for i, key in ipairs(keys) do
				local r = key[2][joint] or ZERO
				r = { r[1] or 0, r[2] or 0, r[3] or 0, r[4] or 0, r[5] or 0, r[6] or 0 }
				vals[i] = prev and near(r, prev) or r
				prev = vals[i]
			end
			for k = 1, 6 do
				tr[k] = {}
				for i, key in ipairs(keys) do table.insert(tr[k], { key[1] / per, vals[i][k] }) end
				if clip.loop then table.remove(tr[k]) end -- a loop's last key is its first
			end
			clip.tracks[joint] = tr
		end
		local out = {}
		for k = 1, 6 do out[k] = curve(tr[k], clip.loop and t / lenOf(clip) or t, clip.loop) end
		return out
	end
	if t <= keys[1][1] then return keys[1][2][joint] or ZERO end
	for i = 1, #keys - 1 do
		local a, b = keys[i], keys[i + 1]
		if t <= b[1] then
			local u = ease((t - a[1]) / (b[1] - a[1]), a[3])
			local p, q, out = a[2][joint] or ZERO, b[2][joint] or ZERO, {}
			for k = 1, 6 do out[k] = (p[k] or 0) + ((q[k] or 0) - (p[k] or 0)) * u end
			return out
		end
	end
	return keys[#keys][2][joint] or ZERO
end
local LEGS = { LeftUpperLeg = true, RightUpperLeg = true, LeftLowerLeg = true, RightLowerLeg = true, LeftFoot = true, RightFoot = true }
-- A solved clip (`steady`: the tools, the kneeling, the rod's moments) takes no lag on any joint: its hands are on the
-- grips and its feet on the floor exactly as solved (HerIK), and a lag would pull them off.
-- The clip resampled: {time, pose} every STEP (a curve clip every 1/30 s), each joint at t - its lag (looping round, or
-- held at the ends). A gait's legs take no lag (each foot is placed from its thigh and knee at the same moment) and a
-- quick clip's lags shrink with it (`lagK`).
function M.resample(clip, joints)
	local len = lenOf(clip)
	local step = clip.step or ((clip.fn or clip.smooth) and 1 / 30 or STEP)
	local span = (clip.loop or clip.scrub) and len or len + MAX_LAG * (clip.lagK or 1) -- a scrubbed clip has no tail
	local out = {}
	for i = 0, math.floor(span / step + 0.5) do
		local t, pose = math.min(span, i * step), {}
		for joint in pairs(joints) do
			local lt = t - (((clip.fn and clip.loop and LEGS[joint]) or clip.steady) and 0 or (LAG[joint] or 0) * (clip.lagK or 1))
			lt = clip.loop and lt % len or math.clamp(lt, 0, len)
			pose[joint] = at(clip, joint, lt)
		end
		if clip.breath then
			local b = math.sin(2 * math.pi * t / len)
			local c, h = pose.UpperTorso or ZERO, pose.Head or ZERO
			pose.UpperTorso = { c[1] + clip.breath * b, c[2], c[3], c[4], c[5], c[6] }
			pose.Head = { h[1] - 0.5 * clip.breath * math.sin(2 * math.pi * (t - 0.15) / len), h[2], h[3], h[4], h[5], h[6] }
		end
		table.insert(out, { t, pose, "Linear" })
	end
	return out
end

-- Every joint any key touches is keyed on every key (rest where a key leaves it out), so blends are clean.
-- The pose tree comes from the rig (FishingAnims.paths: our bodies chain the arms and head through Spine, Chest and the clavicles).
-- A keyed clip's turns, each written nearest the key before it (`near`), so eased keys never swing a joint the long way.
local function unwrapKeys(clip)
	if clip.unwrapped or not clip.keys then return end
	clip.unwrapped = true
	local prev = {}
	for _, key in ipairs(clip.keys) do
		local pose = {}
		for joint, r in pairs(key[2]) do
			if type(r) == "table" then
				local full = { r[1] or 0, r[2] or 0, r[3] or 0, r[4] or 0, r[5] or 0, r[6] or 0 }
				pose[joint] = prev[joint] and near(full, prev[joint]) or full
				prev[joint] = pose[joint]
			end
		end
		key[2] = pose
	end
end

function M.build(rig)
	local paths = require(script.Parent.FishingAnims).paths(rig)
	local out = {}
	for name, clip in pairs(M.clips) do
		unwrapKeys(clip)
		local joints = {}
		for _, key in ipairs(clip.keys or { { 0, clip.fn(0) } }) do
			for joint, v in pairs(key[2]) do if type(v) == "table" then joints[joint] = true end end -- (not the solves' notes)
		end
		if clip.breath then joints.UpperTorso = true; joints.Head = true end
		local keys = M.resample(clip, joints)
		local ks = Instance.new("KeyframeSequence")
		ks.Name = name
		ks.Loop = clip.loop
		ks.Priority = Enum.AnimationPriority.Action
		for _, key in ipairs(keys) do
			local kf = Instance.new("Keyframe")
			kf.Time = key[1]
			kf.Parent = ks
			local style = key[3]
			for joint in pairs(joints) do
				if paths[joint] then addPose(kf, paths[joint], key[2][joint] or { 0, 0, 0 }, style) end
			end
		end
		out[name] = ks
	end
	return out
end

-- A KeyframeSequence as Studio's "Save to File" writes it (.rbxmx, XML), for web/scripts/roblox-anim.mjs.
local ROWS = { "X", "Y", "Z", "R00", "R01", "R02", "R10", "R11", "R12", "R20", "R21", "R22" }
local function esc(s) return (string.gsub(s, "[<>&\"]", { ["<"] = "&lt;", [">"] = "&gt;", ["&"] = "&amp;", ['"'] = "&quot;" })) end
function M.toXml(seq)
	local n, parts = 0, {}
	local function ref() n += 1; return "RBX" .. n end
	local function emit(s) table.insert(parts, s) end
	local function pose(p)
		local c = { p.CFrame:GetComponents() }
		local cf = {}
		for i, k in ipairs(ROWS) do table.insert(cf, string.format("<%s>%.9g</%s>", k, c[i], k)) end
		emit(string.format('<Item class="Pose" referent="%s"><Properties><CoordinateFrame name="CFrame">%s</CoordinateFrame><token name="EasingDirection">%d</token><token name="EasingStyle">%d</token><string name="Name">%s</string><float name="Weight">%.9g</float></Properties>',
			ref(), table.concat(cf), p.EasingDirection.Value, p.EasingStyle.Value, esc(p.Name), p.Weight))
		for _, k in ipairs(p:GetChildren()) do if k:IsA("Pose") then pose(k) end end
		emit("</Item>")
	end
	emit('<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" version="4"><External>null</External><External>nil</External>')
	emit(string.format('<Item class="KeyframeSequence" referent="%s"><Properties><bool name="Loop">%s</bool><string name="Name">%s</string><token name="Priority">%d</token></Properties>',
		ref(), tostring(seq.Loop), esc(seq.Name), seq.Priority.Value))
	local kfs = seq:GetKeyframes()
	table.sort(kfs, function(a, b) return a.Time < b.Time end)
	for _, kf in ipairs(kfs) do
		emit(string.format('<Item class="Keyframe" referent="%s"><Properties><string name="Name">%s</string><float name="Time">%.9g</float></Properties>', ref(), esc(kf.Name), kf.Time))
		for _, p in ipairs(kf:GetChildren()) do if p:IsA("Pose") then pose(p) end end
		emit("</Item>")
	end
	emit("</Item></roblox>")
	return table.concat(parts, "\n")
end

return M

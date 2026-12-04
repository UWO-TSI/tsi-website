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
local RIG = require(script.Parent.HerRig)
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
-- `x` (her right) and `z` (back +) over her feet; the feet planted flat on the floor where they stand (`lz`, `rz`: forward
-- -, back +), her legs reaching them (HerIK.leg), so nothing floats or sinks. `rf`: the right ankle somewhere else (a
-- foot up on the shovel's blade).
local function body(drop, yaw, x, ut, head, lz, rz, tilt, z, rf)
	local p = { LowerTorso = { tilt or 0, yaw or 0, 0, x or 0, -drop, z or 0 }, UpperTorso = ut, Head = head }
	K.leg(p, "Left", { -0.42, K.ANKLE, lz or -0.05 }, K.euler({ 0, 0, 0 }), { -0.15, 0, -1 })
	K.leg(p, "Right", rf or { 0.42, K.ANKLE, rz or 0.05 }, K.euler({ 0, 0, 0 }), { 0.15, 0, -1 })
	return p
end

-- A tool clip's beats, held through: between the first and last beats the body's numbers, the hand's place, the tool's
-- way and its face are each carried on one smooth curve through the beats, and the pose solved again every 1/60 s, so
-- both hands stay on the handle all the way (a curve between solved poses would let them drift off it). Before the
-- first beat and after the last, her idle's pose (or the shoulder carry) blends in and out.
-- A beat: { time, B(...), grip, the grip's place, the tool's way (toward its working end), the left hand's studs along
-- the handle (- toward the butt), opts: pole / poleL (the elbows), face (where the tool's face looks), rf (right ankle) }.
local function B(drop, yaw, x, ut, head, lz, rz, tilt, z) return { drop, yaw or 0, x or 0, ut[1], ut[2], ut[3], head[1], head[2], head[3], lz or -0.05, rz or 0.05, tilt or 0, z or 0 } end
-- The first and last items may be beats too (a chain's stance, page 6 round 4): the track then starts or ends on them,
-- at rest, with no raw pose before or after. `from`: the hands' memo a chain's last clip ended with (returned second),
-- so the next solves her wrists from the same turn and the join is exact.
local function isBeat(b) return type(b[3]) == "string" end
local function track(list, from)
	local first, last = isBeat(list[1]), isBeat(list[#list])
	local beats, keys, memo = {}, first and {} or { list[1] }, {}
	for k, v in pairs(from or {}) do memo[k] = v end
	for i = first and 1 or 2, last and #list or #list - 1 do table.insert(beats, list[i]) end
	local function at(field, k, t)
		local pts = {}
		for _, b in ipairs(beats) do table.insert(pts, { b[1], field(b)[k] }) end
		return Loco.curve(pts, t, false)
	end
	local lastTh
	for _, bt in ipairs(beats) do
		local d = K.unit(bt[5])
		local th = math.deg(math.atan2(d[2], -d[3]))
		if lastTh then th = th + 360 * math.floor((lastTh - th) / 360 + 0.5) end
		bt.theta, bt.side, lastTh = th, d[1], th
	end
	local hasFace = beats[1][7] and beats[1][7].face
	local t0, t1 = beats[1][1], beats[#beats][1]
	-- Every 1/60 s, and every beat exactly (the contact lands on its pose).
	local times = {}
	local n = math.max(1, math.floor((t1 - t0) * 60 + 0.5))
	for i = 0, n do table.insert(times, t0 + (t1 - t0) * i / n) end
	for _, b in ipairs(beats) do
		for k, t in ipairs(times) do if math.abs(t - b[1]) < 0.006 then table.remove(times, k) break end end
		table.insert(times, b[1])
	end
	table.sort(times)
	for _, t in ipairs(times) do
		local bv = {}
		for k = 1, 13 do bv[k] = at(function(b) return b[2] end, k, t) end
		-- The tool's way carried as its angle round her sideways axis (0 ahead, 90 up, 180 behind: a swing over the top
		-- turns through 90, never through her) and how far it leans to the side.
		local pAt = {}
		for k = 1, 3 do pAt[k] = at(function(b) return b[4] end, k, t) end
		local th, sd = at(function(b) return { b.theta } end, 1, t), at(function(b) return { b.side } end, 1, t)
		sd = math.clamp(sd, -0.999, 0.999)
		local r = math.sqrt(1 - sd * sd)
		local dir = { sd, r * math.sin(math.rad(th)), -r * math.cos(math.rad(th)) }
		local left = at(function(b) return { b[6] } end, 1, t)
		local near = beats[1]
		for _, b in ipairs(beats) do if math.abs(b[1] - t) < math.abs(near[1] - t) then near = b end end
		local rf
		for _, b in ipairs(beats) do if b[7] and b[7].rf then rf = {} end end
		if rf then for k = 1, 3 do rf[k] = at(function(b) return (b[7] and b[7].rf) or { 0.42, K.ANKLE, b[2][11] } end, k, t) end end
		local pose = body(bv[1], bv[2], bv[3], { bv[4], bv[5], bv[6] }, { bv[7], bv[8], bv[9] }, bv[10], bv[11], bv[12], bv[13], rf)
		-- The elbows' ways carried on curves too (a pole switched between beats flips the elbow).
		local o = { memo = memo, pole = {}, poleL = {}, left = left }
		for k = 1, 3 do
			o.pole[k] = at(function(b) return (b[7] and b[7].pole) or { 0.6, -1, 0.4 } end, k, t)
			o.poleL[k] = at(function(b) return (b[7] and b[7].poleL) or { -0.6, -1, 0.4 } end, k, t)
		end
		-- A beat marked `fresh` solves her left fist anew (no memo): two clips reaching it from different starts (a strike
		-- off the shoulder, one from her stance) go on from there the same, so both end in the same stance.
		if near[1] == t and near[7] and near[7].fresh then memo.Left = nil end
		if hasFace then
			o.face = {}
			for k = 1, 3 do o.face[k] = at(function(b) return b[7].face end, k, t) end
		end
		table.insert(keys, { t, K.hold(pose, near[3], pAt, dir, o) })
	end
	if not last then table.insert(keys, list[#list]) end
	return keys, memo
end

-- Where the tools' ends are (studs; HerIK.SOCKET: model units to studs): the shovel's blade tip 0.51 along the handle
-- from the grip and its step (the blade's top edge, where a foot pushes) 0.33; the pickaxe's point 0.33 along and 0.188
-- out along its face.
local SOCK = K.SOCKET
local SHOVEL_TIP, SHOVEL_STEP, PICK_ALONG, PICK_OUT = 0.51 * SOCK, 0.33 * SOCK, 0.33 * SOCK, 0.188 * SOCK
-- The grip's place for a shovel whose blade tip is at `tip`, the handle along `dir`; and for a pickaxe whose point is at
-- `pt`, its face along `face`.
local function shovelAt(tip, dir) return K.sub(tip, K.scale(K.unit(dir), SHOVEL_TIP)) end
local function pickAt(pt, dir, face) return K.sub(pt, K.add(K.scale(K.unit(dir), PICK_ALONG), K.scale(K.unit(face), PICK_OUT))) end
-- A pickaxe swung over the top: its point leads, square to the handle in the swing.
local function lead(dir) local d = K.unit(dir); return { 0, d[3], -d[2] } end

-- The shovel and the pickaxe carried over her right shoulder (laid over her right arm while she moves, as HoldTool
-- is): the hand in front of her chest, the handle resting on the shoulder, the blade or head behind her, hanging (its
-- face down) and clear of her head (page 6 mark: "goes through the head and body").
local CARRY_AT, CARRY_DIR, CARRY_POLE, DOWN = { 0.66, 1.25, -0.75 }, { 0.12, 0.45, 0.88 }, { 1, -1, 0.2 }, { 0, -1, 0 }
local function shoulder(t)
	local w = wave(1, t / 2)
	local p = { UpperTorso = { 0, 0, 0 } }
	return K.hold(p, "shovelHold", K.add(CARRY_AT, { 0, 0.04 * w, 0 }), K.add(CARRY_DIR, { 0, 0.02 * w, 0 }), { pole = CARRY_POLE, face = DOWN })
end
-- The shovel's and pickaxe's one-shots start and end on the shoulder carry (her idle, the right arm as HoldShoulder
-- has it), so the tool comes off her shoulder into the work and goes back up after, never dropping to her side.
local CARRY = with(N, {})
do local c = shoulder(0); CARRY.RightUpperArm, CARRY.RightLowerArm, CARRY.RightHand = c.RightUpperArm, c.RightLowerArm, c.RightHand end
-- The carry as a beat (the first and last beats of a tool clip, so the track starts and ends exactly there).
local function carryBeat(t, b) return { t, b or B(0, 0, 0, { 0, 0, 0 }, { 0, 0, 0 }), "shovelHold", CARRY_AT, CARRY_DIR, 0.9, { pole = CARRY_POLE, face = DOWN } } end

-- Digging (her body: 2.6 s, hit 0.42: the blade goes in at 1.09 s; page 6 mark: "the digging animation is still
-- incorrect, look online"; references in specs/lanes/body-2m.md). The right hand on the top of the handle, the left
-- down the shaft. The shovel comes off her shoulder and is set upright in front, its scoop toward her; her right foot
-- steps up onto the blade's top edge and drives it in with her weight (the contact); she levers the handle back toward
-- her hip, bends her knees, slides the left hand down, lifts the dirt out on the blade, swings it round to her left and
-- flips it off, and comes to rest in her stance (DIG_REST; DigEnd puts the shovel back on her shoulder).
local PUSH = { 0, -1, -0.14 }      -- the shaft upright, leaning a little toward her
local TIP_IN = { 0.18, G - 0.75, -1.85 }
local STEP_IN = K.add(TIP_IN, K.scale(K.unit(PUSH), -(SHOVEL_TIP - SHOVEL_STEP)))
local ANKLE_IN = { 0.5, STEP_IN[2] + 0.51, STEP_IN[3] + 0.3 }
local TIP_SET = K.add(TIP_IN, { 0, 0.75, 0 })
local TOWARD = { 0, 0.1, 1 } -- the scoop facing her
local LEVER = K.unit({ -0.24, -0.88, -0.42 })
local DP = { pole = { 1, -0.6, 0.3 }, poleL = { -0.8, -0.8, 0.2 } }
local function dp(face, rf) return { pole = DP.pole, poleL = DP.poleL, face = face, rf = rf } end
-- The stance between digs: the toss followed through and come to rest.
local function DIG_REST(t) return { t, B(0.18, 22, -0.04, { -6, 18, 0 }, { -12, 12, 0 }, -0.25, 0.3, -3), "shovelHold", { 0.3, -0.3, -1.25 }, { -0.6, -0.7, -0.4 }, 1.4, dp({ -0.3, -1, 0.2 }) } end
local DIG_BEATS = {
	{ 0, CARRY },
	carryBeat(0.22),
	-- Off the shoulder (slowly): the blade swung up and out over her right side and down in front of her.
	{ 0.48, B(0.08, 4, 0, { -4, 4, 0 }, { -14, 0, 0 }, -0.2, 0.15), "shovelHold", { 1.0, 0.7, -1.4 }, { 0.75, 0.55, -0.35 }, 1.0, dp({ 0, -1, -0.3 }) },
	{ 0.72, B(0.12, 2, 0, { -6, 2, 0 }, { -16, 0, 0 }, -0.25, 0.15, -2, -0.05), "shovelHold", shovelAt(K.add(TIP_SET, { 0, 0.12, 0 }), PUSH), PUSH, 1.0, dp(TOWARD) },
	-- The blade set on the ground, her right foot up onto its top edge.
	{ 0.88, B(0.06, 2, -0.04, { -12, 2, 0 }, { -24, 0, 0 }, -0.25, 0.15, -4, -0.15), "shovelHold", shovelAt(TIP_SET, PUSH), PUSH, 1.0, dp(TOWARD, { 0.48, ANKLE_IN[2] + 0.95, ANKLE_IN[3] + 0.2 }) },
	{ 0.98, B(-0.04, 2, -0.06, { -10, 2, 0 }, { -26, 0, 0 }, -0.25, 0.15, -4, -0.2), "shovelHold", shovelAt(K.add(TIP_SET, { 0, -0.05, 0 }), PUSH), PUSH, 1.0, dp(TOWARD, { 0.5, ANKLE_IN[2] + 0.8, ANKLE_IN[3] }) },
	-- The contact: her weight drives the blade in (fast).
	{ 1.092, B(0.3, 2, -0.02, { -14, 2, 0 }, { -26, 0, 0 }, -0.25, 0.15, -4, -0.15), "shovelHold", shovelAt(TIP_IN, PUSH), PUSH, 1.0, dp(TOWARD, ANKLE_IN) },
	{ 1.2, B(0.32, 2, 0, { -14, 2, 0 }, { -26, 0, 0 }, -0.25, 0.15, -4, -0.12), "shovelHold", shovelAt(TIP_IN, PUSH), PUSH, 1.0, dp(TOWARD, ANKLE_IN) },
	-- Lever: the foot back down, the handle pulled back beside her right hip, the blade prising the dirt up.
	{ 1.42, B(0.32, 4, 0, { -14, 4, 0 }, { -22, 0, 0 }, -0.25, 0.3, -10, 0.05), "shovelHold", shovelAt(K.add(TIP_IN, { 0, 0.15, -0.2 }), LEVER), LEVER, 1.4, dp({ 0, 0.5, 1 }) },
	-- Lift: knees bent, the left hand slid down the shaft, the blade out with its load, scoop up.
	{ 1.68, B(0.62, 6, 0, { -20, 4, 0 }, { -18, 0, 0 }, -0.25, 0.3, -8, 0.05), "shovelHold", { 0.75, -0.55, -0.85 }, { -0.28, -0.42, -0.86 }, 1.7, dp({ 0, 1, 0.1 }) },
	{ 1.9, B(0.32, 16, -0.03, { -8, 14, 0 }, { -12, 10, 0 }, -0.25, 0.3, -4), "shovelHold", { 0.55, -0.25, -0.95 }, { -0.6, -0.12, -0.8 }, 1.6, dp({ 0, 1, 0 }) },
	-- The toss: round to her left and flipped (fast), the dirt thrown off; the scoop turns over through facing ahead.
	{ 1.97, B(0.27, 23, -0.045, { -6, 20, 0 }, { -10, 14, 0 }, -0.25, 0.3, -3), "shovelHold", { 0.38, -0.15, -1.2 }, { -0.85, 0, -0.55 }, 1.5, dp({ 0.3, 0.3, -1 }) },
	{ 2.04, B(0.22, 30, -0.06, { -4, 26, 0 }, { -8, 18, 0 }, -0.25, 0.3, -2), "shovelHold", { 0.2, 0.1, -1.35 }, { -1, 0.12, -0.3 }, 1.4, dp({ -0.4, -1, 0 }) },
	DIG_REST(2.6),
}
local DIG, DIG_MEMO = track(DIG_BEATS)
-- Digging on (page 6 round 3 mark: "make string animation doesnt end on shoulder, shoulder should be when youre done, if
-- youre shoveling you should continue to shovel"): a dig ends in her working stance (DIG_REST: the toss followed
-- through, the empty blade low at her left, scoop down, her eyes on the pile), and the next starts there (DigAgain:
-- the blade swung back round in front and set on the spot, then the same dig, the blade in at the same 1.09 s);
-- DigEnd puts the shovel back on her shoulder once no other dig is asked for (ClipRig CHAINS).
local DIG_AGAIN = { DIG_REST(0),
	{ 0.36, B(0.14, 10, -0.02, { -8, 8, 0 }, { -18, 4, 0 }, -0.25, 0.22, -2), "shovelHold", { 0.5, 0.35, -1.35 }, { -0.35, -0.75, -0.55 }, 1.2, dp({ 0.1, -0.2, 1 }) } }
for i, b in ipairs(DIG_BEATS) do if b[1] >= 0.72 then table.insert(DIG_AGAIN, b) end end
DIG_AGAIN = track(DIG_AGAIN, DIG_MEMO)
local DIG_END = track({ DIG_REST(0),
	{ 0.16, B(0.14, 12, -0.02, { -6, 10, 0 }, { -12, 8, 0 }, -0.22, 0.25, -2), "shovelHold", { 0.5, 0.15, -1.55 }, { -0.1, -0.15, -1 }, 1.2, dp({ -0.3, -1, 0 }) },
	{ 0.32, B(0.08, 6, -0.01, { -4, 4, 0 }, { -10, 3, 0 }, -0.15, 0.15), "shovelHold", { 0.75, 0.75, -1.25 }, { 0.35, 0.9, -0.3 }, 1.0, dp({ -0.3, -1, -0.4 }) },
	carryBeat(0.56),
	{ 0.8, CARRY },
}, DIG_MEMO)

-- Striking a rock with the pickaxe (her body: 1.9 s, hit 0.46: the point lands at 0.874 s; page 6 mark: "pickaxe is
-- backwards and goes through the head and body ... look online"). As a pick is used: the left hand at the end of the
-- handle, the right up it; the head raised up and back over her right shoulder, not over her head, her weight back and
-- her chest turned away, slowly, held a breath at the top; then fast, over the top and down, her body uncoiling and
-- bending forward with the knees, the point (leading, square to the handle) into the rock in front; a small bounce off
-- it, a pry, and drawn back into her stance (STRIKE_REST; StrikeEnd puts the pickaxe back on her shoulder).
local ROCK = { 0.15, G + 0.35, -3.15 }
local HIT_DIR = { 0, -0.45, -0.89 }
local UP_R = { pole = { 1, 0.1, 0.5 }, poleL = { -0.6, -0.4, 0.8 } }
local function sw(o, dir) local p = {}; for k, v in pairs(o) do p[k] = v end; p.face = lead(dir); return p end
-- The stance between strikes: the pick drawn back out of the rock and held low, ready to charge again.
local function STRIKE_REST(t) return { t, B(0.16, 0, 0, { -10, 0, 0 }, { -12, 0, 0 }, -0.35, 0.25, -7, 0.12), "shovelHold", { 0.6, -0.1, -1.3 }, { 0.25, -0.5, -0.83 }, -0.2, { pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 }, face = lead({ 0.25, -0.5, -0.83 }) } } end
local STRIKE_BEATS = {
	{ 0, CARRY },
	carryBeat(0.2),
	-- The charge (slow): up off the shoulder and back, the left hand to the butt.
	{ 0.38, B(0.05, -8, 0.04, { 4, -10, 0 }, { -10, 8, 0 }, -0.4, 0.3), "shovelHold", { 0.85, 1.75, -0.4 }, { 0.3, 0.8, 0.5 }, -0.6, sw(UP_R, { 0, 0.8, 0.5 }) },
	{ 0.68, B(0.06, -14, 0.08, { 12, -16, 0 }, { -16, 14, 0 }, -0.4, 0.3, 3), "shovelHold", { 0.98, 2.3, 0.05 }, { 0.15, 0.85, 0.5 }, -0.6, sw(UP_R, { 0, 0.85, 0.5 }) },
	{ 0.8, B(0.07, -15, 0.08, { 13, -17, 0 }, { -16, 14, 0 }, -0.4, 0.3, 3), "shovelHold", { 0.99, 2.36, 0.1 }, { 0.14, 0.8, 0.58 }, -0.6, sw(UP_R, { 0, 0.8, 0.58 }) },
	-- The swing (fast): over the top, the hands coming forward and down.
	{ 0.84, B(0.12, -6, 0.03, { -10, -6, 0 }, { -14, 4, 0 }, -0.4, 0.3, -4, 0.08), "shovelHold", { 0.6, 1.4, -1.0 }, { 0.12, 0.98, -0.1 }, -0.6, sw({ pole = { 1, -0.3, 0.4 }, poleL = { -0.6, -0.6, 0.6 } }, { 0, 0.98, -0.1 }) },
	{ 0.874, B(0.32, 0, 0, { -30, 0, 0 }, { -10, 0, 0 }, -0.4, 0.3, -16, 0.28), "shovelHold", pickAt(ROCK, HIT_DIR, lead(HIT_DIR)), HIT_DIR, -0.6, sw({ pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 }, fresh = true }, HIT_DIR) },
	-- The bounce off the rock, the pry, and up.
	{ 0.95, B(0.3, 0, 0, { -27, 0, 0 }, { -12, 0, 0 }, -0.4, 0.3, -15, 0.27), "shovelHold", K.add(pickAt(ROCK, HIT_DIR, lead(HIT_DIR)), { 0, 0.22, 0.05 }), { 0, -0.36, -0.93 }, -0.6, sw({ pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 } }, { 0, -0.36, -0.93 }) },
	{ 1.2, B(0.3, 0, 0, { -20, 0, 0 }, { -12, 0, 0 }, -0.4, 0.3, -12, 0.22), "shovelHold", K.add(pickAt(ROCK, HIT_DIR, lead(HIT_DIR)), { 0, -0.12, 0.2 }), { 0, -0.62, -0.78 }, -0.6, sw({ pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 } }, { 0, -0.62, -0.78 }) },
	{ 1.5, B(0.14, 0, 0, { -8, 0, 0 }, { -10, 0, 0 }, -0.35, 0.25, -6, 0.1), "shovelHold", { 0.55, 0.05, -1.4 }, { 0.15, -0.45, -0.88 }, -0.3, { pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 }, face = lead({ 0.15, -0.45, -0.88 }) } },
	STRIKE_REST(1.9),
}
local STRIKE, STRIKE_MEMO = track(STRIKE_BEATS)
-- Striking on (page 6 round 3 mark: "same thing should keep striking and not put on shoulder between strike"): a strike
-- ends in her stance (STRIKE_REST: both hands on the handle at her waist, the head held low over the rock, her eyes on
-- it), the next charges from there (StrikeAgain: the same charge, swing and pry, the point in at the same
-- 0.874 s), and StrikeEnd puts the pickaxe back on her shoulder once she's done.
local STRIKE_AGAIN = { STRIKE_REST(0) }
for _, b in ipairs(STRIKE_BEATS) do if b[1] >= 0.38 then table.insert(STRIKE_AGAIN, b) end end
STRIKE_AGAIN = track(STRIKE_AGAIN, STRIKE_MEMO)
local STRIKE_END = track({ STRIKE_REST(0),
	{ 0.28, B(0.08, -4, 0.02, { 0, -4, 0 }, { -8, 2, 0 }, -0.3, 0.2, -2), "shovelHold", { 0.85, 1.0, -0.95 }, { 0.45, 0.85, -0.1 }, 0.4, { pole = { 1, -0.6, 0.3 }, poleL = { -0.6, -1, 0.3 }, face = { 0, -0.9, -0.3 } } },
	carryBeat(0.52),
	{ 0.75, CARRY },
}, STRIKE_MEMO)

-- The net (her body: 1.8 s, hit 0.48: across the bug at 0.86 s; page 6 mark: "slower less intense, look online for
-- reference, should wave it across"): as a sweep net is used, both hands on the handle (the left at its end), the hoop
-- swung across in front of her in one arc from her right to her left, its opening leading, her body turning with it;
-- then the flip (the hoop turned over so the bag hangs over the rim and the bug can't get out), and the net held up to
-- look in. Round 2 mark: "looks good, have a vericle one too, start slow and go fast": the wind-up eases out to her
-- right and cocks there a breath (0 to 0.66 s), then the hoop snaps across through the bug (about 590 deg/s through the
-- contact) and slows into the follow-through.
local function hoop(phi, rise) -- the net's way: `phi` degrees round her (0 ahead, + her right), rising `rise`
	local a = math.rad(phi)
	return K.unit({ math.sin(a), rise, -math.cos(a) })
end
local function sweepFace(phi) local a = math.rad(phi); return { -math.cos(a), 0, -math.sin(a) } end
local function gripAround(phi, y) local a = math.rad(phi * 0.55); return { 0.25 + 1.15 * math.sin(a), y, -1.15 * math.cos(a) - 0.6 } end
-- Her idle with the net in hand as she carries it (HerLoco HoldTool): where the one-shot starts and ends.
local NET_CARRY = with(N, Loco.clips.HoldTool.fn(0))
local NP = { pole = { 1, -0.6, 0.2 }, poleL = { -1, -0.4, 0.4 } }
local function nb(t, b, phi, y, rise, face, at) return { t, b, "netHold", at or gripAround(phi, y), hoop(phi, rise), -0.45, { pole = NP.pole, poleL = NP.poleL, face = face or sweepFace(phi) } } end
-- The flip (the hoop turned over, coming back to the front) and the net held up to look in: both swings end so.
local FLIP = nb(1.32, B(0.12, 8, -0.02, { 0, 6, 0 }, { -10, -6, 0 }, -0.3, 0.3), -22, -0.05, 0.3, { 0, 1, 0.2 }, { -0.05, 0.05, -1.8 })
local LOOK = nb(1.54, B(0.06, 2, 0, { 2, 2, 0 }, { -4, 0, 0 }, -0.3, 0.3), -6, 0.3, 1.1, { 0, 0.2, 1 }, { 0.15, 0.45, -1.75 })
local NET = track({
	{ 0, NET_CARRY },
	-- Wound out to her right (slowly), and cocked there a breath.
	nb(0.42, B(0.12, -16, 0.04, { 2, -14, 0 }, { -10, 18, 0 }, -0.3, 0.3), 80, -0.15, 0.15),
	nb(0.66, B(0.13, -19, 0.045, { 3, -16, 0 }, { -10, 20, 0 }, -0.3, 0.3), 90, -0.12, 0.17),
	-- Then fast: across through the bug, her body uncoiling.
	nb(0.78, B(0.17, -9, 0.03, { 0, -8, 0 }, { -12, 10, 0 }, -0.3, 0.3), 50, -0.28, 0.05),
	nb(0.864, B(0.22, 2, 0, { -6, 0, 0 }, { -14, 0, 0 }, -0.3, 0.3, -2), 0, -0.4, -0.05),
	nb(0.95, B(0.2, 13, -0.025, { -3, 10, 0 }, { -12, -10, 0 }, -0.3, 0.3), -50, -0.27, 0.04),
	-- The follow-through, slowing.
	nb(1.1, B(0.17, 18, -0.03, { -2, 14, 0 }, { -12, -14, 0 }, -0.3, 0.3), -64, -0.2, 0.08),
	FLIP,
	LOOK,
	{ 1.8, NET_CARRY },
})

-- The net swung down (NetDown, her body: 1.8 s, the same contact as the sweep; round 2 mark: "have a vericle one too,
-- start slow and go fast"): raised slowly overhead in both hands, cocked back a breath, then brought down fast over
-- the top onto the ground in front of her, her body folding with it, its opening leading; held pressed over the bug a
-- moment, then the same flip and look as the sweep. The game takes the two swings in turn (useWorldClips `netSwing`).
local function nd(t, b, at, dir) return { t, b, "netHold", at, K.unit(dir), -0.45, { pole = NP.pole, poleL = NP.poleL, face = lead(dir) } } end
local NETDOWN = track({
	{ 0, NET_CARRY },
	-- Up overhead (slowly), her chest lifting, her eyes on the spot ahead.
	nd(0.5, B(0.02, -4, 0.02, { 6, -4, 0 }, { 4, 4, 0 }, -0.3, 0.3, 2), { 0.45, 2.05, -0.9 }, { 0.12, 0.95, 0.28 }),
	-- The top: a breath, the net leaning back over her.
	nd(0.68, B(0, -6, 0.03, { 10, -6, 0 }, { 6, 6, 0 }, -0.3, 0.3, 4, -0.04), { 0.42, 2.3, -0.65 }, { 0.08, 0.86, 0.5 }),
	-- Down (fast): over the top and onto the ground in front.
	nd(0.8, B(0.25, -2, 0.01, { -12, -2, 0 }, { -14, 2, 0 }, -0.3, 0.3, -4, 0.08), { 0.38, 1.25, -1.5 }, { 0.05, 0.6, -0.8 }),
	nd(0.864, B(0.55, 0, 0, { -30, 0, 0 }, { -22, 0, 0 }, -0.3, 0.3, -8, 0.2), { 0.3, -1.22, -1.55 }, { 0.03, -0.47, -0.88 }),
	-- Pressed down over it (the hoop stops on the ground, a small give), a small wiggle.
	nd(0.9, B(0.57, 1, 0, { -31, 1, 0 }, { -23, 0, 0 }, -0.3, 0.3, -8, 0.21), { 0.31, -1.2, -1.55 }, { 0.04, -0.45, -0.89 }),
	nd(0.98, B(0.58, 2, 0, { -31, 2, 0 }, { -24, 0, 0 }, -0.3, 0.3, -8, 0.22), { 0.32, -1.18, -1.55 }, { 0.06, -0.44, -0.9 }),
	nd(1.12, B(0.56, -2, 0, { -30, -2, 0 }, { -22, 0, 0 }, -0.3, 0.3, -8, 0.2), { 0.28, -1.15, -1.55 }, { 0, -0.43, -0.9 }),
	FLIP,
	LOOK,
	{ 1.8, NET_CARRY },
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
-- Her right hand open, palm up, at `at` with its fingers along `fingers` (round 2 mark: "look at it palm up"): what she
-- picked up rests on it while she looks (VillageLife holds it at her palm, forageLift `palm`). The palm is the hand's
-- -X side, so its +X goes down; `pole` is the elbow's way.
local function palmUp(at, fingers, pole)
	local function turn(f)
		local y = K.scale(K.unit(f), -1)
		local down = { 0, -1, 0 }
		local x = K.unit(K.sub(down, K.scale(y, y[1] * down[1] + y[2] * down[2] + y[3] * down[3])))
		local z = { x[2] * y[3] - x[3] * y[2], x[3] * y[1] - x[1] * y[3], x[1] * y[2] - x[2] * y[1] }
		return { x[1], y[1], z[1], x[2], y[2], z[2], x[3], y[3], z[3] }
	end
	return function(p)
		pole = pole or { 0.9, -0.6, 0.2 }
		K.reach(p, "Right", at, turn(fingers), pole)
		-- The hand in line with the forearm, half way (the palm tips toward her eyes as she looks, the wrist not cocked
		-- back): solved again with the fingers between the asked way and the forearm's.
		local elbow = K.fk(p, "RightLowerArm")
		K.reach(p, "Right", at, turn(K.add(K.unit(fingers), K.unit(K.sub(at, elbow)))), pole)
		-- A palm turned up is a forearm turned (supinated), not a wrist wrung round: the twist moves out of the wrist into
		-- the forearm's roll about its own length (the wrist stays where it is), up to 100 degrees of it.
		local u, la, h = K.unit(RIG.offset.RightHand), K.euler(p.RightLowerArm), K.euler(p.RightHand)
		local best, bestA = 0, math.huge
		for a = -100, 100, 5 do
			local w = K.mul(K.about(u, -math.rad(a)), h)
			local turn = math.acos(math.clamp((w[1] + w[5] + w[9] - 1) / 2, -1, 1))
			if turn < bestA then best, bestA = a, turn end
		end
		p.RightLowerArm = K.angles(K.mul(la, K.about(u, math.rad(best))))
		p.RightHand = K.angles(K.mul(K.about(u, -math.rad(best)), h))
	end
end
-- Her bag (a satchel at her right hip, behind): where the hand puts what she found.
local BAG = { 0.74, -1.42, 0.12 }

-- Picking something up (her body: 2.8 s, hit 0.40: the grasp at 1.12 s; page 6 mark: "when picking up, hand should hold
-- infront of you, head turns, checks what is picked up then put in bag and stand up"; round 2: "look at it palm up"):
-- down onto her knee, slowly; reaching to the ground; the grasp; her hand up in front of her chest and opened palm up,
-- the find resting on it; into the bag at her hip; and up. Round 3: "when looking in hand keep head still and not
-- shake": her head turns to the find as the palm comes up and then holds (her chest and head keyed the same from the
-- moment it arrives until it leaves for the bag, so the smooth curve through them is flat: no sway, no tilting one
-- way and the other), the palm settling under it.
-- Round 4: "keep the right hand holding the item a lil lower and the head to be more neutral and looking to the hand":
-- the palm lower and a little further out, and her head aimed at it (`gaze`): turned all the way round to it, its pitch
-- eased to EASE of the way down (her eyes take the rest), no roll; solved once, so every look key holds the same head.
local PALM, LEAN, EASE = { 0.3, -0.9, -2.2 }, -10, 0.8
local function palmAt(d) return K.add(PALM, d or { 0, 0, 0 }) end
local HEAD_C = { 0, 0.7, -0.05 } -- the middle of her head in the Head joint's frame (studs)
local function gaze(lean, at, ease)
	local p = kneel(lean, { 0, 0, 0 }, at, { 0, -1, -0.3 })
	local hp, cr = K.fk(p, "Head")
	local _, chest = K.fk(p, "Chest")
	local back = { chest[1], chest[4], chest[7], chest[2], chest[5], chest[8], chest[3], chest[6], chest[9] }
	local want = cr
	for _ = 1, 4 do
		local to = K.unit(K.sub(at, K.add(hp, K.app(want, HEAD_C))))
		want = K.mul(K.euler({ 0, math.deg(math.atan2(-to[1], -to[3])), 0 }), K.euler({ ease * math.deg(math.asin(to[2])), 0, 0 }))
	end
	return K.angles(K.mul(back, want))
end
local LOOK = gaze(LEAN, PALM, EASE)
-- Looking at it on her palm: the arrival (`d` the palm's offset, `f` its fingers' way), then the same chest and head held.
local function look(t, d, f) return { t, kneel(LEAN, LOOK, palmAt(d), { 0, -1, -0.3 }, palmUp(palmAt(d), f)) } end
local function looking(t0, t1)
	return look(t0, { 0.04, -0.1, 0.04 }, { -0.15, 0.05, -1 }), look(t0 + 0.06, { 0.01, -0.02, 0.01 }, { -0.2, 0.06, -1 }),
		look((t0 + t1) / 2, nil, { -0.25, 0.08, -1 }), look(t1 - 0.06, { 0.01, 0.01, 0 }, { -0.2, 0.06, -1 }), look(t1, { 0.01, 0.01, 0 }, { -0.2, 0.06, -1 })
end
local PICKUP = {
	{ 0, N },
	{ 0.6, kneel(-34, { -18, 0, 0 }, { 0.3, G + 0.7, -1.2 }, { 0, -1, -0.4 }) },
	{ 0.92, kneel(-40, { -22, 0, 0 }, { 0.28, G + 0.45, -1.2 }, { 0, -1, -0.3 }) },
	{ 1.12, kneel(-40, { -22, 0, 0 }, { 0.28, G + 0.42, -1.2 }, { 0, -1, -0.3 }) },
}
for _, k in ipairs({ looking(1.42, 1.98) }) do table.insert(PICKUP, k) end
for _, k in ipairs({ { 2.25, kneel(-6, { -12, 10, 0 }, BAG, { 0, -1, 0.2 }) }, { 2.5, RISE }, { 2.8, N } }) do table.insert(PICKUP, k) end
-- Foraging (her body: 2.8 s, hit 0.45: the pluck at 1.26 s): the same, with a small tug, and the flower looked at on her
-- open palm, her head held still over it (round 3: the sniff at her nose taken out, so the head never bobs).
local FORAGE = {
	{ 0, N },
	{ 0.62, kneel(-34, { -18, 0, 0 }, { 0.3, G + 0.7, -1.2 }, { 0, -1, -0.4 }) },
	{ 1.0, kneel(-40, { -22, 0, 0 }, { 0.28, G + 0.45, -1.25 }, { 0, -1, -0.3 }) },
	{ 1.26, kneel(-38, { -20, 0, 0 }, { 0.28, G + 0.66, -1.22 }, { 0, -1, -0.3 }) },
}
for _, k in ipairs({ looking(1.55, 2.04) }) do table.insert(FORAGE, k) end
for _, k in ipairs({ { 2.25, kneel(-6, { -12, 10, 0 }, BAG, { 0, -1, 0.2 }) }, { 2.5, RISE }, { 2.8, N } }) do table.insert(FORAGE, k) end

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

T.clips = {
	HoldShoulder = { loop = true, len = 2, fn = shoulder },
	Dig = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = DIG },
	DigAgain = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = DIG_AGAIN },
	DigEnd = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = DIG_END },
	Net = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = NET },
	NetDown = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = NETDOWN },
	Strike = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = STRIKE },
	StrikeAgain = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = STRIKE_AGAIN },
	StrikeEnd = { loop = false, smooth = true, steady = true, step = 1 / 60, keys = STRIKE_END },
	Craft = { loop = false, smooth = true, steady = true, keys = CRAFT },
	Pickup = { loop = false, smooth = true, steady = true, keys = PICKUP },
	Forage = { loop = false, smooth = true, steady = true, keys = FORAGE },
	Shake = { loop = false, smooth = true, keys = SHAKE },
	HoldFront = { loop = true, len = 2, fn = holdFront },
	Eat = { loop = false, smooth = true, steady = true, keys = EAT },
}

return T

-- BodyAnims.luau run outside Studio (lane body-2m): the few Roblox types it uses, mocked; her rig's pose paths as
-- FishingAnims.paths(workspace.BodyClips.Her) returns them. export.sh wraps the module between this and tail.luau.
local PATHS = {
	RightHand = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","RightClavicle","RightUpperArm","RightLowerArm","RightHand"},
	LeftLowerArm = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","LeftClavicle","LeftUpperArm","LeftLowerArm"},
	LowerTorso = {"HumanoidRootPart","LowerTorso"},
	Head = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","Head"},
	RightFoot = {"HumanoidRootPart","LowerTorso","RightUpperLeg","RightLowerLeg","RightFoot"},
	UpperTorso = {"HumanoidRootPart","LowerTorso","UpperTorso"},
	HumanoidRootPart = {"HumanoidRootPart"},
	RightUpperArm = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","RightClavicle","RightUpperArm"},
	LeftUpperArm = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","LeftClavicle","LeftUpperArm"},
	RightLowerArm = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","RightClavicle","RightUpperArm","RightLowerArm"},
	LeftHand = {"HumanoidRootPart","LowerTorso","UpperTorso","Spine","Chest","LeftClavicle","LeftUpperArm","LeftLowerArm","LeftHand"},
	LeftFoot = {"HumanoidRootPart","LowerTorso","LeftUpperLeg","LeftLowerLeg","LeftFoot"},
	RightUpperLeg = {"HumanoidRootPart","LowerTorso","RightUpperLeg"},
	RightLowerLeg = {"HumanoidRootPart","LowerTorso","RightUpperLeg","RightLowerLeg"},
	LeftUpperLeg = {"HumanoidRootPart","LowerTorso","LeftUpperLeg"},
	LeftLowerLeg = {"HumanoidRootPart","LowerTorso","LeftUpperLeg","LeftLowerLeg"},
}
local function E(n, v) return { Name = n, Value = v } end
Enum = {
	PoseEasingStyle = { Linear = E("Linear", 0), Constant = E("Constant", 1), Elastic = E("Elastic", 2), Cubic = E("Cubic", 3), Bounce = E("Bounce", 4), CubicV2 = E("CubicV2", 5) },
	PoseEasingDirection = { In = E("In", 0), Out = E("Out", 1), InOut = E("InOut", 2) },
	AnimationPriority = { Action = E("Action", 2) },
}
-- CFrame: position + row-major rotation; Angles(x, y, z) = Rx * Ry * Rz (Roblox's fromEulerAnglesXYZ).
local CF = {}
CF.__index = CF
local function cf(p, r) return setmetatable({ p = p, r = r }, CF) end
local function mul(a, b)
	local o = {}
	for i = 0, 2 do for j = 0, 2 do
		local s = 0
		for k = 0, 2 do s += a[i * 3 + k + 1] * b[k * 3 + j + 1] end
		o[i * 3 + j + 1] = s
	end end
	return o
end
CF.__mul = function(a, b)
	local p = { a.p[1], a.p[2], a.p[3] }
	for i = 0, 2 do for k = 0, 2 do p[i + 1] += a.r[i * 3 + k + 1] * b.p[k + 1] end end
	return cf(p, mul(a.r, b.r))
end
function CF:GetComponents() local r = self.r; return self.p[1], self.p[2], self.p[3], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9] end
function CF:Inverse()
	local r = self.r
	local t = { r[1], r[4], r[7], r[2], r[5], r[8], r[3], r[6], r[9] }
	local p = {}
	for i = 0, 2 do p[i + 1] = -(t[i * 3 + 1] * self.p[1] + t[i * 3 + 2] * self.p[2] + t[i * 3 + 3] * self.p[3]) end
	return cf(p, t)
end
-- The inverse of Angles: R = Rx(a) Ry(b) Rz(c).
function CF:ToEulerAnglesXYZ()
	local r = self.r
	return math.atan2(-r[6], r[9]), math.asin(math.clamp(r[3], -1, 1)), math.atan2(-r[2], r[1])
end
CFrame = {
	new = function(x, y, z, ...) local r = { ... }; return cf({ x or 0, y or 0, z or 0 }, #r == 9 and r or { 1, 0, 0, 0, 1, 0, 0, 0, 1 }) end,
	Angles = function(x, y, z)
		local cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
		local rx = { 1, 0, 0, 0, cx, -sx, 0, sx, cx }
		local ry = { cy, 0, sy, 0, 1, 0, -sy, 0, cy }
		local rz = { cz, -sz, 0, sz, cz, 0, 0, 0, 1 }
		return cf({ 0, 0, 0 }, mul(mul(rx, ry), rz))
	end,
}
-- Instances: children in insertion order.
local Inst = {}
Inst.__index = function(t, k)
	if k == "Parent" then return rawget(t, "_parent") end
	return Inst[k]
end
Inst.__newindex = function(t, k, v)
	if k == "Parent" then rawset(t, "_parent", v); table.insert(v._kids, t) else rawset(t, k, v) end
end
function Inst:FindFirstChild(n) for _, c in ipairs(self._kids) do if c.Name == n then return c end end end
function Inst:GetChildren() return table.clone(self._kids) end
function Inst:GetKeyframes() return table.clone(self._kids) end
function Inst:IsA(c) return self.ClassName == c end
Instance = { new = function(c)
	local o = { ClassName = c, Name = c, _kids = {} }
	-- A Pose's defaults (the path's unweighted parents keep them).
	if c == "Pose" then o.CFrame = CFrame.new(); o.Weight = 1; o.EasingStyle = Enum.PoseEasingStyle.Linear; o.EasingDirection = Enum.PoseEasingDirection.In end
	return setmetatable(o, Inst)
end }
local FA = { paths = function() return PATHS end }
local realRequire = require
require = function(m) if type(m) == "table" then return m end return realRequire(m) end
script = { Parent = { FishingAnims = FA } }


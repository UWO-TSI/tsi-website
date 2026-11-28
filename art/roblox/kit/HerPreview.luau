-- Review harness for her clips (lane body-2m), ReplicatedStorage.HerPreview in Studio. In a playtest, from the Client:
--   local P = require(game.ReplicatedStorage.HerPreview).setup()   -- builds BodyAnims on Workspace.BodyClips.Her2m
--   P.cam(offset, lookOffset)  P.play(name, fade, speed)  P.jump(heavy)
-- It hides the fishing scene and the kit's stand-in rig on this client, parks the player's own character out of shot,
-- and holds a scripted camera every frame (the player camera resets it otherwise).
local P = {}
local RunService = game:GetService("RunService")

function P.setup()
	for _, n in { "FishingCam" } do local f = workspace:FindFirstChild(n); if f then f.Parent = game.ReplicatedStorage end end
	local old = workspace.BodyClips:FindFirstChild("Her"); if old then old.Parent = game.ReplicatedStorage end
	local me = game.Players.LocalPlayer.Character
	if me then me:PivotTo(CFrame.new(0, 300, 600)) end
	local rig = workspace.BodyClips:WaitForChild("Her2m")
	local seqs = require(game.ReplicatedStorage.BodyAnims).build(rig)
	local animator = rig.Humanoid:FindFirstChildOfClass("Animator") or Instance.new("Animator", rig.Humanoid)
	local KSP = game:GetService("KeyframeSequenceProvider")
	P.rig, P.tracks, P.base = rig, {}, rig.HumanoidRootPart.CFrame
	for name, ks in seqs do
		local a = Instance.new("Animation")
		a.AnimationId = KSP:RegisterKeyframeSequence(ks)
		P.tracks[name] = animator:LoadAnimation(a)
	end
	pcall(function() RunService:UnbindFromRenderStep("HerCam") end)
	RunService:BindToRenderStep("HerCam", Enum.RenderPriority.Last.Value + 10, function()
		if P.camCF then
			local c = workspace.CurrentCamera
			c.CameraType = Enum.CameraType.Scriptable; c.FieldOfView = 40; c.CFrame = P.camCF
		end
	end)
	return P
end

-- The camera at the rig's root + offset, looking at root + look.
function P.cam(offset, look)
	local p = P.base.Position
	P.camCF = CFrame.lookAt(p + offset, p + (look or Vector3.zero))
end

function P.play(name, fade, speed)
	for n, t in P.tracks do if n ~= name and t.IsPlaying then t:Stop(fade or 0.3) end end
	local t = P.tracks[name]
	t:Play(fade or 0.3); t:AdjustSpeed(speed or 1)
	P.cur = t
	return t
end

-- A jump as the game plays one: Jump, then Air posed by its phase over the flight (the root raised on an arc), then
-- Land (or LandHeavy) and back to Idle.
function P.jump(heavy)
	local hrp = P.rig.HumanoidRootPart
	P.play("Jump", 0.08); task.wait(0.13)
	local air = P.play("Air", 0.06); air:AdjustSpeed(0)
	local T, h, t0 = heavy and 1.1 or 0.7, heavy and 4 or 2.2, os.clock()
	while os.clock() - t0 < T do
		local u = (os.clock() - t0) / T
		air.TimePosition = math.min(0.999, u)
		hrp.CFrame = P.base + Vector3.new(0, 4 * h * u * (1 - u), 0)
		RunService.RenderStepped:Wait()
	end
	hrp.CFrame = P.base
	P.play(heavy and "LandHeavy" or "Land", 0.05)
	task.wait(heavy and 0.53 or 0.27)
	P.play("Idle", 0.3)
end

return P

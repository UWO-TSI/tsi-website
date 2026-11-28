local seqs = M.build({})
local names = {}
for name in pairs(seqs) do table.insert(names, name) end
table.sort(names)
for _, name in ipairs(names) do
	local ks, s, n = seqs[name], 0, 0
	local function walk(p) for _, c in ipairs(p._kids) do if c.ClassName == "Pose" then if c.Weight > 0 then for _, v in ipairs({ c.CFrame:GetComponents() }) do s += v end; n += 1 end; walk(c) end end end
	for _, kf in ipairs(ks._kids) do walk(kf) end
	print(string.format("--SUM %s keys %d poses %d sum %.6f", name, #ks._kids, n, s))
	print("<!--CLIP " .. name .. "-->")
	print(M.toXml(ks))
end

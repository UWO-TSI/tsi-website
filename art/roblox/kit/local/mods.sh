#!/bin/zsh
# The kit's modules wrapped as Studio has them under ReplicatedStorage (script.Parent.<Name>), in load order, after
# head.luau's mocks: export.sh and run.sh both start from this.
K="${0:A:h}"
cat "$K/head.luau"
for m in HerRig HerIK HerLoco HerFish HerTools RaidenData HerRaiden HerTech; do echo "script.Parent.$m = (function()"; cat "$K/../$m.luau"; echo 'end)()'; done

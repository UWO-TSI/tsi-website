#!/bin/zsh
# run.sh <file.luau>: a scratch Luau file run against the kit's modules (script.Parent.HerIK etc.), as in Studio.
set -eu
K="${0:A:h}"; T=$(mktemp -d)
{ zsh "$K/mods.sh"; cat "$1"; } > "$T/all.luau"
luau "$T/all.luau"; rm -rf "$T"

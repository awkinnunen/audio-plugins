#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/../.."
w=build/arm-profile
zig=${ZIG:-../a-stretch/build/toolchain/zig-x86_64-linux-0.17.1/zig}
if [[ ! -x "$zig" ]];then zig=zig;fi
sed '/end_block(&bank,n);/d' preview/bridge.c >"$w/math/bridge.c"
for tag in current gain log both short table;do
    extra=()
    if [[ $tag == table ]];then extra=(-DAALLOKKO_TABLE_MATH);fi
    "$zig" cc -target wasm32-wasi -mexec-model=reactor -std=c11 -O3 -ffp-contract=off -fno-math-errno \
        -Iinclude "-I$w/$tag/src" -Iprofilointi/math -I"$w/math" "${extra[@]}" -Wl,--strip-all \
        -Wl,--export=control_count -Wl,--export=analysis_input -Wl,--export=analyse_frame \
        -Wl,--export=init -Wl,--export=meters -Wl,--export=configure -Wl,--export=run -Wl,--export=clear_levels \
        "$w/math/bridge.c" -o "$w/$tag/model.wasm"
done
nice -n 10 node profilointi/math/web.cjs

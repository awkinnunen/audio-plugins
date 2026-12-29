#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
zig=${ZIG:-../a-stretch/build/toolchain/zig-x86_64-linux-0.17.1/zig}
if [[ ! -x "$zig" ]];then zig=zig;fi
mkdir -p build dist
python3 -B tools/ports.py
build_wasm() {
    local output=$1
    shift
    "$zig" cc "$@" -target wasm32-wasi -mexec-model=reactor -std=c11 -O3 -ffp-contract=off -fno-math-errno \
    -Iinclude -Isrc -Wl,--export=luode_init -Wl,--export=luode_run -Wl,--export=luode_display -Wl,--strip-all \
    -Wl,--export=luode_bins -Wl,--export=luode_frame \
    -Wl,--export=luode_split -Wl,--export=luode_samples -Wl,--export=luode_coarse -Wl,--export=luode_analyse \
    preview/bridge.c -o "$output"
}
build_wasm build/luode.wasm -msimd128
build_wasm build/luode-scalar.wasm
python3 -B preview/package.py

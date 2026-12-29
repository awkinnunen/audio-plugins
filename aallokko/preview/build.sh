#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
zig=${ZIG:-../a-stretch/build/toolchain/zig-x86_64-linux-0.17.1/zig}
if [[ ! -x "$zig" ]];then zig=zig;fi
mkdir -p build dist
python3 -B tools/ports.py
level_flags=()
case ${WASM_MATH:-table} in
    table) level_flags+=(-DAALLOKKO_TABLE_MATH) ;;
    libm) ;;
    *) echo "Use WASM_MATH=table or libm" >&2; exit 1 ;;
esac
build_model() {
 local output=$1
 shift
 "$zig" cc -target wasm32-wasi -mexec-model=reactor -std=c11 -O3 -ffp-contract=off -fno-math-errno "${level_flags[@]}" "$@" \
 -Iinclude -Isrc -Wl,--strip-all \
 -Wl,--export=control_count -Wl,--export=guard_hit -Wl,--export=set_guard \
 -Wl,--export=analysis_input -Wl,--export=analyse_frame -Wl,--export=init -Wl,--export=meters -Wl,--export=configure -Wl,--export=run -Wl,--export=clear_levels \
 preview/bridge.c -o "$output"
}
build_model build/model.wasm -msimd128
build_model build/model-scalar.wasm
python3 -B preview/pack.py
python3 -B preview/pack.py --tuning

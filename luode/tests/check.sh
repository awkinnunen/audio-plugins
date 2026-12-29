#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cross="$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc"
if [[ ! -x "$cross" ]]; then cross=aarch64-linux-gnu-gcc; fi
arm=${CC_ARM:-$cross}
cc=${CC:-gcc}
export SYSROOT=$("$arm" -print-sysroot)
export QEMU=${QEMU:-"$tools/qemu/usr/bin/qemu-aarch64"}
export NODE_PATH=${NODE_PATH:-"$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"}
export PYTHONPATH="${PYTHONPATH:-}:$PWD/../.audio-tools/py"
export OPENBLAS_NUM_THREADS=1
checker=${BUNDLE_CHECKER:-$HOME/.codex/skills/mod-dwarf/scripts/check_bundle.py}
bin=LuodeEQ.lv2/luode.so
./build.sh
python3 -B tests/install.py
archive=dist/Luode-EQ-0.9.4-Dwarf.tar.gz
python3 -B "$checker" --sdk --json "$archive" >build/bundle.json
mkdir -p build/unpacked
rm -rf build/unpacked/LuodeEQ.lv2
tar -xzf "$archive" -C build/unpacked
diff -r build/{dwarf,unpacked}/LuodeEQ.lv2
LV2_PATH="$PWD/build/native" "${LV2INFO:-$tools/lilv/usr/bin/lv2info}" \
    urn:plugarikehitys:luode-eq-stereo >build/lv2info.txt
test "$(grep -c 'Port [0-9].*:' build/lv2info.txt)" = 324
echo "PASS bundle and LV2 discovery, 324 ports"
"${CXX:-g++}" -Isrc -std=gnu++17 -O2 tests/reference.cpp -o build/ref
build/ref
flags=(-Iinclude -Isrc -std=c11 -Wall -Wextra -Werror)
"$cc" "${flags[@]}" -O3 -ffp-contract=off tests/steady.c -lm -o build/steady
build/steady
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 -ffp-contract=off tests/steady.c -lm -o build/steady-arm
"$QEMU" -L "$SYSROOT" build/steady-arm
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 -ffp-contract=off -DLUODE_SCALAR_LP tests/steady.c -lm -o build/steady-scalar-arm
"$QEMU" -L "$SYSROOT" build/steady-scalar-arm
"$cc" "${flags[@]}" -O2 -ffp-contract=off tests/async_scope.c -pthread -lm -o build/async-scope
build/async-scope
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 -ffp-contract=off tests/async_scope.c -pthread -lm -o build/async-scope-arm
"$QEMU" -L "$SYSROOT" build/async-scope-arm
san=(-O1 -g -fno-omit-frame-pointer -fsanitize=address,undefined -fno-sanitize-recover=all)
"$cc" "${flags[@]}" "${san[@]}" -shared -fPIC src/plugin.c -lm -o build/san.so
"$cc" "${flags[@]}" "${san[@]}" tests/host.c -no-pie -ldl -lm -o build/san-test
build/san-test build/san.so
"$cc" "${flags[@]}" -O3 tests/host.c -ldl -lm -o build/host
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 tests/host.c -ldl -lm -o build/host-arm
build/host "build/native/$bin"
build/host "build/native/$bin" bench
"$QEMU" -L "$SYSROOT" build/host-arm "build/unpacked/$bin"
python3 -B tests/audio.py "build/native/$bin" "build/unpacked/$bin"
python3 -B tests/automatic.py "build/native/$bin" "build/unpacked/$bin"
python3 -B tests/speed.py "build/native/$bin" "build/unpacked/$bin"
python3 -B tests/tilt.py "build/native/$bin" "build/unpacked/$bin"
python3 -B tests/bands.py "build/native/$bin" "build/unpacked/$bin"
"$cc" "${flags[@]}" -O3 tests/spectrum_bench.c -ldl -lm -o build/spectrum-bench
python3 -B tests/spectrum.py "build/native/$bin" "build/unpacked/$bin"
prior=build/previous/0.9.3
if [[ ! -d "$prior" ]]; then prior=build/previous/0.9.2; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.8.0; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.7.1; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.7.0; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.6.0; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.5.0; fi
if [[ ! -d "$prior" ]]; then prior=build/previous/0.4.1; fi
if [[ -f "$prior/luode.so" ]]; then
    "$cc" "${flags[@]}" -O3 tests/compare.c -ldl -o build/compare
    echo "Differential test, native"
    build/compare "$prior/luode.so" "build/native/$bin"
fi
if [[ -f "$prior/luode-arm.so" ]]; then
    "$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 tests/compare.c -ldl -o build/compare-arm
    echo "Differential test, ARM64 (QEMU)"
    "$QEMU" -L "$SYSROOT" build/compare-arm "$prior/luode-arm.so" "build/unpacked/$bin"
fi
scan=${MOD_SCANNER:-../Bass-Filter-EQ/build/checker}
if [[ -f "$scan/modtools/utils.py" ]]; then
    LV2_PATH="$PWD/build/unpacked" PYTHONPATH="$scan:$tools/mod-ui:$PYTHONPATH" python3 -B tests/mod_scan.py
    export MOD_SCAN="$PWD/build/mod-info.json"
fi
node tests/scope.cjs
node tests/gui.cjs build/unpacked/LuodeEQ.lv2
if [[ -n ${ZIG:-} || -x ../a-stretch/build/toolchain/zig-x86_64-linux-0.17.1/zig ]] || command -v zig >/dev/null; then
    ./preview/build.sh
    node tests/worklet.cjs
    node tests/preview.cjs
fi

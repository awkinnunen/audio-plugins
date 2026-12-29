#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cross="$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc"
if [[ ! -x "$cross" ]]; then cross=aarch64-linux-gnu-gcc; fi
arm=${CC_ARM:-$cross}
cc=${CC:-gcc}
qemu=${QEMU:-$tools/qemu/usr/bin/qemu-aarch64}
sysroot=${SYSROOT:-$("$arm" -print-sysroot)}
export NODE_PATH="${NODE_PATH:-$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules}"
export PYTHONPATH="${PYTHONPATH:-}:$PWD/../.audio-tools/py"
export OPENBLAS_NUM_THREADS=1
checker=${BUNDLE_CHECKER:-$HOME/.codex/skills/mod-dwarf/scripts/check_bundle.py}
bin=AallokkoDynamicsShaper.lv2/aallokko.so
prefix=dist/Aallokko-Dynamics-Shaper-0.3.3
./build.sh
mkdir -p build/unpacked build/unpacked-linux
tar -xzf "$prefix-Dwarf.tar.gz" -C build/unpacked
tar -xzf "$prefix-Linux-x86_64.tar.gz" -C build/unpacked-linux
flags=(-Iinclude -Isrc -std=c11 -Wall -Wextra -Werror)
"$cc" "${flags[@]}" -O2 -ffp-contract=off tests/async_scope.c -pthread -lm -o build/async-scope
build/async-scope
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 -ffp-contract=off tests/async_scope.c -pthread -lm -o build/async-scope-arm
"$qemu" -L "$sysroot" build/async-scope-arm
"$cc" "${flags[@]}" -O3 tests/host.c -ldl -lm -o build/host
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 tests/host.c -ldl -lm -o build/host-arm
levels=(-O3 -fno-math-errno -ffp-contract=off -DAALLOKKO_TABLE_MATH)
"$cc" "${flags[@]}" "${levels[@]}" tests/levels.c -lm -o build/levels
"$arm" "${flags[@]}" "${levels[@]}" -mcpu=cortex-a35 tests/levels.c -lm -o build/levels-arm
build/levels
"$qemu" -L "$sysroot" -cpu cortex-a35 build/levels-arm
"$cc" "${flags[@]}" -O3 -fno-math-errno -ffp-contract=off -DAALLOKKO_BASE2_MATH tests/levels.c -lm -o build/levels-base2
build/levels-base2
"$cc" "${flags[@]}" -O3 -fno-math-errno -ffp-contract=off -DAALLOKKO_BASE2_MATH tests/idle.c -lm -o build/idle
"$arm" "${flags[@]}" "${levels[@]}" -mcpu=cortex-a35 tests/idle.c -lm -o build/idle-arm
build/idle
"$qemu" -L "$sysroot" -cpu cortex-a35 build/idle-arm
native="build/unpacked-linux/$bin"
target="build/unpacked/$bin"
"$cc" "${flags[@]}" -O3 tests/guard-lv2.c -ldl -lm -o build/guard-test
"$arm" "${flags[@]}" -O3 -mcpu=cortex-a35 tests/guard-lv2.c -ldl -lm -o build/guard-arm
build/guard-test "$native"
"$qemu" -L "$sysroot" build/guard-arm "$target"
python3 -B tests/track.py "$native" "$qemu" -L "$sysroot" build/host-arm "$target"
if [[ ${RENDER:-0} == 1 ]]; then
    node tests/gui.cjs lv2 --render
    ./build.sh
    tar -xzf "$prefix-Dwarf.tar.gz" -C build/unpacked
    tar -xzf "$prefix-Linux-x86_64.tar.gz" -C build/unpacked-linux
fi
previous=dist/Aallokko-Dynamics-Shaper-0.3.1-Dwarf.tar.gz
python3 -B "$checker" --sdk --json "$prefix-Dwarf.tar.gz" >build/bundle.json
if [[ -f $previous ]];then
    python3 -B "$checker" --sdk --json --previous "$previous" "$prefix-Dwarf.tar.gz" >build/compatibility.json || test "$?" = 2
    python3 - <<'CHECK'
import json
from pathlib import Path
report=json.loads(Path("build/compatibility.json").read_text())
# Legacy controls only change their Makeup lower bound. Keep every legacy dB value and default.
expected={f"b{i}_makeup minimum ['0'] → ['-30']" for i in range(1,13)}
expected.update({'Uusi valinnainen portti guard','Uusi valinnainen portti guard_active'})
assert set(report["review"])==expected,report["review"]
assert report["lv2"]==[8,2] and report["previous"]["lv2"] in ([6,2],[6,4])
assert len(report["ports"])==249
print("PASS 247 stable port indices and defaults, 12 Makeup lower bounds extended, Guard and Guard active appended")
CHECK
fi
diff -r build/{dwarf,unpacked}/AallokkoDynamicsShaper.lv2
diff -r build/{native,unpacked-linux}/AallokkoDynamicsShaper.lv2
LV2_PATH="$PWD/build/unpacked-linux" "${LV2INFO:-$tools/lilv/usr/bin/lv2info}" \
    urn:plugarikehitys:aallokko-dynamics-shaper >build/lv2info.txt
test "$(grep -c 'Port [0-9].*:' build/lv2info.txt)" = 249
echo "PASS bundle and LV2 discovery, 249 ports"
build/host "$native"
build/host "$native" bench | tee build/bench.txt
"$qemu" -L "$sysroot" build/host-arm "$target"
san=(-O1 -g -fno-omit-frame-pointer -fsanitize=address,undefined -fno-sanitize-recover=all)
"$cc" "${flags[@]}" "${san[@]}" -shared -fPIC src/plugin.c -lm -o build/san.so
"$cc" "${flags[@]}" "${san[@]}" tests/host.c -no-pie -ldl -lm -o build/san-test
build/san-test build/san.so
"$cc" "${flags[@]}" "${san[@]}" -DAALLOKKO_TABLE_MATH -ffp-contract=off -shared -fPIC src/plugin.c -lm -o build/san-table.so
build/san-test build/san-table.so
"$cc" "${flags[@]}" "${san[@]}" -DAALLOKKO_BASE2_MATH -ffp-contract=off -shared -fPIC src/plugin.c -lm -o build/san-base2.so
build/san-test build/san-base2.so
LV2_PATH="$PWD/build/unpacked" PYTHONPATH="${MOD_SCAN_PATH:-../Bass-Filter-EQ/build/checker:$tools/mod-ui}" python3 -B tests/mod_scan.py
MOD_SCAN=build/mod-info.json node tests/gui.cjs build/unpacked/AallokkoDynamicsShaper.lv2
./preview/build.sh
node tests/check-model.cjs
node tests/worklet.cjs
node tests/check.cjs
node tests/tuning.cjs
node tests/guard.cjs

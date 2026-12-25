#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
w=build/arm-profile
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
q=${QEMU:-$tools/qemu/usr/bin/qemu-aarch64}
cc=${CC_ARM:-$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc}
sysroot=${SYSROOT:-$("$cc" -print-sysroot)}
flags=(-std=c11 -O3 -Iinclude -Isrc -Wall -Wextra -Werror)
"$cc" "${flags[@]}" -mcpu=cortex-a35 tests/host.c -ldl -lm -o "$w/test-arm"
gcc "${flags[@]}" tests/host.c -ldl -lm -o "$w/test-native"
"$w/test-native" "$w/combined/native.so" > "$w/test-native.log"
nice -n 10 "$q" -R 2G -cpu cortex-a35 -L "$sysroot" "$w/test-arm" "$w/combined/ship.so" > "$w/test-arm.log"
san=(-std=c11 -O1 -Wall -Wextra -Werror -Iinclude -I"$w/combined/src" -g -fno-omit-frame-pointer -fno-sanitize-recover=all -ffp-contract=off -fsanitize=address,undefined)
gcc "${san[@]}" -shared -fPIC "$w/combined/src/plugin.c" -lm -o "$w/test-san.so"
gcc "${san[@]}" -no-pie tests/host.c -ldl -lm -o "$w/test-san"
"$w/test-san" "$w/test-san.so" >"$w/test-san.log"
for tag in combined opt common cfir pair; do
    for f in "$w/$tag"/*.raw;do cmp "$w/base/${f##*/}" "$f";done
done
nice -n 10 python3 -B profilointi/native.py | tee "$w/native.log"

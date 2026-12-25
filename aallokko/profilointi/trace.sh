#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
dir=build/arm-profile
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
q=${QEMU:-$tools/qemu/usr/bin/qemu-aarch64}
cross=${CC_ARM:-$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc}
sysroot=${SYSROOT:-$("$cross" -print-sysroot)}
variant=$dir/$1
shift
for name in "$@"; do
    nice -n 10 "$q" -R 2G -cpu cortex-a35 -L "$sysroot" -d in_asm,exec,nochain \
        "$dir/runner" "$variant/ship.so" 256 48000 <"$dir/$name.in" 2>&1 >"$variant/$name.raw" | \
        nice -n 10 "$dir/blocks" 16 >"$variant/$name.trace"
    test "$(wc -c <"$variant/$name.raw")" -eq $((32*(512+64+39)*4))
    awk '/^B /{s+=$3;n++}END{if(n!=16)exit 1;print FILENAME,s/4096}' "$variant/$name.trace"
done

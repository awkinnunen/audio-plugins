#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Build the Duo (ARMv7 hard-float) and Duo X (AArch64) from the Dwarf staging tree.
set -euo pipefail
cd "$(dirname "$0")/.."
./build.sh
work=$(mktemp -d "$PWD/build/other-mod.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cross="$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc"
if [[ ! -x "$cross" ]]; then cross=aarch64-linux-gnu-gcc; fi
cp -R build/dwarf/AallokkoDynamicsShaper.lv2 "$work/"
for platform in Duo Duo-X; do
    if [[ $platform == Duo ]]; then
        compiler=("${ZIG:-zig}" cc -target arm-linux-gnueabihf.2.23 -mcpu=cortex_a7)
    else
        compiler=("${CC_ARM:-$cross}" -mcpu=cortex-a53)
    fi
    "${compiler[@]}" -std=c11 -O3 -DMOD_ASYNC_SCOPE -pthread -DAALLOKKO_TABLE_MATH -fno-math-errno -ffp-contract=off -Iinclude -Isrc -fPIC -shared \
        -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro -s src/plugin.c -lm -o "$work/AallokkoDynamicsShaper.lv2/aallokko.so"
    archive=dist/Aallokko-Dynamics-Shaper-0.3.3-$platform.tar.gz
    tar --sort=name --owner=0 --group=0 --mtime=@0 --mode='u+rwX,go+rX,go-w' \
        -C "$work" -cf - AallokkoDynamicsShaper.lv2 | gzip -n >"$work/bundle.tar.gz"
    mv "$work/bundle.tar.gz" "$archive"
    sha256sum "$archive"
done

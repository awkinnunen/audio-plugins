#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
prefix=Aallokko-Dynamics-Shaper-0.3.3
python3 -B tools/source.py
mkdir -p build
work=$(mktemp -d "$PWD/build/rebuild.XXXXXXXX")
unzip -q "dist/$prefix-source.zip" -d "$work"
export DWARF_TOOLS="${DWARF_TOOLS:-$PWD/../PunkXros_LSTM/Builds/dwarf-tools}"
export ZIG="${ZIG:-$PWD/../a-stretch/build/toolchain/zig-x86_64-linux-0.17.1/zig}"
(
    cd "$work/$prefix"
    ./build.sh
    ./preview/build.sh
)
for suffix in -Dwarf.tar.gz -Dwarf.pyz -Linux-x86_64.tar.gz; do
    cmp "dist/$prefix$suffix" "$work/$prefix/dist/$prefix$suffix"
    echo "PASS rebuilt $prefix$suffix"
done
# The offline browser demos keep their own release version.
for page in Aallokko-Dynamics-Shaper-0.3.3{,-Detector}.html; do
    cmp "dist/$page" "$work/$prefix/dist/$page"
    echo "PASS rebuilt $page"
done
(cd dist && sha256sum "$prefix"* >SHA256SUMS && sha256sum --check SHA256SUMS)

#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
testdir=$(mktemp -d "$PWD/build/desktop/test.XXXXXXXX")
trap 'rm -rf -- "$testdir"' EXIT
for fmt in LV2 VST3; do
    unzip -qq "dist/Luode-EQ-0.9.4-Linux-x86_64-$fmt.zip" -d "$testdir/$fmt"
done
grep -q 'lv2:minorVersion 16 ; lv2:microVersion 12 ;' "$testdir/LV2/LuodeEQ.lv2/luode.ttl"
for so in "$testdir"/LV2/*.lv2/*.so "$testdir"/VST3/*.vst3/Contents/x86_64-linux/*.so; do
    ldd -r "$so" > "$testdir/dependencies"
    if grep -E "not found|undefined symbol" "$testdir/dependencies";then exit 1;fi
done
flags=(-Iinclude -Isrc -Ibuild/desktop -O2 -Wall -Wextra -Werror)
"${CC:-cc}" -std=c11 "${flags[@]}" tests/host.c -ldl -lm -o "$testdir/host"
"$testdir/host" "$testdir/LV2/LuodeEQ.lv2/luode.so"
"${CC:-cc}" -std=c11 "${flags[@]}" desktop/visibility.c -lm -o "$testdir/check"
"$testdir/check"
"${CC:-cc}" -std=c11 "${flags[@]}" desktop/detail-test.c -lm -o "$testdir/detail"
"$testdir/detail"
"${CC:-cc}" -std=c11 "${flags[@]}" -ffp-contract=off desktop/async-detail-test.c -pthread -lm -o "$testdir/async-detail"
"$testdir/async-detail"
"${CXX:-c++}" -std=c++17 "${flags[@]}" desktop/panel-test.cpp $(pkg-config --cflags --libs cairo) -o "$testdir/panel"
"$testdir/panel"

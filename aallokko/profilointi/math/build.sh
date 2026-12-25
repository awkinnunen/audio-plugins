#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/../.."
w=build/arm-profile
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cc=${CC_ARM:-$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc}
arm=${cc%-gcc}
mkdir -p "$w/math"
python3 -B profilointi/math/tables.py >"$w/math/tables.h"
for tag in ${VARIANTS:-current gain log both short table};do
    [[ $tag =~ ^(current|gain|log|both|short|table)$ ]]
    dir=$w/$tag
    mkdir -p "$dir"
    if [[ $tag == table ]];then
        cp -R src "$dir/"
        patch -s -d "$dir" -p1 <profilointi/math/no-idle.patch
    else
        cp -R "$w/combined/src" "$dir/"
    fi
    file=$dir/src/engine.h
    if [[ $tag != current && $tag != table ]];then
        sed -i '/^#include "util.h"$/a #include "model.h"' "$file"
    fi
    if [[ $tag == short ]];then sed -i '1i #define SHORT_POLY' "$file";fi
    if [[ $tag == gain || $tag == both || $tag == short ]];then
        grep -q '1.f:lin(d);' "$file"
        sed -i 's/1.f:lin(d);/1.f:trial_gain(d);/' "$file"
    fi
    if [[ $tag == log || $tag == both || $tag == short ]];then
        grep -q 'd=db(amplitude)-' "$file"
        sed -i 's/d=db(amplitude)-/d=trial_db(amplitude)-/' "$file"
    fi
    flags=(-std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off -Iinclude "-I$dir/src" -Iprofilointi/math "-I$w/math" -fPIC -shared -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro)
    if [[ $tag == table ]];then flags+=(-DAALLOKKO_TABLE_MATH);fi
    "$cc" -mcpu=cortex-a35 "${flags[@]}" -g "$dir/src/plugin.c" -lm -o "$dir/debug.so"
    "$cc" -mcpu=cortex-a35 "${flags[@]}" -s "$dir/src/plugin.c" -lm -o "$dir/ship.so"
    gcc "${flags[@]}" -DAALLOKKO_SCALAR_SPLIT -s "$dir/src/plugin.c" -lm -o "$dir/native.so"
    for target in ship debug; do
        "$arm-objcopy" -j .text -O binary "$dir/$target.so" "$dir/$target.text"
    done
    cmp "$dir/ship.text" "$dir/debug.text"
    sha256sum "$dir/ship.so"
done
for target in native ship;do
    cmp "$w/current/$target.so" "$w/combined/$target.so"
done

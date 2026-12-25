#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
w=build/arm-profile
mkdir -p "$w/base"
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cc=${CC_ARM:-$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc}
arm=${cc%-gcc}
stem=Aallokko-Dynamics-Shaper-0.2.0
root="$w/base/$stem"
unzip -qo "dist/$stem-source.zip" -d "$w/base"
python3 -B "$root/tools/ports.py"
cp "$root/build/schema.json" "$w/schema.json"
for platform in Dwarf Linux-x86_64;do
    name=ship
    if [[ $platform != Dwarf ]];then name=native;fi
    tar -xOzf "dist/$stem-$platform.tar.gz" AallokkoDynamicsShaper.lv2/aallokko.so >"$w/base/$name.so"
done
"$cc" -no-pie -Iinclude -Isrc -std=c11 -O3 -mcpu=cortex-a35 profilointi/runner.c -ldl -lm -o "$w/runner"
gcc -no-pie -Iinclude -Isrc -std=c11 -O3 profilointi/runner.c -ldl -lm -o "$w/native"
gcc -std=c11 -Wall -Wextra -Werror -O3 profilointi/blocks.c -o "$w/blocks"
for tag in base "$@"; do
    dir="$w/$tag"
    [[ $tag =~ ^(base|cfir|common|pair|opt|combined)$ ]]
    mkdir -p "$dir"
    cp -R "$root/src" "$dir/"
    case $tag in
        cfir) sed -i 's/^#if defined(__aarch64__)$/#if 0/' "$dir/src/spectrum.h" ;;
        base) ;;
        common|pair)
            patch -s -d "$dir" -p1 <profilointi/controls/common.patch
            if [[ $tag == pair ]];then patch -s -d "$dir" -p1 <profilointi/controls/pair.patch;fi ;;
        opt|combined) patch -s -d "$dir" -p1 <"profilointi/$tag.patch" ;;
        *) echo "Invalid build" >&2;exit 1 ;;
    esac
    flags=(-std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off "-I$root/include" "-I$dir/src" -fPIC -shared -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro)
    "$cc" -mcpu=cortex-a35 "${flags[@]}" -g "$dir/src/plugin.c" -lm -o "$dir/debug.so"
    if [[ $tag != base ]];then
        "$cc" -mcpu=cortex-a35 "${flags[@]}" -s "$dir/src/plugin.c" -lm -o "$dir/ship.so"
        gcc "${flags[@]}" -s "$dir/src/plugin.c" -lm -o "$dir/native.so"
    fi
    for target in ship debug; do
        "$arm-objcopy" -j .text -O binary "$dir/$target.so" "$dir/$target.text"
    done
    cmp "$dir/ship.text" "$dir/debug.text"
    sha256sum "$dir/ship.so"
    if [[ $tag == combined && -f "$w/opt/ship.so" ]];then
        "$cc" -mcpu=cortex-a35 "${flags[@]}" -s -DAALLOKKO_SCALAR_SPLIT "$dir/src/plugin.c" -lm -o "$dir/fallback.so"
        cmp "$dir/fallback.so" "$w/opt/ship.so"
        cmp "$dir/native.so" "$w/opt/native.so"
    fi
done

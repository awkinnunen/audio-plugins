#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")"
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cross="$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc"
if [[ ! -x "$cross" ]]; then cross=aarch64-linux-gnu-gcc; fi
mkdir -p build dist
python3 -B tools/ports.py
python3 -B tools/panel.py
# Keep the verified MOD images in the bundle. Re-render them as needed with
# node tests/gui.cjs lv2 --render after capturing the meter data.
platforms=(native dwarf)
bundle=AallokkoDynamicsShaper.lv2
prefix=dist/Aallokko-Dynamics-Shaper-0.3.3
stage=$(mktemp -d "$PWD/build/stage.XXXXXXXX")
for platform in "${platforms[@]}"; do
    cc=("${CC:-gcc}")
    label=Linux-x86_64
    if [[ $platform == dwarf ]]; then
        cc=("${CC_ARM:-$cross}" -mcpu=cortex-a35 -DMOD_ASYNC_SCOPE -pthread)
        # A/B reference builds can use the toolchain's libm throughout.
        case ${DWARF_MATH:-table} in
            table) cc+=(-DAALLOKKO_TABLE_MATH) ;;
            libm) ;;
            *) echo "Use DWARF_MATH=table or libm" >&2; exit 1 ;;
        esac
        label=Dwarf
    else
        cc+=(-DMOD_ASYNC_SCOPE -pthread)
        case ${NATIVE_MATH:-base2} in
            base2) cc+=(-DAALLOKKO_BASE2_MATH) ;;
            libm) ;;
            *) echo "Use NATIVE_MATH=base2 or libm" >&2; exit 1 ;;
        esac
    fi
    dir="$stage/$platform/$bundle"
    mkdir -p "$dir/modgui" "build/$platform"
    flags=(-std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off -Iinclude -Isrc)
    link=(-shared -Wl,--no-undefined,-z,now,-z,relro -s)
    if [[ $platform == native && -n ${LV2_GLIBC:-} ]]; then
        # Keep the original LV2 baseline when the build host has newer pthread symbols.
        "${cc[@]}" "${flags[@]}" -fPIC -fvisibility=hidden -c src/plugin.c -o "$stage/aallokko.o"
        "${ZIG:-zig}" cc -target "x86_64-linux-gnu.$LV2_GLIBC" -mcpu=baseline -pthread "${link[@]}" \
            "$stage/aallokko.o" -lm -o "$dir/aallokko.so"
    else
        "${cc[@]}" "${flags[@]}" -fPIC -fvisibility=hidden "${link[@]}" src/plugin.c -lm -o "$dir/aallokko.so"
    fi
    cp CREDITS.md COPYING LV2-NOTICE.txt "$dir/"
    cp lv2/{manifest.ttl,aallokko.ttl,modgui.ttl,presets.ttl} "$dir/"
    cp lv2/modgui/{icon.html,style.css,editor.js,screenshot.png,thumbnail.png} "$dir/modgui/"
    cp -a "$dir" "build/$platform/"
    file="$prefix-$label.tar.gz"
    tar --sort=name --owner=0 --group=0 --mtime=@0 --mode='u+rwX,go+rX,go-w' \
        -C "$stage/$platform" -cf - "$bundle" | gzip -n >"$file"
    sha256sum "$file"
done
file="$prefix-Dwarf.tar.gz"
installer="$prefix-Dwarf.pyz"
python3 - "$file" "$stage/installer.pyz" <<'PY'
from pathlib import Path
from hashlib import sha256
import sys, zipfile
data = Path(sys.argv[1]).read_bytes()
with zipfile.ZipFile(sys.argv[2], "w") as archive:
    if 'P_GUARD =' in Path("include/ports.h").read_text():
        archive.writestr(zipfile.ZipInfo("guard"),b"8.2")
    for name, blob in [("__main__.py", Path("tools/installer.py").read_bytes()),
                       ("bundle.tar.gz",data), ("SHA256",sha256(data).hexdigest())]:
        archive.writestr(zipfile.ZipInfo(name),blob)
PY
python3 "$stage/installer.pyz" --check
mv "$stage/installer.pyz" "$installer"

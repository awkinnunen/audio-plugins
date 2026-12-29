#!/usr/bin/env bash
# Build the two architectures in separate, clean staging directories.
set -euo pipefail
cd "$(dirname "$0")"
tools=${DWARF_TOOLS:-../PunkXros_LSTM/Builds/dwarf-tools}
cross="$tools/aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc"
if [[ ! -x "$cross" ]]; then cross=aarch64-linux-gnu-gcc; fi
mkdir -p build dist
python3 -B tools/ports.py
stage=$(mktemp -d "$PWD/build/stage.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
bundle=LuodeEQ.lv2
for platform in native dwarf; do
    cc=("${CC:-gcc}")
    if [[ $platform == dwarf ]]; then cc=("${CC_ARM:-$cross}" -mcpu=cortex-a35 -DMOD_ASYNC_SCOPE -pthread); fi
    dir="$stage/$platform/$bundle"
    mkdir -p "$dir/modgui" "build/$platform"
    flags=(-std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off -Iinclude -Isrc)
    "${cc[@]}" "${flags[@]}" -fPIC -shared -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro -s \
        src/plugin.c -lm -o "$dir/luode.so"
    cp CREDITS.md COPYING "$dir/"
    cp lv2/{manifest.ttl,luode.ttl,modgui.ttl,presets.ttl,LV2-NOTICE.txt} "$dir/"
    cp lv2/modgui/{icon.html,style.css,editor.js,screenshot.png,thumbnail.png} "$dir/modgui/"
    rm -rf -- "build/$platform/$bundle"
    mv "$dir" "build/$platform/"
done
file=dist/Luode-EQ-0.9.4-Dwarf.tar.gz
tar --sort=name --owner=0 --group=0 --mtime=@0 --mode='u+rwX,go+rX,go-w' \
    -C build/dwarf -cf - "$bundle" | gzip -n >"$stage/bundle.tar.gz"
mv "$stage/bundle.tar.gz" "$file"
sha256sum "$file"
installer="${file%.tar.gz}.pyz"
python3 - "$file" "$stage/installer.pyz" <<'PY'
from pathlib import Path
from hashlib import sha256
import sys, zipfile
data = Path(sys.argv[1]).read_bytes()
with zipfile.ZipFile(sys.argv[2], "w") as archive:
    for name, blob in [("__main__.py", Path("tools/installer.py").read_bytes()),
                       ("bundle.tar.gz",data), ("SHA256",sha256(data).hexdigest())]:
        archive.writestr(zipfile.ZipInfo(name),blob)
PY
python3 "$stage/installer.pyz" --check
mv "$stage/installer.pyz" "$installer"

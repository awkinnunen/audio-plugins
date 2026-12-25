#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
prefix=dist/Aallokko-Dynamics-Shaper-0.3.1-Linux-x86_64
test -s "$prefix.tar.gz" || { echo "Run ./build.sh first" >&2; exit 1; }
python3 -B tools/ports.py
cmake -S desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release -DDPF_DIR="${DPF_DIR:-$PWD/dpf}"
cmake --build build/desktop --parallel "${JOBS:-3}" --target editor AallokkoDynamicsShaper-vst3
python3 -B desktop/package.py

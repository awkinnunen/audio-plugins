#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -B tools/ports.py
cmake -S desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release -DDPF_DIR="${DPF_DIR:-$PWD/dpf}"
cmake --build build/desktop --parallel "${JOBS:-2}" --target luode editor LuodeEQ-vst3
python3 -B desktop/package.py

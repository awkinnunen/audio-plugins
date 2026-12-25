#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Assumes a complete reference run (profilointi/run.sh), the default
# 0.2.1 packages and WebAssembly build. Results stay under build/.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PYTHONPATH="${PYTHONPATH:-}:$PWD/../.audio-tools/py"
export OPENBLAS_NUM_THREADS=1
w=build/arm-profile
test -s "$w/combined/debug.so"
test -s "$w/test-native"
test -s build/model.wasm
python3 -B profilointi/math/tables.py --release | cmp - src/level_tables.h
profilointi/math/build.sh
profilointi/trace.sh gain bass linked dual drums
profilointi/trace.sh log bass linked dual
for tag in both short;do
    profilointi/trace.sh "$tag" bass bass_fft drums linked linked_fft linked_late dual dual_late sweep
done
profilointi/trace.sh table bass bass_fft bass_late drums neutral linked linked_fft linked_late dual dual_late hits solo delta sweep bypass
python3 -B profilointi/math/results.py
nice -n 10 python3 -B profilointi/math/difference.py
python3 -B profilointi/math/linux.py
nice -n 10 python3 -B profilointi/native.py --math
nice -n 10 python3 -B profilointi/native.py --linux
profilointi/math/web.sh
nice -n 10 node profilointi/math/web.cjs --release
python3 -B profilointi/math/transients.py
profilointi/math/cost.sh
nice -n 10 python3 -B profilointi/math/final.py
nice -n 10 python3 -B profilointi/native.py --release
profilointi/math/idle.sh

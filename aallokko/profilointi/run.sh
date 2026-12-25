#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Reference the original Aallokko 0.2.0 archives. Only build/ changes.
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONPATH="${PYTHONPATH:-}:$PWD/../.audio-tools/py"
export OPENBLAS_NUM_THREADS=1
w=build/arm-profile
(cd dist && sha256sum --check SHA256SUMS-0.2.0)
profilointi/build.sh cfir common pair opt combined
python3 -B profilointi/cases.py
cases=(bass bass_fft bass_late drums neutral linked linked_fft linked_late dual dual_late hits solo delta sweep bypass)
for variant in base opt combined;do
    profilointi/trace.sh "$variant" "${cases[@]}"
done
profilointi/trace.sh cfir bass_fft linked_fft bass
profilointi/trace.sh common bass linked sweep dual bass_fft
profilointi/trace.sh pair bass linked
python3 -B profilointi/report.py base cfir common pair opt combined >"$w/report.log"
nice -n 10 python3 -B profilointi/null.py |tee "$w/null.log"
profilointi/verify.sh
sha256sum "$w"/{base,cfir,common,pair,opt,combined}/ship.so >"$w/hashes.txt"
cat "$w/summary.csv"

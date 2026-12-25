#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
cd "$(dirname "$0")/../.."
w=build/arm-profile
gcc -O3 -std=c11 -Iinclude -Isrc -Wall -Wextra -Werror profilointi/math/cost.c -ldl -lm -o "$w/math/cost"
gcc -std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off -Iinclude -I"$w/noenv/src" \
    -DAALLOKKO_BASE2_MATH -fPIC -shared -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro -s \
    "$w/noenv/src/plugin.c" -lm -o "$w/noenv/native.so"
core=$(python3 -c 'import os;print(max(os.sched_getaffinity(0)))')
{
    echo 'case,repeat,release,without_envelopes'
    for name in zero3 comp3 zero12 comp12;do
        nice -n 10 taskset -c "$core" "$w/math/cost" "$w/hybrid/native.so" "$w/noenv/native.so" "$name" <"$w/$name.in"
    done
} >"$w/math/cpu.csv"
python3 - <<'PY'
from statistics import median
import csv
rows=list(csv.DictReader(open('build/arm-profile/math/cpu.csv')))
for name in dict.fromkeys(r['case'] for r in rows):
    a,b=[median(float(r[k]) for r in rows if r['case']==name) for k in ['release','without_envelopes']]
    print(name,round(a,4),round(b,4),round(a-b,4),round(100*(a-b)/a,1))
PY

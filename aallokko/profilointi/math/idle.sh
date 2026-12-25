#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Run after transients.py, cost.sh and final.py have prepared the controls
# and extracted the two releases from their distribution archives.
set -euo pipefail
cd "$(dirname "$0")/../.."
w=build/arm-profile
idle=(zero3 comp3 zero12 comp12)
active=(neutral bass bass_fft drums linked linked_fft dual hits solo delta sweep bypass bass_late linked_late dual_late)
printf '%s\n' "${idle[@]}" | xargs -P "${TRACE_JOBS:-1}" -n 1 profilointi/trace.sh 0.2.0
printf '%s\n' "${idle[@]}" "${active[@]}" | xargs -P "${TRACE_JOBS:-1}" -n 1 profilointi/trace.sh 0.2.1
for name in "${idle[@]}" "${active[@]}";do
    cmp "$w/table/$name.raw" "$w/0.2.1/$name.raw"
done
core=$(python3 -c 'import os;print(max(os.sched_getaffinity(0)))')
{
    echo 'case,repeat,before,after'
    for name in "${idle[@]}";do
        nice -n 10 taskset -c "$core" "$w/math/cost" "$w/hybrid/native.so" "$w/0.2.1/native.so" "$name" <"$w/$name.in"
    done
} >"$w/math/idle-cpu.csv"
python3 - "${idle[@]}" "${active[@]}" <<'PY'
from statistics import median
from pathlib import Path
import csv,sys
w=Path('build/arm-profile')
data=list(csv.DictReader(open(w/'math/idle-cpu.csv')))
def per_frame(tag,name):
    counts=[int(line.split()[2]) for line in (w/tag/(name+'.trace')).read_text().splitlines() if line.startswith('B ')]
    assert len(counts)==16
    return sum(counts)/4096
with open(w/'math/final.csv','w') as stream:
    log=csv.writer(stream)
    log.writerow('case arm_020 arm_before_idle arm_021 idle_saved_pct total_saved_pct linux_before_pct linux_021_pct linux_idle_saved_pct'.split())
    for name in sys.argv[1:]:
        subset=[r for r in data if r['case']==name]
        a,b,c=[per_frame(tag,name) for tag in (('0.2.0' if subset else 'base'),'table','0.2.1')]
        row=[name]+[round(value,2) for value in (a,b,c,100*(b-c)/b,100*(a-c)/a)]
        if subset:
            d,e=[median(float(r[k]) for r in subset) for k in ('before','after')]
            row+=[round(d,4),round(e,4),round(100*(d-e)/d,2)]
        else:
            row+=['','','']
        log.writerow(row)
        print(*row)
PY

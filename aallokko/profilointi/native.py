# SPDX-License-Identifier: GPL-2.0-or-later
"""Time selected LV2 builds on x86-64. These are not Dwarf load readings."""
import csv,os,re,statistics,subprocess,sys
from pathlib import Path
w=Path('build/arm-profile')
os.sched_setaffinity(0,{max(os.sched_getaffinity(0))})
def bench(tag):
    out=subprocess.check_output([w/'test-native',w/tag/'native.so','bench'],text=True)
    for line in out.splitlines():
        m=re.fullmatch(r'LV2 (\d+) bands FFT=(\d+) monitor=(\d+) enabled=(\d+) CPU ([0-9.]+)%, 128 frames p99 ([0-9.]+) us max ([0-9.]+) us',line)
        assert m,line
        yield m.groups()
data={}
tags,path={
   '--linux':(['current','sse','base2','hybrid'],'math/linux.csv'),
   '--math':(['current','table'],'math/native.csv'),
   '--release':(['0.2.0','0.2.1'],'math/comparison.csv'),
   '':(['base','opt'],'native.csv')
}[sys.argv[1] if len(sys.argv)>1 else '']
with open(w/path,'w') as f:
    log=csv.writer(f)
    log.writerow('run build bands fft monitor enabled cpu_percent p99_us max_us'.split())
    for i in range(8):
        order=tags[i%len(tags):]+tags[:i%len(tags)]
        if path in ('math/native.csv','math/linux.csv') and i>=4:order.reverse()
        for tag in order:
            for row in bench(tag):
                log.writerow([i+1,tag,*row])
                data.setdefault((tag,row[:4]),[]).append(float(row[4]))
for tag,case in data:
    if tag==tags[0]:
        for candidate in tags[1:]:
            a,b=[statistics.median(data[t,case]) for t in [tag,candidate]]
            print(*case,candidate,'%.4f -> %.4f, change %+.2f%%'%(a,b,100*(b-a)/a))

# SPDX-License-Identifier: GPL-2.0-or-later
"""Component cost at zero Punch and Sustain. The noenv build is diagnostic only."""
import os,subprocess as sp,sys,shutil,csv
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cases import music,packet,preset,control
from report import parse,lines,w,gcc
folder=w/'noenv'
folder.mkdir(exist_ok=True)
shutil.copytree(w/'table/src',folder/'src',dirs_exist_ok=True)
p=folder/'src/engine.h'
s=p.read_text()
a=s.index('    m->quick=zap(')
b=s.index('    const float d=(b->make',a)
# The audio path is identical only with both gains already at zero and
# no transient cue. Retain the compressor, crossover, meter and mix paths.
s=s[:a]+'    (void)level;\n'+s[b:]
p.write_text(s)
flags=['-mcpu=cortex-a35','-DAALLOKKO_TABLE_MATH','-std=c11','-O3','-Wall','-Wextra','-Werror',
       '-fno-math-errno','-ffp-contract=off','-Iinclude','-I'+str(folder/'src'),'-fPIC','-shared',
       '-fvisibility=hidden','-Wl,--no-undefined,-z,now,-z,relro']
for tag,flag in [('ship','-s'),('debug','-g')]:
    sp.run([gcc,*flags,flag,folder/'src/plugin.c','-lm','-o',folder/(tag+'.so')],check=True)
    sp.run([gcc[:-3]+'objcopy','-j','.text','-O','binary',folder/(tag+'.so'),folder/(tag+'.text')],check=True)
assert (folder/'ship.text').read_bytes()==(folder/'debug.text').read_bytes()
track=music()[48000:48000+8192]
test={'zero3':preset('default'),'comp3':preset('bass'),'zero12':control(),'comp12':control()}
for name,c in test.items():
    c.update(spectrum=0,monitor_mode=0)
    for i in range(1,13):
        c[f'b{i}_punch']=c[f'b{i}_sustain']=0
        if name.startswith('zero'):c[f'b{i}_ratio']=1
    (w/(name+'.in')).write_bytes(packet(c,track,256))
def record(version):
    sp.run(['profilointi/trace.sh',version,*test],check=True)
    asm,frames=lines(w/version/'debug.so')
    return {name:parse(w/version/(name+'.trace'),asm,frames)[0]['total'] for name in test}
release=record('table')
disabled=record('noenv')
with open(w/'math'/'transients.csv','w') as f:
    log=csv.writer(f)
    log.writerow(['case','release_per_frame','diagnostic_no_envelopes_per_frame','reduction_pct','raw_identical'])
    for name in test:
        a,b=release[name],disabled[name]
        same=(w/'table'/(name+'.raw')).read_bytes()==(folder/(name+'.raw')).read_bytes()
        assert same
        line=[name,round(a/4096,2),round(b/4096,2),round(100*(a-b)/a,2),same]
        log.writerow(line);print(*line)

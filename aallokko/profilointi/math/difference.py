# SPDX-License-Identifier: GPL-2.0-or-later
"""Compare the release to math trials, without normalising, trimming or shifting."""
from pathlib import Path
import csv,sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cases import music,cases,control,packet
from null import run,diff,automation,w
def measure(platform,rate,n,name,pcm,controls,tags):
    data=packet(controls,pcm,n)
    before=run(platform,'current',n,rate,data)
    for tag in tags:
        after=run(platform,tag,n,rate,data)
        a,b=before[:,:n*2],after[:,:n*2]
        peak,rms,rel=diff(a,b)
        assert np.isfinite(peak) and np.isfinite(rms)
        y=before[:,2*n:].astype(np.float64)-after[:,2*n:].astype(np.float64)
        rms_db=round(20*np.log10(rel),2) if rel else ''
        log.writerow([platform,tag,name,rate,n,len(pcm),peak,rms,rel,rms_db,
                      np.sum(a!=b),np.abs(y[:,:64]).max(),np.abs(y[:,64:]).max()])
        out.flush()
        print(platform,tag,name,'peak',peak,'relative dB',rms_db,flush=True)
track=music()
with open(w/'math'/'differences.csv','w') as out:
    log=csv.writer(out)
    log.writerow('platform variant case rate block frames peak_error rms_error relative_rms relative_db changed_samples max_spectrum_error max_meter_error'.split())
    for platform in ['arm','x86_64']:
        # A different passage from the instruction counts, plus the full track on x86.
        n=256
        pad=len(track)//n*n
        part=track[480000:480000+128*n] if platform=='arm' else track[:pad]
        for name in ['bass_fft','linked_fft','dual','drums','neutral','delta']:
            tags=['gain','log','both','short','table'] if name in ['bass_fft','linked_fft','dual'] else ['both','short','table']
            measure(platform,48000,n,name,part,cases[name],tags)
        for rate,n in [(44100,64),(48000,128),(88200,127),(96000,256)]:
            pcm=np.random.default_rng(rate).uniform(-.65,.65,(n*220,2)).astype('<f4')
            pcm[0:n*20]=0;pcm[10*n,0]=1;pcm[-20*n:]=0
            measure(platform,rate,n,'automation',pcm,automation(220),['both','short','table'])
        n=128
        c=control(mode=2)
        for i in range(1,13):
            for k,v in dict(threshold=-60,knee=8,ratio=20,attack=.1,release=500,makeup=30,punch=12,sustain=12).items():
                c[f'b{i}_{k}']=v
        measure(platform,48000,n,'extreme',track[96000:96000+240*n],c,['both','short','table'])

# SPDX-License-Identifier: GPL-2.0-or-later
"""Compare the binaries shipped in the two releases on their own platform."""
import csv,sys,tarfile
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cases import packet
from null import run,diff,w,cases_to_compare
for version in ('0.2.0','0.2.1'):
    folder=w/version
    folder.mkdir(exist_ok=True)
    for suffix,label,target in [('Dwarf','ship.so','dwarf'),('Linux-x86_64','native.so','native')]:
        with tarfile.open(f'dist/Aallokko-Dynamics-Shaper-{version}-{suffix}.tar.gz') as archive:
            binary=archive.extractfile('AallokkoDynamicsShaper.lv2/aallokko.so').read()
            check=w/'base'/label if version=='0.2.0' else Path('build')/target/'AallokkoDynamicsShaper.lv2/aallokko.so'
            assert binary==check.read_bytes()
            (folder/label).write_bytes(binary)
def compare(rate,n,name,pcm,controls):
    data=packet(controls,pcm,n)
    for platform in ('arm','x86_64'):
        a,b=[run(platform,version,n,rate,data) for version in ('0.2.0','0.2.1')]
        peak,rms,rel=diff(a[:,:2*n],b[:,:2*n])
        level=round(20*np.log10(rel),2) if rel else ''
        err=np.abs(a[:,2*n:].astype(np.float64)-b[:,2*n:].astype(np.float64))
        print(platform,name,rate,peak,level,flush=True)
        log.writerow([platform,name,rate,n,len(pcm),peak,rms,level,err[:,:64].max(),err[:,64:].max()])
        out.flush()
        assert peak<1e-4 and (not rel or rel<1e-5)
        if name=='idle_bypass':assert peak==0
with open(w/'math'/'release.csv','w') as out:
    log=csv.writer(out)
    log.writerow('platform case rate block frames peak_error rms_error relative_db max_spectrum_error max_meter_error'.split())
    cases_to_compare(compare)

# SPDX-License-Identifier: GPL-2.0-or-later
"""Decode the CC0 test track locally, measure the LV2 release and its display."""
from pathlib import Path
import ctypes as C
import sys, json, subprocess
import numpy as np
from scipy.signal import resample_poly
schema=json.loads(Path('build/schema.json').read_text())
snd=C.CDLL('libsndfile.so.1')
class Info(C.Structure):
    _fields_=[('frames',C.c_int64)]+[(s,C.c_int) for s in ('rate','channels','format','sections','seekable')]
inf=Info()
snd.sf_open.restype=C.c_void_p
f=C.c_void_p(snd.sf_open(b'preview/funky-groove.mp3',16,C.byref(inf)))
assert f.value and inf.rate==44100 and inf.channels==2
data=np.empty((inf.frames,2),np.float32)
assert snd.sf_readf_float(f,C.c_void_p(data.ctypes.data),C.c_int64(inf.frames))==inf.frames
snd.sf_close(f)
track=resample_poly(data,160,147,axis=0).astype('<f4')
def test(files,preset,seconds):
    values=schema['presets'][preset][1]
    params=np.asarray([values.get(p['symbol'],p['default']) if p['symbol']!='spectrum' else 3 for p in schema['inputs']],'<f4')
    n=min(len(track)//128,seconds*375)
    raw=track[:128*n]
    out=subprocess.run(files+['track'],input=params.tobytes()+raw.tobytes(),stdout=subprocess.PIPE,check=True)
    records=np.frombuffer(out.stdout,'<f4').reshape(n,256+64+len(schema['outputs']))
    assert np.isfinite(records).all()
    result=records[:,:256].reshape(-1,2)
    if preset=='default':assert np.max(np.abs(result-raw))<1e-6
    else:assert np.max(np.abs(result-raw))>.02
    def peak(a):return float(20*np.log10(abs(a).max()))
    print('PASS %s, %.3f s, samples %d, peaks %.2f -> %.2f dBFS'%(preset,len(raw)/48000,len(raw),peak(raw),peak(result)))
    spec=records[:,256:320]
    frames=spec[spec[:,0]==1]
    assert len(frames)>8 and frames[:,2:33].max()>-36 and frames[:,33:].max()>-36
    return records,result
native=['build/host',sys.argv[1]]
test(native,'default',4)
shaped,_=test(native,'groove',60)
assert np.max(shaped[:,323::3])==0
test(native,'bass',60)
records,out=test(native,'drum',60)
assert -1.15 < 20*np.log10(np.max(np.abs(out))) < -1.0, "Drum Focus sample peak (dBFS)"
# A measured frame at 0.96 s, using the same preset as the offline demo.
subset=records[:360]
frames=subset[:,256:320]
levels={p['symbol']:round(float(v),4) for p,v in zip(schema['outputs'],subset[-1,320:])}
Path('build/meters.json').write_text(json.dumps(dict(levels=levels,frames=frames[frames[:,0]==1].tolist())))
if len(sys.argv)>2:
    converted,y=test(sys.argv[2:],'drum',2)
    err=np.max(abs(out[:len(y)]-y))
    assert err<5e-5,err
    print('PASS ARM64 vs native, maximum difference %.3g'%err)

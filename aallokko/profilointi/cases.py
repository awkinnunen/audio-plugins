# SPDX-License-Identifier: GPL-2.0-or-later
"""One control vector per interleaved stereo block, as in tests/track.py."""
import ctypes as C
import json
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
schema=json.loads(Path('build/arm-profile/schema.json').read_text())
params=[p['symbol'] for p in schema['inputs']]
def preset(tag):
    return {p['symbol']:p['default'] for p in schema['inputs']}|schema['presets'][tag][1]
def control(n=12,mode=1,spectrum=0,monitor=0):
    b=preset('default')
    b.update(spectrum=spectrum,detector=mode,monitor_mode=monitor)
    for i in range(1,n+1):
        for k,v in dict(position=i,end=20*1000**(i/n),ratio=3,threshold=-36,punch=4,sustain=-3).items():
            b[f'b{i}_{k}']=v
    return b
bass=preset('bass')
plain=control()
cases={'bass':bass|dict(spectrum=0),'bass_fft':bass|dict(spectrum=3),
       'drums':preset('groove')|dict(spectrum=0),'neutral':preset('default'),
       'linked':plain,'linked_fft':control(spectrum=3),'dual':control(mode=2),
       'hits':control(monitor=4),'solo':control(monitor=2),'delta':control(monitor=6),
       'bypass':plain|dict(enabled=0),
       'sweep':[plain|dict(b6_end=600+120*np.sin(j*.3),trim=-2+j*.05) for j in range(32)]}
def music(rate=48000):
    snd=C.CDLL('libsndfile.so.1')
    class Info(C.Structure):
        _fields_=[('frames',C.c_int64)]+[(s,C.c_int) for s in ('rate','channels','format','sections','seekable')]
    inf=Info()
    snd.sf_open.restype=C.c_void_p
    f=C.c_void_p(snd.sf_open(b'preview/funky-groove.mp3',16,C.byref(inf)))
    assert f.value and inf.channels==2
    data=np.empty((inf.frames,2),np.float32)
    assert snd.sf_readf_float(f,C.c_void_p(data.ctypes.data),C.c_int64(inf.frames))==inf.frames
    snd.sf_close(f)
    return resample_poly(data,rate,inf.rate,axis=0).astype('<f4')
def packet(settings,pcm,n):
    if isinstance(settings,dict):settings=[settings]*(len(pcm)//n)
    assert len(settings)*n==len(pcm)
    cfg=np.asarray([[s[k] for k in params] for s in settings],dtype='<f4')
    return np.hstack((cfg,pcm.reshape(-1,n*2))).astype('<f4').tobytes()
if __name__=='__main__':
    folder=Path('build/arm-profile')
    track=music()
    for tag,c in cases.items():
        (folder/(tag+'.in')).write_bytes(packet(c,track[48000:48000+8192],256))
    for tag in ['linked','dual','bass']:
        start=23*48000
        (folder/(tag+'_late.in')).write_bytes(packet(cases[tag],track[start:start+8192],256))

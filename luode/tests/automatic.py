"""Automatic dynamics tests against the compiled LV2 plug-in and packaged ARM build."""
import json
from pathlib import Path
import subprocess
import numpy as np
from fixture import arm, defaults, labels, native, process, profile

rate=48000
settings={'b3_dyn':1,'b3_gain':0,'b3_freq':500,'b3_range':9}
assert all(defaults[f'b{i}_auto']==1 and defaults[f'b{i}_sensitivity']==50 for i in range(1,7))
def stereo(x,side=1):return np.stack([x,x*side],axis=1)
def at(sec):return int(sec*rate/128)-1
def gain(m):return -m[:,labels.index('delta3')]
def read(m,k):return m[:,labels.index(k+'3')]
def measure(x,changes=None,check_arm=False):
    cfg=settings|(changes or {})
    m=process(native,cfg,x,True)
    assert np.isfinite(m).all()
    if arm and check_arm:
        other=process(arm,cfg,x,True)
        assert np.max(abs(m-other))<.002
    return m

# Same 100 Hz foundation in both cases. In one case only 500 Hz changes.
t=np.arange(rate*8)/rate
foundation=.125*np.sin(2*np.pi*100*t)
note=np.sin(2*np.pi*500*t)
base=foundation+.016*note
active=(t>=2)&(t<7)
accent=(t>=2)&(t<2.1)
song=stereo(base+.234*active*note)
steady=measure(song,check_arm=True)
d=gain(steady)
assert np.max(d[at(.5):at(2)])<.01
assert 5<max(d)<8 and 2<d[at(6)]<4 and d[at(8)]<.02
assert read(steady,'fast')[at(2.06)]>read(steady,'slow')[at(2.06)]+6
assert abs(read(steady,'fast')[at(6)]-read(steady,'slow')[at(6)])<1
assert np.max(abs(d-gain(measure(song*.1))))<.002
level=stereo(base*(1.+3.*active))
common=gain(measure(level,check_arm=True))
assert max(abs(common))<.25
print(f'PASS Auto 500 Hz / 100 Hz, 9 dB range, peak cut {max(d):.3f} dB, after 4 s {d[at(6)]:.3f} dB, +12.04 dB full input step peak cut {max(common):.3f} dB')
# Measure actual signal amplitude at the band center, independently of the meters.
output=process(native,settings,song)
idx=slice(5*rate,6*rate)
ratio=20*np.log10(abs(np.sum(output[idx,0]*note[idx])/np.sum(song[idx,0]*note[idx])))
assert abs(ratio+np.mean(d[at(5):at(6)]))<.015
print(f'PASS measured center-frequency attenuation on sustained note {-ratio:.3f} dB')
# Relative timing of the 1/e recovery, after a transient and after a held note.
short=gain(measure(stereo(base+.234*accent*note)))
def decay(data,off):
    start=at(off)
    return 128000/rate*np.flatnonzero(data[start:]<data[start]/np.e)[0]
fast_release=decay(short,2.1)
slow_release=decay(d,7)
assert 25<fast_release<slow_release and slow_release<500
print(f'PASS adaptive recovery after 100 ms / 5 s ({fast_release:.1f} / {slow_release:.1f} ms to 1/e)')
# Timing and slope of the automatic branch must not depend on hidden manual controls.
assert np.array_equal(d,gain(measure(song,dict(b3_threshold=0,b3_ratio=1,b3_attack=250,b3_release=2000))))
assert np.array_equal(d,-gain(measure(song,dict(b3_dyn=2))))
assert max(gain(measure(song,dict(b3_range=2))))<=2
assert not np.any(gain(measure(song,dict(b3_range=0))))
assert not np.any(gain(measure(song,dict(b3_on=0))))
assert max(gain(measure(song,dict(b3_sensitivity=10))))<.01
assert max(gain(measure(song,dict(b3_sensitivity=90))))>8
# M/S meters must be independent of energy on the opposite channel.
x=song[:rate*3,0]
unrelated=.5*np.cos(2*np.pi*900*t[:len(x)])
ms=np.stack([x+unrelated,x-unrelated],axis=1)
for target,wave in [(1,ms),(2,ms*[1,-1])]:
    selected=measure(wave,dict(b3_target=target))
    assert np.max(abs(gain(selected)-d[:len(selected)]))<.01
    assert np.max(abs(read(selected,'ref')-read(steady,'ref')[:len(selected)]))<.01
    isolated=stereo(x,1 if target==2 else -1)
    assert np.array_equal(process(native,settings|dict(b3_target=target),isolated),isolated.astype('<f4'))
# Pauses freeze Slow. Resume at the original level without a gain spike.
pause=measure(stereo((foundation+.08*note)*(~active)))
assert read(pause,'slow')[at(3)]==read(pause,'slow')[at(6)]
assert read(pause,'fast')[at(6)]==read(pause,'ref')[at(6)]==-100
assert gain(pause)[at(6)]==0
assert max(gain(pause)[at(7):])<gain(pause)[at(2)]+.25
print('PASS Auto cut, boost, sensitivity, range, hidden parameters, M/S isolation, silence hold and recovery')
# A lasting change of playing level is not a pause, even at a 30 dB drop.
soft=measure(stereo((foundation+.06*note)*np.where(t<2,1.,10**(-30/20))),check_arm=True)
before,held,after=read(soft,'slow')[[at(1.9),at(3),at(7)]]
assert abs(held-before)<1 and abs(after-before+30)<1
assert abs(gain(soft)[at(7)]-gain(soft)[at(1.9)])<.05
print(f'PASS Slow follows a lasting 30 dB drop ({before:.2f} to {after:.2f} dBFS)')
# Compare against the actual 0.2.0 compiled plug-in when available locally.
old=Path('build/previous/0.2.0')
if (old/'luode.so').exists() and (old/'host').exists():
    saved=json.loads((old/'schema.json').read_text())
    assert profile['keys'][:len(saved['keys'])]==saved['keys']
    for a,b in zip(saved['inputs'],profile['inputs']):
        # Tilt was appended after the three legacy shapes. Old indices and
        # labels must still match, and no other range change is expected.
        if a['symbol'].endswith('_shape'):
            a=a | {'items':a['items']+['Tilt'], 'hi':a['hi']+1}
        assert a | {'default':b['default']} == b
    legacy={p['symbol']:p['default'] for p in saved['inputs']}
    manual={f'b{i}_auto':0 for i in range(1,7)}
    for _,overrides in saved['presets'].values():
        controls=[overrides.get(p['symbol'],p['default']) for p in saved['inputs']]
        inp=song[:rate*3]*np.array([.88,1.])
        data=np.asarray(controls,dtype='<f4').tobytes()+inp.astype('<f4').tobytes()
        expected=subprocess.check_output([old/'host',old/'luode.so','render'],input=data)
        assert process(native,legacy|overrides|manual,inp).tobytes()==expected
    print('PASS 0.2.0 indices, previous inputs, and bit-identical Manual audio for all four old presets')

"""Test all twelve filter slots with the bundled bass recording."""
from fixture import arm, defaults, labels, native, process, profile
import numpy as np
import wave

with wave.open('preview/bass.wav','rb') as wav:
    assert wav.getframerate()==48000 and wav.getnchannels()==1
    mono=np.frombuffer(wav.readframes(wav.getnframes()),dtype='<i2')/32768.
x=np.column_stack([mono,mono])
assert len(profile['keys'])==322 and len(defaults)==204
assert [defaults[f'b{i}_position'] for i in range(1,13)]==[1,2,3,4,5]+[0]*7
base=dict(b3_dyn=1,b3_sensitivity=65,b3_range=4)
all_on={f'b{i}_on':1 for i in range(1,13)}
extra={f'b{i}_dyn':1 for i in range(6,13)}
dynamic=all_on|{f'b{i}_{k}':v for i in range(1,13) for k,v in
                 dict(dyn=1,freq=55+i*31,auto=1,speed=85,sensitivity=80).items()}
for host in [native]+([arm] if arm else []):
    ref=process(host,base,x)
    assert np.array_equal(ref,process(host,base|all_on,x))
    assert np.array_equal(ref,process(host,base|extra,x))
    frames=process(host,base|extra,x,True)
    for i in range(6,13):
        assert np.all(frames[:,labels.index(f'delta{i}')]==0)
        assert np.all(frames[:,labels.index(f'fast{i}')]==-100)
    frames=process(host,dynamic,x[:64000],True)
    assert all(frames[:,labels.index(f'delta{i}')].min() < -0.5 for i in range(1,13))
    assert all(frames[:,labels.index(f'fast{i}')].max() > -80 for i in range(1,13))
    for side,sign in [(1,1),(2,-1)]:
        cfg=dict(b12_on=1,b12_freq=120,b12_gain=-6,b12_target=side,b12_shape=0)
        z=x[:16384]*[1,sign]
        out=process(host,cfg,z)
        assert np.max(np.abs(out-z))>.001 and np.array_equal(out[:,0]*sign,out[:,1])
        assert np.array_equal(process(host,cfg|{'b12_target':3-side},z),z.astype('f'))
    print('PASS 5 bands plus 7 neutral or inactive slots, 12 active Auto detectors and Band 12 M/S',host[0].split('/')[-1])

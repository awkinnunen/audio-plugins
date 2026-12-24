"""Centred Tilt transfer, directional dynamics and true sample-peak meters."""
from fixture import arm,labels,native,process
import numpy as np
t=np.arange(48000)/48000
tone=lambda f:.125*np.sin(2*np.pi*f*t)
def stereo(x):return np.stack([x,x],axis=1)
settings=dict(b3_shape=3,b3_freq=500.,b3_bw=.6,b3_gain=6.)
for host in [native]+([arm] if arm else []):
    def gain(f,tilt):
        x=stereo(tone(f))
        y=process(host,settings|dict(b3_gain=tilt),x)
        return 20*np.log10(np.linalg.norm(y[-24000:])/np.linalg.norm(x[-24000:]))
    for g in [-18,-6,6,18]:
        low,pivot,high=[gain(f,g) for f in (20,500,18000)]
        assert abs(low+g)<.25 and abs(pivot)<.001 and abs(high-g)<.25,(low,pivot,high)
    x=stereo(np.concatenate((tone(60),tone(4200),tone(60))))
    cfg=settings|dict(b3_gain=0,b3_threshold=-28,b3_ratio=3,b3_speed=82,b3_sensitivity=64,b3_range=5)
    assert np.array_equal(process(host,cfg,x),x.astype('f'))
    for automatic in (0,1):
        for direction in (1,2):
            params=cfg|dict(b3_dyn=direction,b3_auto=automatic)
            m=process(host,params,x,True)
            d=m[:,labels.index('delta3')]
            med=np.array([np.median(d[i-160:i]) for i in [375,750,1125]])
            print(host[0].split('/')[-1],automatic,direction,'bass/treble/bass',med)
            assert np.all(med*[1,-1,1]*(1 if direction==1 else -1)>1.0)
            assert np.max(np.abs(d))<=5.001
            for sign,target in ((-1,1),(1,2)):
                z=x[:16384]*[1,sign]
                assert np.array_equal(process(host,params|dict(b3_target=target),z),z.astype('f'))
    x=stereo(tone(1500))*[.5,-1.]
    m=process(host,dict(level=6,spectrum=0),x,True)
    assert np.max(np.abs(m[:,labels.index('in_meter')]+18.0618))<.002
    assert np.max(np.abs(m[:,labels.index('out_meter')]+12.0618))<.002
    assert np.all(m[:,labels.index('fft0')]==-100)
    print('PASS Tilt pivot and plateaus, Auto/Manual, M/S, meters with FFT off')

"""Zoom FFT at 48 kHz, plus a native 0.3.0 comparison if available."""
from pathlib import Path
import hashlib
import json
import platform
import subprocess
import numpy as np
from fixture import arm, labels, native, process, profile

rate=48000
t=np.arange(rate)/rate
def stereo(x):return np.stack([x,-x],axis=1)
settings={'spectrum':3,'level':-3}
frequencies=[20,25,31.5,40,50,63,80,100,125]
def bins(prefix):return [labels.index(prefix+'_20hz')]+[labels.index(prefix+str(i)) for i in range(8)]
error=0
for i,f in enumerate(frequencies):
    tx=stereo(.25*np.sin(2*np.pi*f*t))
    m=process(native,settings,tx,True)
    level=m[-1,bins('fft')]
    assert np.argmax(level)==i
    error=max(error,abs(float(level[i])-20*np.log10(.25)))
    assert abs(m[-1,bins('post')[i]]-level[i]+3)<.001
    if f==20:
        # A report every 4096 samples, also with 75% overlap in the bass.
        changes=np.flatnonzero(np.diff(m[:,bins('fft')[i]]))
        assert len(changes)>7 and np.all(np.diff(changes)==32)
assert error<.06
print(f'PASS 20–125 Hz, 9 distinct meter peaks, worst center error {error:.3f} dB, 4096-sample hop')
# Try both sides of the first image as well as a higher image. Folded
# high-frequency tones must not be reported as low-frequency fundamentals.
x=stereo(sum(.2*np.sin(2*np.pi*f*t) for f in [1375,1480,1525,3100]))
for host in [native]+([arm] if arm else []):
    data=process(host,settings,x,True)
    assert np.max(data[-1,bins('fft')]) < -89
print('PASS anti-aliasing with 1375, 1480, 1525 and 3100 Hz simultaneously')

root=Path('build/previous/0.3.0')
if not all((root/f).exists() for f in ['luode.so','schema.json','host']):
    raise SystemExit
old=json.loads((root/'schema.json').read_text())
assert profile['keys'][:196]==old['keys']+['fft_20hz','post_20hz','display_request','display_notify']+[f'b{i}_speed' for i in range(1,7)]
assert profile['outputs'][:len(old['outputs'])]==old['outputs']
for a,b in zip(old['inputs'],profile['inputs']):
    if a['symbol'].endswith('_shape'):a=a|dict(hi=3,items=a['items']+['Tilt'])
    assert a|{'default':b['default']}==b
assert all(profile[k]==old[k] for k in ('uri','audio'))
legacy={p['symbol']:p['default'] for p in old['inputs']}
previous=[root/'host',root/'luode.so']
rng=np.random.default_rng(42)
samples=.01*rng.normal(size=(rate,2))+np.stack([.23*np.sin(2*np.pi*40*t),.4*np.sin(2*np.pi*349*t)],axis=1)
for tag,(name,cfg) in old['presets'].items():
    assert profile['presets'][tag][0]==name
    for mode in (0,3):
        q=cfg|{'spectrum':mode}
        assert np.array_equal(process(previous,q,samples,controls=legacy),process(native,legacy|q,samples))
print('PASS unchanged 0.3.0 indices and bit-identical audio with stored settings in 4 presets with spectra off and on')
if not Path('build/spectrum-bench').exists():raise SystemExit
for path in [root/'luode.so',Path(native[1])]:
    print('Native',path,hashlib.sha256(path.read_bytes()).hexdigest())
print('Native CPU benchmark',platform.machine(),'48 kHz, 128 frames, default EQ, 11 alternating runs, 4096 callbacks per mode')
data=subprocess.check_output(['build/spectrum-bench',root/'luode.so',native[1]])
Path('build/spectrum-timings.txt').write_bytes(data)
timings=np.loadtxt(data.splitlines())
median=np.array([np.median(timings[timings[:,1]==mode,2:],axis=0) for mode in (0,1,3)])
for name,(a,b) in zip(['Off','In','In+Out'],median):
    print(f'Native median {name} 0.3.0 {a:.2f} / current {b:.2f} ns per stereo frame')
a,b=median[-1]-median[0]
print(f'Native incremental cost of In+Out over Off {a:.2f} / {b:.2f} ns per stereo frame ({(b/a-1)*100:+.1f}%)')

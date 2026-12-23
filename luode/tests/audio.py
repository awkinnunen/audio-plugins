"""Cross-check the editor against measured MID and SIDE impulse responses.
Capture actual meter outputs from a short reproducible stereo test signal."""
from pathlib import Path
import json
import subprocess
import numpy as np
from fixture import arm, defaults, labels, native, process, profile

rate=48000
t=np.arange(rate)/rate
rng=np.random.default_rng(952)
def note(freq):
    return sum((1/n**1.25)*np.sin(2*np.pi*freq*n*t+rng.uniform(0,6)) for n in range(1,63))
mid=.14*note(82.407)+.10*note(110)+.055*note(274.5)
side=.08*note(196)+.036*note(369.99)
audio=np.stack([mid+side,mid-side],axis=1)+.007*rng.normal(size=(len(t),2))
audio*=.8/np.max(np.abs(audio))
space=profile['presets']['space'][1]|{'spectrum':3}
meters=process(native,space,audio,True)
result=dict(zip(labels,meters[-1].tolist()))
print({k:round(v,1) for k,v in result.items() if k in ['fast3','slow3','ref3','delta3','fast5','slow5','ref5','delta5']})
assert -18<result['delta3']<-.1
both=process(native,space,audio)
# Check every measured spectrum frame against the corresponding single mode,
# including boot-up, output trim and anti-correlated stereo content.
for mode,start in [(1,'fft0'),(2,'post0')]:
    test=space|{'spectrum':mode}
    single=process(native,test,audio,True)
    base=labels.index(start)
    first=labels.index('fft0')
    assert np.array_equal(meters[:,base:base+30],single[:,first:first+30])
    assert np.array_equal(meters[:,labels.index(start[:-1]+'_20hz')],single[:,labels.index('fft_20hz')])
    assert np.all(single[:,labels.index('post_20hz')]==-100)
    assert np.all(single[:,labels.index('post0'):labels.index('post0')+30] == -100)
    assert np.array_equal(both,process(native,test,audio))
assert np.array_equal(both,process(native,space|{'spectrum':0},audio))
if arm:
    dual=process(arm,space,audio,True)
    assert np.max(abs(meters-dual))<.002
    assert np.array_equal(process(arm,space,audio),both)
print('PASS synchronized IN / OUT traces match both separate modes in every block, unchanged audio with FFT off')

assert all(-99<result[key]<0 for key in ['fft_20hz']+['fft'+str(i) for i in range(30)])
print('PASS input FFT, measured 31 bands, dynamic changes %.2f and %.2f dB, output peak %.2f dBFS'%(result['delta3'],result['delta5'],result['peak']))
Path('build/meters.json').write_text(json.dumps(result))
manual=process(native,space|{'b3_auto':0},audio,True)
Path('build/manual.json').write_text(json.dumps(dict(zip(labels,manual[-1].tolist()))))

js="""
const input=JSON.parse(require('fs').readFileSync(0,'utf8'));
const v=input.v;
""" + Path('gui/response.js').read_text() + """
let curves=[[],[]];
for(let hz=20;hz<=20000;hz+=10){
    const c=Math.cos(tau*hz/fs),s=Math.sin(tau*hz/fs);
    const total=[v.level,v.level];
    for(const k of ['hp','lp','b1','b2','b3','b4','b5','b6']){
        if(!v[k+'_on'])continue;
        let db=response(coefficients(k,v[k+'_gain']||0),c,s);
        if(v[k+'_target']!==2)total[0]+=db;
        if(v[k+'_target']!==1)total[1]+=db;
    }
    total.forEach((g,i)=>curves[i].push(g));
}
process.stdout.write(JSON.stringify(curves));
"""
cases={k:v[1] for k,v in profile['presets'].items()}
cases['dual']={'hp_on':1,'lp_on':1,'hp_freq':80,'lp_freq':5100,'hp_res':1.17,'lp_res':.9,
               'hp_target':1,'lp_target':2,'b1_gain':-8,'b3_gain':6,'b5_bw':.073,'b5_gain':-9,
               'b6_gain':8,'b6_target':2}
for name,settings in cases.items():
    expected=json.loads(subprocess.check_output(['node','-e',js], input=json.dumps({'v':defaults|settings}).encode()))
    errs=[]
    for i,sign in enumerate([1,-1]):
        imp=np.zeros_like(audio)
        imp[0]=[.0001,sign*.0001]
        measured=process(native,settings,imp)
        assert np.all(measured[:,0]==sign*measured[:,1])
        actual=20*np.log10(abs(np.fft.rfft(measured[:,0].astype(float)/.0001)[20:20001:10]))
        errs.append(np.max(np.abs(actual-expected[i])))
    error=max(errs)
    print(f'{name} peak GUI / measured error {error:.6f} dB')
    assert error<.002
    raw=process(native,settings,audio)
    if name=='default':assert np.array_equal(audio.astype('<f4'),raw)
    if arm:
        out=process(arm,settings,audio)
        diff=np.max(abs(out-raw))
        print(f'{name} unpacked ARM64 / native max difference {diff:.3g}')
        assert diff<1e-5

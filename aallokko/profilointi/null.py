# SPDX-License-Identifier: GPL-2.0-or-later
"""Compare on the same platform. Preserve raw stereo, display and control data."""
from pathlib import Path
import csv,os,subprocess
import numpy as np
from cases import music,params,packet,cases,control
w=Path('build/arm-profile')
tools=Path(os.environ.get('DWARF_TOOLS','../PunkXros_LSTM/Builds/dwarf-tools'))
gcc=os.environ.get('CC_ARM',str(tools/'aarch64--glibc--stable-2018.02-2/bin/aarch64-linux-gcc'))
sysroot=os.environ.get('SYSROOT') or subprocess.check_output([gcc,'-print-sysroot'],text=True).strip()
qemu=os.environ.get('QEMU',str(tools/'qemu/usr/bin/qemu-aarch64'))
runners={'arm':[qemu,'-cpu','cortex-a35','-R','2G','-L',sysroot,w/'runner'],'x86_64':[w/'native']}
def run(platform,tag,n,rate,data):
    name='ship.so' if platform=='arm' else 'native.so'
    cmd=runners[platform]+[w/tag/name,str(n),str(rate)]
    result=subprocess.run(cmd,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    assert result.returncode==0,(cmd,result.stderr[-500:])
    arr=np.frombuffer(result.stdout,dtype='<f4').reshape(-1,2*n+64+39)
    assert len(arr)*(len(params)+2*n)*4==len(data) and np.isfinite(arr).all()
    return arr
def diff(a,b):
    a=a.astype(np.float64);b=b.astype(np.float64)
    peak=np.max(np.abs(b-a));rms=np.mean((b-a)**2)**.5;ref=np.mean(a*a)**.5
    return peak,rms,rms/ref if ref else ''
def test(rate,n,name,pcm,controls):
    data=packet(controls,pcm,n)
    for platform in runners:
        before=run(platform,'base',n,rate,data)
        for tag in ['opt','combined']:
            after=run(platform,tag,n,rate,data)
            err=diff(before[:,:n*2],after[:,:n*2])
            equal=[a.tobytes()==b.tobytes() for a,b in (
                (before[:,:n*2],after[:,:n*2]),(before[:,n*2:n*2+64],after[:,n*2:n*2+64]),(before[:,n*2+64:],after[:,n*2+64:]))]
            log.writerow([platform,tag,name,rate,n,len(pcm),*err,*equal])
            assert all(equal),(platform,tag,name,rate,n,err,equal)
    print('PASS',name,rate,n,len(pcm),flush=True)
def automation(blocks):
    rng=np.random.default_rng(744)
    seq=[]
    for i in range(blocks):
        b=control(mode=(i//53)%3,spectrum=3,monitor=(i//17)%7)
        b.update(link=(i//89)%2,mono=(i//61)%2,trim=np.sin(.09*i)*4,
                 b6_end=600+np.sin(.08*i)*110,monitor_slot=i%12+1,
                 enabled=int(i%197<183),b4_on=int(i%43<35),b3_solo=int(i%71<8),
                 b2_makeup=rng.random()*8,b4_punch=np.sin(.12*i)*12,
                 b5_sustain=np.cos(.03*i)*12,b5_release=500,b1_attack=.1)
        if i%163<60:b.update(b2_position=12,b12_position=2)
        if i%109<35:b.update(b3_position=0,b7_position=0,b10_position=0)
        seq.append(b)
    return seq
def cases_to_compare(test):
    track=music()
    for name in ['bass_fft','drums','linked_fft','dual','hits']:
        test(48000,256,name,track[480000:480000+256*375],cases[name])
    for rate,n in [(44100,64),(48000,128),(48000,256),(88200,127),(96000,256)]:
        rng=np.random.default_rng(101)
        signal=rng.uniform(-.48,.48,(480*n,2)).astype('<f4')
        signal[:n*50]=0;signal[20*n,0]=.8
        signal[n*60:n*120,1]=0;signal[n*120:n*200,0]=0
        signal[n*200:n*250]*=1e-12
        signal[n*400:]=0
        test(rate,n,'automation',signal,automation(480))
    n=256
    for name,c in [('low_tail',control()),('idle_bypass',cases['bypass'])]:
        if name=='low_tail':c.update(b1_release=500,b1_punch=12,b1_sustain=-12,b1_end=26)
        src=np.zeros((n*1000,2),dtype='<f4')
        src[:48000]=track[:48000]
        test(48000,n,name,src,c)


if __name__=='__main__':
    with open(w/'null.csv','w') as f:
        log=csv.writer(f)
        log.writerow('platform variant case rate block frames peak_error rms_error relative_rms audio_bits spectrum_bits meter_bits'.split())
        cases_to_compare(test)

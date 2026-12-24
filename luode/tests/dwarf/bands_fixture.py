"""Generate 48 kHz stereo input and LV2 controls for the isolated Dwarf benchmark."""
from pathlib import Path
import json, struct, wave, sys
import numpy as np
root=Path(__file__).resolve().parents[2]
schema=json.loads((root/'build/schema.json').read_text())
out=Path(sys.argv[1])
with wave.open(str(root/'preview/bass.wav'),'rb') as wav:
    assert wav.getframerate()==48000 and wav.getnchannels()==1
    x=np.frombuffer(wav.readframes(wav.getnframes()),dtype='<i2')/32768.
fade=np.minimum(1,np.minimum(np.arange(len(x)),np.arange(len(x))[::-1])/200.)
l=fade*(.83*x+.23*np.roll(x,816))
r=fade*(.83*x-.23*np.roll(x,816))
def equalizer(n,dyn=0,auto=1,ms=False):
    cfg={}
    for i,f in enumerate((55,100,180,320,520,820,1300,2000,3100,4800,7600,12000),1):
        cfg.update({f'b{i}_on':int(i<=n),f'b{i}_position':i if i<=n else 0,
                    f'b{i}_freq':f,f'b{i}_shape':0,f'b{i}_bw':.6,
                    f'b{i}_gain':-2. if i%2 else 2.,f'b{i}_dyn':dyn,f'b{i}_auto':auto,
                    f'b{i}_target':i%3 if ms else 0,f'b{i}_speed':85,
                    f'b{i}_threshold':-40.,f'b{i}_sensitivity':70.})
    return cfg
cases={'Bypass':{'enabled':0},'Default':{},'AllOff':equalizer(0,1),
       'Bell':equalizer(1),'Static5':equalizer(5),'Static12':equalizer(12),
       'Manual1':equalizer(1,1,0),'Auto1':equalizer(1,1),'Manual5':equalizer(5,1,0),
       'Auto5':equalizer(5,1),'Auto12':equalizer(12,1),'AutoMS5':equalizer(5,1,1,True),
       'Auto5Off7':equalizer(5,1)|{f'b{i}_position':i for i in range(6,13)},
       'Fretless':schema['presets']['fretless'][1],
       'MidSide':schema['presets']['space'][1],
       'Bite':schema['presets']['edge'][1]}
# Change only the shape in each comparison with Auto1 or Auto5.
cases['Tilt1']=cases['Auto1']|{'b1_shape':3}
cases['Tilt5']=cases['Auto5']|{'b3_shape':3}
params=[[s.get(p['symbol'],p['default']) for p in schema['inputs']] for s in cases.values()]
assert len(schema['inputs'])==204 and len(x)==240000
data=struct.pack('<III',len(cases),len(x),len(schema['inputs']))
data+=b''.join(k.encode().ljust(16,b'\0')for k in cases)
data+=np.array(params,dtype='<f4').tobytes()+np.array([l,r],dtype='<f4').tobytes()
(out/'riff.bin').write_bytes(data)
(out/'cases.json').write_text(json.dumps(cases,indent=2))

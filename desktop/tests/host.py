# SPDX-License-Identifier: GPL-3.0-only
"""Load an extracted VST3 or AU in an isolated host, render and open its editor."""
import os, platform, sys, threading
from pathlib import Path
import numpy as np
from pedalboard import load_plugin
p=Path(sys.argv[1]).resolve()
model=sys.argv[2]
plug=load_plugin(str(p))
print(platform.machine(),plug.name,model,flush=True)
params={i.name:i for i in plug.parameters.values()}
name={'Deusva':'Reduction','Shimmer':'Pitch shift','Zam':'Low threshold','Octo':'Drive','OctoST':'Drive'}[model]
assert name in params and len(params)>={'Deusva':7,'Shimmer':13,'Zam':30}.get(model,10),list(params)
def render(x):
    y=plug(x.copy(),rate,buffer_size=block,reset=True)
    assert y.shape==x.shape and np.isfinite(y).all() and np.max(np.abs(y))<10
    return y
def change(key,value):params[key].raw_value=value
if model=='Deusva':
    if p.suffix=='.vst3':
        for key,lo in [('Release',10),('Release (legacy)',40)]:
            assert params[key].min_value==lo and params[key].max_value==500
            assert abs(params[key].raw_value-(120-lo)/(500-lo))<.001
    change('Release',0.)
for rate,block in [(44100,64),(48000,256),(96000,511)]:
    rng=np.random.default_rng(rate)
    change(name,.76)
    if model=='Deusva':
        x=(rng.standard_normal((1,rate*3))*.001).astype('f')
        change('Learn',1.)
        y=render(x)
        change('Learn',0.)
        assert np.std(y[0,-rate//2:])<.00055,np.std(y[0,-rate//2:])
    else:
        x=(rng.standard_normal((2,rate//2))*.075).astype('f')
        if model=='Zam':
            for band in ['Low','Mid','High']:change(band+' on',1.)
            change('Detector mode',1.)
            change('Master trim',.35)
        y=render(x)
        assert np.max(np.abs(y))>.0001 and np.max(np.abs(y-x))>.005
if p.suffix=='.vst3':
    if model=='Zam':
        change('Low crossover',.38)
        change('High crossover',.61)
    state=plug.raw_state
    second=load_plugin(str(p))
    second.raw_state=state
    raw={i.name:i.raw_value for i in second.parameters.values()}
    assert abs(raw[name]-.76)<.01,(name,raw)
    if model=='Zam':
        assert abs(raw['Low crossover']-.38)<.001 and abs(raw['High crossover']-.61)<.001
    if model=='Deusva':
        assert abs(raw['Release'])<.001
        after=second(x,rate,buffer_size=128)
        assert np.std(after[0,-rate//2:])<.00055
    del second
    print('PASS state recall',flush=True)
print('PASS audio at 44100, 48000, 96000 Hz',flush=True)
if os.environ.get('TEST_XVFB') or os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted':
    close=threading.Event()
    timer=threading.Timer(1.65,close.set)
    timer.start()
    plug.show_editor(close)
    assert close.is_set()
    timer.join()
    print('PASS editor open and close',flush=True)

"""Compare the released Za VST3 with a candidate. Supply old and new .vst3 paths."""
from pathlib import Path
import sys
import numpy as np
from pedalboard import load_plugin

def load(path):
    plugin = load_plugin(str(Path(path).resolve()))
    return plugin, {p.name:p for p in plugin.parameters.values()}

old, a = load(sys.argv[1])
new, b = load(sys.argv[2])
for name in ['Low on','Mid on','High on']:
    a[name].raw_value = 1
a['Low crossover'].raw_value = .64
a['High crossover'].raw_value = .27
new.raw_state = old.raw_state
x = np.random.default_rng(42).normal(0,.15,(2,16384)).astype('f')

def same_audio(other):
    ref = old(x.copy(),48000,buffer_size=256,reset=True)
    test = other(x.copy(),48000,buffer_size=256,reset=True)
    error = np.max(np.abs(test-ref))
    assert error < .00002, error
    return error

errors = [same_audio(new)]
for low,high in [(0,1),(.1,.3),(.8,.19),(1,0),(.92,.44)]:
    for label,value in [('Low',low),('High',high)]:
        a[label+' crossover'].raw_value = value
        b[label+' crossover (legacy)'].raw_value = value
    errors.append(same_audio(new))
third, c = load(sys.argv[2])
third.raw_state = new.raw_state
errors.append(same_audio(third))
print('PASS original state, legacy lanes, resaved state. Max error',max(errors))

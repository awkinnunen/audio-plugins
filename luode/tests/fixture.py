"""Common 48 kHz LV2 test host interface."""
from pathlib import Path
import json
import os
import subprocess
import numpy as np
from sys import argv

profile = json.loads(Path('build/schema.json').read_text())
native = ['build/host',argv[1]]
arm = [os.getenv('QEMU','qemu-aarch64'),'-L',os.getenv('SYSROOT','/'), 'build/host-arm',argv[2]] if len(argv)>2 else None
labels = [p['symbol'] for p in profile['outputs']]
defaults = {p['symbol']:p['default'] for p in profile['inputs']}
def process(host,settings,input,meters=False,*,controls=defaults):
    assert settings.keys() <= controls.keys()
    params=np.array([settings.get(k,x) for k,x in controls.items()],dtype='<f4')
    data=params.tobytes()+input.astype('<f4').tobytes()
    res = subprocess.check_output(host+['meters' if meters else 'render'],input=data)
    return np.frombuffer(res,dtype='<f4').reshape(-1,len(labels) if meters else 2)

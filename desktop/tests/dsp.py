# SPDX-License-Identifier: GPL-3.0-only
"""LV2 host using the port assignments in the extracted bundles."""
from ctypes import *
import re,sys
import numpy as np
from pathlib import Path
F,H,U,S=c_float,c_void_p,c_uint32,c_char_p
class Desc(Structure):
 _fields_=[('uri',S),('new',CFUNCTYPE(H,H,c_double,S,H)),('connect',CFUNCTYPE(None,H,U,H)),('activate',CFUNCTYPE(None,H)),('run',CFUNCTYPE(None,H,U)),('deactivate',CFUNCTYPE(None,H)),('free',CFUNCTYPE(None,H))]
MapCB=CFUNCTYPE(U,H,S)
class Mapper(Structure): _fields_=[('handle',H),('map',MapCB)]
class Option(Structure): _fields_=[('context',U),('subject',U),('key',U),('size',U),('type',U),('value',H)]
class Feature(Structure): _fields_=[('URI',S),('data',H)]
uris={}
def idx(h,uri):return uris.setdefault(uri,len(uris)+1)
def ptr(x):return cast(pointer(x),H)
mapper=Mapper(None,MapCB(idx))
chunk=256
nom=c_int(chunk)
u=b'http://lv2plug.in/ns/ext/'
opts=(Option*2)(Option(0,0,idx(0,u+b'buf-size#nominalBlockLength'),4,idx(0,u+b'atom#Int'),ptr(nom)),Option())
features=(POINTER(Feature)*3)(pointer(Feature(u+b'urid#map',ptr(mapper))),pointer(Feature(u+b'options#options',ptr(opts))),None)
bundle=Path(sys.argv[1]).resolve()
binary=next(x for x in bundle.glob('*.so') if x.name!='editor.so')
lib=CDLL(str(binary))
lib.lv2_descriptor.restype=POINTER(Desc)
d=lib.lv2_descriptor(0).contents
assert d.uri.decode() in (bundle/'manifest.ttl').read_text()
ports={'PunkXros':([0],[1]),'PunkXros-ST':([0,9],[1,10]),'Usva':([0],[1]),
       'ZaMultiCompX2Extended':([0,1],[2,3]),'ShimmizitaFast':([1,3],[0,2])}
ins,outs=ports[bundle.stem]
controls={}
for path in bundle.glob('*.ttl'):
    if path.name in ('modgui.ttl','manifest.ttl','presets.ttl'):continue
    for fragment in path.read_text().split('lv2:index')[1:]:
        k=int(fragment.split(';')[0])
        value=re.search(r'lv2:default\s+([-+.0-9]+)',fragment.split(']')[0])
        if k not in ins+outs:controls[k]=float(value[1]) if value else 0
assert len(controls)>=8
for rate in (44100,48000,96000):
    h=d.new(byref(d),rate,(str(bundle)+'/').encode(),features)
    assert h
    values={k:F(x) for k,x in controls.items()}
    for k,obj in values.items():d.connect(h,k,byref(obj))
    if d.activate:d.activate(h)
    if bundle.stem=='ZaMultiCompX2Extended':
        for k in [24,25,26]:values[k].value=1.
        values[31].value=-4
    if bundle.stem=='ShimmizitaFast':values[12].value=5.
    learn=bundle.stem=='Usva'
    rng=np.random.default_rng(rate)
    buf=(rng.standard_normal((len(ins),rate*3 if learn else rate//2))*(.001 if learn else .03)).astype('f')
    wet=np.full_like(buf,np.nan)
    for pos in range(0,buf.shape[1],chunk):
        if learn:values[2].value=float(pos==0)
        for k,b in zip(ins+outs,[*buf,*wet]):d.connect(h,k,b.ctypes.data+pos*4)
        d.run(h,min(chunk,buf.shape[1]-pos))
    assert np.isfinite(wet).all() and .00001<np.max(abs(wet))<10
    assert np.max(abs(wet-buf))>.00001
    if learn:assert values[8].value==2 and np.std(wet[0,-rate//2:])<.00055
    if d.deactivate:d.deactivate(h)
    d.free(h)
print('PASS LV2',d.uri.decode(),'at 44100, 48000, 96000 Hz')

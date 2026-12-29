"""Generate LV2 metadata, C port constants and MOD editor data from one schema."""
from pathlib import Path
import json
import math
import base64

uri='urn:plugarikehitys:luode-eq-stereo'
here=Path(__file__).resolve().parents[1]
lv2=here/'lv2'
ui=lv2/'modgui'
build=here/'build'
build.mkdir(exist_ok=True)
ui.mkdir(parents=True,exist_ok=True)
inputs=[]
outputs=[]
targets=['Stereo','Mid','Side']
def add(key,name,low,high,default,unit='',log=False,items=None,toggle=False,group='master',out=False):
    p=dict(symbol=key,name=name,lo=low,hi=high,default=default,unit=unit,log=log,items=items,toggle=toggle,group=group)
    (outputs if out else inputs).append(p)
def choice(key,name,options,default=0,group='master'):
    add(key,name,0,len(options)-1,default,items=options,group=group)

band_count=12
def band(i,hz):
    g='b'+str(i)
    def param(key,label,*a,**kw):
        add(g+'_'+key,'Band '+str(i)+' '+label,*a,group=g,**kw)
    param('on','On',0,1,int(i<=5),toggle=True)
    param('shape','Shape',0,3,1 if i==1 else 2 if i in (5,6) else 0,items=['Bell','Low shelf','High shelf','Tilt'])
    param('freq','Frequency',20,20000,hz,'hz',True)
    param('gain','Gain',-18,18,0,'db')
    param('bw','Bandwidth',0.0625,4,1 if i in (1,5,6) else 0.6,'',True)
    param('target','Target',0,2,0,items=targets)
    param('dyn','Dynamics',0,2,0,items=['Static','Cut','Boost'])
    param('threshold','Threshold',-72,0,-24,'db')
    param('range','Range',0,18,5,'db')
    param('ratio','Ratio',1,20,3,'',True)
    param('attack','Attack',0.5,250,10,'ms',True)
    param('release','Release',10,2000,150,'ms',True)

for i,hz in enumerate([80,240,540,1650,8000,8000],1):
    band(i,hz)
for tag,name,lo,hi,hz,res in [('hp','Low cut',5,1250,30,0.7),('lp','High cut',500,20000,16000,1)]:
    add(tag+'_on',name+' on',0,1,0,toggle=True,group=tag)
    add(tag+'_freq',name+' frequency',lo,hi,hz,'hz',True,group=tag)
    add(tag+'_res',name+' resonance',0,1.4,res,group=tag)
    choice(tag+'_target',name+' target',targets,group=tag)
add('level','Output',-18,18,0,'db')
choice('spectrum','Spectrum',['Off','Input','Output','In + Out'])
add('reset_peak','Reset peak',0,1,0,toggle=True)
add('enabled','Enabled',0,1,1,toggle=True)
for i in range(1,7):
    add(f'delta{i}',f'Band {i} dynamic change',-18,18,0,'db',out=True)
add('peak','Output peak',-100,48,-100,'db',out=True)
spect=[25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000]
for i,f in enumerate(spect):
    add('fft'+str(i),f'Spectrum {f} Hz',-100,24,-100,'db',out=True)
audio=[('in_l','Input L'),('in_r','Input R'),('out_l','Output L'),('out_r','Output R')]
groups={**{'b'+str(i):f'Band {i}' for i in range(1,band_count+1)},'hp':'Low cut','lp':'High cut','master':'Master'}
allkeys=[a[0] for a in audio]+[p['symbol'] for p in inputs+outputs]+['latency']
# Keep 0.1.0 ports 0..125 intact. Both streams use the same centers.
for i,f in enumerate(spect):
    key='post'+str(i)
    add(key,f'Overlay output {f} Hz',-100,24,-100,'db',out=True)
    allkeys.append(key)
# New optional ports are appended. All 0.2.0 port numbers stay fixed.
first_extra=len(inputs)
for i in range(1,7):
    group=f'b{i}'
    choice(group+'_auto',f'Band {i} control',['Manual','Auto'],1,group)
    add(group+'_sensitivity',f'Band {i} sensitivity',0,100,50,'pc',group=group)
allkeys.extend(p['symbol'] for p in inputs[first_extra:])
for i in range(1,7):
    for symbol,label in [('fast','Fast'),('slow','Slow'),('ref','Reference')]:
        k=symbol+str(i)
        add(k,f'Band {i} {label} RMS',-100,48,-100,'db',out=True)
        allkeys.append(k)
# The 20 Hz pair is first on the graph, last in LV2. Leave every previous
# symbol, frequency and index intact for saved boards and older controllers.
for k,name in [('fft_20hz','Spectrum'),('post_20hz','Overlay output')]:
    add(k,name+' 20 Hz',-100,24,-100,'db',out=True)
    allkeys.append(k)
spect=[20]+spect
allkeys.extend(['display_request','display_notify'])  # Optional LV2 Atom input, never a saved control.
# Append to both the LV2 port list and VST3 parameter list. The legacy
# Auto/Sensitivity pairs keep their stride and the Atom ports stay at 188-189.
for i in range(1,7):
    key=f'b{i}_speed'
    add(key,f'Band {i} speed',0,100,50,'pc',group=f'b{i}')
    allkeys.append(key)
# Keep the six original sets of LV2 and VST3 indices. Each additional
# band has its own contiguous block of 15 inputs, then four meter ports.
legacy_ports=len(allkeys)
extra_start=len(inputs)
for i,hz in enumerate([60,320,1000,2000,5000,10000],7):
    n,m=len(inputs),len(outputs)
    band(i,hz)
    group=f'b{i}'
    choice(group+'_auto',f'Band {i} control',['Manual','Auto'],1,group)
    add(group+'_sensitivity',f'Band {i} sensitivity',0,100,50,'pc',group=group)
    add(group+'_speed',f'Band {i} speed',0,100,50,'pc',group=group)
    add(f'delta{i}',f'Band {i} dynamic change',-18,18,0,'db',out=True)
    for symbol,label in [('fast','Fast'),('slow','Slow'),('ref','Reference')]:
        add(symbol+str(i),f'Band {i} {label} RMS',-100,48,-100,'db',out=True)
    assert len(inputs)-n==15
    allkeys.extend(p['symbol'] for p in inputs[n:]+outputs[m:])
# Position 0 hides an unused slot. A host-enabled band is always shown,
# including old boards without position values. No ordering in the DSP.
dsp_inputs=len(inputs)
for i in range(1,band_count+1):
    k=f'b{i}_position'
    add(k,f'Band {i} position',0,band_count,i if i<=5 else 0,group=f'b{i}')
    allkeys.append(k)
for k,name in [('in_meter','Input sample peak'),('out_meter','Output sample peak')]:
    add(k,name,-100,48,-100,'db',out=True)
    allkeys.append(k)
assert len(set(allkeys))==len(allkeys)
head=['// Generated by tools/ports.py','#pragma once',f'#define LUODE_URI "{uri}"','enum Port {']
head.extend(f'    P_{k.upper()} = {i},' for i,k in enumerate(allkeys))
head.extend([f'    N_PORTS, N_INPUTS = {len(inputs)}, N_METERS = {len(outputs)}, AUTO_STRIDE = P_B2_AUTO - P_B1_AUTO, METER_STRIDE = P_FAST2 - P_FAST1, B_STRIDE = P_B2_ON - P_B1_ON, FFT_BANDS = {len(spect)}','};',
             'typedef struct {float lo,hi,initial; unsigned port;} Spec;','static const Spec bounds[N_INPUTS] = {'])
head.extend('    {%s,%s,%s,P_%s},'%(p['lo'],p['hi'],p['default'],p['symbol'].upper()) for p in inputs)
head+=['};',f'enum {{ BAND_COUNT={band_count}, DSP_INPUTS={dsp_inputs}, EXTRA_INPUTS_AT={extra_start}, EXTRA_STRIDE=15 }};',
       'typedef struct { int base,mode,speed,delta,meters,position; } BandPorts;',
       'static const BandPorts band_ports[BAND_COUNT] = {']
for i in range(1,band_count+1):
    head.append(f'    {{P_B{i}_ON,P_B{i}_AUTO,P_B{i}_SPEED,P_DELTA{i},P_FAST{i},P_B{i}_POSITION}},')
head+=['};','static const unsigned output_ports[N_METERS] = {']
head.extend('    P_'+p['symbol'].upper()+',' for p in outputs)
head+=['};','static const float centers[FFT_BANDS] = {'+', '.join(map(str,spect))+'};']
(here/'include/ports.h').write_text('\n'.join(head)+'\n')
prefix="""@prefix lv2: <http://lv2plug.in/ns/lv2core#> .
@prefix atom: <http://lv2plug.in/ns/ext/atom#> .
@prefix patch: <http://lv2plug.in/ns/ext/patch#> .
@prefix urid: <http://lv2plug.in/ns/ext/urid#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix doap: <http://usefulinc.com/ns/doap#> .
@prefix mod: <http://moddevices.com/ns/mod#> .
@prefix modgui: <http://moddevices.com/ns/modgui#> .
@prefix units: <http://lv2plug.in/ns/extensions/units#> .
@prefix pp: <http://lv2plug.in/ns/ext/port-props#> .
@prefix pg: <http://lv2plug.in/ns/ext/port-groups#> .
@prefix pset: <http://lv2plug.in/ns/ext/presets#> .
"""
def port(k,name,direction,audio,more=[]):
    a='Audio' if audio else 'Control'
    text=[f'a lv2:{direction}Port, lv2:{a}Port',f'lv2:index {allkeys.index(k)}',f'lv2:symbol "{k}"',f'lv2:name "{name}"']
    return '[ '+' ; '.join(text+more)+' ]'
def ctrl(p,out):
    k=p['symbol']
    props=[]
    more=[f'lv2:minimum {p["lo"]}',f'lv2:maximum {p["hi"]}',f'lv2:default {p["default"]}']
    if not out and k!='enabled':more.append(f'pg:group <{uri}#{p["group"]}>')
    if p['unit']:more.append('units:unit units:'+p['unit'])
    if p['toggle']:props.extend(['lv2:integer','lv2:toggled'])
    if k=='enabled': more.append('lv2:designation lv2:enabled');props.extend(['lv2:connectionOptional','pp:notOnGUI'])
    if k=='reset_peak':props.append('pp:trigger')
    if p['log']:props.append('pp:logarithmic')
    if p['items']:
        props.extend(['lv2:integer','lv2:enumeration'])
        more.append('lv2:scalePoint '+', '.join(f'[ rdfs:label "{v}" ; rdf:value {i} ]' for i,v in enumerate(p['items'])))
    if k.endswith('_position'):props+=['lv2:integer','pp:notOnGUI']
    if not out and (allkeys.index(k)>=legacy_ports or k.endswith(('_auto','_sensitivity','_speed'))):props.append('lv2:connectionOptional')
    if out:props+=['lv2:connectionOptional','pp:notOnGUI']
    if props:more.append('lv2:portProperty '+', '.join(props))
    return port(k,p['name'],'Output' if out else 'Input',False,more)
ports=[port(k,n,'Input' if i<2 else 'Output',True) for i,(k,n) in enumerate(audio)]
controls={p['symbol']:ctrl(p,out) for out,bank in [(False,inputs),(True,outputs)] for p in bank}
controls['latency']=port('latency','Latency','Output',False,['lv2:designation lv2:latency','lv2:portProperty lv2:reportsLatency, lv2:integer','units:unit units:frame'])
controls['display_request']=f"""[ a lv2:InputPort, atom:AtomPort ;
        lv2:index {allkeys.index('display_request')} ; lv2:symbol "display_request" ;
        lv2:name "Spectrum display request" ; lv2:designation lv2:control ;
        lv2:portProperty lv2:connectionOptional ; atom:bufferType atom:Sequence ;
        atom:supports patch:Message ]"""
controls['display_notify']=f"""[ a lv2:OutputPort, atom:AtomPort ;
        lv2:index {allkeys.index('display_notify')} ; lv2:symbol "display_notify" ;
        lv2:name "Spectrum frames" ; lv2:designation lv2:control ;
        lv2:portProperty lv2:connectionOptional ; atom:bufferType atom:Sequence ;
        atom:supports patch:Message ]"""
ports.extend(controls[k] for k in allkeys[len(audio):])
spec=prefix+'@prefix foaf: <http://xmlns.com/foaf/0.1/> .\n'
spec+=''.join(f'<{uri}#{g}> a pg:InputGroup ; lv2:index {i} ; lv2:name "{n}" ; lv2:symbol "{g}" .\n' for i,(g,n) in enumerate(groups.items()))
spec+=f"""
<{uri}#spectrumFrame> a rdf:Property ;
    rdfs:label "Spectrum frame" ; rdfs:range atom:Vector ;
    rdfs:comment "A targeted Get enables spectrum frames. Each vector contains version, mode and two sets of 31 dB values." .

<{uri}> a lv2:Plugin, lv2:ParaEQPlugin, doap:Project ;
    doap:name "Luode EQ" ;
    doap:homepage <https://awkinnunen.github.io/audio-plugins/#luode> ;
    doap:maintainer [
        a foaf:Person ;
        foaf:name "awkinnunen" ;
        foaf:homepage <https://awkinnunen.github.io/audio-plugins/#luode>
    ] ;
    doap:license <https://spdx.org/licenses/GPL-2.0-or-later.html> ;
    mod:brand "awkinnunen" ; mod:label "Luode EQ" ;
    lv2:minorVersion 16 ; lv2:microVersion 12 ;
    lv2:optionalFeature lv2:hardRTCapable, urid:map ;
    patch:readable <{uri}#spectrumFrame> ;
    rdfs:comment "Luode is a dynamic parametric EQ with up to twelve bands. Each band can process the full stereo signal, the Mid or the Side. Choose a fixed cut or boost, let Auto follow your playing, or set the threshold, ratio, attack and release yourself." ;
    lv2:port
    """+',\n    '.join(ports)+' .\n'
(lv2/'luode.ttl').write_text(spec)
(lv2/'modgui.ttl').write_text(prefix+f"""
<{uri}> modgui:gui [
    modgui:resourcesDirectory <modgui> ;
    modgui:iconTemplate <modgui/icon.html> ;
    modgui:stylesheet <modgui/style.css> ;
    modgui:javascript <modgui/editor.js> ;
    modgui:screenshot <modgui/screenshot.png> ;
    modgui:thumbnail <modgui/thumbnail.png> ;
    modgui:brand "awkinnunen" ; modgui:label "Luode EQ" ;
    modgui:monitoredOutputs """+',\n        '.join('[ lv2:symbol "'+p['symbol']+'" ]' for p in outputs if not p['symbol'].startswith(('fft','post')))+' ] .\n')
presets={
    'default':('Default',{}),
    'fretless':('Fretless control',dict(hp_on=1,hp_freq=28,lp_on=1,lp_freq=8500,lp_res=0.8,b1_gain=1.5,b2_freq=230,b2_gain=-1.4,b3_freq=420,b3_dyn=1,b3_sensitivity=59,b3_threshold=-28,b3_range=3,b4_freq=1320,b4_gain=2.2,b4_bw=.32,b4_dyn=1,b4_sensitivity=62,b4_threshold=-24,b4_range=4,b5_freq=3200,b5_gain=-1.5,b6_freq=6000,b6_gain=-2,level=-2)),
    'space':('Mid focus, clean sides',dict(hp_on=1,hp_freq=125,hp_target=2,b1_gain=1,b1_target=1,b2_freq=240,b2_gain=-2,b2_target=2,b3_freq=540,b3_dyn=1,b3_sensitivity=65,b3_target=1,b3_threshold=-28,b4_freq=1650,b4_gain=2.5,b4_target=1,b5_freq=3700,b5_dyn=1,b5_sensitivity=68,b5_threshold=-32,b5_range=4,b5_target=2,b6_gain=3,b6_target=2,level=-3)),
    'edge':('Dynamic bite',dict(b2_freq=200,b2_dyn=1,b2_threshold=-32,b2_range=4,b4_freq=1450,b4_dyn=2,b4_sensitivity=60,b4_threshold=-36,b4_attack=3,b4_release=80,b4_range=3,b5_freq=4200,b5_bw=.4,b5_dyn=1,b5_sensitivity=64,b5_threshold=-32,b5_attack=1,b5_range=5,level=-3))
}
# The three original sound presets use their original six-band layout.
for tag in ('fretless','space','edge'):
    changes=presets[tag][1]
    changes.update(b5_shape=0,b6_on=1,b6_position=6)
    for idx,freq in enumerate([80,160,397,1250,2500,8000],1):
        changes.setdefault(f'b{idx}_freq',freq)
    changes.setdefault('b5_bw',0.6)
manifest=prefix+f'<{uri}> a lv2:Plugin ; lv2:binary <luode.so> ; rdfs:seeAlso <luode.ttl>, <modgui.ttl> .\n'
presetfile=prefix
defaults={p['symbol']:p['default'] for p in inputs if p['symbol'] not in ['enabled','reset_peak']}
for tag,(name,overrides) in presets.items():
    assert overrides.keys()<=defaults.keys()
    values=defaults|overrides
    for p in inputs:
        assert p['lo']<=values.get(p['symbol'],p['default'])<=p['hi']
    base=f'<{uri}#{tag}> a pset:Preset ; lv2:appliesTo <{uri}> ; rdfs:label "{name}" ; '
    manifest+=base+'rdfs:seeAlso <presets.ttl> .\n'
    presetfile+=base+'lv2:port\n    '+',\n    '.join(f'[ lv2:symbol "{k}" ; pset:value {v} ]' for k,v in values.items())+' .\n'
(lv2/'manifest.ttl').write_text(manifest)
(lv2/'presets.ttl').write_text(presetfile)
(build/'schema.json').write_text(json.dumps(dict(uri=uri,inputs=inputs,outputs=outputs,audio=audio,keys=allkeys,presets=presets)))
def generate():
    src=here/'gui'
    read=lambda name:(src/name).read_text()
    mini={p['symbol']:[p['lo'],p['hi'],p['default'],p['log'],p['items']] for p in inputs}
    js=read('editor.js').replace('/*SCOPE*/',read('scope.js')).replace('/*BAND_COUNT*/',str(band_count)).replace('/*RESPONSE*/',read('response.js')).replace('/*SCHEMA*/',json.dumps(mini)).replace('/*CENTERS*/',json.dumps(spect))
    (ui/'editor.js').write_text(js.replace('/*FRAME_URI*/',uri+'#spectrumFrame'))
    (ui/'icon.html').write_text(read('icon.html').replace('@@MARK@@',base64.b64encode((src/'mark.svg').read_bytes()).decode()))
    (ui/'style.css').write_text(read('style.css').replace('@ROOT@','.luode{{{cns}}}'))
if (here/'gui/editor.js').exists():generate()

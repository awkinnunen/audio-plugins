# SPDX-License-Identifier: GPL-3.0-only
"""Build the offline players from the pinned plug-in sources."""
from io import BytesIO
from pathlib import Path
import base64, json, os, re, shutil, subprocess as sp, sys, tarfile, tempfile, wave, zipfile

web=Path(__file__).resolve().parent
repo=web.parent
work=repo/'build/web'
site=repo/'docs'
projects=repo.parent
spec={
    'deusva':('Deusva','5f9cfafbf4aee329d0ed42243f3669539a8f9c57','urn:plugarikehitys:usva',552000,1),
    'overglint':('Overglint','1fecc317cc09173d175d5de0bcd46996e0b8d29a','urn:plugarikehitys:a-stretch',432000,2),
    'fast':('Shimmizita-Fast','cfab447c367d2dacd8ae9d3ba5aa0ea09f3b7823','urn:plugarikehitys:shimmizita-fast',576000,2),
    'zam':('ZaMultiCompX2-Extended','be512bbcc2253572758ad54ebac137e0647db68e','https://github.com/awkinnunen/ZaMultiCompX2-Extended',240000,2)
}
def source(name,path):
    if name=='zam':
        return (work/'zam'/path).read_text()
    folder,sha=spec[name][:2]
    return sp.check_output(['git','-C',projects/folder,'show',sha+':'+path]).decode()

def prepare_zam(out):
    # Same extraction as desktop/tools/prepare.py, without any JUCE dependencies.
    h,c=[source('zam','plugin/ZaMultiCompX2Plugin.'+ext) for ext in ('hpp','cpp')]
    core=h[:h.index('#ifndef ZAM')]+'''
#pragma once
#include <cmath>
#include <cstdint>
#include <algorithm>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
namespace desktop {
'''
    core+=h[h.index('#define MAX_FILT'):h.index('    ZaMultiCompX2Plugin();')].replace(' : public Plugin','')
    core+="""
    explicit ZaMultiCompX2Plugin(double sr) : rateHz(sr) { loadProgram(0); }
    double getSampleRate() const { return rateHz; }
    double rateHz;
"""
    core+=h[h.index('    float getParameterValue'):h.index('END_NAMESPACE_DISTRHO')].replace(' override;', ';')
    core+=c[c.index('void ZaMultiCompX2Plugin::loadProgram'):c.index('Plugin* createPlugin()')]
    (out/'ZamCore.hpp').write_text(core+'\n}\n')

def build_zam_reference(out):
    # Compile a real LV2 reference with the same full-range crossovers as
    # the browser. Do not edit the vendor directory or the development tree.
    base=repo/'desktop/vendor/zam'
    assert (base/'REVISION').read_text().strip()==spec['zam'][1]
    assert (base/'dpf/REVISION').read_text().strip()=='95ca137d46fae634b70e5d6f2c62ace6de6e9323'
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)/'zam'
        shutil.copytree(base,stage)
        for path in ('modgui','plugin'):
            shutil.copytree(stage/path,out/path,dirs_exist_ok=True)
        # The reference has no X11/graphics editor or optional desktop libraries.
        sp.run(['make','-s','NOOPT=true','PKG_CONFIG=false'],cwd=stage,check=True)
        binary=stage/'bin/ZaMultiCompX2Extended.lv2/ZaMultiCompX2Extended'
        return [binary.with_suffix(ext).read_bytes() for ext in ('.so','.ttl')]

def binary(name,out):
    if name=='overglint':
        with tarfile.open(projects/'Overglint/downloads/Overglint-1.2.1-Linux-x86_64-LV2.tar.gz') as z:
            data,ttl=[z.extractfile('Overglint.lv2/overglint.'+ext).read() for ext in ('so','ttl')]
    elif name=='zam':
        data,ttl=build_zam_reference(out)
    elif name=='fast':
        with zipfile.ZipFile(repo/'build/packages/ShimmizitaFast-Linux-LV2.zip') as z:
            data,ttl=[z.read('ShimmizitaFast.lv2/shimmizita.'+ext) for ext in ('so','ttl')]
    else:
        with zipfile.ZipFile(repo/'build/packages/Deusva-Linux-LV2.zip') as z:
            data,ttl=[z.read('Usva.lv2/usva.'+ext) for ext in ('so','ttl')]
    (out/'reference.so').write_bytes(data)
    return ttl.decode()

def ports(ttl):
    result=[]
    for p in re.split(r'\[\s*a\s+lv2:',ttl)[1:]:
        if 'lv2:index' not in p:continue
        def num(key):
            m=re.search(r'lv2:'+key+r'\s+([-+.0-9]+)',p)
            return float(m[1]) if m else 0
        assert num('index')==len(result)
        key=re.search(r'lv2:symbol\s+"([^"]+)"',p)[1]
        kind='out' if 'OutputPort' in p else 'in'
        if 'AudioPort' in p:kind='audio-'+kind
        result.append(dict(key=key,type=kind,min=num('minimum'),max=num('maximum'),
                           init=num('default'),log='#logarithmic' in p))
    return result

def material(name):
    path=work/name/'material.json'
    if path.exists():return json.loads(path.read_text())
    page=(site/(name+'.html')).read_text()
    data=json.loads(page.split('<script id="material" type="application/json">')[1].split('</script>')[0])
    # Keep the original stereo regression case for the two DSP test suites.
    # The published player streams the shared nine-second recording instead.
    if name=='zam' and len(data['tracks'])==1:
        with wave.open(str(web/'fixtures/swansong-5.wav'),'rb') as wav:
            assert wav.getparams()[:4]==(2,3,48000,240000)
            pcm=wav.readframes(wav.getnframes())
        planar=bytearray(len(pcm))
        for byte in range(3):
            planar[byte:len(pcm)//2:3]=pcm[byte::6]
            planar[len(pcm)//2+byte::3]=pcm[byte+3::6]
        data['tracks'].append(base64.b64encode(planar).decode())
    path.write_text(json.dumps(data,separators=(',',':')))
    return data

def compile_dsp(name):
    out=work/name
    out.mkdir(parents=True,exist_ok=True)
    data=material(name)
    folder,sha,uri,n,ch=spec[name]
    ttl=binary(name,out)
    assert '<'+uri+'>' in ttl
    meta=ports(ttl)
    assert len(meta)==dict(zam=42,overglint=37,deusva=14,fast=16)[name],meta
    # Shimmizita interleaves outputs and inputs. Use the actual LV2 indices
    # for both the loop renderer and the streaming host.
    inputs=[i for i,p in enumerate(meta) if p['type']=='audio-in']
    outputs=[i for i,p in enumerate(meta) if p['type']=='audio-out']
    assert len(inputs)==len(outputs)==ch and sorted(inputs+outputs)==list(range(2*ch))
    for i in inputs+outputs:meta[i]['type']='audio'
    ins=[i for i,p in enumerate(meta) if p['type']=='in']
    meters=[i for i,p in enumerate(meta) if p['type']=='out']
    assert len(ins)+len(meters)==len(meta)-ch*2
    assert len(meters)==dict(zam=8,overglint=8,deusva=5,fast=0)[name]
    defaults={meta[i]['key']:meta[i]['init'] for i in ins}
    assert data['settings'].keys()<=defaults.keys()
    defaults.update(data['settings'])
    if name=='zam':
        for i,key,freq in [(22,'xover1',160),(23,'xover2',1400)]:
            p=meta[i]
            assert (p['key'],p['min'],p['max'],p['init'],p['log'])==(key,20,14000,freq,True)
            defaults[key]=p['init']
    if name=='deusva':
        release=meta[5]
        assert (release['key'],release['min'],release['max'],release['init'])==('release',10,500,120)
        defaults.update(learn=0,listen=0,lv2_enabled=1)
    for i in ins:
        p=meta[i]
        assert p['min']-1e-6<=defaults[p['key']]<=p['max']+1e-6,p
    step=256
    learn=96000//step if ch==1 else 0
    extra=step*(learn+1) if learn else 0
    cfg=dict(id=name,frames=n,channels=ch,extra=extra,step=step,learnBlocks=learn,
             blocks=(n+step-1)//step,meters=[meta[i]['key'] for i in meters],ports=meta,defaults=defaults)
    if data.get('dualMono'):
        assert ch==2
        cfg['dualMono']=True
    (out/'config.json').write_text(json.dumps(cfg,separators=(',',':')))
    def indices(seq):return ','.join(map(str,seq))
    code=f"""
#include <array>
constexpr char pluginUri[]="{uri}";
constexpr unsigned channels={ch}, frames={n}, extra={extra}, step={step}, learnBlocks={learn};
constexpr unsigned portCount={len(meta)}, meterCount={len(meters)};
constexpr unsigned audioInputs[]={{{indices(inputs)}}}, audioOutputs[]={{{indices(outputs)}}};
constexpr unsigned controlPorts[]={{{indices(ins)}}};
constexpr std::array<unsigned,meterCount> meterPorts={{{indices(meters)}}};
"""
    if learn:
        assert len(data['profile'])==9
        code+=f"constexpr float profile[]={{{indices(data['profile'])}}};\nconstexpr int humMask={data['mask']};\n"
    (out/'settings.hpp').write_text(code)
    for header in ('lv2.h','state.h','urid.h'):
        (out/header).write_text(source('deusva','src/'+header))
    if name=='zam':
        prepare_zam(out)
    elif name=='fast':
        # The WASM host has no C++ exceptions. Leave the DSP intact and
        # remove only the allocation exception handler in the LV2 factory.
        cpp=source(name,'src/shimmizita.cpp')
        for token in ('try{','}catch(...){return nullptr;}'):
            assert cpp.count(token)==1
            cpp=cpp.replace(token,'')
        (out/'shimmizita.cpp').write_text(cpp)
    else:
        for path in (['overglint.c','include/dsp_sample.h'] if name=='overglint' else ['src/usva.c','src/learn.h']):
            (out/Path(path).name).write_text(source(name,path))
    w=Path(os.environ.get('WASI_ROOT',projects/'double-tracker/dwarf/build/wasm-sdk/usr')).resolve()
    llvm=w/'lib/llvm-22'
    env=dict(os.environ,PATH=str(llvm/'bin')+':'+str(w/'bin')+':'+os.environ['PATH'],
             LD_LIBRARY_PATH=str(llvm/'lib')+':'+os.environ.get('LD_LIBRARY_PATH',''))
    def run(*cmd):sp.run(cmd,cwd=out,env=env,check=True)
    options=['--target=wasm32-wasip1','--sysroot='+str(w),'-O3','-ffp-contract=off','-I.']
    model='-D'+name.upper()
    objs=[]
    if name=='fast':
        objs=['shimmizita.cpp','-D_LIBCPP_VERBOSE_ABORT(...)=__builtin_trap()']
    elif name!='zam':
        run('clang',*options,'-std=gnu11','-c','overglint.c' if name=='overglint' else 'usva.c','-o','effect.o')
        objs=['effect.o']
    run('clang++',*options,'-isystem',llvm/'include/wasm32-wasi/c++/v1','-std=c++17',
        '-fno-exceptions','-fno-rtti','-mexec-model=reactor',model,web/'host.cpp',*objs,
        '-Wl,--export=input,--export=controls,--export=render,--export=liveInput,--export=livePorts,--export=liveStart,--export=liveRun,--strip-all','-nodefaultlibs','-lc',
        llvm/'lib/clang/22/lib/wasi/libclang_rt.builtins-wasm32.a','-o','dsp.wasm')
    run('c++','-std=c++17','-I.','-O2',model,'-DREFERENCE',web/'host.cpp','-ldl','-o','reference')
    print(name,len(ins),'controls,',len(meters),'meters,',(out/'dsp.wasm').stat().st_size,'bytes',flush=True)

song='<a href="https://freemusicarchive.org/music/Josh_Woodward/Breadcrumbs/JoshWoodward-Breadcrumbs-01-Swansong/" target="_blank" rel="noopener">Swansong by Josh Woodward</a>, edited excerpt · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>'
copy={
    'fast':('Shimmizita Fast',
        'Drag a dial up or down. Hold Shift for finer control. Double-click to reset a dial. Click Active to hear the original.',
        'The bass arpeggio starts with Pitch shift and Pitch mix at zero. To hear shimmer, try Pitch shift at +5 st and Pitch mix at 35%. Mode spreads the pitch across eight delay lines. Mod source blends the input envelope (0%) and the LFO (100%).',
        'Black and Blue Basses by Karoryfer · CC0 · Shimmizita Fast by awkinnunen, adapted from Guitarix Gxshimmizita'),
    'overglint':('Overglint',
        'Drag the dials vertically. Try Pre, Parallel and Post with Presence and Air on. Click Active to hear the original.',
        'The sliders set band offsets from each master threshold. The two meters per band show what Upward Comp and Dyno add.',
        song+' · Overglint 1.2.1'),
    'deusva':('Deusva',
        'Play the riff or loop the quiet ending. Click Active for bypass. Listen isolates the removed sound. Learn uses a recorded pause on the default bass loop. With other sources, press Learn during two quiet seconds of playback. Reset restores the board profile.',
        'Release sets how quickly noise reduction returns (10–500 ms). This demo starts at 40 ms. The Dwarf profile starts at −68.33 dBFS. The recording is a mono sum of a stereo pedalboard return with Deusva bypassed. Other effects are audible. Match input applies −18 dB before processing and compensates after it. Turn it off to try the recorded level. The extra 32 dB applies only to the original short pause. Learning is local to this page.',
        'Original bass performance · Deusva 1.1.0'),
    'zam':('ZaMultiCompX2 Extended',
        'Solo a band and drag the red or blue crossover. Hold Shift to fine-tune. Double-click a handle to return it to its triangle.',
        'Both handles cover 20 Hz to 14 kHz on a logarithmic scale. Moving one into the other pushes it along. Red splits Low and Mid at 160 Hz by default. Blue splits Mid and High at 1,400 Hz. The bass loop sends the same signal to both inputs. Swansong has independent left and right channels. Bass Mono sums only the low band. Mono checks the entire output.',
        'Black and Blue Basses by Karoryfer · CC0 · '+song+' · ZaMultiCompX2 Extended by Damien Zammit and awkinnunen · 1.0.2')
}

def with_hearing_notice(html):
    transport='<div class="transport">'
    assert html.count(transport)==1 and html.count('id="play"')==1
    warning=('<div id="hearing" style="color:#c1c9d4;font:13px/1.45 system-ui,sans-serif">'
             '<strong style="color:#ffcf86">Protect your hearing.</strong> Start with the volume low.</div>\n')
    return html.replace(transport,warning+transport).replace('id="play"','id="play" aria-describedby="hearing"')

def page(name):
    out=work/name
    title,tip,about,credit=copy[name]
    folder='lv2/modgui/' if name=='deusva' else 'modgui/'
    names=('icon-zamulticompx2.html','stylesheet-zamulticompx2.css','dynamics.js') if name=='zam' else ('icon.html','style.css','editor.js')
    if name=='fast':
        # The desktop reference can predate the MOD panel. Use the same revision as the DSP.
        folder,sha=spec[name][:2]
        archive=sp.check_output(['git','-C',projects/folder,'show',sha+':downloads/ShimmizitaFast-Dwarf.tar.gz'])
        with tarfile.open(fileobj=BytesIO(archive),mode='r:gz') as bundle:
            panel,css=[bundle.extractfile('ShimmizitaFast.lv2/modgui/'+file).read().decode().replace('{{{cns}}}','-web')
                       for file in names[:2]]
        panel=panel.replace('<div class="mod-footswitch','<button type="button" aria-label="Reverb active" class="mod-footswitch')
        panel=panel.replace('class="sf-led on"></span></div>','class="sf-led on"></span></button>')
        js=(web/'fast.js').read_text()
    else:
        panel,css,js=[source(name,folder+file).replace('{{{cns}}}','-web') for file in names]
    panel=panel.split('<div class="mod-pedal-input">')[0].rstrip()+'</div>'
    css=css.replace('url(/resources/slider.png{{{ns}}})','none')
    extra=''
    mono='<button id="mono" aria-pressed="false" title="Sum both outputs to mono">Mono</button>'
    if name=='deusva':
        # Use the demo preset for the initial dial graphics and for the
        # MOD editor's single-control resets (Home and double-click).
        cfg=json.loads((out/'config.json').read_text())
        ranges={}
        for port in cfg['ports']:
            key=port['key']
            if key not in ('reduction','sensitivity','release','hum'):continue
            lo,hi,value=port['min'],port['max'],cfg['defaults'][key]
            ranges[key]=[lo,hi,value]
            text=f'{value:g} ms' if key=='release' else f'{value:g} dB'
            if key=='sensitivity' and value>0:text='+'+text
            if key=='hum' and not value:text='Off'
            angle=270*(value-lo)/(hi-lo)
            panel,count=re.subn(r'(data-uv="'+key+r'"[^>]*--uv-a:)[\d.]+deg(.*?<b>).*?(</b>)',
                                 lambda m:f'{m[1]}{angle:g}deg{m[2]}{text}{m[3]}',panel)
            assert count==1
        js,count=re.subn(r'var ranges=\{[^;]+\};','var ranges='+json.dumps(ranges)+';',js)
        assert count==1 and len(ranges)==4
        mono=''
        extra="""<div id="profile">Dwarf profile · Saved with the pedalboard</div>
<div class="monitor"><button id="match" aria-pressed="true" title="Reduce the input by 18 dB and restore the listening level after processing">Match input −18 dB</button>
<button id="quiet" aria-pressed="false" title="Loop just the pause with 32 dB of listening gain">Noise loop +32 dB</button></div>"""
    audio=material(name)
    if name=='zam':audio['tracks']=audio['tracks'][:1]
    fields=dict(NAME=title,TIP=tip,ABOUT=about,CREDIT=credit,ID=name,EXTRA=extra,MONO=mono,
                PANEL=panel,MODCSS=css,EDITOR=js,CONFIG=(out/'config.json').read_text(),
                MATERIAL=json.dumps(audio,separators=(',',':')),
                WASM=base64.b64encode((out/'dsp.wasm').read_bytes()).decode(),
                PLAYER=(web/'player.js').read_text(),WORKER=(web/'worker.js').read_text(),
                CSS=(web/'player.css').read_text()+'\n'+(web/'source.css').read_text(),
                PICKER=(web/'source.html').read_text(),SOURCE=(web/'source.js').read_text(),
                LIVE=(web/'live-worklet.js').read_text())
    if name in ('zam','fast'):
        fields['CSS']+='\n'+(web/(name+'.css')).read_text()
    if name=='zam':
        fields['PLAYER']+='\n'+(web/'zam.js').read_text()
        # The MOD panel has a fixed 466 px rail. This page resizes with its frame.
        assert js.count(' * 466;')==1
        fields['EDITOR']=js.replace(' * 466;', ' * rail.clientWidth;')
    html=re.sub('__([A-Z]+)__',lambda m:fields[m[1]],(web/'player.html').read_text())
    if name in ('deusva','overglint','fast'):html=with_hearing_notice(html)
    assert '{{' not in html and 'fetch(' not in html and '/home/' not in html
    (site/(name+'.html')).write_text(re.sub(r'[ \t]+$', '', html, flags=re.M))

if __name__=='__main__':
    for ident in spec:
        if '--pages' not in sys.argv:compile_dsp(ident)
        page(ident)

# SPDX-License-Identifier: GPL-3.0-only
"""Exercise only files extracted from the candidate download ZIPs."""
from pathlib import Path
import zipfile
import os, sys, subprocess as sp, tempfile, time
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'tools'))
from package import out,products,root,system
def run(*args,timeout=100):
    print(*args,flush=True)
    sp.run(args,check=True,timeout=timeout)
def check(path,product,fmt):
    z=out/(product+'-'+system+'-'+fmt+'.zip')
    path.mkdir()
    with zipfile.ZipFile(z) as f:
        assert not f.testzip()
        if product=='Deusva':
            assert f.read('DISCLAIMER.txt')==(here.parent/'Deusva-DISCLAIMER.txt').read_bytes()
        else:
            assert 'DISCLAIMER.txt' not in f.namelist()
        assert f.read('COPYING')==(here.parent/'COPYING').read_bytes()
        assert f.read('NOTICES.md')==(here.parent/'NOTICES.md').read_bytes()
        assert len([p for p in f.namelist() if p.startswith('licenses/')])>=14
        if system=='macOS':run('ditto','-x','-k',z,path)
        else:f.extractall(path)
    for model,stem,lv2,code,manufacturer in products[product]:
        if fmt=='LV2':
            folder=path/(lv2+'.lv2')
            if os.environ.get('GITHUB_ACTIONS'):
                from rdflib import Graph
                for p in folder.glob('*.ttl'):Graph().parse(p,format='turtle')
            run(sys.executable,here/'dsp.py',folder)
            run(sys.executable,here/'editor.py',folder,timeout=22)
            continue
        plug=path/(stem+('.component' if fmt=='AU' else '.vst3'))
        if system=='Windows':
            if os.environ.get('GITHUB_ACTIONS'):
                run(root/'build/validator/pluginval.exe','--strictness-level','5','--validate',plug,timeout=210)
            plug=plug/'Contents/x86_64-win'/(stem+'.vst3')
        if system=='macOS':
            run('codesign','--verify','--strict','--all-architectures',plug)
            run('lipo',plug/'Contents/MacOS'/stem,'-verify_arch','x86_64','arm64')
            if fmt=='AU':
                assert os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted'
                target=Path('/Library/Audio/Plug-Ins/Components')/plug.name
                assert not target.exists()
                run('sudo','-n','ditto',plug,target)
                run('sudo','-n','touch',target.parent)
                sp.run(['killall','-9','-u',str(os.getuid()),'AudioComponentRegistrar'])
                for _ in range(12):
                    time.sleep(2)
                    if code in sp.check_output(['auval','-a'],text=True):break
                run('auval','-v','aufx',code,manufacturer)
                plug=target
        run(sys.executable,here/'host.py',plug,model,timeout=55)
with tempfile.TemporaryDirectory() as t:
    for fmt in {'Linux':['VST3','LV2'],'macOS':['VST3','AU'],'Windows':['VST3']}[system]:
        for product in products:check(Path(t)/(product+fmt),product,fmt)

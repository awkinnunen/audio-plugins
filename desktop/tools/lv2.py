# SPDX-License-Identifier: GPL-3.0-only
"""Build original Linux processors and register the matching native X11 UIs."""
from pathlib import Path
import shutil
import subprocess as sp
import sys
import tempfile
root=Path(__file__).resolve().parents[2]
v=root/'desktop/vendor'
native=root/'build/native'
target=root/'build/bundles'
def add(bundle,name,uri,meters=()):
    ui='https://awkinnunen.github.io/audio-plugins/ui/'+name.lower()
    shutil.copyfile(native/(name+'_UI.so'),bundle/'editor.so')
    manifest=bundle/'manifest.ttl'
    assert '<'+uri+'>' in manifest.read_text(),uri
    with manifest.open('a') as f:
        f.write(f"""
@prefix ui: <http://lv2plug.in/ns/extensions/ui#> .
<{uri}> ui:ui <{ui}> .
<{ui}> a ui:X11UI ;
    ui:binary <editor.so> ;
    lv2:requiredFeature ui:parent, ui:idleInterface ;
    lv2:optionalFeature ui:resize ;
    lv2:extensionData ui:resize, ui:idleInterface .
""")
        for i in meters:
            f.write(f'<{ui}> ui:portNotification [ ui:plugin <{uri}> ; ui:portIndex {i} ; ui:protocol ui:floatProtocol ] .\n')
    print(name,uri,flush=True)
def build_zam(stage):
    z=stage/'zam'
    shutil.copytree(v/'zam',z)
    sp.run(['make','NOOPT=true'],cwd=z,check=True)
    b=target/'ZaMultiCompX2Extended.lv2'
    if b.exists():shutil.rmtree(b)
    shutil.copytree(z/'bin'/b.name,b)
    add(b,'Zam','https://github.com/awkinnunen/ZaMultiCompX2-Extended',range(32,40))

def build_deusva():
    target.mkdir(parents=True,exist_ok=True)
    b=target/'Usva.lv2'
    if b.exists():shutil.rmtree(b)
    shutil.copytree(v/'deusva/lv2',b)
    shutil.copy(v/'deusva/COPYING',b)
    shutil.copy(v/'deusva/DISCLAIMER.txt',b)
    sp.run(['cc','-std=gnu11','-O3','-ffp-contract=fast','-fno-math-errno','-fPIC','-shared','-fvisibility=hidden','src/usva.c','-Wl,--no-undefined','-lm','-o',b/'usva.so'],cwd=v/'deusva',check=True)
    add(b,'Deusva','urn:plugarikehitys:usva',range(8,12))

def build():
    if target.exists():shutil.rmtree(target)
    build_deusva()
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)
        f=stage/'fast'
        shutil.copytree(v/'fast',f)
        (f/'build').mkdir()
        sp.run(['c++','-std=c++14','-O3','-fPIC','-fno-math-errno','-ffp-contract=fast','-fvisibility=hidden','-fvisibility-inlines-hidden','-shared','-Wl,--no-undefined','-Iinclude','src/shimmizita.cpp','-o','build/fast.so'],cwd=f,check=True)
        sp.run([sys.executable,'lv2/metadata.py'],cwd=f,check=True)
        b=target/'ShimmizitaFast.lv2'
        shutil.copytree(f/'build/lv2'/b.name,b)
        add(b,'Shimmer','urn:plugarikehitys:shimmizita-fast')
        build_zam(stage)
        o=stage/'octo'
        shutil.copytree(v/'octo',o)
        (o/'modules').mkdir()
        (o/'modules/RTNeural').symlink_to(v/'RTNeural')
        (o/'JUCE').symlink_to(v/'JUCE')
        for variant,suffix,extra in [('mono','',''),('stereo','-ST','ST')]:
            sp.run(['bash','dwarf/build.sh',target,variant,'desktop'],cwd=o,check=True)
            add(target/('PunkXros'+suffix+'.lv2'),'Octo'+extra,'urn:punkxros:lv2:b3k-'+variant)
if __name__=='__main__':build()

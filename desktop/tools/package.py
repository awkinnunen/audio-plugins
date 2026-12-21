# SPDX-License-Identifier: GPL-3.0-only
from pathlib import Path
import shutil
import subprocess as sp
import sys, os
import zipfile
import tempfile
root=Path(__file__).resolve().parents[2]
src=root/'desktop'
v=src/'vendor'
out=root/'build/packages'
system={'linux':'Linux','darwin':'macOS','win32':'Windows'}[sys.platform]
products={
    'Deusva':[('Deusva','Deusva','Usva','DsvA','AwKn')],
    'ShimmizitaFast':[('Shimmer','Shimmizita Fast','ShimmizitaFast','ShmF','AwKn')],
    'ZaMultiCompX2-Extended':[('Zam','ZaMultiCompX2 Extended','ZaMultiCompX2Extended','AxM2','AwKn')],
    'OctoXros':[('Octo','Punk Xros','PunkXros','X182','Xros'),('OctoST','Punk Xros-ST','PunkXros-ST','X1ST','Xros')]}
zam_only=os.getenv('ZAM_ONLY')=='1'
deusva_only=os.getenv('DEUSVA_ONLY')=='1'
if deusva_only:
    products={'Deusva':products['Deusva']}
elif zam_only:
    products={'ZaMultiCompX2-Extended':products['ZaMultiCompX2-Extended']}
def archive(directory,dest):
    with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        for path in sorted(directory.rglob('*')):
            if path.is_file() and not path.is_symlink() and '__pycache__' not in path.parts:
                z.write(path,path.relative_to(directory))
def notices(d):
    d.mkdir(parents=True,exist_ok=True)
    for name in ('NOTICES.md','COPYING'):shutil.copy(src/name,d)
    n=d/'licenses'
    n.mkdir()
    m=v/'JUCE/modules'
    gfx=m/'juce_graphics/image_formats'
    sdk=m/'juce_audio_processors/format_types'
    files={'PunkXros.txt':v/'octo/LICENSE','RTNeural.txt':v/'RTNeural/LICENSE',
           'Eigen-MPL-2.0.txt':v/'octo/dwarf/licenses/Eigen-MPL-2.0.txt',
           'json-MIT.txt':v/'octo/dwarf/licenses/json-MIT.txt',
           'Guitarix.md':v/'fast/NOTICE.md','Guitarix-LV2.txt':v/'fast/LV2-NOTICE.txt',
           'GPL-2.0.txt':v/'fast/COPYING','ZaMultiComp.md':v/'zam/CREDITS.md',
           'NOTICE.LV2':v/'zam/NOTICE.LV2','NOTICE.DPF':v/'zam/NOTICE.DPF',
           'JUCE.md':v/'JUCE/LICENSE.md','Steinberg.txt':sdk/'VST3_SDK/LICENSE.txt',
           'AudioUnitSDK.txt':m/'juce_audio_plugin_client/AU/AudioUnitSDK/LICENSE.txt',
           'JPEG.txt':gfx/'jpglib/README','PNG.txt':gfx/'pnglib/LICENSE',
           'zlib.txt':m/'juce_core/zip/zlib/README'}
    for name,p in files.items():shutil.copy(p,n/name)
    def headers(paths):return '\n'.join(p.read_text().split('*/',1)[0]+'*/\n' for p in paths)
    (n/'LV2.txt').write_text(headers([v/'deusva/src'/p for p in ('lv2.h','state.h','urid.h')]+
        [sdk/'LV2_SDK/lv2/lv2'/p for p in ('ui/ui.h','core/lv2.h')]),encoding='utf-8')
    (n/'ISC.txt').write_text(headers([m/'juce_core/juce_core.h',m/'juce_core/zip/zlib/zlib.h']),encoding='utf-8')
def bundle(directory,fmt,product):
    notices(directory)
    if product=='Deusva':shutil.copy(src/'Deusva-DISCLAIMER.txt',directory/'DISCLAIMER.txt')
    for target,stem,lv2,_,_ in products[product]:
        if fmt=='LV2':p=root/'build/bundles'/(lv2+'.lv2')
        else:p=root/'build/native'/(target+'_artefacts')/'Release'/fmt/(stem+('.component' if fmt=='AU' else '.vst3'))
        path=directory/p.name
        shutil.copytree(p,path)
        if system=='macOS':
            sp.run(['lipo',path/'Contents/MacOS'/stem,'-verify_arch','arm64','x86_64'],check=True)
            sp.run(['codesign','--force','--sign','-','--timestamp=none',path],check=True)
            sp.run(['codesign','--verify','--strict','--all-architectures',path],check=True)
    paths={'LV2':'~/.lv2/', 'VST3':{'Linux':'~/.vst3/','Windows':'C:/Program Files/Common Files/VST3/','macOS':'~/Library/Audio/Plug-Ins/VST3/'}[system],
           'AU':'~/Library/Audio/Plug-Ins/Components/'}
    (directory/'INSTALL.txt').write_text('Copy the complete plug-in folder(s) to '+paths[fmt]+
        '\nClose and rescan your host. Replace any previous copy with the same identifier.\n'+
        'Keep all files inside each bundle together. See NOTICES.md for credits and source.\n'+
        ('Use Release for 10–500 ms. Release (legacy) preserves older 40–500 ms automation. The last control changed takes effect.\n' if product=='Deusva' and fmt!='LV2' else '')+
        ('Red and blue handles set both crossover frequencies. The legacy automation lanes keep the original mapping.\n' if product=='ZaMultiCompX2-Extended' else '')+
        ('These are universal ad hoc signed builds without Apple notarization.\n' if system=='macOS' else ''),encoding='utf-8')
    archive(directory,out/(product+'-'+system+'-'+fmt+'.zip'))
def main():
    out.mkdir(exist_ok=True,parents=True)
    if system=='Linux':
        import lv2
        if deusva_only:
            lv2.build_deusva()
        elif zam_only:
            lv2.target.mkdir(parents=True,exist_ok=True)
            with tempfile.TemporaryDirectory() as t:lv2.build_zam(Path(t))
        else:
            lv2.build()
        with tempfile.TemporaryDirectory() as t:
            stage=Path(t)
            notices(stage)
            if not (deusva_only or zam_only):archive(stage,out/'OctoXros-notices.zip')
            shutil.copytree(src,stage/'desktop',ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
            shutil.copytree(root/'.github/workflows',stage/'.github/workflows')
            archive(stage,out/'Desktop-source.zip')
    for fmt in {'Linux':['LV2','VST3'],'Windows':['VST3'],'macOS':['VST3','AU']}[system]:
        for product in products:
            with tempfile.TemporaryDirectory() as temp:
                bundle(Path(temp),fmt,product)
if __name__=='__main__':main()

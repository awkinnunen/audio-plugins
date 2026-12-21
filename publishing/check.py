"""Audit the complete set of CI artifacts before publishing them together."""
from pathlib import Path
import hashlib,sys,zipfile
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'desktop/tools'))
from package import products
folder=Path(sys.argv[1])
expected={'Desktop-source.zip','OctoXros-notices.zip'}
with zipfile.ZipFile(folder/'Desktop-source.zip') as source:
    assert not source.testzip()
    for path in (root/'desktop').rglob('*'):
        if not path.is_file() or 'vendor' in path.parts or '__pycache__' in path.parts:continue
        assert path.read_bytes()==source.read(path.relative_to(root).as_posix()),path
    for name in ['deusva','zam','zam/dpf','octo','octo-legacy','JUCE','fast','RTNeural']:
        revision=source.read('desktop/vendor/'+name+'/REVISION').strip()
        assert len(revision)==40 and revision in source.read('desktop/tools/vendor.py')
    for file in ('deusva/src/usva.c','fast/src/shimmizita.cpp','zam/plugin/ZaMultiCompX2Plugin.cpp',
                 'octo/assets/models/b3k_model.json','octo-legacy/CMakeLists.txt','JUCE/CMakeLists.txt',
                 'RTNeural/RTNeural/RTNeural.h'):
        assert source.read('desktop/vendor/'+file)
    for file in ('deusva/lv2/modgui/icon.html','fast/lv2/icon.html','zam/modgui/icon-zamulticompx2.html','octo/dwarf/modgui/icon.html'):
        assert b'awk-wave' in source.read('desktop/vendor/'+file), file
    assert hashlib.sha256(source.read('desktop/vendor/octo/assets/gui/mark.png')).hexdigest()=='4033adbf4e94a73dd8be6e5699ac6acf9c0b4e4c564dcb0a9ec523810c890320'
    licenses={f:source.read(f) for f in source.namelist() if f.startswith('licenses/') or f in ['NOTICES.md','COPYING']}
    assert len(licenses)>=16
with zipfile.ZipFile(folder/'OctoXros-notices.zip') as supplement:
    for f,data in licenses.items():assert supplement.read(f)==data
for product,items in products.items():
    for fmt in ['Linux-LV2','Linux-VST3','Windows-VST3','macOS-VST3','macOS-AU']:
        name=product+'-'+fmt+'.zip'
        expected.add(name)
        with zipfile.ZipFile(folder/name) as z:
            assert not z.testzip()
            if product=='Deusva':
                assert z.read('DISCLAIMER.txt').replace(b'\r\n',b'\n')==(root/'desktop/Deusva-DISCLAIMER.txt').read_bytes()
            for f,data in licenses.items():
                assert z.read(f).replace(b'\r\n',b'\n')==data.replace(b'\r\n',b'\n'),(name,f)
            for _,stem,lv2,_,_ in items:
                path={'Linux-LV2':lv2+'.lv2/editor.so',
                      'Linux-VST3':stem+'.vst3/Contents/x86_64-linux/'+stem+'.so',
                      'Windows-VST3':stem+'.vst3/Contents/x86_64-win/'+stem+'.vst3',
                      'macOS-VST3':stem+'.vst3/Contents/MacOS/'+stem,
                      'macOS-AU':stem+'.component/Contents/MacOS/'+stem}[fmt]
                binary=z.read(path)
                assert len(binary)>100000,(name,path)
                assert binary[:2]=={'Linux':b'\x7fE','Windows':b'MZ','macOS':b'\xca\xfe'}[fmt.split('-')[0]]
                if fmt.startswith('macOS'):assert z.getinfo(path).external_attr>>16 & 0o111
            print(name,'OK')
assert {x.name for x in folder.glob('*.zip')}==expected
with (folder/'SHA256SUMS').open('w',encoding='ascii') as f:
    for filename in sorted(expected):print(hashlib.sha256((folder/filename).read_bytes()).hexdigest(),filename,file=f)

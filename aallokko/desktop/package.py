# SPDX-License-Identifier: GPL-2.0-or-later
from pathlib import Path
import tempfile,shutil,subprocess,zipfile
root=Path(__file__).resolve().parents[1]
prefix=root/'dist/Aallokko-Dynamics-Shaper-0.3.2-Linux-x86_64'
build=root/'build/desktop'
dpf=Path((build/'dpf-dir').read_text())
for fmt in ['LV2','VST3']:
    with tempfile.TemporaryDirectory(dir=build) as temp:
        dest=Path(temp)
        bundle=dest/('AallokkoDynamicsShaper.'+fmt.lower())
        if fmt=='LV2':
            subprocess.run(['tar','-xzf',str(prefix)+'.tar.gz','-C',dest],check=True)
            shutil.copyfile(build/'editor.so',bundle/'editor.so')
            with (bundle/'manifest.ttl').open('a') as f:f.write('\n'+(build/'editor.ttl').read_text())
        else:
            shutil.copytree(build/'bin'/bundle.name,bundle)
        doc=bundle if fmt=='LV2' else bundle/'Contents/Resources'
        doc.mkdir(exist_ok=True,parents=True)
        for file in ['COPYING','CREDITS.md','LV2-NOTICE.txt']:
            shutil.copyfile(root/file,doc/file)
        shutil.copyfile(root/'desktop/README.md',doc/'Desktop.md')
        if fmt=='VST3':
            shutil.copyfile(dpf/'LICENSE',doc/'DPF-LICENSE.txt')
            shutil.copyfile(dpf/'dgl/src/pugl-upstream/COPYING',doc/'PUGL-LICENSE.txt')
        for so in bundle.rglob('*.so'):
            if so.name!='aallokko.so':subprocess.run(['strip','--strip-unneeded',so],check=True)
            check=subprocess.check_output(['ldd','-r',so],text=True,stderr=subprocess.STDOUT)
            assert 'undefined symbol' not in check and 'not found' not in check,check
        out=str(prefix)+'-'+fmt+'.zip'
        with zipfile.ZipFile(out,'w') as stream:
            for file in sorted(bundle.rglob('*')):
                if not file.is_file():continue
                info=zipfile.ZipInfo(file.relative_to(dest).as_posix(),(2026,12,25,0,0,0))
                info.external_attr=(0o100755 if file.suffix=='.so' else 0o100644)<<16
                stream.writestr(info,file.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
        print(out)

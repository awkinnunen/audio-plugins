# SPDX-License-Identifier: GPL-2.0-or-later
from pathlib import Path
import tempfile, shutil, subprocess, zipfile

root = Path(__file__).resolve().parents[1]
build = root/'build/desktop'
dpf = Path((build/'dpf-dir').read_text())
dist = root/'dist'
dist.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=build) as temp:
    for fmt in ('LV2','VST3'):
        directory=Path(temp)/fmt
        directory.mkdir()
        if fmt=='LV2':
            bundle=directory/'LuodeEQ.lv2'
            shutil.copytree(root/'lv2',bundle)
            for so in ('luode.so','editor.so'):
                shutil.copyfile(build/so,bundle/so)
            with (bundle/'manifest.ttl').open('a') as f:
                f.write('\n'+(build/'editor.ttl').read_text())
        else:
            bundle=directory/'LuodeEQ.vst3'
            shutil.copytree(build/'bin/LuodeEQ.vst3',bundle)
            shutil.copyfile(root/'lv2/LV2-NOTICE.txt',directory/'LV2-NOTICE.txt')
            shutil.copyfile(dpf/'LICENSE',directory/'DPF-LICENSE.txt')
            shutil.copyfile(dpf/'dgl/src/pugl-upstream/COPYING',directory/'PUGL-LICENSE.txt')
        for so in bundle.rglob('*.so'):
            subprocess.run(['strip','--strip-unneeded',str(so)],check=True)
            assert so.read_bytes()[18:20]==b'\x3e\x00'
        for path in ('CREDITS.md','COPYING','desktop/INSTALL.md','desktop/NOTICES.txt'):
            shutil.copyfile(root/path,directory/Path(path).name)
        filename = dist/f'Luode-EQ-0.9.0-Linux-x86_64-{fmt}.zip'
        with zipfile.ZipFile(filename,'w') as archive:
            for path in sorted(directory.rglob('*')):
                if not path.is_file(): continue
                entry=zipfile.ZipInfo(path.relative_to(directory).as_posix())
                entry.external_attr=(0o100755 if path.suffix=='.so' else 0o100644)<<16
                archive.writestr(entry,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
        print(filename.name)

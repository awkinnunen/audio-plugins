# SPDX-License-Identifier: GPL-2.0-or-later
"""Package the exact sources, scripts, artwork and generated LV2 metadata."""
from pathlib import Path
import zipfile
base=Path(__file__).resolve().parents[1]
label='Aallokko-Dynamics-Shaper-0.2.4'
files=[base/name for name in ['README.md','README.fi.md','TESTIT.md','COPYING','CREDITS.md','LV2-NOTICE.txt','build.sh','.gitignore']]
for name in ['docs','include','src','lv2','gui','tools','preview','tests','profilointi','desktop']:
    files.extend(f for f in (base/name).rglob('*') if f.is_file() and '__pycache__' not in f.parts)
out=base/'dist'/(label+'-source.zip')
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out,'w') as stream:
    for f in sorted(files):
        rel=f.relative_to(base).as_posix()
        info=zipfile.ZipInfo(label+'/'+rel,(2026,12,25,0,0,0))
        info.external_attr=(0o100755 if f.suffix=='.sh' else 0o100644)<<16
        stream.writestr(info,f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
print(out.name)

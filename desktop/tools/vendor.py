# SPDX-License-Identifier: GPL-3.0-only
"""Collect only the pinned open-source inputs needed by the desktop builds."""
from pathlib import Path
import os, shutil, subprocess as sp, tempfile, tarfile
root = Path(__file__).resolve().parents[1]
out = root / 'vendor'
inputs = [
 ('JUCE','juce-framework/JUCE','ae5144833e852815d61642af87c69b9db44984f7','PunkXros_LSTM/JUCE','modules extras/Build CMakeLists.txt LICENSE.md README.md'),
 ('RTNeural','jatinchowdhury18/RTNeural','8623524a4daedb43d4950e0c77c9fe1d5f49506e','PunkXros_LSTM/modules/RTNeural','RTNeural cmake CMakeLists.txt modules/Eigen modules/json LICENSE README.md'),
 ('octo','awkinnunen/PunkXros_LSTM','99166a86cc8eb2a29e659255ce6ed5e5c5a70499','PunkXros_LSTM','source assets dwarf docs/images CMakeLists.txt CHANGELOG.md README.md LICENSE VERSION'),
 ('octo-legacy','awkinnunen/PunkXros_LSTM','b756ae4be9c8cd69d0e8a0c4c9267a0b12500d2f','PunkXros_LSTM','source assets dwarf docs/images CMakeLists.txt CHANGELOG.md README.md LICENSE VERSION'),
 ('deusva','awkinnunen/Deusva','9fbe6feae334c98be9a76da391d8b47c160dcef6','Deusva','src lv2 COPYING DISCLAIMER.txt README.md build.sh tests install.py mod-plugin-builder'),
 ('fast','awkinnunen/Shimmizita-Fast','a602dff107165e9d4dbf83e1b48fe4fac4693d7f','Shimmizita-Fast','src lv2 include NOTICE.md COPYING LV2-NOTICE.txt README.md upstream tests compile.sh'),
 ('zam','awkinnunen/ZaMultiCompX2-Extended','205feb2b01bfebda0a3e77ce7d8d9c640546ad86','ZaMultiCompX2-Extended','plugin modgui modgui.ttl Makefile COPYING CREDITS.md NOTICE.DPF NOTICE.LV2 README.md tools'),
 ('zam/dpf','DISTRHO/DPF','95ca137d46fae634b70e5d6f2c62ace6de6e9323','Overglint/build/deps/dpf','distrho dgl utils Makefile.base.mk Makefile.plugins.mk LICENSE LICENSING.md')
]
def get(item):
    name,repo,rev,folder,paths=item
    dest=out/name
    if (dest/'REVISION').exists():
        assert (dest/'REVISION').read_text().strip()==rev
        return
    print(name,rev,flush=True)
    with tempfile.TemporaryDirectory() as t:
        temp=Path(t)
        if os.environ.get('LOCAL_REPOS'):
            checkout=Path(os.environ['LOCAL_REPOS'])/folder
        else:
            checkout=temp/'repo'
            sp.run(['git','init','-q',str(checkout)],check=True)
            sp.run(['git','-C',str(checkout),'fetch','--depth=1','--no-tags','https://github.com/'+repo+'.git',rev],check=True)
        args=['git','-C',str(checkout),'archive','--format=tar','--output='+str(temp/'files.tar'),rev,*paths.split()]
        sp.run(args,check=True)
        dest.mkdir(exist_ok=True,parents=True)
        with tarfile.open(temp/'files.tar') as tf:
            tf.extractall(dest,members=(f for f in tf if not f.issym()),filter='data')
        (dest/'REVISION').write_text(rev+'\n')
if __name__=='__main__':
    for item in inputs:get(item)

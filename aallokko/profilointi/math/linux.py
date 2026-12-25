# SPDX-License-Identifier: GPL-2.0-or-later
"""Isolated Linux trials against the common C changes with system math."""
from pathlib import Path
import subprocess as sp
w=Path('build/arm-profile')
for tag in ['sse','base2','hybrid']:
    d=w/tag
    d.mkdir(exist_ok=True)
    sp.run(['cp','-R',w/'combined/src',d],check=True)
    file=d/'src/engine.h'
    s=file.read_text()
    if tag in ['sse','hybrid']:
        s=s.replace('__aarch64__','__SSE2__').replace('<arm_neon.h>','<emmintrin.h>')
        a=s.index('// A/B prototype:')
        b=s.index('#else',a)
        release=Path('src/engine.h').read_text()
        start=release.index('static inline void split_pair',release.index('// SSE2'))
        s=s[:a]+release[start:release.index('#else',start)]+s[b:]
    if tag in ['base2','hybrid']:
        s=s.replace('d=db(amplitude)-','d=(amplitude>1e-5f?6.02059991328f*log2f(amplitude):-100.f)-')
        s=s.replace('?1.f:lin(d);','?1.f:exp2f(d*.166096404744f);')
    file.write_text(s)
    flags='-std=c11 -O3 -Wall -Wextra -Werror -fno-math-errno -ffp-contract=off -Iinclude -fPIC -shared -fvisibility=hidden -Wl,--no-undefined,-z,now,-z,relro -s'.split()
    sp.run(['gcc',*flags,'-I'+str(d/'src'),d/'src/plugin.c','-lm','-o',d/'native.so'],check=True)

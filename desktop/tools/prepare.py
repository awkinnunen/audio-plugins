# SPDX-License-Identifier: GPL-3.0-only
"""Build native adapters from pinned sources, leaving the upstream files intact."""
from pathlib import Path
import sys
v=Path(__file__).resolve().parents[1]/'vendor'
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
z=v/'zam/plugin/ZaMultiCompX2Plugin'
h=z.with_suffix('.hpp').read_text()
c=z.with_suffix('.cpp').read_text()
# Keep all the DSP and its parameter numbers. The outer DPF host is replaced by JUCE.
header=h[:h.index('#ifndef ZAM')]+'''
#pragma once
#include <cmath>
#include <cstdint>
#include <algorithm>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
namespace desktop {
'''
header+=h[h.index('#define MAX_FILT'):h.index('    ZaMultiCompX2Plugin();')].replace(' : public Plugin','')
header+='''
    explicit ZaMultiCompX2Plugin(double sr) : rateHz(sr) { loadProgram(0); }
    double getSampleRate() const { return rateHz; }
    double rateHz;
'''
header+=h[h.index('    float getParameterValue'):h.index('END_NAMESPACE_DISTRHO')].replace(' override;', ';')
header+=c[c.index('void ZaMultiCompX2Plugin::loadProgram'):c.index('Plugin* createPlugin()')]
(out/'ZamCore.hpp').write_text(header+'\n}\n')
# Keep the old VST3 class IDs and state keys. Use the shared panel for both editions.
octo=v/'octo/source'
for p in octo.glob('*'):
    if p.name.startswith('PluginEditor'): continue
    text=p.read_text().replace('float inArray alignas(16)[2]', 'alignas(16) float inArray[2]')
    text=text.replace('#if (MSVC)\n#include "ipps.h"\n#endif','')
    if p.name=='PluginProcessor.cpp':
        text=text.replace('#include "PluginEditor.h"', '#include "BinaryData.h"\n#include "NativeEditor.hpp"')
        text=text.replace('new PunkXrosEditor (*this)', 'new NativeEditor(*this, state, nullptr)')
        text=text.replace('    updateState();\n    if(on)', '    if (!buffer.getNumSamples()) return;\n    updateState();\n    if(on)')
        text=text.replace('    xrosHPFilter.prepare(spec);','''    distortedBuffer.setSize(int(spec.numChannels), samplesPerBlock);
    compressedBuffer.setSize(int(spec.numChannels), samplesPerBlock);
    xrosHPFilter.prepare(spec);''').replace('.makeCopyOf(buffer);','.makeCopyOf(buffer, true);').replace('buffer.makeCopyOf(distortedBuffer);', 'buffer.makeCopyOf(distortedBuffer, true);')
    (out/p.name).write_text(text)

# SPDX-License-Identifier: GPL-2.0-or-later
"""Bind the two editors and VST3 automation to the published LV2 schema."""
import json
import sys
from pathlib import Path
src = Path(__file__).resolve().parents[1]
s = json.loads((src/'build/schema.json').read_text())
dest = Path(sys.argv[1])
uri = s['uri']
# Use the actual LV2 port numbers in both editors, with a dense VST parameter table.
ports = (src/'include/ports.h').read_text().split('typedef struct')[0]
lines = [ports,'''#pragma once

namespace aallokko {
constexpr int hdCount = FFT_BANDS;
struct Control { const char *name, *symbol, *unit, *items[13]; int count; bool logarithmic; };
static const Control controls[N_INPUTS] = {''']
for c in s['inputs']:
    items = c['items'] or (['Off','On'] if c['toggle'] else [])
    unit = {'db':'dB','hz':'Hz','pc':'%'}.get(c['unit'],c['unit'])
    # The VST3 bridge uses ASCII parameter names. A middle dot truncates
    # the title at the band number in some hosts, including REAPER.
    name = 'Band '+c['name'].replace(' · ',' ') if ' · ' in c['name'] else c['name']
    fields = [json.dumps(name),json.dumps(c['symbol']),json.dumps(unit),
              '{'+','.join(map(json.dumps,items))+'}',str(len(items)),str(c['log']).lower()]
    lines.append('    {'+', '.join(fields)+'},')
lines.append('};\nstatic const int param[N_PORTS] = {')
indices = [c['symbol'] for c in s['inputs']]
lines.extend('    '+str(indices.index(k) if k in indices else -1)+',' for k in s['keys'])
lines.append('};')
lines.append('struct Spec {float lo,hi,initial; unsigned port;};')
lines.append('static constexpr Spec bounds[N_INPUTS]={')
for c in s['inputs']:
    lines.append('    {'+', '.join(map(str,[c['lo'],c['hi'],c['default'],s['keys'].index(c['symbol'])]))+'},')
lines.append('};')
lines.append('static constexpr unsigned output_ports[N_METERS]={'+', '.join(str(s['keys'].index(c['symbol'])) for c in s['outputs'])+'};')
lines.append('inline float meterDefault(unsigned p) {')
lines.append('    if(p==P_GUARD_ACTIVE)return 0.f;')
lines.append('    if(p>=P_GR1 && (p-P_GR1)%3!=2)return 0.f;')
lines.append('    return -100.f; }')
lines.append('struct Preset { const char *name; float values[N_INPUTS]; };')
lines.append('static const Preset presets[] = {')
for name, changes in s['presets'].values():
    vals = [str(changes.get(c['symbol'],c['default'])) for c in s['inputs']]
    lines.append('    {'+json.dumps(name)+', {'+', '.join(vals)+'}},')
lines.append('};\n}')
(dest/'Schema.hpp').write_text('\n'.join(lines)+'\n')
notifications = ['[ ui:plugin <'+uri+'> ; lv2:symbol "'+p["symbol"]+'" ; ui:protocol ui:floatProtocol ]'
                 for p in s['outputs']]
notifications.append('[ ui:plugin <'+uri+'> ; lv2:symbol "display_notify" ; ui:protocol atom:eventTransfer ; ui:notifyType atom:Object ]')
(dest/'editor.ttl').write_text(f"""@prefix ui: <http://lv2plug.in/ns/extensions/ui#> .
@prefix lv2: <http://lv2plug.in/ns/lv2core#> .
@prefix atom: <http://lv2plug.in/ns/ext/atom#> .
@prefix urid: <http://lv2plug.in/ns/ext/urid#> .
<{uri}> ui:ui <{uri}#editor> .
<{uri}#editor> a ui:X11UI ;
    ui:binary <editor.so> ;
    lv2:requiredFeature ui:parent ;
    lv2:optionalFeature ui:resize, ui:touch, urid:map ;
    lv2:extensionData ui:idleInterface, ui:resize ;
    ui:portNotification """+',\n        '.join(notifications)+' .\n')
# Keep the original SVG paths sharp on HiDPI screens.
import re
with (dest/'Mark.inc').open('w') as f:
    for path in re.findall(r'<path d="([^"]+)"', (src/'gui/mark.svg').read_text()):
        pts = re.findall(r'-?[\d.]+', path)
        assert path.startswith('M') and 'C' in path and len(pts) % 6 == 2
        print('cairo_move_to(cr,'+','.join(pts[:2])+');',file=f)
        for i in range(2,len(pts),6):
            print('cairo_curve_to(cr,'+','.join(pts[i:i+6])+');',file=f)
        print('cairo_stroke(cr);',file=f)

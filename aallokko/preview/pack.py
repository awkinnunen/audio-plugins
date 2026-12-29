# Adapted for Aallokko Dynamics Shaper, 2026-12-25. GPL-2.0-or-later. See CREDITS.md.
# SPDX-License-Identifier: GPL-2.0-or-later
"""Build a self-contained offline design preview against the local projects."""
from pathlib import Path
from base64 import b64encode
from html import escape
import argparse,json
parser=argparse.ArgumentParser()
parser.add_argument('--tuning',action='store_true')
tuning=parser.parse_args().tuning
src=Path('gui')
base=Path('.')
preview=Path('preview')
def b64(p):
    return b64encode(p.read_bytes()).decode('ascii')
scope=(base/'gui/scope.js').read_text()
scope=scope[scope.index('function pathFor'):].replace('right+22','right+18').replace('x-4,8,8,3','x-4,top-6,8,3')
view=(src/'view.js').read_text().replace('@@scope@@',scope)
js=(src/'editor.js').read_text().replace('@@view@@',view).replace('@@audio@@',(preview/'audio.js').read_text())
js=js.replace('@@live@@',(preview/'live.js').read_text())
schema=json.loads(Path('build/schema.json').read_text())
def preset(name):
    values={p['symbol']:p['default'] for p in schema['inputs']}|schema['presets'][name][1]
    n=sum(bool(values[f'b{i}_position']) for i in range(1,13))
    cuts=[values[f'b{i}_end'] for i in range(1,n)]
    fields='threshold ratio attack release knee makeup punch sustain sensitivity length'.split()
    bands=[{k:values[f'b{i}_{k}'] for k in fields} for i in range(1,n+1)]
    return dict(trim=values['trim'],cuts=cuts,bands=bands)
patches=[preset(tag) for tag in ('bass','five','single','default','drum','groove')]
js=js.replace('@@presets@@',json.dumps(patches))
model=Path('build/model.wasm')
js=js.replace('@@fallback@@',b64(Path('build/model-scalar.wasm')))
js=js.replace('@@wasm@@',b64(model)).replace('@@bass@@',b64(preview/'bass.wav')).replace('@@groove@@',b64(preview/'funky-groove.mp3'))
js=js.replace('@@audition@@',(src/'audition.js').read_text())
js=js.replace('@@wrapper@@',"""(() => {
'use strict';
const centers=Array.from({length:241},(_,j)=>20*1000**(j/240));
const root=document.getElementById('aallokko-demo');""").replace('@@end@@','preset($(".preset").selectedIndex);fit();preview();})();')
css=(src/'panel.css').read_text()
panel=(src/'panel.html').read_text()
page=(preview/'page.html').read_text()
guide=(preview/'tuning-help.html').read_text()
if tuning:
    panel=panel.replace('id="aallokko-demo"','id="aallokko-demo" data-percent-gain')
    page=page.replace('· 0.3.3</title>','· ±24 dB · 0.3.3</title>')
    page=page.replace('· Selainversio','· Laajennettu säätövara')
    guide=guide.replace('säätövara on ±12 dB.', '<b>±100 %</b> vastaa tässä kokeilussa ±24 dB:n säätövaraa.')
page=page.replace('<footer class="help">','<footer class="help">\n'+guide)
html=panel.replace('@@style@@',css).replace('@@code@@',js).replace('@@logo@@',b64(base/'gui/mark.svg'))
assert '@@' not in html
notices='\n\n'.join(p.read_text() for p in (base/'CREDITS.md',base/'LV2-NOTICE.txt',base/'COPYING',base/'preview/NOTICES.txt'))
page=page.replace('@@panel@@',html).replace('@@notes@@',escape(notices))
suffix='-Detector' if tuning else ''
Path('dist/Aallokko-Dynamics-Shaper-0.3.3'+suffix+'.html').write_text(page)

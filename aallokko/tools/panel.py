# SPDX-License-Identifier: GPL-2.0-or-later
"""Package the shared panel for MOD. No external resources or browser audio."""
import json
from pathlib import Path
from base64 import b64encode
src=Path('gui')
out=Path('lv2/modgui')
schema=json.loads(Path('build/schema.json').read_text())
params={p['symbol']:[p['lo'],p['hi'],p['default'],int(bool(p['items'] or p['toggle'])),d]
        for d,kind in enumerate(('inputs','outputs')) for p in schema[kind]}
def read(name):return (src/name).read_text()
def dump(o):return json.dumps(o,separators=(',',':'))
wrapper="""function(event,funcs){
'use strict';
const state=event.data, frameUri='@@uri@@#spectrumFrame';
if(event.type==='change'){
    if(event.uri===frameUri)state.frame?.(event.value);
    else if(event.symbol)state.update?.(event.symbol,event.value);
    return;
}
if(event.type!=='start')return;
const root=event.icon.find('.zm-stage')[0].parentNode;
const centers=@@centers@@;"""
scope=read('scope.js')
scope=scope[scope.index('function pathFor'):].replace('right+22','right+18').replace('x-4,8,8,3','x-4,top-6,8,3')
view=read('view.js').replace('@@scope@@',scope)
js=read('editor.js').replace('@@wrapper@@',wrapper).replace('@@end@@','connect();\n}')
js=js.replace('@@audition@@',read('audition.js'))
js=js[js.index('function(event,funcs)'):]
js=js.replace('@@view@@',view).replace('@@audio@@',read('host.js'))
js=js.replace('@@uri@@',schema['uri']).replace('@@centers@@',dump(schema['centers'])).replace('@@params@@',dump(params))
html=read('panel.html')
html='<div class="mod-pedal aallokko{{{cns}}}" lang="en">\n'+html[html.index('  <div class="zm-stage">'):html.index('  <div class="transport">')]+read('ports.html')
# A host's saved values must always agree with the controls. The momentary
# detector comparison belongs to the standalone browser player.
html='\n'.join(line for line in html.split('\n') if 'class="reference"' not in line)
html=html.replace('@@logo@@',b64encode((src/'mark.svg').read_bytes()).decode('ascii'))
html=html.replace('class="zm-face"','class="zm-face" mod-role="drag-handle"')
html=html.replace('class="power"','class="power mod-footswitch" mod-role="bypass"').replace('title="Toggle bypass">','title="Toggle bypass"><span hidden mod-role="bypass-light"></span>')
html=html.replace('<button ','<button type="button" ').replace('        <button type="button" class="play-big">▶  Play</button>\n','')
css=read('panel.css').replace('#aallokko-demo','.aallokko{{{cns}}}').replace('width:100%;margin:auto;min-width:0;', 'width:956px;height:568px;position:relative;min-width:0;')
css=css.rstrip()[:-1]+"""
  & .mod-pedal-input,& .mod-pedal-output{top:146px}
  & .power.mod-footswitch{position:relative;inset:auto;margin:0;padding:0;cursor:pointer}
  & dialog.aallokko-view{
    position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;
    background:#181e26;margin:0;padding:0;border:0;overflow:hidden;overscroll-behavior:contain;color:inherit;font:inherit;
  }
  & dialog.aallokko-view::backdrop{background:#181e26}
}
"""
assert '@@' not in js+css+html
for name,text in [('icon.html',html),('style.css',css),('editor.js',js)]:
    (out/name).write_text(text)

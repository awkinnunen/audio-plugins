"""Generate the standalone preview with the compiled MOD UI and shared DSP."""
import base64, json
from pathlib import Path
src=Path('preview')
gui=Path('lv2/modgui')
def text(p): return p.read_text()
def base64data(p): return base64.b64encode(p.read_bytes()).decode('ascii')
panel=text(gui/'icon.html').split('<div class="mod-pedal-input">')[0]+'</div>'
schema=json.loads(text(Path('build/schema.json')))
page=text(src/'page.html')
for key,value in {
    'css':text(gui/'style.css'),
    'panel':panel,'editor':text(gui/'editor.js'),
    'audio':base64data(src/'bass.wav'),'wasm':base64data(Path('build/luode.wasm')),
    'fallback':base64data(Path('build/luode-scalar.wasm')),'worker':text(src/'worker.js'),
    'processor':json.dumps(text(src/'processor.js')),
    'notices':json.dumps('\n\n'.join(text(p) for p in (Path('CREDITS.md'),Path('lv2/LV2-NOTICE.txt'),Path('COPYING'),src/'NOTICES.txt'))),
    'schema':json.dumps(dict(keys=schema['keys'],defaults={k['symbol']:k['default'] for k in schema['inputs']},
                            meters={k['symbol']:k['default'] for k in schema['outputs']},presets=schema['presets']))
}.items():
    assert '@@'+key+'@@' in page
    page=page.replace('@@'+key+'@@',value)
Path('dist/Luode-EQ-0.9.4.html').write_text(page.replace('{{{cns}}}','_preview'))

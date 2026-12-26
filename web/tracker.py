# SPDX-License-Identifier: GPL-3.0-only
"""Embed the tagged Double Tracker editor, loop and streaming LV2 host."""
from build import web, site, projects, work, with_hearing_notice
from pathlib import Path
import base64, os, re, subprocess as sp, tarfile, tempfile

revision='04a8a92dca4035b4502871b9748b9776dbd1ed7d'
def build_tracker():
    src=Path(os.environ.get('TRACKER_ROOT',projects/'double-tracker/release/Double-Tracker'))
    target=work/'double-tracker'
    target.mkdir(exist_ok=True,parents=True)
    env=dict(os.environ)
    env.setdefault('WASI_ROOT',str(projects/'double-tracker/dwarf/build/wasm-sdk/usr'))
    with tempfile.TemporaryDirectory() as tmp:
        stage=Path(tmp)
        sp.run(['git','-C',src,'archive','--format=tar','--output='+str(stage/'input.tar'),
                revision,'web','dwarf','src','tools','DISCLAIMER.txt','NOTICES.md','COPYING'],check=True)
        with tarfile.open(stage/'input.tar') as tf:tf.extractall(stage,filter='data')
        render=stage/'web/render.cpp'
        render.write_text(render.read_text()+'\n#include <cstring>\n#define TRACKER\n#include "stream.hpp"\n')
        (stage/'web/stream.hpp').write_bytes((web/'stream.hpp').read_bytes())
        script=stage/'web/compile.sh'
        script.write_text(script.read_text().replace('--export=render,--strip-all',
            '--export=render,--export=liveInput,--export=livePorts,--export=liveStart,--export=liveRun,--export=liveSeed,--strip-all'))
        sp.run(['bash','web/compile.sh'],cwd=stage,env=env,check=True)
        (target/'base.html').write_bytes((stage/'web/dist/double-tracker.html').read_bytes())
        (target/'dsp.wasm').write_bytes((stage/'dwarf/build/web/tracker.wasm').read_bytes())
    tracker_page()

def tracker_page():
    target=work/'double-tracker'
    html=(target/'base.html').read_text()
    def replace(src,dest):
        nonlocal html
        assert html.count(src)==1,src[:40]
        html=html.replace(src,dest,1)
    replace('Double Tracker 0.3.0 · Listening test','Double Tracker 0.3.0 · Interactive demo')
    header=html[html.index('<header>'):html.index('</header>')+9]
    replace(header,(web/'source.html').read_text())
    replace('menu.onchange=refresh;','')
    replace('    const seed=((20261219+Math.imul(take,0x5e3779b9))&0x7fffffff)||1;', '    const seed=takeSeed();')
    replace('function setTake(next){',"""function takeSeed(){return ((20261219+Math.imul(take,0x5e3779b9))&0x7fffffff)||1}
function setTake(next){""")
    replace('<span id="hearing">Start with the volume low.</span>', '')
    replace('disabled aria-describedby="hearing"', 'disabled')
    replace('</style>',(web/'source.css').read_text()+"""\nbody{color-scheme:dark}
.transport{margin:8px 0 14px}
main{margin:12px auto}
#hearing{margin-top:8px}
#fileInfo{margin-bottom:6px}
.sample-controls select{width:auto}
#status{white-space:nowrap;font-size:12px}
#play{min-width:80px}
footer{padding-top:12px}
@media(max-width:440px){.transport{padding:8px}.transport button{padding:4px 6px;font-size:13px}}
</style>""")
    b64=base64.b64encode((target/'dsp.wasm').read_bytes()).decode()
    replace('</main>','</main>\n<script id="liveWorklet" type="text/plain">'+(web/'live-worklet.js').read_text()+'</script>\n<script id="dsp" type="application/octet-stream">'+b64+'</script>')
    replace("bytes('"+b64+"')","bytes('TRACKER_MODULE')")
    replace("renderWorker.toString()", "renderWorker.toString().replace('TRACKER_MODULE',document.getElementById('dsp').textContent)")
    replace('let context,fold,session=', 'let audition=null;\nlet context,fold,session=')
    replace('function stop(){','function stop(){\n    audition?.pause();')
    replace("    play.textContent='▶ Play';","    document.body.classList.remove('playing');play.textContent='▶ Play';")
    replace("    play.textContent='Ⅱ Pause';","    document.body.classList.add('playing');play.textContent='Ⅱ Pause';")
    replace('async function refresh(){','async function refresh(){\n    if(audition?.active){audition.update();return}')
    replace('            if(version!==revision)continue;','            if(audition?.active)return;\n            if(version!==revision)continue;')
    replace("if(k==='mono_check'){if(fold)", "if(k==='mono_check'){if(audition?.active)audition.update();if(fold)")
    replace('refresh();\n</script>',(web/'source.js').read_text()+"""
audition=installSources({
    id:'double-tracker',builtIn:['Tight Pick · Guitar · 8 s','Bright Pick · Bass · 4 s'],play,pos,time:statusLabel,keys:['in','out_l','out_r',...Object.keys(defaults),...meters],meters,stop,
    settings:()=>({seed:takeSeed(),values:{...state,mono_check:0},gain:1,bypass:false,mono:!!state.mono_check}),
    live(){++revision;cursor=0;stamp=-1},
    stock(track){cursor=0;stamp=-1;pos.max=track===0?7.999:3.999;play.disabled=true;refresh()},
    meter:readings=>meters.forEach((key,i)=>change(key,readings[i]))
});
refresh();
</script>""")
    replace('<style>','<script src="recordings.js?v=2"></script>\n<style>')
    (site/'double-tracker.html').write_text(with_hearing_notice(html))
if __name__=='__main__':build_tracker()

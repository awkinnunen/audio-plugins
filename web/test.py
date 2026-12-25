# SPDX-License-Identifier: GPL-3.0-only
"""Test isolated, muted browser profiles. Only instrument local test responses."""
from build import site,spec,web,work
from hashlib import sha256
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import json,os,queue,signal,subprocess,tempfile,threading,sys

hashes={name:[sha256(path.read_bytes()).hexdigest() for path in sorted((work/name).glob('default*.f32'))] for name in spec}
tests=(web/'test-browser.js').read_text()
results=queue.Queue()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(site),**kwargs)
    def log_message(self,*args):pass
    def do_POST(self):
        results.put(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
        self.send_response(204)
        self.end_headers()
    def do_GET(self):
        if self.path.startswith('/frame/'):
            _,_,width,name=self.path.split('/')
            data=(f'<!doctype html><meta charset="utf-8"><style>body{{margin:0}}</style>'
                  f'<iframe src="/{name}.html?test" allow="autoplay" width="{int(width)}" height="1600" style="border:0"></iframe>').encode()
            self.send_response(200)
            self.send_header('Content-type','text/html')
            self.end_headers()
            self.wfile.write(data)
            return
        name=self.path.split('?')[0][1:].split('.')[0]
        if name not in [*spec,'index','double-tracker']:return super().do_GET()
        html=(site/(name+'.html')).read_text()
        # Disable output for every frame, also for the catalog transport.
        mute="""<script>
        window.AudioContext=class extends AudioContext {
          constructor(...args) {
            super(...args)
            const real=this.destination,mute=this.createGain()
            mute.gain.value=0;mute.connect(real)
            const analyser=this.createAnalyser()
            analyser.connect(mute)
            window.readLevel=()=>{
              const x=new Float32Array(analyser.fftSize)
              analyser.getFloatTimeDomainData(x)
              return Math.max(...x.map(Math.abs))
            }
            Object.defineProperty(this,'destination',{value:analyser})
          }
        }
        </script>"""
        html=html.replace('</title>','</title>'+mute,1)
        if self.path.endswith('?test'):
            setup="""<script>
            function report(value){fetch('/result',{method:'POST',body:JSON.stringify(value)})}
            window.addEventListener('error',e=>report({error:e.message+' line '+e.lineno}))
            window.addEventListener('unhandledrejection',e=>report({error:String(e.reason)}))
            </script>"""
            run=('filesTest' if os.getenv('AUDIO_TEST') else 'catalog') if name=='index' else 'player'
            test='<script>const allowScaledReadback='+json.dumps('brave' in os.environ.get('BROWSER',''))+'; const expected='+json.dumps(hashes)+';\n'+tests+"""
            addEventListener('load',()=>"""+run+"""().then(report).catch(e=>report({error:e.message+' '+e.stack.slice(0,250)})))
            </script>"""
            html=html.replace('</head>',setup+'</head>').replace('</html>',test+'</html>')
        buf=html.encode()
        self.send_response(200)
        self.send_header('Content-type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(buf)))
        self.end_headers()
        self.wfile.write(buf)
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
def run(browser,case,w):
    work.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as prof,(work/'browser.log').open('ab') as log:
        url=f'http://127.0.0.1:{server.server_port}/frame/{w}/{case}'
        if browser=='firefox':
            (Path(prof)/'user.js').write_text('''user_pref("media.autoplay.default",0);
user_pref("media.volume_scale","0.0");
user_pref("media.cubeb.backend","dummy");
user_pref("browser.shell.checkDefaultBrowser",false);
user_pref("network.captive-portal-service.enabled",false);
user_pref("network.connectivity-service.enabled",false);
''')
            cmd=['firefox','--headless','--no-remote','--profile',prof,'--width',str(w),'--height','1100']
        else:
            cmd=[browser,'--headless','--no-first-run','--disable-background-networking','--disable-sync',
                 '--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required',
                 '--user-data-dir='+prof,'--window-size='+str(w)+',1100']
        # A browser launcher can be a shell that keeps the browser in a
        # child process. Give this test its own group so both exit together.
        p=subprocess.Popen([*cmd,url],stdout=log,stderr=log,start_new_session=True)
        try:
            result=results.get(timeout=70 if os.getenv('AUDIO_TEST') else 32)
            print(browser,case,w,result,flush=True)
            return 'error' not in result
        finally:
            if p.poll() is None:os.killpg(p.pid,signal.SIGTERM)
            try:p.wait(timeout=6)
            except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait()
try:
    ok=True
    for case in sys.argv[1:] or [*spec,'index']:
        for w in [int(v) for v in os.environ.get('WIDTHS','1024 390').split()]:
            ok=run(os.environ.get('BROWSER','firefox'),case,w) and ok
    if not ok:sys.exit(1)
finally:server.shutdown()
